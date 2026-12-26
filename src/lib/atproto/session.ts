import type { BrowserOAuthClient, OAuthSession } from '@atproto/oauth-client-browser';
import { fetchWithTimeout } from './fetchWithTimeout';
import { clientMetadata, loopbackClientId } from './metadata';
import { type Agent, SignInNeededError } from './savedSearchSpace';

// Bluesky's server can look up any handle, not just the ones it hosts. Browsers can't do that
// themselves because it takes a DNS request.
const HANDLE_RESOLVER = 'https://bsky.social';

const isLoopback = () => ['localhost', '127.0.0.1'].includes(location.hostname);

// Most people won't need this, so don't make them download it
const loadLibrary = () => import('@atproto/oauth-client-browser');

let client: BrowserOAuthClient | undefined;

async function getClient(): Promise<BrowserOAuthClient> {
  const { BrowserOAuthClient, atprotoLoopbackClientMetadata } = await loadLibrary();
  client ??= new BrowserOAuthClient({
    clientMetadata: isLoopback()
      ? atprotoLoopbackClientMetadata(loopbackClientId(location.origin))
      : clientMetadata,
    handleResolver: HANDLE_RESOLVER,
    fetch: fetchWithTimeout
  });
  return client;
}

/** Make sure that signing out will work, because it can't without the library */
export async function loadClient(): Promise<void> {
  await getClient();
}

/** Say when signing in again would help, as opposed to things like being offline */
async function explainExpiration<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    const { isExpectedSessionError } = await loadLibrary();
    if (!isExpectedSessionError(e)) throw e;
    throw new SignInNeededError('Sign in again to keep syncing', { cause: e });
  }
}

function agentFor(session: OAuthSession): Agent {
  return {
    did: session.did,
    fetchHandler: (path, init) => explainExpiration(() => session.fetchHandler(path, init))
  };
}

/** Send the user to their PDS to sign in. The account can be a handle or a DID. */
export async function startLogin(account: string): Promise<void> {
  if (location.hostname === 'localhost') {
    // They'd come back to a different origin, which wouldn't know about this sign-in
    throw new Error(`Atmosphere accounts need you to use http://127.0.0.1:${location.port} instead`);
  }
  const oauth = await getClient();
  const url = await oauth.authorize(account.trim().replace(/^@/, ''));
  location.assign(url);
}

/** Finish signing in with what the PDS put in the URL */
export async function finishLogin(): Promise<Agent> {
  const oauth = await getClient();
  const { session } = await oauth.initCallback();
  return agentFor(session);
}

export async function restoreAgent(did: string): Promise<Agent> {
  const oauth = await getClient();
  return agentFor(await explainExpiration(() => oauth.restore(did)));
}

/** This browser forgets the session even if this can't tell the PDS */
export async function signOut(did: string): Promise<void> {
  const oauth = await getClient();
  await oauth.revoke(did);
}
