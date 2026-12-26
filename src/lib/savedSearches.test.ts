import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DID, FakePds, HANDLE } from '../../tests/fakePds';

const session = vi.hoisted(() => ({
  loadClient: vi.fn(), restoreAgent: vi.fn(), signOut: vi.fn()
}));
vi.mock('./atproto/session', () => session);

import type { Agent } from './atproto/savedSearchSpace';
import {
  SearchChangedError,
  deleteSearch,
  linkAccount,
  loadSavedSearches,
  saveSearch,
  savedSearches,
  syncSavedSearches,
  unlinkAccount
} from './savedSearches.svelte';

let pds: FakePds;
let storage: Map<string, string>;

const agent = (did = DID): Agent => ({
  did,
  fetchHandler: async (path, init) => {
    const url = new URL(path, 'https://pds.test');
    const { status, json } = pds.handle(
      url.pathname.replace('/xrpc/', ''),
      url.searchParams,
      init?.body ? JSON.parse(String(init.body)) : undefined
    );
    return Response.json(json, { status });
  }
});

/** Switch to a different browser, or back to one */
function useDevice(device: Map<string, string>) {
  storage = device;
  loadSavedSearches();
}

const link = () => linkAccount({ handle: HANDLE, agent: agent() });
const synced = () => pds.records.map(({ name, query }) => ({ name, query }));
const mallards = { name: 'Mallards', query: 'taxon_id=6930' };
const gadwalls = { name: 'Gadwalls & "ducks" 🦆', query: 'taxon_id=6933' };

beforeEach(() => {
  pds = new FakePds();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key)
  });
  session.restoreAgent.mockReset().mockImplementation(async (did: string) => agent(did));
  session.loadClient.mockReset().mockResolvedValue(undefined);
  session.signOut.mockReset().mockResolvedValue(undefined);
  useDevice(new Map());
});

afterEach(() => { vi.unstubAllGlobals(); });

describe('without an account', () => {
  it('stays in this browser', async () => {
    await saveSearch(mallards);
    await syncSavedSearches();
    expect(savedSearches.list).toEqual([mallards]);
    expect(session.restoreAgent).not.toHaveBeenCalled();
    expect(pds.calls).toEqual([]);
  });

  it('saves and deletes immediately, in case someone leaves the page', async () => {
    const saving = saveSearch(mallards);
    expect(storage.get('ixodes.savedSearches')).toContain('Mallards');
    const deleting = deleteSearch(mallards.name);
    expect(storage.get('ixodes.savedSearches')).toBe('[]');
    await Promise.all([saving, deleting]);
  });

  it('works in browsers without locks', async () => {
    vi.stubGlobal('navigator', {});
    await saveSearch(mallards);
    await syncSavedSearches();
    expect(savedSearches.list).toEqual([mallards]);
    await link();
    expect(synced()).toEqual([mallards]);
  });
});

