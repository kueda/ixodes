import { test, expect, type Page } from '@playwright/test';

const taxa = [
  { id: 6930, name: 'Anas platyrhynchos', preferred_common_name: 'Mallard' },
  { id: 6933, name: 'Mareca strepera', preferred_common_name: 'Gadwall' }
].map(taxon => ({ ...taxon, rank: 'species', rank_level: 10 }));

/** Mocks the API and records the query of every observation search */
async function mockApi(page: Page) {
  const searches: URLSearchParams[] = [];
  await page.route('**api.inaturalist.org/v1/**', route => (
    route.fulfill({ json: { total_results: 0, results: [] } })
  ));
  await page.route('**api.inaturalist.org/v1/observations?**', route => {
    const query = new URL(route.request().url()).searchParams;
    if (!query.has('return_bounds')) searches.push(query);
    return route.fulfill({
      json: {
        total_results: 1,
        results: [{
          id: 1, taxon: taxa[0], user: { id: 1, login: 'user1', icon: null }, photos: [],
          sounds: [], comments: [], votes: [], identifications: [], quality_grade: 'research',
          observed_on: '2025-10-01', created_at: '2025-10-01T12:00:00Z'
        }]
      }
    });
  });
  await page.route('**api.inaturalist.org/v1/taxa/**', route => {
    const id = Number(new URL(route.request().url()).pathname.split('/').pop());
    return route.fulfill({
      json: { total_results: 1, results: taxa.filter(taxon => taxon.id === id) }
    });
  });
  return searches;
}

const section = (page: Page) => page.getByRole('group', { name: 'Saved searches' });
const saveButton = (page: Page) => section(page).getByRole('button', { name: 'Save this search' });
const saved = (page: Page, name: string) => (
  section(page).getByRole('button', { name, exact: true })
);
const taxonInput = (page: Page) => page.getByPlaceholder('Taxon');

async function open(page: Page, hash = '') {
  // Changing only the hash wouldn't reload the page
  await page.goto('about:blank');
  await page.goto(`/observations${hash}`);
  await expect(page.locator('.observation')).toHaveCount(1);
}

async function save(page: Page, name: string) {
  await saveButton(page).click();
  await page.getByLabel('Name').fill(name);
  await page.keyboard.press('Enter');
  await expect(saved(page, name)).toBeVisible();
}

test('saves a search and runs it later', async ({ page }) => {
  const searches = await mockApi(page);
  await open(page, '#taxon_id=6930&photos=true&order_by=votes&_view=table');
  await save(page, 'Popular mallards');
  await expect(saved(page, 'Popular mallards')).toHaveAttribute('aria-current', 'true');
  await expect(saveButton(page)).toBeDisabled();

  await open(page, '#taxon_id=6933&observed_on=2025-10-01&lat=5');
  await expect(taxonInput(page)).toHaveValue(/Gadwall/);
  await expect(saved(page, 'Popular mallards')).not.toHaveAttribute('aria-current');
  const before = searches.length;
  await saved(page, 'Popular mallards').click();
  await expect(taxonInput(page)).toHaveValue(/Mallard/);
  await expect(page.getByLabel('Observed on')).toHaveValue('');
  await expect(saved(page, 'Popular mallards')).toHaveAttribute('aria-current', 'true');
  // Views aren't part of the search
  await expect(page.getByRole('radio', { name: 'Cards' })).toBeChecked();
  await page.waitForTimeout(300);
  expect(searches.length).toBe(before + 1);
  const query = searches.at(-1)!;
  expect(query.get('taxon_id')).toBe('6930');
  expect(query.get('photos')).toBe('true');
  expect(query.get('order_by')).toBe('votes');
  expect(query.get('observed_on')).toBeNull();
  expect(query.get('lat')).toBeNull();

  await page.getByRole('button', { name: '+ Show other attribute fields' }).click();
  await expect(page.getByRole('row', { name: 'Has photos' }).getByLabel('Yes')).toBeChecked();

  await page.goBack();
  await expect(taxonInput(page)).toHaveValue(/Gadwall/);
});

