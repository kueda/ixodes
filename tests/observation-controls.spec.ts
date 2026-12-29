import { test, expect, type Page } from '@playwright/test';

const mallard = {
  id: 6930, name: 'Anas platyrhynchos', preferred_common_name: 'Mallard', rank: 'species',
  rank_level: 10
};
const gadwall = {
  id: 6933, name: 'Mareca strepera', preferred_common_name: 'Gadwall', rank: 'species',
  rank_level: 10
};

/** Mocks the API and records the taxon_id of every observation search */
async function mockApi(page: Page, total = 1) {
  const taxonIds: (string | null)[] = [];
  await page.route('**api.inaturalist.org/v1/observations?**', route => {
    const query = new URL(route.request().url()).searchParams;
    // The map asks for the bounds separately
    if (!query.has('return_bounds')) taxonIds.push(query.get('taxon_id') || null);
    return route.fulfill({
      json: {
        total_results: total,
        results: [{
          id: 1, taxon: mallard, user: { id: 1, login: 'user1', icon: null }, photos: [],
          sounds: [], comments: [], votes: [], identifications: [], quality_grade: 'research',
          observed_on: '2025-10-01', created_at: '2025-10-01T12:00:00Z'
        }]
      }
    });
  });
  await page.route('**api.inaturalist.org/v1/search?**', route => route.fulfill({
    json: {
      total_results: 2,
      results: [mallard, gadwall].map(taxon => ({ type: 'Taxon', taxon, record: taxon }))
    }
  }));
  await page.route('**api.inaturalist.org/v1/taxa/**', route => route.fulfill({
    json: { total_results: 1, results: [mallard] }
  }));
  return taxonIds;
}

const taxonInput = (page: Page) => page.getByPlaceholder('Taxon');
const options = (page: Page) => page.getByRole('listbox').getByRole('option');
const menu = (page: Page, label: string) => (
  // Not getByLabel, which counts the text of the options as part of the label
  page.locator('label', { has: page.locator(`.label-text:text-is("${label}")`) }).locator('select')
);
const viewButton = (page: Page, name: string) => page.locator('main label', { hasText: name });

