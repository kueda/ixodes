import { redirect } from '@sveltejs/kit';
import { authorizeUrl, STATE_COOKIE } from '$lib/server/inat';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ cookies }) => {
  const state = crypto.randomUUID();
  cookies.set(STATE_COOKIE, state, { path: '/auth', maxAge: 60 * 10 });
  redirect(302, authorizeUrl(state));
};