test('clears the fields a saved search does not use', async ({ page }) => {
  await mockApi(page);
  await open(page, '#quality_grade=needs_id');
  await save(page, 'Needs ID');
  await open(page, '#taxon_id=6933');
  await expect(taxonInput(page)).toHaveValue(/Gadwall/);
  await saved(page, 'Needs ID').click();
  await expect(page.getByRole('checkbox', { name: 'Needs ID' })).toBeChecked();
  await expect(taxonInput(page)).toHaveValue('');
});

test('only offers to save when there is something to save', async ({ page }) => {
  await mockApi(page);
  await open(page);
  await expect(saveButton(page)).toBeDisabled();
  await page.getByRole('checkbox', { name: 'RG' }).check();
  await expect(saveButton(page)).toBeEnabled();
  await saveButton(page).click();
  await expect(page.getByLabel('Name')).toBeFocused();
  await expect(section(page).getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Name')).toBeHidden();
});

test('replaces a saved search with the same name', async ({ page }) => {
  await mockApi(page);
  await open(page, '#taxon_id=6930');
  await save(page, 'Ducks');
  await open(page, '#taxon_id=6933');
  await saveButton(page).click();
  await page.getByLabel('Name').fill('Ducks');
  await section(page).getByRole('button', { name: 'Replace' }).click();
  await expect(saved(page, 'Ducks')).toHaveCount(1);
  await expect(saved(page, 'Ducks')).toHaveAttribute('aria-current', 'true');
});

test('deletes a saved search after confirming', async ({ page }) => {
  await mockApi(page);
  await open(page, '#taxon_id=6930');
  await save(page, 'Ducks');
  const remove = section(page).getByRole('button', { name: 'Delete Ducks' });
  page.once('dialog', dialog => dialog.dismiss());
  await remove.click();
  await expect(saved(page, 'Ducks')).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await remove.click();
  await expect(saved(page, 'Ducks')).toBeHidden();
  await page.reload();
  await expect(page.locator('.observation')).toHaveCount(1);
  await expect(saved(page, 'Ducks')).toBeHidden();
});

test('keeps searches saved in another tab', async ({ page, context }) => {
  await mockApi(page);
  await open(page, '#taxon_id=6930');
  const other = await context.newPage();
  await mockApi(other);
  await open(other, '#taxon_id=6933');
  await save(other, 'Gadwalls');
  await expect(saved(page, 'Gadwalls')).toBeVisible();
  await save(page, 'Mallards');
  await expect(saved(other, 'Mallards')).toBeVisible();
  await expect(saved(other, 'Gadwalls')).toBeVisible();
});

test('shows the observations after picking a saved search on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await mockApi(page);
  await open(page, '#taxon_id=6930');
  const filters = page.getByRole('button', { name: 'Filters', exact: true });
  await filters.click();
  const name = 'A very long name for a search that could never fit on one line of a phone';
  await save(page, name);
  expect(await page.locator('aside').evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  await page.getByRole('checkbox', { name: 'RG' }).check();
  await saved(page, name).click();
  await expect(page.locator('.observation')).toBeVisible();
  await expect(filters).toHaveAttribute('aria-expanded', 'false');
});

test('attribute choices survive a reload', async ({ page }) => {
  await mockApi(page);
  await open(page);
  await page.getByRole('button', { name: '+ Show other attribute fields' }).click();
  const no = page.getByRole('row', { name: 'Has photos' }).getByLabel('No');
  await no.check();
  await expect(page).toHaveURL(/photos=false/);
  await page.waitForTimeout(300);
  await expect(no).toBeChecked();
  await page.reload();
  await expect(no).toBeChecked();
});

test('clears all the filters at once', async ({ page }) => {
  const searches = await mockApi(page);
  await open(page);
  const clear = page.getByRole('button', { name: 'Clear filters' });
  await expect(clear).toBeDisabled();

  await open(page, '#taxon_id=6930&observed_on=2025-10-01&quality_grade=needs_id&order_by=votes'
    + '&nelat=46&nelng=-117&swlat=42&swlng=-124&_view=table&_expanded=place-fields');
  await expect(taxonInput(page)).toHaveValue(/Mallard/);
  await save(page, 'Mallards');
  const before = searches.length;
  await clear.click();
  await expect(clear).toBeDisabled();
  await expect(taxonInput(page)).toHaveValue('');
  await expect(page.getByLabel('Observed on')).toHaveValue('');
  await expect(page.getByLabel('NE Latitude')).toHaveValue('');
  await expect(page.getByRole('checkbox', { name: 'Needs ID' })).not.toBeChecked();
  await expect(saved(page, 'Mallards')).not.toHaveAttribute('aria-current');
  // It only clears filters
  await expect(page.getByRole('radio', { name: 'Table' })).toBeChecked();
  await page.waitForTimeout(300);
  expect(searches.length).toBe(before + 1);
  for (const param of ['taxon_id', 'observed_on', 'quality_grade', 'order_by', 'nelat']) {
    expect(searches.at(-1)!.get(param) || null).toBeNull();
  }

  await page.goBack();
  await expect(saved(page, 'Mallards')).toHaveAttribute('aria-current', 'true');
  await expect(taxonInput(page)).toHaveValue(/Mallard/);
});

test('keeps the filters open after clearing them on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await mockApi(page);
  await open(page, '#taxon_id=6930');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(taxonInput(page)).toBeVisible();
  await expect(taxonInput(page)).toHaveValue('');
});

