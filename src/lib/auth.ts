import { env } from '$env/dynamic/public';

// Signing in happens entirely in the browser, using OAuth with PKCE instead of a client secret.
// The iNat application must not be confidential, or iNat will insist on the secret.

const SITE_URL = 'https://www.inaturalist.org';
const STATE_KEY = 'ixodes.oauthState';
const VERIFIER_KEY = 'ixodes.oauthVerifier';

// The server reads this too
const JWT_COOKIE = 'inat_jwt';
// iNat's JWTs expire after 24 hours
const JWT_MAX_AGE = 60 * 60 * 24;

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
  sessionStorage.setItem(STATE_KEY, state);
  sessionStorage.setItem(VERIFIER_KEY, verifier);
  const challenge = await codeChallenge(verifier);
  // Replace this page so that going back from iNat doesn't immediately return to iNat
  location.replace(authorizeUrl({ state, challenge, redirectUrl: callbackUrl() }));
}

/** Finish signing in with what iNat sent back. Only call this in the browser. */
export async function finishLogin(params: URLSearchParams): Promise<void> {
  const expectedState = sessionStorage.getItem(STATE_KEY);
  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);

  const code = params.get('code');
  if (!code) throw new Error(params.get('error') ?? 'iNaturalist did not return a code');
  if (!verifier || !expectedState || params.get('state') !== expectedState) {
    throw new Error('This sign-in was not started here');
  }

  const jwt = await getJwt({ code, verifier, redirectUrl: callbackUrl() }, fetch);
  const secure = location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${JWT_COOKIE}=${jwt}; path=/; max-age=${JWT_MAX_AGE}; samesite=lax${secure}`;
}
