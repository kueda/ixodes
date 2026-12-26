import { env } from '$env/dynamic/public';

// Signing in happens entirely in the browser, using OAuth with PKCE instead of a client secret.
// The iNat application must not be confidential, or iNat will insist on the secret.

const SITE_URL = 'https://www.inaturalist.org';
const STATE_KEY = 'ixodes.oauthState';
const VERIFIER_KEY = 'ixodes.oauthVerifier';

const JWT_KEY = 'ixodes.jwt';

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomToken(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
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

export async function getJwt({ code, verifier, redirectUrl }: {
  code: string;
  verifier: string;
  redirectUrl: string;
}, fetchFn: typeof fetch): Promise<string> {
  // This token never expires, so don't store it anywhere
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
  const { api_token: jwt } = await fetchJson(fetchFn, `${SITE_URL}/users/api_token`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` }
  });
  if (!jwt) throw new Error('iNaturalist did not return an API token');
  return jwt;
}

function callbackUrl(): string {
  return `${location.origin}/auth/callback`;
}

/** Send the user to iNat to sign in. Only call this in the browser. */
export async function startLogin(): Promise<void> {
  // iNat's own error for this doesn't say what's wrong
  if (!env.PUBLIC_INAT_CLIENT_ID) throw new Error('PUBLIC_INAT_CLIENT_ID is not set');
  const state = randomToken();
  const verifier = randomToken();
  // Not sessionStorage, because Firefox for Android can lose that on the way to iNat and back
  localStorage.setItem(STATE_KEY, state);
  localStorage.setItem(VERIFIER_KEY, verifier);
  const challenge = await codeChallenge(verifier);
  // Replace this page so that going back from iNat doesn't immediately return to iNat
  location.replace(authorizeUrl({ state, challenge, redirectUrl: callbackUrl() }));
}

/** Finish signing in with what iNat sent back. Only call this in the browser. */
export async function finishLogin(params: URLSearchParams): Promise<void> {
  const expectedState = localStorage.getItem(STATE_KEY);
  const verifier = localStorage.getItem(VERIFIER_KEY);
  localStorage.removeItem(STATE_KEY);
  localStorage.removeItem(VERIFIER_KEY);

  const code = params.get('code');
  if (params.get('error') === 'access_denied') throw new Error('Ixodes was not authorized');
  if (!code) throw new Error('iNaturalist did not return a code');
  if (!verifier || !expectedState) throw new Error('Ixodes lost track of this sign-in');
  if (params.get('state') !== expectedState) throw new Error('This sign-in was not started here');

  localStorage.setItem(
    JWT_KEY, await getJwt({ code, verifier, redirectUrl: callbackUrl() }, fetch)
  );
}

export function signOut(): void {
  localStorage.removeItem(JWT_KEY);
}

/** The user a JWT belongs to. This doesn't verify the token; iNat does that when we use it. */
function jwtUserId(jwt: string): number | undefined {
  try {
    const payload = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    // Browsers can't always tell when iNat rejects a token, so check whether it expired here
    if (payload.exp * 1000 <= Date.now()) return undefined;
    return Number(payload.user_id) || undefined;
  } catch {
    return undefined;
  }
}

/** The signed in user's JWT, unless it has expired */
export function storedJwt(): string | undefined {
  const jwt = localStorage.getItem(JWT_KEY);
  return jwt && jwtUserId(jwt) ? jwt : undefined;
}

export function currentUserId(): number | undefined {
  return jwtUserId(localStorage.getItem(JWT_KEY) ?? '');
}
