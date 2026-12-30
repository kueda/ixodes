import { test, expect, type Page } from '@playwright/test';

const me = { id: 99, login: 'me', icon: null };
const jwt = `x.${btoa(JSON.stringify({ user_id: me.id }))}.x`;
const user123 = { id: 1, login: 'user123', icon: null };
const user456 = { id: 2, login: 'user456', icon: null };

const observations = [1, 2, 3].map(id => ({
  id,
  user: user456,
  taxon: { id, name: `Species ${id}`, preferred_common_name: `Common ${id}`, rank: 'species' },
  photos: [],
  sounds: [],
  comments: id === 1 ? [{ id: 500, body: 'Great find', user: user456 }] : [],
  faves: [{ id: 100 + id, user: user123 }],
  identifications: id === 2 ? [{ id: 300, user: user123, taxon: { id: 9, name: 'Aves', preferred_common_name: 'Birds' } }] : []
}));

function update(id: number, observationId: number, notifierType: string, notifierId: number) {
  return {
    id,
    resource_type: 'Observation',
    resource_id: observationId,
    notifier_type: notifierType,
    notifier_id: notifierId,
    notification: 'activity',
    created_at: new Date(Date.now() - id * 60_000).toISOString()
  };
}

const lowPriority = [
  update(1, 1, 'ActsAsVotable::Vote', 101),
  update(2, 1, 'Comment', 500),
  update(3, 2, 'ActsAsVotable::Vote', 102),
  update(4, 2, 'Identification', 300),
  update(5, 3, 'ActsAsVotable::Vote', 103)
];

// Everything is mocked, so these never touch a real iNaturalist account
async function mockInat(
  page: Page,
  { updates = lowPriority, failingIds = [] as number[], extra = [] as object[] } = {}
) {
  const marked: number[] = [];
  await page.addInitScript(value => localStorage.setItem('ixodes.jwt', value), jwt);
  await page.route('**/users/new_updates.json?**', route => route.fulfill({ json: updates }));
  await page.route('**/v2/users/notification_counts', route => (
    route.fulfill({ json: { updates_count: 0 } })
  ));
  await page.route('**api.inaturalist.org/v1/observations/**', route => {
    expect(new URL(route.request().url()).searchParams.get('per_page')).toBe('200');
    return route.fulfill({ json: { total_results: 3, results: [...observations, ...extra] } });
  });
  await page.route('**/v1/observations/*/viewed_updates', route => {
    const id = Number(route.request().url().match(/observations\/(\d+)/)?.[1]);
    if (failingIds.includes(id)) return route.fulfill({ status: 500 });
    marked.push(id);
    return route.fulfill({ status: 204 });
  });
  await page.route('**api.inaturalist.org/v1/identifications/identifiers?**', route => (
    route.fulfill({ json: { total_results: 1, results: [{ user_id: 1, count: 240 }] } })
  ));
  return marked;
}

const rows = (page: Page) => page.locator('.notification-group');

test('asks signed out users to sign in', async ({ page }) => {
  await page.goto('/notifications');
  await expect(page.getByRole('link', { name: 'Sign in with iNaturalist' })).toBeVisible();
});

test('asks to sign in again when the sign-in has expired', async ({ page }) => {
  await mockInat(page);
  await page.goto('/notifications?by=observation');
  await expect(rows(page)).toHaveCount(3);
  const expired = `x.${btoa(JSON.stringify({ user_id: me.id, exp: 1 }))}.x`;
  await page.evaluate(value => localStorage.setItem('ixodes.jwt', value), expired);
  await page.getByRole('button', { name: 'Mark Common 1 as read' }).click();
  await expect(page.getByText('Your sign-in has expired.')).toBeVisible();
});