test.describe('Search chooser', () => {
  test('searches, selects, and clears', async ({ page }) => {
    const taxonIds = await mockApi(page);
    await page.goto('/observations');
    await expect(page.locator('.observation')).toHaveCount(1);
    await taxonInput(page).pressSequentially('duck');
    await expect(options(page)).toHaveCount(2);
    await options(page).filter({ hasText: 'Gadwall' }).click();
    await expect(taxonInput(page)).toHaveValue(/Gadwall/);
    await expect(options(page).filter({ hasText: 'Gadwall' })).toBeHidden();
    await expect.poll(() => taxonIds.at(-1)).toBe('6933');
    await expect(page).toHaveURL(/taxon_id=6933/);

    await page.getByRole('button', { name: 'Clear value' }).click();
    await expect(taxonInput(page)).toHaveValue('');
    await expect.poll(() => taxonIds.at(-1)).toBe(null);
    await expect(page).not.toHaveURL(/taxon_id/);
  });

  test('names the types of places', async ({ page }) => {
    await mockApi(page);
    const places = [
      { id: 14, display_name: 'California, US', place_type: 8 },
      { id: 54181, display_name: 'UC Berkeley', place_type: 20 },
      { id: 96034, display_name: 'California (custom)', place_type: null },
      { id: 1, display_name: 'Somewhere new', place_type: 9999 }
    ];
    await page.route('**api.inaturalist.org/v1/search?**', route => route.fulfill({
      json: {
        total_results: places.length,
        results: places.map(place => ({ type: 'Place', place, record: place }))
      }
    }));
    await page.goto('/observations');
    await expect(page.locator('.observation')).toHaveCount(1);
    await page.getByPlaceholder('Place', { exact: true }).pressSequentially('cal');
    await expect(options(page)).toHaveText([
      /^\s*California, US\s+State\s*$/,
      /^\s*UC Berkeley\s+Point of Interest\s*$/,
      /^\s*California \(custom\)\s*$/,
      /^\s*Somewhere new\s*$/
    ]);
  });

  test('shows the name of the chosen place without its ID', async ({ page }) => {
    await mockApi(page);
    const place = { id: 14, display_name: 'California, US', place_type: 8 };
    await page.route('**api.inaturalist.org/v1/search?**', route => route.fulfill({
      json: { total_results: 1, results: [{ type: 'Place', place, record: place }] }
    }));
    await page.route('**api.inaturalist.org/v1/places/**', route => route.fulfill({
      json: { total_results: 1, results: [place] }
    }));
    await page.goto('/observations');
    await expect(page.locator('.observation')).toHaveCount(1);
    const input = page.getByPlaceholder('Place', { exact: true });
    await input.pressSequentially('cal');
    await options(page).click();
    await expect(input).toHaveValue('California, US');
    await expect(page).toHaveURL(/place_id=14/);
    await page.reload();
    await expect(input).toHaveValue('California, US');
  });

  test('can be used from the keyboard', async ({ page }) => {
    const taxonIds = await mockApi(page);
    await page.goto('/observations');
    await expect(page.locator('.observation')).toHaveCount(1);
    await taxonInput(page).pressSequentially('duck');
    await expect(options(page)).toHaveCount(2);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect.poll(() => taxonIds.at(-1)).toBe('6930');
  });

  test('shows the options on top of the fields below', async ({ page }) => {
    await mockApi(page);
    await page.goto('/observations');
    await expect(page.locator('.observation')).toHaveCount(1);
    await taxonInput(page).pressSequentially('duck');
    await expect(options(page)).toHaveCount(2);
    const place = (await page.getByPlaceholder('Place').boundingBox())!;
    const isListOnTop = await page.evaluate(([x, y]) => (
      !!document.elementFromPoint(x, y)?.closest('[role="listbox"]')
    ), [place.x + place.width / 2, place.y + place.height / 2]);
    expect(isListOnTop).toBe(true);
  });

  test('shows the taxon from the URL', async ({ page }) => {
    const taxonIds = await mockApi(page);
    await page.goto('/observations#taxon_id=6930');
    await expect(taxonInput(page)).toHaveValue(/Mallard/);
    expect(taxonIds[0]).toBe('6930');
  });
});

test('switches views', async ({ page }) => {
  await mockApi(page);
  await page.goto('/observations');
  await expect(page.locator('.observation')).toBeVisible();
  await viewButton(page, 'Table').click();
  await expect(page.locator('table tbody tr')).toBeVisible();
  await expect(page.locator('.observation')).toBeHidden();
  await expect(page).toHaveURL(/_view=table/);
  await expect(page.getByRole('radio', { name: 'Table' })).toBeChecked();
  await viewButton(page, 'Cards').click();
  await expect(page.locator('.observation')).toBeVisible();
});

test('menus keep showing their default when other settings change', async ({ page }) => {
  const taxonIds = await mockApi(page);
  await page.goto('/observations');
  await expect(page.locator('.observation')).toHaveCount(1);
  await page.getByRole('button', { name: '+ Show other taxon fields' }).click();
  const selected = (label: string) => menu(page, label).locator('option:checked');
  await expect(selected('Order by')).toHaveText('Default');

  await viewButton(page, 'Table').click();
  await expect(page).toHaveURL(/_view=table/);
  await taxonInput(page).pressSequentially('duck');
  await options(page).filter({ hasText: 'Gadwall' }).click();
  await expect.poll(() => taxonIds.at(-1)).toBe('6933');
  await expect(page.locator('table tbody tr')).toHaveCount(1);
  await expect(selected('Order by')).toHaveText('Default');
  await expect(selected('Order')).toHaveText('Default');
  for (const select of await page.locator('aside select').all()) {
    await expect(select.locator('option:checked')).toHaveText(/Default|Any/);
  }
});

test('menus can be set and put back to their default', async ({ page }) => {
  await mockApi(page);
  await page.goto('/observations');
  await expect(page.locator('.observation')).toHaveCount(1);
  const orderBy = menu(page, 'Order by');
  await orderBy.selectOption('Votes');
  await expect(page).toHaveURL(/order_by=votes/);
  await expect(orderBy.locator('option:checked')).toHaveText('Votes');
  await orderBy.selectOption('Default');
  await expect(page).not.toHaveURL(/order_by/);
  await expect(orderBy.locator('option:checked')).toHaveText('Default');

  await page.goto('/observations#order_by=votes&order=asc');
  await page.reload();
  await expect(orderBy.locator('option:checked')).toHaveText('Votes');
});

