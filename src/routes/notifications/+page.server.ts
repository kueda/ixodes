import { JWT_COOKIE, jwtUserId } from '$lib/server/inat';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ cookies }) => ({
  userId: jwtUserId(cookies.get(JWT_COOKIE))
});
