import { error } from '@sveltejs/kit';
import { InatError, JWT_COOKIE, markObservationViewed } from '$lib/server/inat';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ cookies, fetch, params }) => {
  const jwt = cookies.get(JWT_COOKIE);
  if (!jwt) error(401, 'Not logged in');
  if (!/^\d+$/.test(params.id)) error(400, 'Invalid observation ID');
  try {
    await markObservationViewed(jwt, Number(params.id), fetch);
  } catch (e) {
    if (e instanceof InatError) error(e.status, e.message);
    throw e;
  }
  return new Response(null, { status: 204 });
};
