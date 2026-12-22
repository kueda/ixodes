import { error } from '@sveltejs/kit';
import { InatError, JWT_COOKIE, setIdentificationCurrent } from '$lib/server/inat';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ cookies, fetch, params, request }) => {
  const jwt = cookies.get(JWT_COOKIE);
  if (!jwt) error(401, 'Not logged in');
  const { current } = await request.json();
  if (!/^\d+$/.test(params.id) || typeof current !== 'boolean') error(400, 'Invalid request');
  try {
    await setIdentificationCurrent(jwt, Number(params.id), current, fetch);
  } catch (e) {
    if (e instanceof InatError) error(e.status, e.message);
    throw e;
  }
  return new Response(null, { status: 204 });
};
