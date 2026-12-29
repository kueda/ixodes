import { currentJwt } from './auth';
import type { UnreadUpdates, UpdateAction } from '$lib/types/inaturalist';

const SITE_URL = 'https://www.inaturalist.org';
const API_URL = 'https://api.inaturalist.org/v1';
const API_V2_URL = 'https://api.inaturalist.org/v2';

export class InatError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Make a request as the signed in user */
async function request(
  url: string,
  { method = 'GET', body }: { method?: string; body?: object } = {}
): Promise<Response> {
  const jwt = await currentJwt();
  if (!jwt) throw new InatError(401, 'Not signed in');
  const response = await fetch(url, {
    method,
    headers: {
      Accept: 'application/json',
      Authorization: jwt,
      ...(body && { 'Content-Type': 'application/json' })
    },
    body: body && JSON.stringify(body),
    cache: 'no-store',
    // iNat redirects some unauthenticated requests to its login page, so don't follow redirects, and
    // treat them as a sign that the login is no longer good
    redirect: 'manual'
  });
  if (response.ok) return response;
  const status = response.type === 'opaqueredirect' ? 401 : response.status;
  throw new InatError(status, `iNaturalist responded with ${status}`);
}

/** Withdraw an identification, or restore one that was withdrawn */
export async function setIdentificationCurrent(
  identificationId: number,
  current: boolean
): Promise<void> {
  await request(`${API_URL}/identifications/${identificationId}`, {
    method: 'PUT',
    body: { identification: { current } }
  });
}

/** Add an identification. iNat withdraws the user's previous one. */
export async function addIdentification({ observationId, taxonId, disagreement }: {
  observationId: number;
  taxonId: number;
  disagreement?: boolean;
}): Promise<void> {
  await request(`${API_URL}/identifications`, {
    method: 'POST',
    body: { identification: { observation_id: observationId, taxon_id: taxonId, disagreement } }
  });
}

// iNat returns at most this many updates per request, with no way to page through the rest
const MAX_UPDATES = 200;

export async function fetchUnreadUpdates(): Promise<UnreadUpdates> {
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
    const response = await request(`${SITE_URL}/users/new_updates.json?${params}`);
    return response.json();
  }));
  const updates = [...new Map(responses.flat().map(u => [u.id, u])).values()];
  return { updates, atLimit: responses.some(r => r.length >= MAX_UPDATES) };
}

/**
 * How many notifications of any kind are unread, including ones that aren't about observations, and
 * how many messages are
 */
export async function fetchUnreadCounts(): Promise<{ notifications: number; messages: number }> {
  const response = await request(`${API_V2_URL}/users/notification_counts`);
  const { updates_count: notifications, messages_count: messages } = await response.json();
  return { notifications, messages };
}

export async function markObservationViewed(observationId: number): Promise<void> {
  await request(`${API_URL}/observations/${observationId}/viewed_updates`, { method: 'PUT' });
}
