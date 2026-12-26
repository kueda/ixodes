import { sha256 } from '$lib/utils/sha256';
import type { SavedSearch } from '$lib/savedSearches.svelte';
import { COLLECTION, SPACE_TYPE } from './metadata';

// Saved searches go in an atproto "space" on the user's PDS, which only they (and their PDS) can
// read, unlike most atproto records. These methods are the same as what @atproto/lex-space uses,
// but that's mostly for spaces with several people in them, and it's a lot bigger.

/** Makes requests to someone's PDS */
export type Agent = {
  did: string;
  fetchHandler: (path: `/${string}`, init?: RequestInit) => Promise<Response>;
};

/** Syncing can't continue until the user signs in again */
export class SignInNeededError extends Error {}

class XrpcError extends Error {
  constructor(status: number, public code?: string, message?: string) {
    // PDSes try to forward methods they don't have to another service, which either isn't there or
    // is something we didn't ask for access to
    const isUnknownMethod = code === 'MethodNotImplemented'
      || message?.startsWith('No service configured for')
      || (code === 'ScopeMissingError' && message?.includes('"rpc:'));
    super(isUnknownMethod
      ? "Your Atmosphere host doesn't support private storage (spaces) yet"
      : `Your Atmosphere host responded with ${status}: ${message ?? code ?? 'unknown error'}`);
  }
}

async function call<T>(
  agent: Agent,
  method: string,
  { params, body }: { params?: Record<string, string>; body?: object } = {}
): Promise<T> {
  const query = params ? `?${new URLSearchParams(params)}` : '';
  const response = await agent.fetchHandler(`/xrpc/${method}${query}`, {
    ...(body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  });
  const json = await response.json().catch(() => undefined);
  if (response.ok) return json;
  if (response.status === 401) throw new SignInNeededError('Sign in again to keep syncing');
  if (json?.error === 'SpaceNotFound') throw spaceMissing();
  throw new XrpcError(response.status, json?.error, json?.message);
}

function spaceMissing() {
  return new SignInNeededError('Your synced searches are gone. Sign in again to sync these.');
}

const spaceUri = ({ did }: Agent) => `at:space/${did}/${SPACE_TYPE}/self`;

/** Names can have characters that record keys can't, and this keeps them unique */
async function recordParams(agent: Agent, name: string) {
  return {
    space: spaceUri(agent), repo: agent.did, collection: COLLECTION, rkey: await sha256(name)
  };
}

export async function fetchHandle(agent: Agent): Promise<string> {
  const { handle } = await call<{ handle: string }>(agent, 'com.atproto.server.getSession');
  return handle;
}

export async function spaceExists(agent: Agent): Promise<boolean> {
  const { spaces } = await call<{ spaces: { space: string }[] }>(
    agent, 'com.atproto.space.listSpaces', {
      params: { spaceType: SPACE_TYPE, spaceDid: agent.did }
    }
  );
  return spaces.some(({ space }) => space === spaceUri(agent));
}

export async function createSpace(agent: Agent): Promise<void> {
  try {
    await call(agent, 'com.atproto.space.createSpace', {
      body: {
        spaceType: SPACE_TYPE, skey: 'self', policy: { $type: 'com.atproto.personalspace.policy' }
      }
    });
  } catch (e) {
    if (!(e instanceof XrpcError && e.code === 'SpaceAlreadyExists')) throw e;
  }
}

export async function fetchSearches(agent: Agent): Promise<SavedSearch[]> {
  // PDSes say that spaces that don't exist are empty
  if (!await spaceExists(agent)) throw spaceMissing();
  const searches: SavedSearch[] = [];
  let cursor: string | undefined;
  do {
    const page = await call<{
      records: { rkey: string; value?: Partial<SavedSearch> }[];
      cursor?: string;
    }>(
      agent, 'com.atproto.space.listRecords', {
        params: {
          space: spaceUri(agent), repo: agent.did, collection: COLLECTION, limit: '1000',
          ...(cursor && { cursor })
        }
      }
    );
    for (const { rkey, value: { name, query } = {} } of page.records) {
      if (typeof name !== 'string' || typeof query !== 'string') continue;
      // Other apps could add ones with the same name, and names need to be unique
      if (rkey === await sha256(name)) searches.push({ name, query });
    }
    cursor = page.cursor;
  } while (cursor);
  return searches;
}

/** Replaces any search with the same name */
export async function putSearch(agent: Agent, { name, query }: SavedSearch): Promise<void> {
  await call(agent, 'com.atproto.space.putRecord', {
    body: {
      ...await recordParams(agent, name),
      record: { $type: COLLECTION, name, query, updatedAt: new Date().toISOString() }
    }
  });
}

export async function removeSearch(agent: Agent, name: string): Promise<void> {
  await call(agent, 'com.atproto.space.deleteRecord', { body: await recordParams(agent, name) });
}
