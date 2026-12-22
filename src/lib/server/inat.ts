import { env } from '$env/dynamic/private';
import type { UnreadUpdates, UpdateAction } from '$lib/types/inaturalist';

const SITE_URL = 'https://www.inaturalist.org';
const API_URL = 'https://api.inaturalist.org/v1';
const API_V2_URL = 'https://api.inaturalist.org/v2';

export const JWT_COOKIE = 'inat_jwt';
export const STATE_COOKIE = 'inat_oauth_state';
// iNat's JWTs expire after 24 hours
export const JWT_MAX_AGE = 60 * 60 * 24;

export class InatError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// iNat redirects some unauthenticated requests to its login page, so don't follow redirects, and
// treat them as a sign that the login is no longer good
async function request(fetchFn: typeof fetch, url: string, init: RequestInit): Promise<Response> {
  const response = await fetchFn(url, { ...init, redirect: 'manual' });
  if (response.ok) return response;
  const status = response.status >= 300 && response.status < 400 ? 401 : response.status;
  throw new InatError(status, `iNaturalist responded with ${response.status}`);
}

function redirectUrl(): string {
  return env.INAT_REDIRECT_URL ?? '';
}

export function authorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: env.INAT_CLIENT_ID ?? '',
    redirect_uri: redirectUrl(),
    response_type: 'code',
    scope: 'write',
    state
  });
  return `${SITE_URL}/oauth/authorize?${params}`;
}

export async function getJwt(code: string, fetchFn: typeof fetch): Promise<string> {
  const tokenResponse = await request(fetchFn, `${SITE_URL}/oauth/token`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: new URLSearchParams({
      client_id: env.INAT_CLIENT_ID ?? '',
      client_secret: env.INAT_CLIENT_SECRET ?? '',
      code,
      redirect_uri: redirectUrl(),
      grant_type: 'authorization_code'
    })
  });
  const { access_token: accessToken } = await tokenResponse.json();
  const jwtResponse = await request(fetchFn, `${SITE_URL}/users/api_token`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` }
  });
  const { api_token: jwt } = await jwtResponse.json();
  if (!jwt) throw new InatError(502, 'iNaturalist did not return an API token');
  return jwt;
}

/** Withdraw an identification, or restore one that was withdrawn */
export async function setIdentificationCurrent(
  jwt: string,
  identificationId: number,
  current: boolean,
  fetchFn: typeof fetch
): Promise<void> {
  await request(fetchFn, `${API_URL}/identifications/${identificationId}`, {
    method: 'PUT',
    headers: {
      Accept: 'application/json', Authorization: jwt, 'Content-Type': 'application/json'
    },
    body: JSON.stringify({ identification: { current } })
  });
}

/** Add an identification. iNat withdraws the user's previous one. */
export async function addIdentification(
  jwt: string,
  { observationId, taxonId, disagreement }: {
    observationId: number;
    taxonId: number;
    disagreement?: boolean;
  },
  fetchFn: typeof fetch
): Promise<void> {
  await request(fetchFn, `${API_URL}/identifications`, {
    method: 'POST',
    headers: {
      Accept: 'application/json', Authorization: jwt, 'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      identification: { observation_id: observationId, taxon_id: taxonId, disagreement }
    })
  });
}

/** The user a JWT belongs to. This doesn't verify the token; iNat does that when we use it. */
export function jwtUserId(jwt: string | undefined): number | undefined {
  try {
    const payload = (jwt ?? '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return Number(JSON.parse(atob(payload)).user_id) || undefined;
  } catch {
    return undefined;
  }
}

// iNat returns at most this many updates per request, with no way to page through the rest
const MAX_UPDATES = 200;

export async function fetchUnreadUpdates(
  jwt: string,
  fetchFn: typeof fetch
): Promise<UnreadUpdates> {
  // Conversations and mentions get their own requests so that lots of faves can't crowd them out
  const requests: Record<string, string>[] = [
    { notification: 'activity', notifier_types: 'Comment,Identification' },
    { notification: 'mention' },
    { notification: 'activity' }
  ];
  const responses = await Promise.all(requests.map(async (filters): Promise<UpdateAction[]> => {
    // Without skip_view iNat marks everything it returns as viewed
    const params = new URLSearchParams({
      ...filters, resource_type: 'Observation', skip_view: 'true'
    });
    const response = await request(fetchFn, `${SITE_URL}/users/new_updates.json?${params}`, {
      headers: { Accept: 'application/json', Authorization: jwt }
    });
    return response.json();
  }));
  const updates = [...new Map(responses.flat().map(u => [u.id, u])).values()];
  return { updates, atLimit: responses.some(r => r.length >= MAX_UPDATES) };
}

/** How many notifications of any kind are unread, including ones that aren't about observations */
export async function fetchNotificationCount(jwt: string, fetchFn: typeof fetch): Promise<number> {
  const response = await request(fetchFn, `${API_V2_URL}/users/notification_counts`, {
    headers: { Accept: 'application/json', Authorization: jwt }
  });
  const { updates_count: count } = await response.json();
  return count;
}

export async function markObservationViewed(
  jwt: string,
  observationId: number,
  fetchFn: typeof fetch
): Promise<void> {
  await request(fetchFn, `${API_URL}/observations/${observationId}/viewed_updates`, {
    method: 'PUT',
    headers: { Accept: 'application/json', Authorization: jwt }
  });
}
