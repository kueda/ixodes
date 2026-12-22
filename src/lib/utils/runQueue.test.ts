import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runQueue } from './runQueue';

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
});