/** The part of the filters that scrolls */
const filterFields = (page: Page) => page.locator('aside > div').first();

/** How far past its right edge the filters go */
const filterOverflow = (page: Page) => filterFields(page).evaluate(fields => (
  fields.scrollWidth - fields.clientWidth
));

for (const width of [768, 1000, 1280]) {
  test(`filters fit beside observations at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await mockApi(page, 406392457);
    await page.goto('/observations');
    await expect(page.locator('.observation')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Filters', exact: true })).toBeHidden();
    await expect(taxonInput(page)).toBeVisible();
    expect(await filterOverflow(page)).toBe(0);

    // The line above the button to clear filters goes all the way to the observations
    const footer = (await page.locator('aside > div').last().boundingBox())!;
    const card = (await page.locator('.observation').boundingBox())!;
    expect(footer.x + footer.width).toBeCloseTo(card.x, 0);

    // The count and the view switcher both float at the bottom
    await expect(page.locator('#status')).toContainText('406,392,457');
    const count = (await page.locator('#status').boundingBox())!;
    const switcher = (await page.getByRole('radiogroup').boundingBox())!;
    expect(
      count.x + count.width <= switcher.x || count.y + count.height <= switcher.y
    ).toBe(true);

    await page.getByRole('button', { name: '+ Show other date fields' }).click();
    await page.getByRole('button', { name: '+ Show other attribute fields' }).click();
    expect(await filterOverflow(page)).toBe(0);
  });
}

test('filters are behind a button on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const taxonIds = await mockApi(page);
  await page.goto('/observations');
  await expect(page.locator('.observation')).toBeVisible();
  await expect(taxonInput(page)).toBeHidden();
  await expect(page.getByText('1 observations').locator('visible=true')).toHaveCount(1);

  const button = page.getByRole('button', { name: 'Filters', exact: true });
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.observation')).toBeHidden();
  expect(await filterOverflow(page)).toBe(0);
  await taxonInput(page).pressSequentially('duck');
  await options(page).filter({ hasText: 'Gadwall' }).click();
  await expect.poll(() => taxonIds.at(-1)).toBe('6933');

  await button.click();
  await expect(page.locator('.observation')).toBeVisible();
  await expect(taxonInput(page)).toBeHidden();
});

const pixel = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';

for (const width of [320, 360, 430]) {
  test(`shows two cards across at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await mockApi(page);
    await page.route('**api.inaturalist.org/v1/observations?**', route => route.fulfill({
      json: {
        total_results: 3,
        results: [1, 2, 3].map(id => ({
          id, taxon: { ...mallard, preferred_common_name: 'A Duck With an Unusually Long Name' },
          user: { id: 1, login: 'someone_with_a_long_name', icon: pixel },
          photos: [], sounds: [],
          comments: Array(12).fill({}), votes: Array(12).fill({}),
          identifications: Array(12).fill({}), quality_grade: 'needs_id',
          observed_on: '2015-10-15', created_at: '2015-10-15T12:00:00Z'
        }))
      }
    }));
    await page.goto('/observations');
    const cards = page.locator('.observation');
    await expect(cards).toHaveCount(3);
    const [first, second, third] = await Promise.all(
      [0, 1, 2].map(async i => (await cards.nth(i).boundingBox())!)
    );
    expect(second.y).toBe(first.y);
    expect(third.y).toBeGreaterThan(first.y);
    // The same space on both sides
    expect(Math.abs(width - (second.x + second.width) - first.x)).toBeLessThanOrEqual(1);
    const cutOff = await cards.first().locator('footer > a > div').evaluateAll(cells => (
      cells.filter(cell => cell.scrollWidth > cell.clientWidth).length
    ));
    expect(cutOff).toBe(0);
    // Long usernames get cut off instead of the avatar or the date
    const avatar = (await cards.first().locator('footer img').boundingBox())!;
    expect(avatar.width).toBe(avatar.height);
    const date = cards.first().getByTitle('2015-10-15');
    expect(await date.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  });
}

