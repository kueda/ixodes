export type SavedSearch = {
  name: string;
  /** Filters in the same format as the URL hash, e.g. taxon_id=6930&photos=true */
  query: string;
};

export const STORAGE_KEY = 'ixodes.savedSearches';

export const savedSearches = $state<{ list: SavedSearch[] }>({ list: [] });

/** Only call this in the browser. The server has no localStorage, and shares modules. */
export function loadSavedSearches(): void {
  try {
    savedSearches.list = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  } catch (e) {
    console.error('Error loading saved searches:', e);
    savedSearches.list = [];
  }
}

function store(list: SavedSearch[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  savedSearches.list = list;
}

/** Replaces any search with the same name */
export function saveSearch(search: SavedSearch): void {
  // Another tab might have changed them
  loadSavedSearches();
  const others = savedSearches.list.filter(({ name }) => name !== search.name);
  store([...others, search].sort((a, b) => a.name.localeCompare(b.name)));
}

export function deleteSearch(name: string): void {
  loadSavedSearches();
  store(savedSearches.list.filter(search => search.name !== name));
}
