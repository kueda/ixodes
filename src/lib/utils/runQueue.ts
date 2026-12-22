interface RateLimiter {
  acquire: (signal?: AbortSignal, onWait?: () => void) => Promise<void>;
}

interface QueueOptions<T> {
  // How many to have underway at once
  concurrency?: number;
  // How long each worker pauses between items
  delayMs?: number;
  limiter?: RateLimiter;
  signal?: AbortSignal;
  onSuccess?: (item: T) => void;
  // Called when the limiter makes us wait
  onWait?: () => void;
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

/**
 * Allow up to max requests in any period of windowMs. They can be all at once, so this is for
 * limits like "60 per minute" that don't say how they need to be spread out.
 */
export function createRateLimiter(max: number, windowMs: number): RateLimiter {
  let times: number[] = [];
  return {
    async acquire(signal, onWait) {
      while (!signal?.aborted) {
        const now = Date.now();
        times = times.filter(t => t > now - windowMs);
        if (times.length < max) {
          times.push(now);
          return;
        }
        onWait?.();
        await wait(times[0] + windowMs - now, signal);
      }
    }
  };
}

/** Process items in order, one at a time by default. Failures don't stop the queue. */
export async function runQueue<T>(
  items: T[],
  send: (item: T) => Promise<unknown>,
  { concurrency = 1, delayMs = 0, limiter, signal, onSuccess, onWait }: QueueOptions<T> = {}
): Promise<{ failed: T[]; stopped: boolean }> {
  const failed: T[] = [];
  const queue = [...items];
  let stopped = false;

  async function work() {
    for (let isFirst = true; queue.length > 0; isFirst = false) {
      const item = queue.shift() as T;
      if (!isFirst && delayMs > 0) await wait(delayMs, signal);
      await limiter?.acquire(signal, onWait);
      if (signal?.aborted) {
        stopped = true;
        return;
      }
      try {
        await send(item);
        onSuccess?.(item);
      } catch (e) {
        console.error('Queued request failed:', e);
        failed.push(item);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, work));
  return { failed, stopped };
}
