import { env } from '$env/dynamic/public';
import { base64Url, sha256 } from './utils/sha256';

// Signing in happens entirely in the browser, using OAuth with PKCE instead of a client secret.
// The iNat application must not be confidential, or iNat will insist on the secret.

const SITE_URL = 'https://www.inaturalist.org';
const STATE_KEY = 'ixodes.oauthState';
const VERIFIER_KEY = 'ixodes.oauthVerifier';

// iNat's JWTs last about a day
const JWT_KEY = 'ixodes.jwt';
// Whether to keep the access token when the user comes back from iNat
const KEEP_KEY = 'ixodes.keepSignedIn';
// Only stored for people who ask to stay signed in, because it works until it's revoked
const ACCESS_TOKEN_KEY = 'ixodes.accessToken';
// Renew JWTs a little early so they don't expire on the way to iNat
const RENEWAL_MARGIN_MS = 5 * 60_000;

export function randomToken(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export function codeChallenge(verifier: string): Promise<string> {
  return sha256(verifier);
}

export function authorizeUrl({ state, challenge, redirectUrl }: {
  state: string;
  challenge: string;
  redirectUrl: string;
}): string {
  const params = new URLSearchParams({
    client_id: env.PUBLIC_INAT_CLIENT_ID ?? '',
    redirect_uri: redirectUrl,
    response_type: 'code',
    scope: 'write',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256'
  });
  return `${SITE_URL}/oauth/authorize?${params}`;
}

async function fetchJson(fetchFn: typeof fetch, url: string, init: RequestInit) {
  const response = await fetchFn(url, init);
  if (!response.ok) throw new Error(`iNaturalist responded with ${response.status}`);
  return response.json();
}

export async function getAccessToken({ code, verifier, redirectUrl }: {
  code: string;
  verifier: string;
  redirectUrl: string;
}, fetchFn: typeof fetch): Promise<string> {
  const { access_token: accessToken } = await fetchJson(fetchFn, `${SITE_URL}/oauth/token`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: new URLSearchParams({
      client_id: env.PUBLIC_INAT_CLIENT_ID ?? '',
      code,
      code_verifier: verifier,
      redirect_uri: redirectUrl,
      grant_type: 'authorization_code'
    })
  });
  if (!accessToken) throw new Error('iNaturalist did not return an access token');
  return accessToken;
}

/** Get a new JWT, or undefined if iNat no longer accepts the access token */
export async function getJwt(
  accessToken: string,
  fetchFn: typeof fetch
): Promise<string | undefined> {
  const response = await fetchFn(`${SITE_URL}/users/api_token`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
    // iNat might send unauthenticated requests to its login page
    redirect: 'manual'
  });
  if (response.status === 401 || response.type === 'opaqueredirect') return undefined;
  if (!response.ok) throw new Error(`iNaturalist responded with ${response.status}`);
  const { api_token: jwt } = await response.json();
  if (!jwt) throw new Error('iNaturalist did not return an API token');
  return jwt;
}

function callbackUrl(): string {
  return `${location.origin}/auth/callback`;
}

/** Send the user to iNat to sign in. Only call this in the browser. */
export async function startLogin(
  { keepSignedIn = false }: { keepSignedIn?: boolean } = {}
): Promise<void> {
  // iNat's own error for this doesn't say what's wrong
  if (!env.PUBLIC_INAT_CLIENT_ID) throw new Error('PUBLIC_INAT_CLIENT_ID is not set');
  const state = randomToken();
  const verifier = randomToken();
  // Not sessionStorage, because Firefox for Android can lose that on the way to iNat and back
  localStorage.setItem(STATE_KEY, state);
  localStorage.setItem(VERIFIER_KEY, verifier);
  if (keepSignedIn) localStorage.setItem(KEEP_KEY, 'true');
  else localStorage.removeItem(KEEP_KEY);
  const challenge = await codeChallenge(verifier);
  location.assign(authorizeUrl({ state, challenge, redirectUrl: callbackUrl() }));
}

