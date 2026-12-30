import type { Identification, Observation, Taxon, UpdateAction, User } from '$lib/types/inaturalist';
import { speciesOf } from '$lib/utils/taxonomy';

export type NotificationKind = 'identification' | 'comment' | 'fave' | 'other';

// Why a notification might need a response, most important first
const REASONS = ['message', 'mention', 'disagreement', 'unclear'] as const;
export type Reason = typeof REASONS[number];

export interface NotificationItem {
  id: number;
  kind: NotificationKind;
  createdAt: string;
  observationId: number;
  observation?: Observation;
  // Whether this is about an observation I made
  mine: boolean;
  // Missing when the observation details don't include the notifier, e.g. because it was deleted
  // or because the API returned a cached copy of the observation
  user?: User;
  body?: string;
  taxon?: Taxon;
  // Missing if this probably doesn't need a response
  reason?: Reason;
  // My own identification, if this one conflicts with it
  myIdentification?: Identification;
  // Whether I have said anything on the observation since
  replied: boolean;
}

// What happened after changing my identification from a notification
export interface Outcome {
  message: string;
  // Whether that also dealt with everything else on the observation
  done: boolean;
}

export interface NotificationGroup {
  key: string;
  items: NotificationItem[];
  users: User[];
  observationIds: number[];
}

const KIND_LABELS: [NotificationKind, string, string][] = [
  ['identification', 'identification', 'identifications'],
  ['comment', 'comment', 'comments'],
  ['fave', 'fave', 'faves'],
  ['other', 'other update', 'other updates']
];

const KINDS_BY_NOTIFIER_TYPE: Record<string, NotificationKind> = {
  Identification: 'identification',
  Comment: 'comment',
  'ActsAsVotable::Vote': 'fave'
};

/** IDs of a taxon and all its ancestors */
function taxonPath(taxon: Taxon): number[] {
  return [...(taxon.ancestor_ids ?? []), taxon.id];
}

export function taxonLabel(taxon: Taxon | undefined): string | undefined {
  return taxon?.preferred_common_name || taxon?.name;
}

/**
 * Whether an identification conflicts with my own. More specific identifications are refinements,
 * and less specific ones only conflict if the identifier explicitly ruled out my taxon.
 */
function conflictsWith(theirs: Identification, mine: Identification): boolean {
  if (theirs.current === false) return false;
  if (taxonPath(theirs.taxon).includes(mine.taxon.id)) return false;
  if (!taxonPath(mine.taxon).includes(theirs.taxon.id)) return true;
  if (!theirs.disagreement) return false;
  const ruledOut = theirs.previous_observation_taxon;
  return !ruledOut || taxonPath(mine.taxon).includes(ruledOut.id);
}

function resolveNotification(
  update: UpdateAction,
  observation: Observation | undefined,
  mentioned: boolean,
  myId: number
): NotificationItem {
  const notifierId = Number(update.notifier_id);
  const mine = Number(observation?.user?.id ?? update.resource_owner_id) === myId;
  const item: NotificationItem = {
    id: update.id,
    kind: KINDS_BY_NOTIFIER_TYPE[update.notifier_type] ?? 'other',
    createdAt: update.created_at,
    observationId: Number(update.resource_id),
    observation,
    mine,
    replied: false
  };

  if (item.kind === 'fave') {
    item.user = observation?.faves?.find(f => f.id === notifierId)?.user;
  } else if (item.kind === 'comment') {
    const comment = observation?.comments?.find(c => c.id === notifierId);
    item.user = comment?.user;
    item.body = comment?.body;
    if (mine) item.reason = 'message';
  } else if (item.kind === 'identification') {
    const identification = observation?.identifications?.find(i => i.id === notifierId);
    item.user = identification?.user;
    item.body = identification?.body;
    item.taxon = identification?.taxon;
    const myIdentification = observation?.identifications?.find(
      i => i.user.id === myId && i.current
    );
    if (!identification) {
      item.reason = 'unclear';
    } else if (mine && identification.body) {
      item.reason = 'message';
    } else if (myIdentification && conflictsWith(identification, myIdentification)) {
      item.reason = 'disagreement';
    }
    if (item.reason && myIdentification && identification
      && conflictsWith(identification, myIdentification)) {
      item.myIdentification = myIdentification;
    }
  } else if (update.notifier_type === 'Observation') {
    item.user = observation?.user;
    item.body = observation?.description;
  }

  if (mentioned && item.reason !== 'message') item.reason = 'mention';

  const remarks = [
    ...(observation?.comments ?? []),
    ...(observation?.identifications ?? []).filter(i => i.body)
  ];
  item.replied = remarks.some(r => (
    r.user?.id === myId && Date.parse(r.created_at ?? '') > Date.parse(update.created_at)
  ));
  return item;
}

/**
 * Combine notifications with the observations they refer to, newest first. iNat's notifications
 * only contain IDs, so the observations are what tell us who did what.
 */
