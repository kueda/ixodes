const TIMEOUT_MS = 15_000;

/**
 * The OAuth library doesn't limit how long it waits for a session to be refreshed, and it deletes
 * the session if that fails with a TypeError, which is what fetch throws when the connection drops.
 */
export const fetchWithTimeout: typeof fetch = async (input, init) => {
  const signals = [
    AbortSignal.timeout(TIMEOUT_MS),
    init?.signal,
    input instanceof Request ? input.signal : undefined
  ].filter(signal => signal != null);
  try {
    return await fetch(input, { ...init, signal: AbortSignal.any(signals) });
  } catch (e) {
    const { host } = new URL(input instanceof Request ? input.url : input);
    throw new Error(`Couldn't reach ${host}`, { cause: e });
  }
};
