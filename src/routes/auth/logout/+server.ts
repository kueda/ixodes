import { redirect } from '@sveltejs/kit';
import { JWT_COOKIE } from '$lib/server/inat';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ cookies }) => {
  cookies.delete(JWT_COOKIE, { path: '/' });
  redirect(303, '/notifications');
};
