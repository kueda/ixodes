import { describe, expect, it, vi } from 'vitest';

vi.mock('$env/dynamic/private', () => ({
  env: {
    INAT_CLIENT_ID: 'client',
    INAT_CLIENT_SECRET: 'secret',
    INAT_REDIRECT_URL: 'http://localhost:5173/auth/callback'
  }
}));

import {
  addIdentification,
  authorizeUrl,
  fetchNotificationCount,
  fetchUnreadUpdates,
  getJwt,
  jwtUserId,
  markObservationViewed,
  setIdentificationCurrent
} from './inat';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

describe('authorizeUrl', () => {
  it('requests write scope and never exposes the secret', () => {
    const url = new URL(authorizeUrl('abc'));
    expect(url.origin + url.pathname).toBe('https://www.inaturalist.org/oauth/authorize');
    expect(url.searchParams.get('scope')).toBe('write');
    expect(url.searchParams.get('state')).toBe('abc');
    expect(url.href).not.toContain('secret');
  });
});

describe('getJwt', () => {
  it('swaps the code for an access token, then a JWT', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ access_token: 'oauth' }))
      .mockResolvedValueOnce(json({ api_token: 'jwt' }));
    await expect(getJwt('code', fetchMock)).resolves.toBe('jwt');
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer oauth');
  });

  it('fails when iNat rejects the code', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({}, 401));
    await expect(getJwt('code', fetchMock)).rejects.toMatchObject({ status: 401 });
  });
});

describe('fetchUnreadUpdates', () => {
  it('always asks iNat not to mark the updates as viewed', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => json([]));
    await fetchUnreadUpdates('jwt', fetchMock);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const [href, init] of fetchMock.mock.calls) {
      const url = new URL(href);
      expect(url.pathname).toBe('/users/new_updates.json');
      expect(url.searchParams.get('skip_view')).toBe('true');
      expect(url.searchParams.get('resource_type')).toBe('Observation');
      expect(init.headers.Authorization).toBe('jwt');
    }
  });

  it('asks for conversations and mentions separately so faves cannot crowd them out', async () => {
    const fetchMock = vi.fn().mockImplementation(async (href: string) => {
      const params = new URL(href).searchParams;
      if (params.get('notification') === 'mention') return json([{ id: 3 }]);
      if (params.get('notifier_types') === 'Comment,Identification') return json([{ id: 1 }]);
      return json([{ id: 1 }, { id: 2 }]);
    });
    const { updates, atLimit } = await fetchUnreadUpdates('jwt', fetchMock);
    expect(updates.map(u => u.id).sort()).toEqual([1, 2, 3]);
    expect(atLimit).toBe(false);
  });

  it('says when there may be more than iNat returned', async () => {
    const full = Array.from({ length: 200 }, (_, id) => ({ id }));
    const fetchMock = vi.fn().mockImplementation(async () => json(full));
    await expect(fetchUnreadUpdates('jwt', fetchMock)).resolves.toMatchObject({ atLimit: true });
  });

  it('treats a redirect to the login page as an expired login', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 302 }));
    await expect(fetchUnreadUpdates('jwt', fetchMock)).rejects.toMatchObject({ status: 401 });
  });
});

describe('fetchNotificationCount', () => {
  it('counts updates but not messages', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ updates_count: 12, messages_count: 3 }));
    await expect(fetchNotificationCount('jwt', fetchMock)).resolves.toBe(12);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.inaturalist.org/v2/users/notification_counts');
    expect(init.headers.Authorization).toBe('jwt');
  });
});

describe('markObservationViewed', () => {
  it('sends one PUT for the observation', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    await markObservationViewed('jwt', 42, fetchMock);
    expect(fetchMock.mock.calls[0][0])
      .toBe('https://api.inaturalist.org/v1/observations/42/viewed_updates');
    expect(fetchMock.mock.calls[0][1].method).toBe('PUT');
  });
});

describe('jwtUserId', () => {
  it('reads the user ID from the token', () => {
    expect(jwtUserId(`x.${btoa('{"user_id":7}')}.y`)).toBe(7);
  });

  it('returns nothing for a missing or malformed token', () => {
    expect(jwtUserId(undefined)).toBeUndefined();
    expect(jwtUserId('junk')).toBeUndefined();
  });
});

describe('changing identifications', () => {
  it('withdraws and restores without deleting', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => json({}));
    await setIdentificationCurrent('jwt', 5, false, fetchMock);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.inaturalist.org/v1/identifications/5');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toEqual({ identification: { current: false } });
  });

  it('only sends disagreement when the question was answered', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => json({}));
    await addIdentification('jwt', { observationId: 1, taxonId: 2 }, fetchMock);
    await addIdentification(
      'jwt', { observationId: 1, taxonId: 2, disagreement: false }, fetchMock
    );
    const bodies = fetchMock.mock.calls.map(c => JSON.parse(c[1].body).identification);
    expect(bodies).toEqual([
      { observation_id: 1, taxon_id: 2 },
      { observation_id: 1, taxon_id: 2, disagreement: false }
    ]);
  });
});
