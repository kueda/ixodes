import {
  type Agent,
  SignInNeededError,
  createSpace,
  fetchSearches,
  putSearch,
  removeSearch,
  spaceExists
} from './atproto/savedSearchSpace';
import { loadClient, restoreAgent, signOut } from './atproto/session';

export type SavedSearch = {
  name: string;
  /** Filters in the same format as the URL hash, e.g. taxon_id=6930&photos=true */
  query: string;
};

/** The atproto account that searches sync with */
type Link = { did: string; handle: string };

export const STORAGE_KEY = 'ixodes.savedSearches';
export const LINK_KEY = 'ixodes.atproto';

// With an account, its searches are the real ones and the ones in localStorage are a copy. That's
// why nothing changes here until it has changed there: we'd have no way to know which was right.
export const savedSearches = $state<{
  list: SavedSearch[];
  link?: Link;
  syncError: string;
  needsSignIn: boolean;
}>({ list: [], syncError: '', needsSignIn: false });

/** Another device changed a search, and this one didn't know when it tried to replace it */
export class SearchChangedError extends Error {}

function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
  } catch (e) {
    console.error(`Error loading ${key}:`, e);
    return fallback;
  }
}

export function loadSavedSearches(): void {
  savedSearches.list = read<SavedSearch[]>(STORAGE_KEY, []);
  const link = read<Link | undefined>(LINK_KEY, undefined);
  if (link?.did !== savedSearches.link?.did) clearErrors();
  savedSearches.link = link;
}

function clearErrors(): void {
  savedSearches.syncError = '';
  savedSearches.needsSignIn = false;
}

function store(list: SavedSearch[]): void {
  const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
  savedSearches.list = sorted;
}

/**
 * Do one thing at a time, even in other tabs, so that a slow sync can't undo a newer change. This
 * also loads what other tabs might have changed.
 */
async function exclusively<T>(work: () => Promise<T>): Promise<T> {
  const loadAndWork = () => {
    loadSavedSearches();
    return work();
  };
  // Browsers only have locks on secure sites, and testing on a phone might not use one
  if (!navigator.locks) return loadAndWork();
  return await navigator.locks.request(STORAGE_KEY, loadAndWork);
}

/** Do something with the linked account, and keep track of how that went */
async function withAccount(work: (agent: Agent) => Promise<void>): Promise<void> {
  if (!savedSearches.link) return;
  try {
    await work(await restoreAgent(savedSearches.link.did));
    clearErrors();
  } catch (e) {
    savedSearches.syncError = (e as Error).message;
    savedSearches.needsSignIn = e instanceof SignInNeededError;
    throw e;
  }
}

const without = (list: SavedSearch[], name: string) => list.filter(s => s.name !== name);
const queryOf = (list: SavedSearch[], name: string) => list.find(s => s.name === name)?.query;

/**
 * Replaces any search with the same name. If that would replace one from another device that the
 * user hasn't seen, this shows it to them and throws a SearchChangedError. Saving again replaces
 * it.
 */
export async function saveSearch(search: SavedSearch): Promise<void> {
  // Check this now, because a sync could finish before it's our turn
  const seen = queryOf(savedSearches.list, search.name);
  loadSavedSearches();
  const storeHere = () => store([...without(savedSearches.list, search.name), search]);
  // Without waiting for anything, since people might leave the page right after this
  if (!savedSearches.link) return storeHere();
  await exclusively(async () => {
    // It might have been unlinked while this was waiting
    if (!savedSearches.link) return storeHere();
    await withAccount(async agent => {
      const synced = await fetchSearches(agent);
      const current = queryOf(synced, search.name);
      if (current === undefined || [seen, search.query].includes(current)) {
        await putSearch(agent, search);
        store([...without(synced, search.name), search]);
      } else {
        store(synced);
      }
    });
    if (queryOf(savedSearches.list, search.name) !== search.query) {
      throw new SearchChangedError(`"${search.name}" is different on another device`);
    }
  });
}

export async function deleteSearch(name: string): Promise<void> {
  loadSavedSearches();
  if (!savedSearches.link) return store(without(savedSearches.list, name));
  await exclusively(async () => {
    await withAccount(agent => removeSearch(agent, name));
    store(without(savedSearches.list, name));
  });
}

/** Get changes from other devices. This doesn't throw, since it's not something the user did. */
export function syncSavedSearches(): Promise<void> {
  return exclusively(async () => {
    try {
      await withAccount(async agent => store(await fetchSearches(agent)));
    } catch (e) {
      console.error('Error syncing saved searches:', e);
    }
  });
}

/** Add the searches in this browser to the ones in the account */
async function combine(agent: Agent): Promise<SavedSearch[]> {
  await createSpace(agent);
  const queries = new Map((await fetchSearches(agent)).map(({ name, query }) => [name, query]));
  for (const { name, query } of savedSearches.list) {
    // Keep both if there's a different one with the same name
    let newName = name;
    for (let i = 2; queries.has(newName) && queries.get(newName) !== query; i++) {
      newName = `${name} (${i})`;
    }
    if (queries.has(newName)) continue;
    await putSearch(agent, { name: newName, query });
    queries.set(newName, query);
  }
  return [...queries].map(([name, query]) => ({ name, query }));
}

/** Start syncing with an account, or continue after signing in to it again */
export async function linkAccount(
  { handle, agent }: { handle: string; agent: Agent }
): Promise<void> {
  loadSavedSearches();
  const previousDid = savedSearches.link?.did;
  try {
    await exclusively(async () => {
      // When continuing, any searches that are only here were deleted on another device
      const continuing = savedSearches.link?.did === agent.did && await spaceExists(agent);
      store(continuing ? await fetchSearches(agent) : await combine(agent));
      const link = { did: agent.did, handle };
      localStorage.setItem(LINK_KEY, JSON.stringify(link));
      savedSearches.link = link;
      clearErrors();
    });
  } catch (e) {
    if (previousDid !== agent.did) await forgetSession(agent.did);
    throw e;
  }
  if (previousDid && previousDid !== agent.did) await forgetSession(previousDid);
}

/** Sign out of an account that isn't linked, because people have no other way to do that */
async function forgetSession(did: string): Promise<void> {
  try {
    await signOut(did);
  } catch (e) {
    console.error('Error signing out of atproto:', e);
  }
}

/** Stop syncing. The searches stay in this browser and in the account. */
export async function unlinkAccount(): Promise<void> {
  await loadClient();
  const did = await exclusively(async () => {
    const { link } = savedSearches;
    localStorage.removeItem(LINK_KEY);
    savedSearches.link = undefined;
    clearErrors();
    return link?.did;
  });
  // Nothing else needs to wait for this
  if (did) await forgetSession(did);
}
