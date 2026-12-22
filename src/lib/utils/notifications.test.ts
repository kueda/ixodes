import { describe, expect, it } from 'vitest';
import type { Observation, UpdateAction } from '$lib/types/inaturalist';
import {
  clusterByTaxonPair,
  countOtherNotifications,
  groupByObservation,
  groupByUser,
  observationIdsToMark,
  prioritize,
  resolveNotifications,
  summarizeCounts
} from './notifications';

const ME = 99;
const alice = { id: 1, login: 'alice' };
const bob = { id: 2, login: 'bob' };
const taxon = { id: 5, name: 'Aves', rank: 'class', rank_level: 50 };

const observations = [
  {
    id: 100,
    created_at: '',
    updated_at: '',
    faves: [{ id: 11, user: alice }],
    comments: [{ id: 21, body: 'Nice', user: bob }],
    identifications: [{ id: 31, taxon, user: alice }]
  },
  {
    id: 200,
    created_at: '',
    updated_at: '',
    faves: [{ id: 12, user: alice }],
    comments: [],
    identifications: []
  }
] as Observation[];

function update(
  id: number,
  resourceId: number | string,
  notifierType: string,
  notifierId: number | string,
  createdAt = `2026-12-01T00:00:0${id}Z`
): UpdateAction {
  return {
    id,
    resource_type: 'Observation',
    resource_id: resourceId,
    notifier_type: notifierType,
    notifier_id: notifierId,
    notification: 'activity',
    created_at: createdAt
  };
}

const updates = [
  update(1, 100, 'ActsAsVotable::Vote', 11),
  update(2, 100, 'Comment', 21),
  update(3, 100, 'Identification', 31),
  update(4, 200, 'ActsAsVotable::Vote', 12)
];

describe('resolveNotifications', () => {
  it('finds who made each fave, comment, and identification', () => {
    const items = resolveNotifications(updates, observations, ME);
    expect(items.map(i => [i.id, i.kind, i.user?.login])).toEqual([
      [4, 'fave', 'alice'],
      [3, 'identification', 'alice'],
      [2, 'comment', 'bob'],
      [1, 'fave', 'alice']
    ]);
    expect(items[1].taxon?.name).toBe('Aves');
    expect(items[2].body).toBe('Nice');
  });

  it('matches ids that arrive as strings', () => {
    const [item] = resolveNotifications([update(1, '100', 'Comment', '21')], observations, ME);
    expect(item.observationId).toBe(100);
    expect(item.user?.login).toBe('bob');
  });

  it('keeps notifications whose details are missing', () => {
    const items = resolveNotifications([
      update(1, 100, 'Comment', 999),
      update(2, 300, 'Identification', 31),
      update(3, 100, 'SomethingNew', 1)
    ], observations, ME);
    expect(items.map(i => i.kind)).toEqual(['other', 'identification', 'comment']);
    expect(items.every(i => i.user === undefined)).toBe(true);
  });
});

describe('grouping', () => {
  const items = resolveNotifications(updates, observations, ME);

  it('shows each observation once, most recent activity first', () => {
    const groups = groupByObservation(items);
    expect(groups.map(g => g.observationIds)).toEqual([[200], [100]]);
    expect(groups[1].items).toHaveLength(3);
    expect(groups[1].users.map(u => u.login)).toEqual(['alice', 'bob']);
  });

  it('shows each user once with all their observations', () => {
    const groups = groupByUser(items);
    expect(groups.map(g => g.users[0].login)).toEqual(['alice', 'bob']);
    expect(groups[0].observationIds).toEqual([200, 100]);
  });

  it('collects notifications from unknown users in one group', () => {
    const groups = groupByUser(resolveNotifications([
      update(1, 100, 'Comment', 998),
      update(2, 100, 'Comment', 999)
    ], observations, ME));
    expect(groups).toHaveLength(1);
    expect(groups[0].users).toEqual([]);
  });
});

describe('summarizeCounts', () => {
  it('counts each kind with correct plurals', () => {
    const items = resolveNotifications(updates, observations, ME);
    expect(summarizeCounts(items)).toBe('1 identification, 1 comment, and 2 faves');
    expect(summarizeCounts(items.filter(i => i.kind === 'fave'))).toBe('2 faves');
    expect(summarizeCounts(items.filter(i => i.kind !== 'comment')))
      .toBe('1 identification and 2 faves');
  });
});

