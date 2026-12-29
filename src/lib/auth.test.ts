import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ PUBLIC_INAT_CLIENT_ID: 'client' }));
vi.mock('$env/dynamic/public', () => ({ env }));

import {
  authorizeUrl,
  codeChallenge,
  currentJwt,
  currentUserId,
  getAccessToken,
  getJwt,
  randomToken,
  signOut,
  startLogin
} from './auth';

const REDIRECT_URL = 'http://localhost:5173/auth/callback';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

describe('randomToken', () => {
  it('makes a different valid PKCE verifier every time', () => {
    const token = randomToken();
    expect(token).toMatch(/^[\w-]{43}$/);
    expect(randomToken()).not.toBe(token);
  });
});

describe('codeChallenge', () => {
  it('matches the example in RFC 7636', async () => {
    await expect(codeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'))
      .resolves.toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });
});

describe('authorizeUrl', () => {
  it('asks for write access with a PKCE challenge', () => {
    const url = new URL(authorizeUrl({
      state: 'abc', challenge: 'xyz', redirectUrl: REDIRECT_URL
    }));
    expect(url.origin + url.pathname).toBe('https://www.inaturalist.org/oauth/authorize');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client',
      redirect_uri: REDIRECT_URL,
      response_type: 'code',
      scope: 'write',
      state: 'abc',
      code_challenge: 'xyz',
      code_challenge_method: 'S256'
    });
  });
});

describe('getAccessToken', () => {
  const grant = { code: 'code', verifier: 'verifier', redirectUrl: REDIRECT_URL };

  it('swaps the code and verifier for an access token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ access_token: 'oauth' }));
    await expect(getAccessToken(grant, fetchMock)).resolves.toBe('oauth');
    expect(Object.fromEntries(fetchMock.mock.calls[0][1].body)).toEqual({
      client_id: 'client',
      code: 'code',
      code_verifier: 'verifier',
      redirect_uri: REDIRECT_URL,
      grant_type: 'authorization_code'
    });
  });

  it('fails when iNat rejects the code', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({}, 401));
    await expect(getAccessToken(grant, fetchMock)).rejects.toThrow('401');
  });

  it('fails when iNat returns no access token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({}));
    await expect(getAccessToken(grant, fetchMock)).rejects.toThrow('access token');
  });
});

describe('getJwt', () => {
  it('swaps the access token for a JWT', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ api_token: 'jwt' }));
    await expect(getJwt('oauth', fetchMock)).resolves.toBe('jwt');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer oauth');
  });

  it.each([
    ['a 401', { status: 401 }],
    ['a redirect to the login page', { status: 0, type: 'opaqueredirect' }]
  ])('returns nothing when iNat rejects the access token with %s', async (_, response) => {
    await expect(getJwt('oauth', vi.fn().mockResolvedValue(response))).resolves.toBeUndefined();
  });

  it.each([
    ['iNat has a problem', json({}, 503), '503'],
    ['iNat returns no JWT', json({}), 'API token']
  ])('fails when %s', async (_, response, message) => {
    await expect(getJwt('oauth', vi.fn().mockResolvedValue(response))).rejects.toThrow(message);
  });
});

describe('startLogin', () => {
  it('fails without going to iNat when there is no client ID', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { origin: 'http://localhost:5173', assign });
    vi.stubGlobal('localStorage', { setItem: vi.fn() });
    env.PUBLIC_INAT_CLIENT_ID = '';
    try {
      await expect(startLogin()).rejects.toThrow('PUBLIC_INAT_CLIENT_ID');
      expect(assign).not.toHaveBeenCalled();
    } finally {
      env.PUBLIC_INAT_CLIENT_ID = 'client';
      vi.unstubAllGlobals();
    }
  });
});

describe('the stored tokens', () => {
  const token = (payload: object) => `x.${btoa(JSON.stringify(payload))}.y`;
  const now = Date.now() / 1000;
  const expired = token({ user_id: 7, exp: now - 60 });
  const fresh = token({ user_id: 7, exp: now + 86_400 });
  const fetchMock = vi.fn();
  let stored: Map<string, string>;

  function store({ jwt, accessToken }: { jwt?: string; accessToken?: string }) {
    if (jwt) stored.set('ixodes.jwt', jwt);
    if (accessToken) stored.set('ixodes.accessToken', accessToken);
  }

  beforeEach(() => {
    stored = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key)
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it('say who is signed in until the JWT expires', async () => {
    const jwt = token({ user_id: 7, exp: now + 60 });
    store({ jwt });
    expect(currentUserId()).toBe(7);
    await expect(currentJwt()).resolves.toBe(jwt);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['expired', expired],
    ['missing', undefined],
    ['malformed', 'junk']
  ])('are ignored when the JWT is %s', async (_, jwt) => {
    store({ jwt });
    expect(currentUserId()).toBeUndefined();
    await expect(currentJwt()).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('renew an expired JWT once for simultaneous requests', async () => {
    store({ jwt: expired, accessToken: 'oauth' });
    fetchMock.mockImplementation(async () => json({ api_token: fresh }));
    expect(currentUserId()).toBe(7);
    await expect(Promise.all([currentJwt(), currentJwt()])).resolves.toEqual([fresh, fresh]);
    // Now it doesn't need renewing
    await expect(currentJwt()).resolves.toBe(fresh);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sign out when iNat rejects the access token', async () => {
    store({ jwt: expired, accessToken: 'oauth' });
    fetchMock.mockResolvedValue(json({}, 401));
    await expect(currentJwt()).resolves.toBeUndefined();
    expect(currentUserId()).toBeUndefined();
    expect(stored.size).toBe(0);
  });

  it('stay signed in when iNat is unreachable, and try again later', async () => {
    store({ jwt: expired, accessToken: 'oauth' });
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(currentJwt()).rejects.toThrow("Couldn't renew your sign-in");
    expect(currentUserId()).toBe(7);
    fetchMock.mockResolvedValueOnce(json({ api_token: fresh }));
    await expect(currentJwt()).resolves.toBe(fresh);
  });

  it('use a JWT that is about to expire when it cannot be renewed', async () => {
    const jwt = token({ user_id: 7, exp: now + 60 });
    store({ jwt, accessToken: 'oauth' });
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(currentJwt()).resolves.toBe(jwt);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('do not come back after signing out during a renewal', async () => {
    store({ jwt: expired, accessToken: 'oauth' });
    let respond!: (response: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise(resolve => { respond = resolve; }));
    const renewed = currentJwt();
    fetchMock.mockResolvedValueOnce(json({}));
    signOut();
    respond(json({ api_token: fresh }));
    await expect(renewed).resolves.toBeUndefined();
    expect(stored.size).toBe(0);
  });

  it('are revoked when signing out', () => {
    store({ jwt: fresh, accessToken: 'oauth' });
    fetchMock.mockResolvedValue(json({}));
    signOut();
    expect(stored.size).toBe(0);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://www.inaturalist.org/oauth/revoke');
    expect(Object.fromEntries(init.body)).toEqual({ client_id: 'client', token: 'oauth' });
  });

  it('are forgotten even if iNat refuses to revoke them', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    store({ jwt: fresh, accessToken: 'oauth' });
    fetchMock.mockResolvedValue(json({}, 403));
    signOut();
    expect(stored.size).toBe(0);
    await vi.waitFor(() => expect(consoleError).toHaveBeenCalled());
    consoleError.mockRestore();
  });

  it('have nothing to revoke when the user did not stay signed in', () => {
    store({ jwt: fresh });
    signOut();
    expect(stored.size).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