test('shows when results are limited to a map box, and clears it', async ({ page }) => {
  await mockApi(page);
  const boxes: (string | null)[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname === '/v1/observations' && !url.searchParams.has('return_bounds')) {
      boxes.push(url.searchParams.get('nelat'));
    }
  });
  await page.goto('/observations#taxon_id=6930&nelat=46&nelng=-117&swlat=42&swlng=-124');
  await expect(page.locator('.observation')).toBeVisible();
  const box = page.locator('aside').getByText('Inside map box');
  await expect(box).toBeVisible();
  expect(boxes).toEqual(['46']);

  await page.getByRole('button', { name: 'Clear map box' }).click();
  await expect(box).toBeHidden();
  await expect.poll(() => boxes).toEqual(['46', null]);
  await expect(page).not.toHaveURL(/nelat|nelng|swlat|swlng/);
  await expect(page).toHaveURL(/taxon_id=6930/);

  // The fields for the corners do the same thing
  await page.getByRole('button', { name: '+ Show other place fields' }).click();
  for (const [label, value] of [
    ['NE Latitude', '46'], ['NE Longitude', '-117'], ['SW Latitude', '42']
  ]) {
    await page.getByLabel(label).fill(value);
  }
  await expect(box).toBeHidden();
  await page.getByLabel('SW Longitude').fill('0');
  await expect(box).toBeVisible();
});

test('the view switcher is readable in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await mockApi(page);
  await page.goto('/observations');
  await expect(page.locator('.observation')).toBeVisible();
  // Lightness from 0 to 255, whatever format the color is in
  const lightness = (property: string) => viewButton(page, 'Table').evaluate((el, property) => {
    const context = document.createElement('canvas').getContext('2d')!;
    let source: Element | null = el;
    let color = getComputedStyle(source).getPropertyValue(property);
    // Backgrounds come from the closest ancestor that has one
    while (source && (color === 'rgba(0, 0, 0, 0)' || color === 'transparent')) {
      source = source.parentElement;
      if (source) color = getComputedStyle(source).getPropertyValue(property);
    }
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    return (r + g + b) / 3;
  }, property);
  expect(await lightness('color') - await lightness('background-color')).toBeGreaterThan(120);
});

test('quality grades can be combined', async ({ page }) => {
  await mockApi(page);
  const grades: (string | null)[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname === '/v1/observations' && !url.searchParams.has('return_bounds')) {
      grades.push(url.searchParams.get('quality_grade') || null);
    }
  });
  await page.goto('/observations');
  await expect(page.locator('.observation')).toBeVisible();
  const box = (name: string) => (
    page.getByRole('group', { name: 'Quality Grade' }).getByRole('checkbox', { name })
  );
  await box('Needs ID').check();
  await expect.poll(() => grades.at(-1)).toBe('needs_id');
  // The same order no matter which was first, so that saved searches match
  await box('RG').check();
  await expect.poll(() => grades.at(-1)).toBe('research,needs_id');

  await page.reload();
  await expect(box('RG')).toBeChecked();
  await expect(box('Needs ID')).toBeChecked();
  await expect(box('Casual')).not.toBeChecked();

  await box('RG').uncheck();
  await expect.poll(() => grades.at(-1)).toBe('needs_id');
  await box('Needs ID').uncheck();
  await expect.poll(() => grades.at(-1)).toBe(null);
  await expect(page).not.toHaveURL(/quality_grade/);
});

