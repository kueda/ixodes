import { currentUserId } from '$lib/auth';
import type { LayoutLoad } from './$types';

// This is a static site, and only the browser knows who's signed in
export const prerender = true;
export const ssr = false;

export const load: LayoutLoad = () => ({ userId: currentUserId() });