describe('marking a group as read', () => {
  const items = resolveNotifications(updates, observations, ME);
  const aliceGroup = groupByUser(items)[0];

  it('counts notifications outside the group that would also be cleared', () => {
    expect(countOtherNotifications(aliceGroup, items)).toBe(1);
    expect(countOtherNotifications(groupByObservation(items)[1], items)).toBe(0);
  });

  it('can include or skip observations shared with other people', () => {
    expect(observationIdsToMark(aliceGroup, items, false)).toEqual([200, 100]);
    expect(observationIdsToMark(aliceGroup, items, true)).toEqual([200]);
  });
});

describe('prioritize', () => {
  const me = { id: ME, login: 'me' };
  const bird = { id: 3, name: 'Aves', rank: 'class', rank_level: 50, ancestor_ids: [1, 3] };
  const duck = { id: 4, name: 'Anas', rank: 'genus', rank_level: 20, ancestor_ids: [1, 3, 4] };
  const mallard = {
    id: 5, name: 'Anas platyrhynchos', rank: 'species', rank_level: 10, ancestor_ids: [1, 3, 4, 5]
  };
  const oak = { id: 8, name: 'Quercus', rank: 'genus', rank_level: 20, ancestor_ids: [2, 8] };

  function observation(id: number, owner: typeof me, extra: Partial<Observation> = {}) {
    return {
      id, created_at: '', updated_at: '', user: owner, comments: [], faves: [],
      identifications: [], ...extra
    } as Observation;
  }

  // Builds an observation where I identified `mine` and alice then identified `theirs`
  function reasonForId(mine: typeof bird, theirs: typeof bird, extra = {}, myExtra = {}) {
    const obs = observation(1, bob, {
      identifications: [
        { id: 1, user: me, taxon: mine, current: true, ...myExtra },
        { id: 2, user: alice, taxon: theirs, current: true, ...extra }
      ]
    });
    return resolveNotifications([update(1, 1, 'Identification', 2)], [obs], ME)[0].reason;
  }

  it('flags comments on my observations but not on other people\'s', () => {
    const comments = [{ id: 7, body: 'Where was this?', user: alice }];
    const items = resolveNotifications(
      [update(1, 1, 'Comment', 7), update(2, 2, 'Comment', 7)],
      [observation(1, me, { comments }), observation(2, bob, { comments })],
      ME
    );
    expect(items.find(i => i.observationId === 1)?.reason).toBe('message');
    expect(items.find(i => i.observationId === 2)?.reason).toBeUndefined();
  });

  it('only flags identifications of my observations if they have a body', () => {
    const obs = observation(1, me, {
      identifications: [
        { id: 1, user: alice, taxon: duck, current: true, body: 'See the bill' },
        { id: 2, user: bob, taxon: duck, current: true, body: '' }
      ]
    });
    const items = resolveNotifications(
      [update(1, 1, 'Identification', 1), update(2, 1, 'Identification', 2)], [obs], ME
    );
    expect(items.map(i => [i.user?.login, i.reason])).toEqual([
      ['bob', undefined],
      ['alice', 'message']
    ]);
  });

  it('merges a mention with the ordinary notification for the same comment', () => {
    const obs = observation(1, bob, { comments: [{ id: 7, body: 'hey @me', user: alice }] });
    const items = resolveNotifications([
      update(1, 1, 'Comment', 7),
      { ...update(2, 1, 'Comment', 7), notification: 'mention' }
    ], [obs], ME);
    expect(items).toHaveLength(1);
    expect(items[0].reason).toBe('mention');
  });

  it('handles mentions in an observation\'s description', () => {
    const obs = observation(1, bob, { description: 'Seen with @me' });
    const [item] = resolveNotifications(
      [{ ...update(1, 1, 'Observation', 1), notification: 'mention' }], [obs], ME
    );
    expect(item).toMatchObject({ reason: 'mention', user: bob, body: 'Seen with @me' });
  });

  it('flags identifications that conflict with mine', () => {
    expect(reasonForId(duck, oak)).toBe('disagreement');
  });

  it('ignores agreements and refinements', () => {
    expect(reasonForId(duck, duck)).toBeUndefined();
    expect(reasonForId(duck, mallard, { disagreement: false })).toBeUndefined();
  });

  it('only flags broader identifications that explicitly disagree with my taxon', () => {
    expect(reasonForId(mallard, bird, { disagreement: false })).toBeUndefined();
    expect(reasonForId(mallard, bird, {
      disagreement: true, previous_observation_taxon: mallard
    })).toBe('disagreement');
    // They ruled out mallard, but I only said it was a duck
    expect(reasonForId(duck, bird, {
      disagreement: true, previous_observation_taxon: mallard
    })).toBeUndefined();
  });

  it('ignores disagreements settled by either of us withdrawing', () => {
    expect(reasonForId(duck, oak, { current: false })).toBeUndefined();
    expect(reasonForId(duck, oak, {}, { current: false })).toBeUndefined();
  });

  it('flags identifications it has no details for, since they might matter', () => {
    const [item] = resolveNotifications(
      [update(1, 1, 'Identification', 2)], [observation(1, bob)], ME
    );
    expect(item.reason).toBe('unclear');
  });

  it('uses the notification to tell whose observation it is if details are missing', () => {
    const [item] = resolveNotifications(
      [{ ...update(1, 1, 'Comment', 2), resource_owner_id: String(ME) }], [], ME
    );
    expect(item.reason).toBe('message');
  });

  it('notes when I have commented since', () => {
    const comments = [
      { id: 7, body: 'Hi', user: alice, created_at: '2026-12-01T00:00:01Z' },
      { id: 8, body: 'Hello', user: me, created_at: '2026-12-01T00:00:05Z' }
    ];
    const items = resolveNotifications(
      [update(1, 1, 'Comment', 7), update(2, 2, 'Comment', 7)],
      [observation(1, me, { comments }), observation(2, me, { comments: [comments[0]] })],
      ME
    );
    expect(items.find(i => i.observationId === 1)?.replied).toBe(true);
    expect(items.find(i => i.observationId === 2)?.replied).toBe(false);
  });

  it('keeps everything on an observation with its most important notification', () => {
    const conflicting = [
      { id: 1, user: me, taxon: duck, current: true },
      { id: 2, user: alice, taxon: oak, current: true }
    ];
    const { attention, rest } = prioritize(resolveNotifications([
      update(1, 1, 'Comment', 7),
      update(2, 1, 'ActsAsVotable::Vote', 11),
      update(3, 2, 'ActsAsVotable::Vote', 12),
      update(4, 3, 'Identification', 2)
    ], [
      observation(1, me, {
        comments: [{ id: 7, body: 'Hi', user: bob }], faves: [{ id: 11, user: alice }]
      }),
      observation(2, me, { faves: [{ id: 12, user: alice }] }),
      observation(3, bob, { identifications: conflicting })
    ], ME));
    // The disagreement is newer, but messages come first
    expect(attention.map(g => g.observationIds[0])).toEqual([1, 3]);
    expect(attention[0].items).toHaveLength(2);
    expect(rest.map(i => i.observationId)).toEqual([2]);
  });
});