/** Finish signing in with what iNat sent back. Only call this in the browser. */
export async function finishLogin(params: URLSearchParams): Promise<void> {
  const expectedState = localStorage.getItem(STATE_KEY);
  const verifier = localStorage.getItem(VERIFIER_KEY);
  localStorage.removeItem(STATE_KEY);
  localStorage.removeItem(VERIFIER_KEY);
  const keepSignedIn = localStorage.getItem(KEEP_KEY) === 'true';
  localStorage.removeItem(KEEP_KEY);

  const code = params.get('code');
  if (params.get('error') === 'access_denied') throw new Error('Ixodes was not authorized');
  if (!code) throw new Error('iNaturalist did not return a code');
  if (!verifier || !expectedState) throw new Error('Ixodes lost track of this sign-in');
  if (params.get('state') !== expectedState) throw new Error('This sign-in was not started here');

  const accessToken = await getAccessToken({ code, verifier, redirectUrl: callbackUrl() }, fetch);
  const jwt = await getJwt(accessToken, fetch);
  if (!jwt) throw new Error('iNaturalist did not accept this sign-in');
  localStorage.setItem(JWT_KEY, jwt);
  if (keepSignedIn) localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  else localStorage.removeItem(ACCESS_TOKEN_KEY);
}

function forgetTokens(): void {
  localStorage.removeItem(JWT_KEY);
  localStorage.removeItem(ACCESS_TOKEN_KEY);
}

export function signOut(): void {
  const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);
  // This browser forgets the tokens even if this can't tell iNat
  forgetTokens();
  if (!accessToken) return;
  fetch(`${SITE_URL}/oauth/revoke`, {
    method: 'POST',
    body: new URLSearchParams({ client_id: env.PUBLIC_INAT_CLIENT_ID ?? '', token: accessToken }),
    keepalive: true
  }).then(response => {
    if (!response.ok) throw new Error(`iNaturalist responded with ${response.status}`);
  }).catch(e => console.error('Error revoking the iNaturalist access token:', e));
}

/** What a JWT says. This doesn't verify the token; iNat does that when we use it. */
function parseJwt(jwt: string | null): { userId?: number; expiresAt: number } | undefined {
  if (!jwt) return undefined;
  try {
    const payload = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return {
      userId: Number(payload.user_id) || undefined,
      expiresAt: payload.exp === undefined ? Infinity : payload.exp * 1000
    };
  } catch {
    return undefined;
  }
}

/** The stored JWT, if it will still be good after a while */
function storedJwt(marginMs = 0): string | undefined {
  const jwt = localStorage.getItem(JWT_KEY);
  const parsed = parseJwt(jwt);
  // Browsers can't always tell when iNat rejects a token, so check whether it expired here
  if (!jwt || !parsed?.userId || parsed.expiresAt <= Date.now() + marginMs) return undefined;
  return jwt;
}

async function renewJwt(accessToken: string): Promise<string | undefined> {
  let jwt: string | undefined;
  try {
    jwt = await getJwt(accessToken, fetch);
  } catch (e) {
    const current = storedJwt();
    if (current) return current;
    // This could be a bad connection, so stay signed in. But browsers can also hide the reason iNat
    // refused, so say what to do if it's not temporary.
    throw new Error(
      "Couldn't renew your sign-in. If this keeps happening, sign out and sign in again.",
      { cause: e }
    );
  }
  // The user may have signed out or signed in again in the meantime, maybe in another tab
  if (localStorage.getItem(ACCESS_TOKEN_KEY) !== accessToken) return storedJwt();
  if (jwt) localStorage.setItem(JWT_KEY, jwt);
  else forgetTokens();
  return jwt;
}

let renewal: Promise<string | undefined> | undefined;

/**
 * A JWT to make requests with, or undefined if the user needs to sign in. This gets a new one when
 * necessary if the user asked to stay signed in.
 */
export async function currentJwt(): Promise<string | undefined> {
  const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);
  if (!accessToken) return storedJwt();
  const jwt = storedJwt(RENEWAL_MARGIN_MS);
  if (jwt) return jwt;
  // Pages make several requests at once, and they only need one JWT
  renewal ??= renewJwt(accessToken).finally(() => { renewal = undefined; });
  return renewal;
}

export function currentUserId(): number | undefined {
  // It doesn't matter if the JWT expired when we can get another
  const renewable = localStorage.getItem(ACCESS_TOKEN_KEY) !== null;
  const jwt = renewable ? localStorage.getItem(JWT_KEY) : storedJwt();
  return parseJwt(jwt ?? null)?.userId;
}