test('collapses by user and by observation', async ({ page }) => {
  await mockInat(page);
  await page.goto('/notifications');
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).first()).toContainText('user123 added 1 identification and 3 faves');
  await rows(page).first().locator('summary').click();
  await expect(rows(page).first().getByText('identified as Birds (Aves) on Common 2')).toBeVisible();
  await expect(rows(page).first().getByText('faved Common 1')).toBeVisible();

  await page.getByText('By observation', { exact: true }).click();
  await expect(page).toHaveURL(/by=observation/);
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).first()).toContainText('1 comment and 1 fave from user123 and user456');
});

test('links the photo and taxon to the observation', async ({ page }) => {
  await mockInat(page);
  const url = 'https://www.inaturalist.org/observations/1';
  await page.route(url, route => route.fulfill({ body: 'Observation page' }));
  await page.goto('/notifications?by=observation');
  const row = rows(page).first();
  await expect(row.getByRole('link', { name: 'View Common 1' })).toHaveAttribute('href', url);

  // The taxon is inside the summary, but the rest of the summary still opens the details
  await row.getByText('1 comment and 1 fave').click();
  await expect(row.locator('details')).toHaveAttribute('open');
  await row.locator('summary').getByText('Common 1').click();
  await expect(page).toHaveURL(url);
  await page.goBack();
  await row.getByRole('link', { name: 'View Common 1' }).click();
  await expect(page).toHaveURL(url);
});

test('restyles the name when a refresh brings in a taxon', async ({ page }) => {
  let taxon: object | null = null;
  await mockInat(page, { updates: [update(5, 3, 'ActsAsVotable::Vote', 103)] });
  await page.route('**api.inaturalist.org/v1/observations/**', route => route.fulfill({
    json: { total_results: 1, results: [{ ...observations[2], taxon }] }
  }));
  await page.goto('/notifications?by=observation');
  await expect(rows(page).first()).toContainText('Unknown');

  taxon = { id: 3, name: 'Anas acuta', preferred_common_name: 'Pintail', rank: 'species' };
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(rows(page).first()).toContainText('Pintail');
  // The scientific name is smaller when it's below a common name
  await expect(rows(page).first().getByText('Anas acuta')).toHaveCSS('font-size', '12px');
});

test('keeps entries to one line and puts the ones with comments first', async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 800 });
  const taxon = {
    id: 40, name: 'Pardosa', rank: 'genus', rank_level: 20,
    preferred_common_name: 'Thin-legged Wolf Spiders With an Unusually Long Name'
  };
  await mockInat(page, {
    updates: [
      update(1, 8, 'Identification', 801),
      update(2, 8, 'Comment', 802),
      update(3, 8, 'Identification', 803),
      update(4, 8, 'Identification', 804)
    ],
    extra: [{
      ...observations[0], id: 8, taxon,
      comments: [{ id: 802, body: 'Look at the legs', user: user123 }],
      identifications: [
        { id: 801, user: user123, taxon },
        { id: 803, user: user123, taxon, body: 'Just a guess' },
        { id: 804, user: user123, taxon: { id: 41, name: 'Araneae', rank: 'order' } }
      ]
    }]
  });
  await page.goto('/notifications');
  await rows(page).first().locator('summary').click();
  const entries = rows(page).first().locator('details li');
  await expect(entries).toHaveText([
    /commented on Thin-legged.*Look at the legs/,
    /identified as Thin-legged.*Just a guess/,
    // Only says what the observation is if that's not what they identified it as
    /identified as Thin-legged[^)]*\(genus Pardosa\)\s*\d+m/,
    /identified as Araneae on Thin-legged/
  ]);
  await expect(entries.locator('svg')).toHaveCount(2);
  await expect(entries.nth(0).locator('svg')).toBeVisible();
  await expect(entries.nth(1).locator('svg')).toBeVisible();

  const list = (await rows(page).first().locator('details').boundingBox())!;
  for (const entry of await entries.all()) {
    const link = (await entry.getByRole('link').boundingBox())!;
    const time = (await entry.locator('time').boundingBox())!;
    expect(link.height).toBeLessThan(30);
    expect(Math.abs(time.y - link.y)).toBeLessThan(5);
    expect(time.x).toBeGreaterThanOrEqual(link.x + link.width);
    expect(time.x + time.width).toBeLessThanOrEqual(list.x + list.width + 1);
  }
});

