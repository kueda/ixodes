import { json } from '@sveltejs/kit';
import { clientMetadata } from '$lib/atproto/metadata';
import type { RequestHandler } from './$types';

// PDSes read this to find out about Ixodes when someone signs in with atproto
export const prerender = true;

export const GET: RequestHandler = () => json(clientMetadata);
