import { JWT_COOKIE, jwtUserId } from '$lib/server/inat';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ cookies }) => ({
  userId: jwtUserId(cookies.get(JWT_COOKIE))
});