test('long names stay beside the triangle', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const taxon = {
    id: 40, name: 'Diadophis punctatus amabilis', rank: 'subspecies', rank_level: 5,
    preferred_common_name: 'Pacific Ringneck Snake With an Unusually Long Name'
  };
  await mockInat(page, {
    updates: [update(1, 8, 'ActsAsVotable::Vote', 101), lowPriority[4]],
    extra: [{ ...observations[0], id: 8, taxon }]
  });
  await page.goto('/notifications?by=observation');
  await expect(rows(page)).toHaveCount(2);
  const lefts: number[] = [];
  for (const [i, name] of ['Pacific Ringneck', 'Common 3'].entries()) {
    const summary = rows(page).nth(i).locator('summary');
    const triangle = (await summary.locator('svg').boundingBox())!;
    const text = (await summary.getByText(name).boundingBox())!;
    expect(text.x).toBeGreaterThanOrEqual(triangle.x + triangle.width);
    expect(text.y).toBeLessThan(triangle.y);
    expect(text.y + text.height).toBeGreaterThan(triangle.y + triangle.height);
    lefts.push(text.x);
  }
  expect(lefts[0]).toBe(lefts[1]);
});

const duck = {
  id: 4, name: 'Anas', preferred_common_name: 'Dabbling Ducks', rank: 'genus', rank_level: 20,
  ancestor_ids: [1, 4]
};
const oak = { id: 8, name: 'Quercus', rank: 'genus', rank_level: 20, ancestor_ids: [2, 8] };
const important = {
  updates: [
    update(6, 6, 'Identification', 602),
    { ...update(7, 5, 'Comment', 500), notification: 'mention' },
    update(8, 4, 'Comment', 400),
    update(9, 4, 'ActsAsVotable::Vote', 401),
    ...lowPriority
  ],
  extra: [
    {
      ...observations[0], id: 4, user: me, taxon: duck,
      comments: [{ id: 400, body: 'Where was this?', user: user456 }],
      faves: [{ id: 401, user: user123 }]
    },
    {
      ...observations[0], id: 5, taxon: duck,
      comments: [{ id: 500, body: 'What do you think, @me?', user: user456 }]
    },
    {
      ...observations[0], id: 6, taxon: duck, comments: [],
      identifications: [
        { id: 601, user: me, taxon: duck, current: true },
        { id: 602, user: user456, taxon: oak, current: true }
      ]
    }
  ]
};

test('puts messages, mentions, and disagreements first', async ({ page }) => {
  await mockInat(page, important);
  await page.goto('/notifications');
  const attention = page.locator('.attention-group');
  await expect(attention).toHaveCount(3);
  await expect(attention.nth(0)).toContainText('Where was this?');
  await expect(attention.nth(0)).toContainText('Also 1 fave');
  await expect(attention.nth(1)).toContainText('Mentioned you');
  await expect(attention.nth(2)).toContainText('Disagrees with you');
  const comparison = attention.nth(2).locator('details');
  await expect(comparison).toContainText('Dabbling Ducks (Genus Anas)', { useInnerText: true });
  await expect(comparison.locator('a i')).toHaveText(['Anas', 'Quercus']);
  await expect(rows(page).first()).toContainText('user123 added 1 identification and 3 faves');
});

