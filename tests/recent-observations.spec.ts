import { test, expect, type Page } from '@playwright/test';

/** Mocks the API and records the query of everything that depends on the filters */
async function mockApi(page: Page) {
  const searches: URLSearchParams[] = [];
  const bounds: URLSearchParams[] = [];
  const tiles: URLSearchParams[] = [];
  await page.route('**api.inaturalist.org/v1/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/v1/observations') {
      (url.searchParams.has('return_bounds') ? bounds : searches).push(url.searchParams);
    }
    return route.fulfill({ json: { total_results: 0, results: [] } });
  });
  await page.route('**tiles.inaturalist.org/**', route => {
    tiles.push(new URL(route.request().url()).searchParams);
    return route.fulfill({ status: 204 });
  });
  return { searches, bounds, tiles };
}

const menu = (page: Page, label: string) => (
  page.locator('label', { has: page.locator(`.label-text:text-is("${label}")`) }).locator('select')
);

test('a saved search for recent observations moves along with the date', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 22, 12));
  const { searches } = await mockApi(page);
  await page.goto('/observations#place_id=14');
  await expect.poll(() => searches.length).toBe(1);
  await menu(page, 'Recently observed').selectOption('Last 2 weeks');
  await expect.poll(() => searches.at(-1)!.get('d1')).toBe('2026-12-08');
  await menu(page, 'Order by').selectOption('Date observed');
  await expect.poll(() => searches.at(-1)!.get('order_by')).toBe('observed_on');
  expect(searches.at(-1)!.get('d1')).toBe('2026-12-08');
  expect(searches.at(-1)!.get('place_id')).toBe('14');
  // It isn't something the API knows about
  expect(searches.at(-1)!.has('observed_within')).toBe(false);
  await expect(page).toHaveURL(/observed_within=14/);
  await expect(page).not.toHaveURL(/d1=/);
  await page.getByRole('button', { name: 'Save this search' }).click();
  await page.getByLabel('Name').fill('Recent');
  await page.keyboard.press('Enter');

  await page.clock.setFixedTime(new Date(2027, 0, 10, 12));
  await page.goto('about:blank');
  await page.goto('/observations');
  await page.getByRole('button', { name: 'Recent', exact: true }).click();
  await expect.poll(() => searches.at(-1)!.get('d1')).toBe('2026-12-27');
  await expect(menu(page, 'Recently observed').locator('option:checked')).toHaveText('Last 2 weeks');
});

test('the map only shows recent observations too', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 22, 12));
  const { bounds, tiles } = await mockApi(page);
  await page.goto('/observations#place_id=14&observed_within=7&_view=map');
  const isRecent = (query?: URLSearchParams) => (
    query?.get('d1') === '2026-12-15' && !query.has('observed_within')
  );
  await expect.poll(() => isRecent(bounds.at(-1))).toBe(true);
  await expect.poll(() => isRecent(tiles.at(-1))).toBe(true);
});

test('recent and exact dates replace each other', async ({ page }) => {
  const { searches } = await mockApi(page);
  await page.goto('/observations#d1=2020-01-01&d2=2020-02-01&_expanded=date-fields');
  await expect.poll(() => searches.length).toBe(1);
  const recent = menu(page, 'Recently observed');
  await recent.selectOption('Last 7 days');
  await expect(page.getByLabel('From').first()).toHaveValue('');
  await expect(page.getByLabel('To', { exact: true }).first()).toHaveValue('');
  await expect(page).toHaveURL(/#observed_within=7/);
  await expect.poll(() => searches.at(-1)!.get('d2') || null).toBeNull();

  await page.getByLabel('Observed on').fill('2020-05-01');
  await expect(recent.locator('option:checked')).toHaveText('Any time');
  await expect.poll(() => searches.at(-1)!.get('observed_on')).toBe('2020-05-01');
  expect(searches.at(-1)!.get('d1') || null).toBeNull();
});

test('has every way the API can sort observations', async ({ page }) => {
  const { searches } = await mockApi(page);
  await page.goto('/observations');
  await expect.poll(() => searches.length).toBe(1);
  for (const value of [
    'created_at', 'observed_on', 'updated_at', 'species_guess', 'votes', 'geo_score', 'random', 'id'
  ]) {
    await menu(page, 'Order by').selectOption(value);
    await expect.poll(() => searches.at(-1)!.get('order_by')).toBe(value);
  }
});
