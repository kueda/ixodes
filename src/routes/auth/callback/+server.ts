import { redirect } from '@sveltejs/kit';
import { getJwt, JWT_COOKIE, JWT_MAX_AGE, STATE_COOKIE } from '$lib/server/inat';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies, fetch }) => {
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expectedState = cookies.get(STATE_COOKIE);
  cookies.delete(STATE_COOKIE, { path: '/auth' });

  if (!code || !state || state !== expectedState) {
    redirect(302, '/notifications?login=failed');
  }

  let jwt: string;
  try {
    jwt = await getJwt(code, fetch);
  } catch (e) {
    console.error('iNaturalist login failed:', e);
    redirect(302, '/notifications?login=failed');
  }
  cookies.set(JWT_COOKIE, jwt, { path: '/', maxAge: JWT_MAX_AGE });
  redirect(302, '/notifications');
};
