type HashParams = Record<string, string>;
type FieldGroupsExpanded = Record<string, boolean>;

export function parseHashParams(): HashParams {
  const hash = window.location.hash.slice(1);
  if (!hash) return {};
  const parsed: HashParams = {};
  hash.split('&').forEach(part => {
    const [key, value] = part.split('=');
    if (key && value !== undefined) {
      parsed[decodeURIComponent(key)] = decodeURIComponent(value);
    }
  });
  return parsed;
}

export function updateHash(
  params: Record<string, unknown>,
  currentView: string,
  fieldGroupsExpanded: FieldGroupsExpanded
): void {
  const hashParams: Record<string, unknown> = { ...params };
  delete hashParams.per_page;
  delete hashParams.page;
  delete hashParams.id_below;
  delete hashParams.id_above;

  if (currentView !== 'cards') {
    hashParams._view = currentView;
  }

  const expandedGroups = Object.keys(fieldGroupsExpanded)
    .filter(key => fieldGroupsExpanded[key]);
  if (expandedGroups.length > 0) {
    hashParams._expanded = expandedGroups.join(',');
  }

  const hashString = Object.keys(hashParams)
    .filter(key => hashParams[key] != null && hashParams[key] !== '')
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(String(hashParams[key]))}`)
    .join('&');

  window.location.hash = hashString;
}

export function initializeFromHash(): {
  params: HashParams;
  view: string;
  expanded: FieldGroupsExpanded;
} {
  const hashParams = parseHashParams();
  const result = {
    params: {} as HashParams,
    view: 'cards',
    expanded: {} as FieldGroupsExpanded
  };

  if (hashParams._view) {
    result.view = hashParams._view;
    delete hashParams._view;
  }

  if (hashParams._expanded) {
    const expanded = hashParams._expanded.split(',');
    expanded.forEach(group => {
      result.expanded[group] = true;
    });
    delete hashParams._expanded;
  }

  result.params = hashParams;
  return result;
}
