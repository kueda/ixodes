import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRateLimiter, runQueue } from './runQueue';

describe('runQueue', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('runs one at a time and waits between items', async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const done = runQueue([1, 2], send, { delayMs: 1000 });
    await vi.advanceTimersByTimeAsync(999);
    expect(send.mock.calls).toEqual([[1]]);
    await vi.advanceTimersByTimeAsync(1);
    expect(send.mock.calls).toEqual([[1], [2]]);
    await expect(done).resolves.toEqual({ failed: [], stopped: false });
  });

  it('carries on after a failure and reports it', async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error('no')).mockResolvedValue(undefined);
    const onSuccess = vi.fn();
    const done = runQueue([1, 2], send, { delayMs: 10, onSuccess });
    await vi.runAllTimersAsync();
    await expect(done).resolves.toEqual({ failed: [1], stopped: false });
    expect(onSuccess.mock.calls).toEqual([[2]]);
  });

  it('stops when aborted, without sending the rest', async () => {
    const controller = new AbortController();
    const send = vi.fn().mockResolvedValue(undefined);
    const done = runQueue([1, 2, 3], send, { delayMs: 1000, signal: controller.signal });
    await vi.advanceTimersByTimeAsync(500);
    controller.abort();
    await vi.runAllTimersAsync();
    await expect(done).resolves.toEqual({ failed: [], stopped: true });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('runs several at once, starting another as each finishes', async () => {
    const finish: (() => void)[] = [];
    const send = vi.fn(() => new Promise<void>(resolve => { finish.push(resolve); }));
    const done = runQueue([1, 2, 3], send, { concurrency: 2 });
    await vi.advanceTimersByTimeAsync(0);
    expect(send.mock.calls).toEqual([[1], [2]]);
    finish[1]();
    await vi.advanceTimersByTimeAsync(0);
    expect(send.mock.calls).toEqual([[1], [2], [3]]);
    finish[0]();
    finish[2]();
    await expect(done).resolves.toEqual({ failed: [], stopped: false });
  });

  it('never goes over the limit, even across queues', async () => {
    const limiter = createRateLimiter(3, 60_000);
    const times: number[] = [];
    const start = Date.now();
    const send = async () => { times.push(Date.now() - start); };
    const onWait = vi.fn();
    await runQueue([1], send, { limiter, onWait });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(onWait).not.toHaveBeenCalled();
    const done = runQueue([2, 3, 4, 5], send, { limiter, onWait, concurrency: 5 });
    await vi.runAllTimersAsync();
    await done;
    expect(times).toEqual([0, 10_000, 10_000, 60_000, 70_000]);
    expect(onWait).toHaveBeenCalled();
  });

  it('can be stopped while waiting for the limit', async () => {
    const controller = new AbortController();
    const send = vi.fn().mockResolvedValue(undefined);
    const done = runQueue([1, 2, 3], send, {
      limiter: createRateLimiter(1, 60_000), concurrency: 2, signal: controller.signal
    });
    await vi.advanceTimersByTimeAsync(500);
    controller.abort();
    await expect(done).resolves.toEqual({ failed: [], stopped: true });
    expect(send).toHaveBeenCalledTimes(1);
  });
});