describe('linking an account', () => {
  it('combines the searches here with the ones already synced', async () => {
    const phone = new Map<string, string>();
    await saveSearch(mallards);
    await link();
    expect(synced()).toEqual([mallards]);

    useDevice(phone);
    await saveSearch(gadwalls);
    await link();
    expect(savedSearches.list).toEqual([gadwalls, mallards]);
    expect(synced()).toEqual([mallards, gadwalls]);
    expect(savedSearches.link).toEqual({ did: DID, handle: HANDLE });
  });

  it('keeps both when different searches have the same name', async () => {
    await saveSearch(mallards);
    await link();
    useDevice(new Map());
    await saveSearch({ ...mallards, query: 'taxon_id=1' });
    await link();
    const both = [mallards, { name: 'Mallards (2)', query: 'taxon_id=1' }];
    expect(savedSearches.list).toEqual(both);
    expect(synced()).toEqual(both);

    // Such as after losing the connection halfway through the first time
    useDevice(new Map());
    await saveSearch({ ...mallards, query: 'taxon_id=1' });
    await link();
    expect(savedSearches.list).toEqual(both);
  });

  it('is not linked if combining them fails', async () => {
    await saveSearch(mallards);
    pds.signedIn = false;
    await expect(link()).rejects.toThrow();
    expect(savedSearches.link).toBeUndefined();
    expect(savedSearches.list).toEqual([mallards]);
    // There would be no way to do this later
    expect(session.signOut).toHaveBeenCalledWith(DID);
  });

  it('says when the PDS does not support spaces', async () => {
    pds.supportsSpaces = false;
    await expect(link()).rejects.toThrow("doesn't support");
  });

  it('includes what the PDS says about other errors', async () => {
    vi.spyOn(pds, 'handle').mockReturnValue({
      status: 400, json: { error: 'InvalidRequest', message: 'Too many ticks' }
    });
    await expect(link()).rejects.toThrow('Too many ticks');
  });

  it('signs out of the previous account when switching', async () => {
    await link();
    pds.did = 'did:plc:bob';
    await linkAccount({ handle: 'bob.test', agent: agent(pds.did) });
    expect(savedSearches.link?.handle).toBe('bob.test');
    expect(session.signOut).toHaveBeenCalledExactlyOnceWith(DID);
  });

  it('stays signed in when continuing fails', async () => {
    await link();
    pds.signedIn = false;
    await expect(link()).rejects.toThrow();
    expect(savedSearches.link?.did).toBe(DID);
    expect(session.signOut).not.toHaveBeenCalled();
  });

  it('does not bring back deleted searches when signing in again', async () => {
    const phone = new Map<string, string>();
    await saveSearch(mallards);
    await link();
    const desktop = storage;
    useDevice(phone);
    await link();
    await deleteSearch(mallards.name);

    useDevice(desktop);
    expect(savedSearches.list).toEqual([mallards]);
    await link();
    expect(savedSearches.list).toEqual([]);
    expect(synced()).toEqual([]);
  });
});