test('iconic taxa can be combined', async ({ page }) => {
  await mockApi(page);
  const taxa: (string | null)[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname === '/v1/observations' && !url.searchParams.has('return_bounds')) {
      taxa.push(url.searchParams.get('iconic_taxa') || null);
    }
  });
  await page.goto('/observations');
  await expect(page.locator('.observation')).toBeVisible();
  await page.getByRole('button', { name: 'Show other taxon fields' }).click();
  const input = page.getByRole('combobox', { name: 'Iconic Taxa' });
  const option = (name: string) => options(page).filter({ hasText: name });
  const removeButton = (name: string) => page.getByRole('button', { name: `Remove ${name}` });

  await input.click();
  await expect(options(page)).toHaveCount(13);
  await option('Insects').click();
  await expect.poll(() => taxa.at(-1)).toBe('Insecta');
  // The menu stays open, and typing narrows it down
  await input.pressSequentially('bir');
  await expect(options(page)).toHaveCount(1);
  await option('Birds').click();
  // The same order no matter which was first, so that saved searches match
  await expect.poll(() => taxa.at(-1)).toBe('Aves,Insecta');
  await expect(input).toHaveValue('');
  await expect(options(page)).toHaveCount(13);
  await expect(option('Birds')).toHaveAttribute('aria-selected', 'true');

  await page.reload();
  await expect(removeButton('Birds')).toBeVisible();
  await expect(removeButton('Insects')).toBeVisible();

  await removeButton('Birds').click();
  await expect.poll(() => taxa.at(-1)).toBe('Insecta');
  await removeButton('Insects').click();
  await expect.poll(() => taxa.at(-1)).toBe(null);
  await expect(page).not.toHaveURL(/iconic_taxa/);
});

test('the count and view switcher are equally far from the sides of the map', async ({ page }) => {
  await mockApi(page);
  await page.goto('/observations');
  await expect(page.locator('.observation')).toHaveCount(1);
  await viewButton(page, 'Map').click();
  await expect(page.locator('.maplibregl-map')).toBeVisible();
  const map = (await page.locator('.maplibregl-map').boundingBox())!;
  const count = (await page.locator('#status').boundingBox())!;
  const switcher = (await page.locator('main [data-part="control"]').last().boundingBox())!;
  const start = count.x - map.x;
  expect(start).toBeGreaterThan(0);
  expect(start).toBeCloseTo(map.x + map.width - (switcher.x + switcher.width), 0);
});

test('chooser icons are as tall as their inputs', async ({ page }) => {
  await mockApi(page);
  await page.goto('/observations');
  await expect(page.locator('.observation')).toHaveCount(1);
  for (const name of ['Taxon', 'Place', 'Observer', 'Project']) {
    const input = page.getByPlaceholder(name, { exact: true });
    const icon = page.locator('.label > div', { has: input }).locator('> :first-child');
    const inputBox = (await input.boundingBox())!;
    const iconBox = (await icon.boundingBox())!;
    expect(iconBox.height, name).toBeCloseTo(inputBox.height, 1);
    expect(iconBox.y, name).toBeCloseTo(inputBox.y, 1);
  }
});

for (const width of [360, 1280]) {
  test(`the button to clear filters stays in view while they scroll at ${width}px`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height: 500 });
    await mockApi(page);
    await page.goto('/observations#taxon_id=6930');
    await expect(page.locator('.observation')).toHaveCount(1);
    if (width < 768) await page.getByRole('button', { name: 'Filters', exact: true }).click();
    const clear = page.getByRole('button', { name: 'Clear filters' });
    await expect(clear).toBeInViewport({ ratio: 1 });
    const last = menu(page, 'Order');
    await expect(last).not.toBeInViewport();
    await filterFields(page).evaluate(fields => fields.scrollTo(0, fields.scrollHeight));
    await expect(clear).toBeInViewport({ ratio: 1 });
    // Below the fields, not on top of them
    await expect(last).toBeInViewport({ ratio: 1 });
    const lastBox = (await last.boundingBox())!;
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual((await clear.boundingBox())!.y);
  });
}

test('every view starts where the filters end', async ({ page }) => {
  await mockApi(page);
  await page.goto('/observations');
  await expect(page.locator('.observation')).toHaveCount(1);
  const filters = (await page.locator('aside').boundingBox())!;
  const count = (await page.locator('#status').boundingBox())!;
  expect(count.x - (filters.x + filters.width)).toBeCloseTo(8, 0);
  for (const [name, selector] of [
    ['Cards', '.observation'], ['Table', 'main table'], ['Map', '.maplibregl-map']
  ]) {
    await viewButton(page, name).click();
    const content = page.locator(selector).first();
    await expect(content).toBeVisible();
    expect((await content.boundingBox())!.x, name).toBeCloseTo(filters.x + filters.width, 0);
  }
});
