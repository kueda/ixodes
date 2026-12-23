import { afterEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ PUBLIC_INAT_CLIENT_ID: 'client' }));
vi.mock('$env/dynamic/public', () => ({ env }));

import {
  authorizeUrl,
  codeChallenge,
  currentUserId,
  getJwt,
  randomToken,
  startLogin,
  storedJwt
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

describe('getJwt', () => {
  const grant = { code: 'code', verifier: 'verifier', redirectUrl: REDIRECT_URL };

  it('swaps the code and verifier for an access token, then a JWT', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ access_token: 'oauth' }))
      .mockResolvedValueOnce(json({ api_token: 'jwt' }));
    await expect(getJwt(grant, fetchMock)).resolves.toBe('jwt');
    expect(Object.fromEntries(fetchMock.mock.calls[0][1].body)).toEqual({
      client_id: 'client',
      code: 'code',
      code_verifier: 'verifier',
      redirect_uri: REDIRECT_URL,
      grant_type: 'authorization_code'
    });
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer oauth');
  });

  it('fails when iNat rejects the code', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({}, 401));
    await expect(getJwt(grant, fetchMock)).rejects.toThrow('401');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails when iNat returns no JWT', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ access_token: 'oauth' }))
      .mockResolvedValueOnce(json({}));
    await expect(getJwt(grant, fetchMock)).rejects.toThrow('API token');
  });
});

describe('startLogin', () => {
  it('fails without going to iNat when there is no client ID', async () => {
    const replace = vi.fn();
    vi.stubGlobal('location', { origin: 'http://localhost:5173', replace });
    vi.stubGlobal('sessionStorage', { setItem: vi.fn() });
    env.PUBLIC_INAT_CLIENT_ID = '';
    try {
      await expect(startLogin()).rejects.toThrow('PUBLIC_INAT_CLIENT_ID');
      expect(replace).not.toHaveBeenCalled();
    } finally {
      env.PUBLIC_INAT_CLIENT_ID = 'client';
      vi.unstubAllGlobals();
    }
  });
});

describe('the stored JWT', () => {
  const token = (payload: object) => `x.${btoa(JSON.stringify(payload))}.y`;
  const store = (jwt: string | null) => {
    vi.stubGlobal('localStorage', { getItem: () => jwt });
  };
  const now = Date.now() / 1000;

  afterEach(() => { vi.unstubAllGlobals(); });

  it('says who is signed in until it expires', () => {
    const jwt = token({ user_id: 7, exp: now + 60 });
    store(jwt);
    expect(currentUserId()).toBe(7);
    expect(storedJwt()).toBe(jwt);
  });

  it.each([
    ['expired', token({ user_id: 7, exp: now - 60 })],
    ['missing', null],
    ['malformed', 'junk']
  ])('is ignored when %s', (_, jwt) => {
    store(jwt);
    expect(currentUserId()).toBeUndefined();
    expect(storedJwt()).toBeUndefined();
  });
});
