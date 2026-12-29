import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const currentJwt = vi.hoisted(() => vi.fn());
vi.mock('./auth', () => ({ currentJwt }));

import {
  addIdentification,
  fetchUnreadCounts,
  fetchUnreadUpdates,
  markObservationViewed,
  setIdentificationCurrent
} from './inat';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

const fetchMock = vi.fn();

beforeEach(() => {
  currentJwt.mockResolvedValue('jwt');
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe('signing requests', () => {
  it('fails without asking iNat when the sign-in is missing or expired', async () => {
    currentJwt.mockResolvedValue(undefined);
    await expect(fetchUnreadCounts()).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('fetchUnreadUpdates', () => {
  it('always asks iNat not to mark the updates as viewed', async () => {
    fetchMock.mockImplementation(async () => json([]));
    await fetchUnreadUpdates();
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
    fetchMock.mockImplementation(async (href: string) => {
      const params = new URL(href).searchParams;
      if (params.get('notification') === 'mention') return json([{ id: 3 }]);
      if (params.get('notifier_types') === 'Comment,Identification') return json([{ id: 1 }]);
      return json([{ id: 1 }, { id: 2 }]);
    });
    const { updates, atLimit } = await fetchUnreadUpdates();
    expect(updates.map(u => u.id).sort()).toEqual([1, 2, 3]);
    expect(atLimit).toBe(false);
  });

  it('says when there may be more than iNat returned', async () => {
    const full = Array.from({ length: 200 }, (_, id) => ({ id }));
    fetchMock.mockImplementation(async () => json(full));
    await expect(fetchUnreadUpdates()).resolves.toMatchObject({ atLimit: true });
  });

  it('treats a redirect to the login page as an expired login', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 0, type: 'opaqueredirect' });
    await expect(fetchUnreadUpdates()).rejects.toMatchObject({ status: 401 });
  });
});

describe('fetchUnreadCounts', () => {
  it('counts updates and messages separately', async () => {
    fetchMock.mockResolvedValue(json({ updates_count: 12, messages_count: 3 }));
    await expect(fetchUnreadCounts()).resolves.toEqual({ notifications: 12, messages: 3 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.inaturalist.org/v2/users/notification_counts');
    expect(init.headers.Authorization).toBe('jwt');
  });
});

describe('markObservationViewed', () => {
  it('sends one PUT for the observation', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await markObservationViewed(42);
    expect(fetchMock.mock.calls[0][0])
      .toBe('https://api.inaturalist.org/v1/observations/42/viewed_updates');
    expect(fetchMock.mock.calls[0][1].method).toBe('PUT');
  });
});

describe('changing identifications', () => {
  it('withdraws and restores without deleting', async () => {
    fetchMock.mockImplementation(async () => json({}));
    await setIdentificationCurrent(5, false);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.inaturalist.org/v1/identifications/5');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toEqual({ identification: { current: false } });
  });

  it('only sends disagreement when the question was answered', async () => {
    fetchMock.mockImplementation(async () => json({}));
    await addIdentification({ observationId: 1, taxonId: 2 });
    await addIdentification({ observationId: 1, taxonId: 2, disagreement: false });
    const bodies = fetchMock.mock.calls.map(c => JSON.parse(c[1].body).identification);
    expect(bodies).toEqual([
      { observation_id: 1, taxon_id: 2 },
      { observation_id: 1, taxon_id: 2, disagreement: false }
    ]);
  });
});
