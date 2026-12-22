interface QueueOptions<T> {
  delayMs: number;
  signal?: AbortSignal;
  onSuccess?: (item: T) => void;
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    if (signal?.aborted) return resolve();
    const finish = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal?.addEventListener('abort', finish);
  });
}

/** Process items one at a time with a pause between each. Failures don't stop the queue. */
export async function runQueue<T>(
  items: T[],
  send: (item: T) => Promise<unknown>,
  { delayMs, signal, onSuccess }: QueueOptions<T>
): Promise<{ failed: T[]; stopped: boolean }> {
  const failed: T[] = [];
  for (const [index, item] of items.entries()) {
    if (index > 0) await wait(delayMs, signal);
    if (signal?.aborted) return { failed, stopped: true };
    try {
      await send(item);
      onSuccess?.(item);
    } catch (e) {
      console.error('Queued request failed:', e);
      failed.push(item);
    }
  }
  return { failed, stopped: false };
}
