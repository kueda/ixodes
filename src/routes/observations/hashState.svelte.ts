import { replaceState } from '$app/navigation';
import { parseMapPosition } from './mapPosition';

type HashParams = Record<string, string | boolean>;
type FieldGroupsExpanded = Record<string, boolean>;

const STORAGE_KEY = 'ixodes.lastHash';
const PAGING_PARAMS = ['per_page', 'page', 'id_below', 'id_above'];

function serialize(params: Record<string, unknown>): string {
  return Object.keys(params)
    .filter(key => params[key] != null && params[key] !== '')
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(String(params[key]))}`)
    .join('&');
}

function withoutPaging(params: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(params).filter(([key]) => !PAGING_PARAMS.includes(key))
  );
}

/** Just the filters, in a consistent order so that they can be compared */
export function filterQuery(params: Record<string, unknown>): string {
  return serialize(Object.fromEntries(
    Object.entries(withoutPaging(params)).sort(([a], [b]) => (a < b ? -1 : 1))
  ));
}

export function parseHashParams(hash: string): HashParams {
  if (!hash) return {};
  const parsed: HashParams = {};
  hash.split('&').forEach(part => {
    const [key, value] = part.split('=');
    if (key && value !== undefined) {
      const decoded = decodeURIComponent(value);
      // The radio buttons for these use booleans
      parsed[decodeURIComponent(key)] = (
        decoded === 'true' || decoded === 'false' ? decoded === 'true' : decoded
      );
    }
  });
  return parsed;
}

export function updateHash(
  params: Record<string, unknown>,
  currentView: string,
  fieldGroupsExpanded: FieldGroupsExpanded,
  mapPosition?: string
): void {
  const hashParams = withoutPaging(params);

  if (currentView !== 'cards') {
    hashParams._view = currentView;
  }

  const expandedGroups = Object.keys(fieldGroupsExpanded)
    .filter(key => fieldGroupsExpanded[key]);
  if (expandedGroups.length > 0) {
    hashParams._expanded = expandedGroups.join(',');
  }

  const hash = withMapPosition(serialize(hashParams), mapPosition);
  window.location.hash = hash;
  localStorage.setItem(STORAGE_KEY, hash);
}

/** Add the map position to a hash, or replace the one it has. This keeps the commas readable. */
function withMapPosition(hash: string, mapPosition?: string): string {
  const others = hash.split('&').filter(part => part && !part.startsWith('_map='));
  return [...others, ...(mapPosition ? [`_map=${mapPosition}`] : [])].join('&');
}

/** Unlike updateHash, this doesn't add to the history, since people move maps a lot */
export function updateMapPosition(mapPosition: string): void {
  const hash = withMapPosition(window.location.hash.slice(1), mapPosition);
  replaceState(`#${hash}`, {});
  localStorage.setItem(STORAGE_KEY, hash);
}

/** Go back to the last filters and view, unless the URL already has some */
export function restoreHash(): void {
  const hash = localStorage.getItem(STORAGE_KEY);
  // Without replacing, going back would clear the filters instead of leaving the page
  if (hash && !window.location.hash) window.location.replace(`#${hash}`);
}

export function initializeFromHash(): {
  params: HashParams;
  view: string;
  expanded: FieldGroupsExpanded;
  mapPosition?: string;
} {
  const hashParams = parseHashParams(window.location.hash.slice(1));
  const result = {
    params: {} as HashParams,
    view: 'cards',
    expanded: {} as FieldGroupsExpanded,
    mapPosition: undefined as string | undefined
  };

  if (hashParams._view) {
    result.view = String(hashParams._view);
    delete hashParams._view;
  }

  if (hashParams._expanded) {
    const expanded = String(hashParams._expanded).split(',');
    expanded.forEach(group => {
      result.expanded[group] = true;
    });
    delete hashParams._expanded;
  }

  if (hashParams._map) {
    const mapPosition = String(hashParams._map);
    if (parseMapPosition(mapPosition)) result.mapPosition = mapPosition;
    delete hashParams._map;
  }

  result.params = hashParams;
  return result;
}