test('updates a saved search with the current filters', async ({ page }) => {
  const searches = await mockApi(page);
  await open(page, '#taxon_id=6933');
  await save(page, 'Gadwalls');
  await open(page, '#taxon_id=6930');
  await save(page, 'Ducks');
  const update = section(page).getByRole('button', { name: 'Update Ducks' });
  // It already has these filters
  await expect(update).toBeDisabled();

  await page.getByRole('checkbox', { name: 'RG' }).check();
  await expect(saved(page, 'Ducks')).not.toHaveAttribute('aria-current');
  page.once('dialog', dialog => dialog.dismiss());
  await update.click();
  await expect(saved(page, 'Ducks')).not.toHaveAttribute('aria-current');

  let message = '';
  page.once('dialog', dialog => {
    message = dialog.message();
    return dialog.accept();
  });
  await update.click();
  await expect(saved(page, 'Ducks')).toHaveAttribute('aria-current', 'true');
  expect(message).toContain('Ducks');
  await expect(update).toBeDisabled();

  // There's nothing to update it with
  await open(page);
  await expect(update).toBeDisabled();
  await saved(page, 'Ducks').click();
  await expect.poll(() => searches.at(-1)!.get('quality_grade')).toBe('research');
  expect(searches.at(-1)!.get('taxon_id')).toBe('6930');
  await saved(page, 'Gadwalls').click();
  await expect.poll(() => searches.at(-1)!.get('taxon_id')).toBe('6933');
  expect(searches.at(-1)!.get('quality_grade') || null).toBeNull();
});

test('long names do not widen the filters', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ixodes.savedSearches', JSON.stringify([
    { name: 'a very long name '.repeat(10), query: 'taxon_id=3' }
  ])));
  await page.goto('/observations');
  await expect(section(page).getByRole('listitem')).toHaveCount(1);
  const box = (await section(page).boundingBox())!;
  const deleteBox = (await section(page).getByRole('button', { name: /^Delete/ }).boundingBox())!;
  expect(deleteBox.x + deleteBox.width).toBeLessThan(box.x + box.width);
  const filters = page.locator('#observation-filters > div').first();
  expect(await filters.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
});

test('stops using a saved search', async ({ page }) => {
  await mockApi(page);
  await open(page, '#taxon_id=6933');
  await save(page, 'Gadwalls');
  await open(page, '#taxon_id=6930');
  await save(page, 'Ducks');
  const stop = (name: string) => (
    section(page).getByRole('button', { name: `Stop using ${name}` })
  );
  // Only the one in use
  await expect(stop('Gadwalls')).toBeDisabled();
  await stop('Ducks').click();
  await expect(taxonInput(page)).toHaveValue('');
  await expect(page).not.toHaveURL(/taxon_id/);
  await expect(stop('Ducks')).toBeDisabled();
  // It's still saved
  await expect(saved(page, 'Ducks')).toBeVisible();
  await expect(saved(page, 'Ducks')).not.toHaveAttribute('aria-current');
});
