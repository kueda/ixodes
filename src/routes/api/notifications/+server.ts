import { error, json } from '@sveltejs/kit';
import { fetchUnreadUpdates, InatError, JWT_COOKIE } from '$lib/server/inat';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies, fetch }) => {
  const jwt = cookies.get(JWT_COOKIE);
  if (!jwt) error(401, 'Not logged in');
  try {
    const unread = await fetchUnreadUpdates(jwt, fetch);
    return json(unread, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof InatError) error(e.status, e.message);
    throw e;
  }
};
