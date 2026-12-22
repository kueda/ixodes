import { error } from '@sveltejs/kit';
import { addIdentification, InatError, JWT_COOKIE } from '$lib/server/inat';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, fetch, request }) => {
  const jwt = cookies.get(JWT_COOKIE);
  if (!jwt) error(401, 'Not logged in');
  const { observationId, taxonId, disagreement } = await request.json();
  if (!Number.isInteger(observationId) || !Number.isInteger(taxonId)) error(400, 'Invalid ID');
  if (disagreement !== undefined && typeof disagreement !== 'boolean') {
    error(400, 'Invalid disagreement');
  }
  try {
    await addIdentification(jwt, { observationId, taxonId, disagreement }, fetch);
  } catch (e) {
    if (e instanceof InatError) error(e.status, e.message);
    throw e;
  }
  return new Response(null, { status: 204 });
};