test('marking everything else as read leaves what needs a look', async ({ page }) => {
  const marked = await mockInat(page, important);
  await page.goto('/notifications');
  await page.getByRole('button', { name: 'Mark everything else read' }).click();
  expect(marked).toEqual([]);
  await page.getByRole('button', { name: 'Mark 3 observations as read' }).click();
  await expect(rows(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Stop' })).toBeHidden();
  await expect(page.locator('.attention-group')).toHaveCount(3);
  expect([...marked].sort()).toEqual([1, 2, 3]);
});

test('filters everything else to my observations with either grouping', async ({ page }) => {
  const marked = await mockInat(page, {
    updates: [...important.updates, update(10, 10, 'ActsAsVotable::Vote', 1001)],
    extra: [
      ...important.extra,
      { ...observations[0], id: 10, user: me, comments: [], faves: [{ id: 1001, user: user123 }] }
    ]
  });
  await page.goto('/notifications?by=observation');
  const attention = page.locator('.attention-group');
  await expect(attention).toHaveCount(3);
  await expect(rows(page)).toHaveCount(4);

  await page.getByRole('checkbox', { name: 'Only your observations' }).check();
  await expect(page).toHaveURL('/notifications?by=observation&mine=true');
  await expect(rows(page)).toHaveCount(1);
  // These are important no matter whose observations they're about
  await expect(attention).toHaveCount(3);

  await page.getByText('By user', { exact: true }).click();
  await expect(page).toHaveURL('/notifications?mine=true');
  await expect(page.getByRole('radio', { name: 'By user' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'By observation' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Only your observations' })).toBeChecked();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('user123 added 1 fave');

  // Marking things as read leaves what's filtered out alone
  await page.getByRole('button', { name: 'Mark these read' }).click();
  await page.getByRole('button', { name: 'Mark 1 observation as read' }).click();
  await expect(page.getByText('Nothing else is about your observations.')).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
  expect(marked).toEqual([10]);
  await page.getByRole('checkbox', { name: 'Only your observations' }).uncheck();
  await expect(page).toHaveURL('/notifications');
  await expect(attention).toHaveCount(3);
  await expect(rows(page)).toHaveCount(2);
});

test('loads the next batch after marking when iNat had more', async ({ page }) => {
  await mockInat(page);
  let requests = 0;
  await page.route('**/users/new_updates.json?**', route => {
    requests += 1;
    // Each batch takes three requests, and 200 updates is as many as iNat returns
    return route.fulfill({
      json: requests <= 3 ? Array(200).fill(lowPriority[4]) : [lowPriority[2]]
    });
  });
  await page.goto('/notifications?by=observation');
  await page.getByRole('button', { name: 'Mark Common 3 as read' }).click();
  await expect(rows(page).first()).toContainText('Common 2');
  expect(requests).toBe(6);
});

test('marks one observation as read', async ({ page }) => {
  const marked = await mockInat(page);
  await page.goto('/notifications?by=observation');
  await page.getByRole('button', { name: 'Mark Common 1 as read' }).click();
  await expect(rows(page)).toHaveCount(2);
  expect(marked).toEqual([1]);
});

test('can skip observations shared with other people', async ({ page }) => {
  const marked = await mockInat(page);
  await page.goto('/notifications');
  await page.getByRole('button', { name: 'Mark user123 as read' }).click();
  await expect(page.getByText('1 notification from other people')).toBeVisible();
  expect(marked).toEqual([]);
  await page.getByRole('button', { name: 'Skip shared observations' }).click();
  await expect(rows(page).first()).toContainText('user123 added 1 fave');
  await expect(page.getByRole('button', { name: 'Stop' })).toBeHidden();
  expect([...marked].sort()).toEqual([2, 3]);
});

test('can mark everything from a user as read', async ({ page }) => {
  const marked = await mockInat(page);
  await page.goto('/notifications');
  await page.getByRole('button', { name: 'Mark user123 as read' }).click();
  await page.getByRole('button', { name: 'Mark all' }).click();
  await expect(page.getByText('No unread notifications.')).toBeVisible();
  expect([...marked].sort()).toEqual([1, 2, 3]);
});

test('marks several at once and can stop partway through', async ({ page }) => {
  await mockInat(page, {
    updates: Array.from({ length: 8 }, (_, i) => update(i + 1, i + 1, 'ActsAsVotable::Vote', 101))
  });
  const started: string[] = [];
  let respond = () => {};
  const responding = new Promise<void>(resolve => { respond = resolve; });
  await page.route('**/v1/observations/*/viewed_updates', async route => {
    started.push(route.request().url());
    await responding;
    await route.fulfill({ status: 204 });
  });
  await page.goto('/notifications');
  await page.getByRole('button', { name: 'Mark everything else read' }).click();
  await page.getByRole('button', { name: 'Mark 8 observations as read' }).click();
  await expect.poll(() => started.length).toBe(5);
  await page.getByRole('button', { name: 'Stop' }).click();
  respond();
  await expect(page.getByRole('button', { name: 'Stop' })).toBeHidden();
  // The ones already on their way still count, but the rest don't get sent
  await page.getByText('By observation', { exact: true }).click();
  await expect(rows(page)).toHaveCount(3);
  expect(started).toHaveLength(5);
});

test('keeps notifications that could not be marked as read', async ({ page }) => {
  await mockInat(page, { failingIds: [1] });
  await page.goto('/notifications?by=observation');
  await page.getByRole('button', { name: 'Mark Common 1 as read' }).click();
  await expect(page.getByText("1 observation couldn't be marked as read")).toBeVisible();
  await expect(rows(page)).toHaveCount(3);
});

const lineage = [
  { id: 1, name: 'Animalia', rank: 'kingdom', rank_level: 70, ancestor_ids: [1] },
  { id: 2, name: 'Anatidae', rank: 'family', rank_level: 30, ancestor_ids: [1, 2] }
];
const mallard = {
  id: 14, name: 'Anas platyrhynchos', preferred_common_name: 'Mallard', rank: 'species',
  rank_level: 10, ancestor_ids: [1, 2, 14], ancestors: lineage
};
const gadwall = {
  id: 16, name: 'Mareca strepera', preferred_common_name: 'Gadwall', rank: 'species',
  rank_level: 10, ancestor_ids: [1, 2, 16], ancestors: lineage
};

async function mockDisagreement(page: Page, { comments = [] as object[], status = 204 } = {}) {
  const updates = [update(1, 9, 'Identification', 902)];
  if (comments.length > 0) updates.push(update(2, 9, 'Comment', 900));
  const marked = await mockInat(page, {
    updates,
    extra: [{
      ...observations[0], id: 9, user: me, taxon: gadwall, comments,
      identifications: [
        {
          id: 901, user: me, taxon: mallard, current: true, category: 'maverick',
          created_at: '2020-05-15T00:00:00Z'
        },
        { id: 902, user: user456, taxon: gadwall, current: true },
        { id: 903, user: user123, taxon: gadwall, current: true }
      ]
    }]
  });
  const sent: unknown[] = [];
  await page.route(/\/v1\/identifications(\/\d+)?$/, route => {
    const request = route.request();
    sent.push([request.method(), new URL(request.url()).pathname, request.postDataJSON()]);
    return route.fulfill({ status });
  });
  await page.goto('/notifications');
  return { marked, sent };
}

test('compares a disagreement with my ID', async ({ page }) => {
  await mockDisagreement(page);
  const panel = page.locator('.disagreement');
  await expect(panel).toContainText('Community disagrees with you');
  await expect(panel.getByRole('listitem').filter({ hasText: '2 Gadwall' })).toBeVisible();
  await expect(panel.getByText('You differ at species, both in Anatidae')).toBeVisible();
  // Open by default, and says who and when without a separate sentence
  const comparison = panel.locator('details');
  await expect(comparison.getByText("you May '20")).toBeVisible();
  await expect(comparison.getByText('user456')).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'In common' })).toBeVisible();
  await expect(page.locator('.attention-group')).not.toContainText('you said');
  await expect(panel.getByRole('link', { name: 'Anatidae' }))
    .toHaveAttribute('href', 'https://www.inaturalist.org/taxa/2');
  // Only taxa that aren't already someone's ID here
  await expect(panel.getByRole('button', { name: 'Add ID' })).toHaveCount(2);
  const boxes = await Promise.all(['Anatidae', 'Animalia'].map(
    name => panel.getByRole('link', { name }).boundingBox()
  ));
  expect(boxes[0]?.x).toBe(boxes[1]?.x);
});

test('shows what someone wrote with a disagreeing ID', async ({ page }) => {
  await mockInat(page, {
    updates: [update(1, 9, 'Identification', 902)],
    extra: [{
      ...observations[0], id: 9, taxon: gadwall, comments: [],
      identifications: [
        { id: 901, user: me, taxon: mallard, current: true },
        { id: 902, user: user456, taxon: gadwall, current: true, body: 'Note the speculum' }
      ]
    }]
  });
  await page.goto('/notifications');
  await expect(page.getByText('Note the speculum')).toBeVisible();
  await expect(page.locator('.disagreement')).toBeVisible();
});

test('withdraws my ID, marks it read, and can undo', async ({ page }) => {
  const { marked, sent } = await mockDisagreement(page);
  await page.getByRole('button', { name: 'Withdraw your ID' }).click();
  await expect(page.getByText('You withdrew your ID. Marked as read.')).toBeVisible();
  expect(marked).toEqual([9]);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Withdraw your ID' })).toBeVisible();
  expect(sent).toEqual([
    ['PUT', '/v1/identifications/901', { identification: { current: false } }],
    ['PUT', '/v1/identifications/901', { identification: { current: true } }]
  ]);
});

test('agrees without asking about disagreement', async ({ page }) => {
  const { sent } = await mockDisagreement(page);
  await page.getByRole('button', { name: 'Agree with Gadwall' }).click();
  await expect(page.getByText('You changed your ID to Gadwall.')).toBeVisible();
  expect(sent).toEqual([
    ['POST', '/v1/identifications', { identification: { observation_id: 9, taxon_id: 16 } }]
  ]);
});

for (const [answer, disagreement] of [["I don't know", false], ['No, but', true]] as const) {
  test(`asks what a broader ID means: ${answer}`, async ({ page }) => {
    const { sent } = await mockDisagreement(page);
    await page.getByRole('button', { name: 'Add ID: Anatidae' }).click();
    expect(sent).toEqual([]);
    await page.getByRole('button', { name: answer }).click();
    await expect(page.getByText('You changed your ID to Anatidae.')).toBeVisible();
    expect(sent).toEqual([
      ['POST', '/v1/identifications', {
        identification: { observation_id: 9, taxon_id: 2, disagreement }
      }]
    ]);
  });
}

test('leaves messages unread after withdrawing', async ({ page }) => {
  const { marked } = await mockDisagreement(page, {
    comments: [{ id: 900, body: 'Are you sure?', user: user456 }]
  });
  await page.getByRole('button', { name: 'Withdraw your ID' }).click();
  await expect(page.getByText('You withdrew your ID.')).toBeVisible();
  await expect(page.getByText('Are you sure?')).toBeVisible();
  expect(marked).toEqual([]);
});

test('reports a failed withdrawal without marking anything read', async ({ page }) => {
  const { marked } = await mockDisagreement(page, { status: 500 });
  await page.getByRole('button', { name: 'Withdraw your ID' }).click();
  await expect(page.getByText("That didn't work")).toBeVisible();
  await expect(page.getByRole('button', { name: 'Withdraw your ID' })).toBeEnabled();
  expect(marked).toEqual([]);
});

test('groups disagreements about the same species', async ({ page }) => {
  const amoena = {
    id: 21, name: 'Clarkia amoena', rank: 'species', rank_level: 10, ancestor_ids: [21]
  };
  const gracilis = {
    id: 22, name: 'Clarkia gracilis', rank: 'species', rank_level: 10, ancestor_ids: [22]
  };
  const sonomensis = {
    id: 23, name: 'Clarkia gracilis sonomensis', rank: 'subspecies', rank_level: 5,
    ancestor_ids: [22, 23], ancestors: [gracilis]
  };
  await mockInat(page, {
    updates: [update(1, 7, 'Identification', 702), update(2, 8, 'Identification', 802)],
    extra: [[7, gracilis], [8, sonomensis]].map(([id, theirs]) => ({
      ...observations[0], id, user: me, taxon: amoena, comments: [],
      identifications: [
        { id: Number(id) * 100 + 1, user: me, taxon: amoena, current: true },
        { id: Number(id) * 100 + 2, user: user123, taxon: theirs, current: true }
      ]
    }))
  });
  const counted: (string | null)[] = [];
  await page.route('**api.inaturalist.org/v1/identifications/identifiers?**', route => {
    const params = new URL(route.request().url()).searchParams;
    counted.push(`${params.get('user_id')} ${params.get('taxon_id')}`);
    return route.fulfill({ json: { total_results: 1, results: [{ user_id: 1, count: 240 }] } });
  });
  await page.goto('/notifications');
  await expect(page.getByRole('heading', { name: 'Clarkia amoena or Clarkia gracilis?' }))
    .toContainText('2 observations');
  const comparisons = page.locator('.disagreement details');
  await expect(comparisons.nth(0)).toHaveAttribute('open');
  await expect(comparisons.nth(1)).not.toHaveAttribute('open');
  await expect(comparisons.nth(0)).toContainText('240 IDs of Clarkia gracilis for others');
  await expect(page.locator('.attention-group').nth(1))
    .toContainText('Clarkia gracilis ssp. sonomensis');
  // Same person and species, so there's no need to ask twice
  expect(counted).toEqual(['1 22']);

  // Dealing with the first one opens the next
  await page.getByRole('button', { name: 'Withdraw your ID' }).first().click();
  await expect(page.locator('.disagreement details').first()).toHaveAttribute('open');
});

test('keeps the comparison aligned with long names and several identifiers', async ({ page }) => {
  const fungi = {
    id: 31, name: 'Agaricomycetes', rank: 'class', rank_level: 50, ancestor_ids: [31],
    preferred_common_name: 'Mushrooms, Bracket Fungi, Puffballs, and Allies of Every Kind'
  };
  // Only one has a photo, which shouldn't affect the alignment
  const mine = {
    id: 32, name: 'Entoloma medianox', rank: 'species', rank_level: 10, ancestor_ids: [31, 32],
    ancestors: [fungi], default_photo: { medium_url: '/favicon.png' }
  };
  const theirs = {
    id: 33, name: 'Entoloma ferruginans', rank: 'species', rank_level: 10,
    ancestor_ids: [31, 33], ancestors: [fungi]
  };
  await mockInat(page, {
    updates: [update(1, 7, 'Identification', 702), update(2, 7, 'Identification', 703)],
    extra: [{
      ...observations[0], id: 7, user: me, taxon: mine, comments: [],
      identifications: [
        { id: 701, user: me, taxon: mine, current: true },
        { id: 702, user: user123, taxon: theirs, current: true },
        { id: 703, user: user456, taxon: theirs, current: true }
      ]
    }]
  });
  await page.goto('/notifications');
  const comparison = page.locator('.disagreement details');
  await expect(comparison.getByText('for others')).toHaveCount(2);
  const top = async (name: string) => (
    (await comparison.getByRole('link', { name }).boundingBox())?.y
  );
  expect(await top('Entoloma medianox')).toBe(await top('Entoloma ferruginans'));

  const link = await comparison.getByRole('link', { name: 'Agaricomycetes' }).boundingBox();
  const button = await comparison.getByRole('button', { name: 'Agaricomycetes' }).boundingBox();
  expect(link!.height).toBeLessThan(30);
  expect(button!.x).toBeGreaterThanOrEqual(link!.x + link!.width);
  // The common name gets cut off before the scientific name does
  const scientificName = comparison.getByRole('link', { name: 'Agaricomycetes' })
    .locator('.truncate').last();
  await expect(scientificName).toContainText('Agaricomycetes');
  // Compare fractional widths, since losing even part of a pixel adds an ellipsis
  expect(await scientificName.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect().width - el.getBoundingClientRect().width;
  })).toBeLessThanOrEqual(0);
});
