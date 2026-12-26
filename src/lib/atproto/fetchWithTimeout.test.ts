import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchWithTimeout } from './fetchWithTimeout';

/** Never responds, but stops when asked to, like the real one */
const stalled = (_: unknown, init?: RequestInit) => new Promise<Response>((_, reject) => {
  const signal = init!.signal!;
  if (signal.aborted) reject(signal.reason);
  signal.addEventListener('abort', () => reject(signal.reason));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('fetchWithTimeout', () => {
  it('does not throw TypeErrors when the connection fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const error = await fetchWithTimeout('https://pds.test').catch(e => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(TypeError);
    expect(error.message).toContain("Couldn't reach pds.test");
  });

  it('gives up on requests that stall', async () => {
    vi.stubGlobal('fetch', stalled);
    const timeout = new AbortController();
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
    const result = fetchWithTimeout(new Request('https://pds.test/oauth/token'));
    timeout.abort();
    await expect(result).rejects.toThrow("Couldn't reach pds.test");
  });

  it('can still be aborted', async () => {
    vi.stubGlobal('fetch', stalled);
    for (const request of [
      (signal: AbortSignal) => fetchWithTimeout('https://pds.test', { signal }),
      (signal: AbortSignal) => fetchWithTimeout(new Request('https://pds.test', { signal }))
    ]) {
      const controller = new AbortController();
      const result = request(controller.signal);
      controller.abort();
      await expect(result).rejects.toThrow();
    }
  });
});