describe('with an account', () => {
  beforeEach(async () => {
    await link();
  });

  it('syncs changes to other devices', async () => {
    const desktop = storage;
    const phone = new Map(storage);
    await saveSearch(mallards);
    await saveSearch(gadwalls);

    useDevice(phone);
    await syncSavedSearches();
    expect(savedSearches.list).toEqual([gadwalls, mallards]);
    await saveSearch({ ...mallards, query: 'taxon_id=6930&photos=true' });
    await deleteSearch(gadwalls.name);

    useDevice(desktop);
    await syncSavedSearches();
    expect(savedSearches.list).toEqual([{ ...mallards, query: 'taxon_id=6930&photos=true' }]);
  });

  it('does not replace a search from another device without asking', async () => {
    const theirs = { name: 'Ducks', query: 'taxon_id=6912' };
    const ours = { name: 'Ducks', query: 'taxon_id=6930' };
    const phone = new Map(storage);
    await saveSearch(theirs);

    useDevice(phone);
    // Whether or not a sync happens to be underway
    const syncing = syncSavedSearches();
    await expect(saveSearch(ours)).rejects.toThrow(SearchChangedError);
    await syncing;
    expect(synced()).toEqual([theirs]);
    // Now that they've seen it, they can replace it
    expect(savedSearches.list).toEqual([theirs]);
    await saveSearch(ours);
    expect(synced()).toEqual([ours]);
  });

  it('gets every page of searches', async () => {
    const names = ['a', 'b', 'c', 'd', 'e'];
    for (const name of names) await saveSearch({ name, query: 'q=1' });
    pds.pageSize = 2;
    useDevice(new Map([['ixodes.atproto', storage.get('ixodes.atproto')!]]));
    await syncSavedSearches();
    expect(savedSearches.list.map(({ name }) => name)).toEqual(names);
  });

  it('ignores records it does not understand', async () => {
    await saveSearch(mallards);
    const [space] = pds.spaces.values();
    const collection = 'net.kueda.ixodes.savedSearch';
    space.set('junk', { collection, rkey: 'junk', value: { name: 5 } });
    // We'd have two with the same name, and deleting it would delete the other one
    space.set('copy', { collection, rkey: 'copy', value: { ...mallards, query: 'taxon_id=1' } });
    await syncSavedSearches();
    expect(savedSearches.list).toEqual([mallards]);
  });

  it('keeps the searches here if the synced ones are gone', async () => {
    await saveSearch(mallards);
    pds.spaces.clear();
    await syncSavedSearches();
    expect(savedSearches.list).toEqual([mallards]);
    expect(savedSearches.needsSignIn).toBe(true);

    await link();
    expect(synced()).toEqual([mallards]);
    expect(savedSearches.needsSignIn).toBe(false);
  });

  it('needs to sign in again after the session expires', async () => {
    await saveSearch(mallards);
    pds.signedIn = false;
    await syncSavedSearches();
    expect(savedSearches.needsSignIn).toBe(true);
    expect(savedSearches.list).toEqual([mallards]);
    await expect(saveSearch(gadwalls)).rejects.toThrow('Sign in');
    await expect(deleteSearch(mallards.name)).rejects.toThrow('Sign in');
    // Otherwise they'd differ from the synced ones
    expect(savedSearches.list).toEqual([mallards]);
  });

  it('recovers from losing the connection', async () => {
    await saveSearch(mallards);
    session.restoreAgent.mockRejectedValueOnce(new Error('offline'));
    await syncSavedSearches();
    expect(savedSearches.syncError).toBe('offline');
    expect(savedSearches.needsSignIn).toBe(false);
    expect(savedSearches.list).toEqual([mallards]);
    await syncSavedSearches();
    expect(savedSearches.syncError).toBe('');
  });

  it('forgets about errors when another tab disconnects', async () => {
    pds.signedIn = false;
    await syncSavedSearches();
    expect(savedSearches.needsSignIn).toBe(true);
    storage.delete('ixodes.atproto');
    loadSavedSearches();
    expect(savedSearches.syncError).toBe('');
    expect(savedSearches.needsSignIn).toBe(false);
  });

  it('does not undo a change made while syncing', async () => {
    const syncing = syncSavedSearches();
    const saving = saveSearch(mallards);
    await Promise.all([syncing, saving]);
    expect(savedSearches.list).toEqual([mallards]);
  });

  it('stays linked if it cannot forget the session', async () => {
    session.loadClient.mockRejectedValue(new Error('offline'));
    await expect(unlinkAccount()).rejects.toThrow('offline');
    expect(savedSearches.link?.did).toBe(DID);
  });

  it('still saves if it was unlinked in the meantime', async () => {
    let release = () => {};
    navigator.locks.request('ixodes.savedSearches', () => (
      new Promise<void>(resolve => { release = resolve; })
    ));
    const saving = saveSearch(mallards);
    storage.delete('ixodes.atproto');
    await vi.waitFor(release);
    await saving;
    expect(savedSearches.list).toEqual([mallards]);
    expect(synced()).toEqual([]);
  });

  it('can be changed while signing out', async () => {
    session.signOut.mockReturnValue(new Promise(() => {}));
    unlinkAccount();
    await vi.waitFor(() => expect(savedSearches.link).toBeUndefined());
    await saveSearch(mallards);
    await syncSavedSearches();
    expect(savedSearches.list).toEqual([mallards]);
  });

  it('keeps the searches in this browser after unlinking', async () => {
    await saveSearch(mallards);
    session.signOut.mockRejectedValue(new Error('offline'));
    await unlinkAccount();
    expect(session.signOut).toHaveBeenCalledWith(DID);
    expect(savedSearches.link).toBeUndefined();
    await deleteSearch(mallards.name);
    expect(savedSearches.list).toEqual([]);
    expect(synced()).toEqual([mallards]);
  });
});