describe('clusterByTaxonPair', () => {
  const me = { id: ME, login: 'me' };
  const amoena = {
    id: 1, name: 'Clarkia amoena', rank: 'species', rank_level: 10, ancestor_ids: [1]
  };
  const gracilis = {
    id: 2, name: 'Clarkia gracilis', rank: 'species', rank_level: 10, ancestor_ids: [2]
  };
  const sonomensis = {
    id: 3, name: 'Clarkia gracilis sonomensis', rank: 'subspecies', rank_level: 5,
    ancestor_ids: [2, 3], ancestors: [gracilis]
  };
  const oak = { id: 8, name: 'Quercus', rank: 'genus', rank_level: 20, ancestor_ids: [8] };

  function disagreement(id: number, theirs: typeof amoena, comments: object[] = []) {
    return {
      id, created_at: '', updated_at: '', user: me, faves: [], comments,
      identifications: [
        { id: id * 10, user: me, taxon: amoena, current: true },
        { id: id * 10 + 1, user: alice, taxon: theirs, current: true }
      ]
    } as unknown as Observation;
  }

  it('keeps the same pair of species together, whatever the subspecies', () => {
    const obs = [
      disagreement(1, sonomensis), disagreement(2, oak), disagreement(3, gracilis),
      disagreement(4, gracilis, [{ id: 400, body: 'Hi', user: alice }])
    ];
    const { attention } = prioritize(resolveNotifications([
      update(9, 1, 'Identification', 11), update(8, 2, 'Identification', 21),
      update(7, 3, 'Identification', 31), update(6, 4, 'Identification', 41),
      update(5, 4, 'Comment', 400)
    ], obs, ME));
    const clusters = clusterByTaxonPair(attention);
    // The one with a message needs its own response, so it stays first and on its own
    expect(clusters.map(c => c.groups.map(g => g.observationIds[0]))).toEqual([[4], [1, 3], [2]]);
    expect(clusters[0].pair).toBeUndefined();
    expect(clusters[1].pair?.mine.name).toBe('Clarkia amoena');
    expect(clusters[1].pair?.theirs.name).toBe('Clarkia gracilis');
  });
});