export function resolveNotifications(
  updates: UpdateAction[],
  observations: Observation[],
  myId: number
): NotificationItem[] {
  const observationsById = new Map(observations.map(o => [o.id, o]));
  // Mentioning someone can create two notifications for the same comment or identification
  const byNotifier = new Map<string, { update: UpdateAction; mentioned: boolean }>();
  for (const update of updates) {
    const key = `${update.resource_id}-${update.notifier_type}-${update.notifier_id}`;
    const mentioned = update.notification === 'mention';
    const existing = byNotifier.get(key);
    if (existing) {
      existing.mentioned ||= mentioned;
    } else {
      byNotifier.set(key, { update, mentioned });
    }
  }
  return [...byNotifier.values()]
    .map(({ update, mentioned }) => resolveNotification(
      update, observationsById.get(Number(update.resource_id)), mentioned, myId
    ))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

function groupBy(
  items: NotificationItem[],
  getKey: (item: NotificationItem) => string
): NotificationGroup[] {
  const groups = new Map<string, NotificationGroup>();
  for (const item of items) {
    const key = getKey(item);
    let group = groups.get(key);
    if (!group) {
      group = { key, items: [], users: [], observationIds: [] };
      groups.set(key, group);
    }
    group.items.push(item);
    if (item.user && !group.users.some(u => u.id === item.user?.id)) {
      group.users.push(item.user);
    }
    if (!group.observationIds.includes(item.observationId)) {
      group.observationIds.push(item.observationId);
    }
  }
  return [...groups.values()];
}

export function groupByObservation(items: NotificationItem[]): NotificationGroup[] {
  return groupBy(items, item => `observation-${item.observationId}`);
}

export function groupByUser(items: NotificationItem[]): NotificationGroup[] {
  return groupBy(items, item => `user-${item.user?.id ?? 'unknown'}`);
}

export function summarizeCounts(items: NotificationItem[]): string {
  const parts = KIND_LABELS.flatMap(([kind, singular, plural]) => {
    const count = items.filter(i => i.kind === kind).length;
    return count > 0 ? [`${count} ${count === 1 ? singular : plural}`] : [];
  });
  return new Intl.ListFormat('en', { type: 'conjunction' }).format(parts);
}

function othersOnSameObservations(group: NotificationGroup, allItems: NotificationItem[]) {
  const groupItemIds = new Set(group.items.map(i => i.id));
  return allItems.filter(
    i => group.observationIds.includes(i.observationId) && !groupItemIds.has(i.id)
  );
}

/**
 * iNat can only mark whole observations as viewed, so marking a user's notifications can also
 * clear other people's. This counts the ones we know about.
 */
export function countOtherNotifications(
  group: NotificationGroup,
  allItems: NotificationItem[]
): number {
  return othersOnSameObservations(group, allItems).length;
}

export function observationIdsToMark(
  group: NotificationGroup,
  allItems: NotificationItem[],
  skipShared: boolean
): number[] {
  if (!skipShared) return group.observationIds;
  const sharedIds = new Set(othersOnSameObservations(group, allItems).map(i => i.observationId));
  return group.observationIds.filter(id => !sharedIds.has(id));
}

/**
 * Separate observations that probably need a response from everything else. All of an
 * observation's notifications stay together, because iNat can only mark them as viewed together.
 */
export function prioritize(items: NotificationItem[]): {
  attention: NotificationGroup[];
  rest: NotificationItem[];
} {
  const rank = (group: NotificationGroup) => Math.min(
    ...group.items.map(i => i.reason ? REASONS.indexOf(i.reason) : REASONS.length)
  );
  const groups = groupByObservation(items);
  const attention = groups
    .filter(g => g.items.some(i => i.reason))
    // Groups are already newest first, and sorting preserves that within each rank
    .sort((a, b) => rank(a) - rank(b));
  const attentionIds = new Set(attention.flatMap(g => g.observationIds));
  return { attention, rest: items.filter(i => !attentionIds.has(i.observationId)) };
}

export interface NotificationCluster {
  key: string;
  // Missing if these aren't purely disagreements
  pair?: { mine: Taxon; theirs: Taxon };
  groups: NotificationGroup[];
}

/**
 * Put disagreements about the same two species together, where the first one was. Observations
 * with messages or mentions stay on their own.
 */
export function clusterByTaxonPair(groups: NotificationGroup[]): NotificationCluster[] {
  const clusters = new Map<string, NotificationCluster>();
  for (const group of groups) {
    const important = group.items.filter(i => i.reason);
    const { myIdentification, taxon } = important[0] ?? {};
    let key = group.key;
    let pair: NotificationCluster['pair'];
    if (myIdentification && taxon && important.every(i => i.reason === 'disagreement')) {
      pair = { mine: speciesOf(myIdentification.taxon), theirs: speciesOf(taxon) };
      key = `pair-${pair.mine.id}-${pair.theirs.id}`;
    }
    const cluster = clusters.get(key);
    if (cluster) {
      cluster.groups.push(group);
    } else {
      clusters.set(key, { key, pair, groups: [group] });
    }
  }
  return [...clusters.values()];
}

/** For looking up how many times someone has identified a species */
export function identifierKey(user: User, taxon: Taxon): string {
  return `${user.id}-${speciesOf(taxon).id}`;
}
