import { test, expect, type Page } from '@playwright/test';

/** Mock the API and return the queries sent to it */
async function mockInat(page: Page) {
  const searches: URLSearchParams[] = [];
  await page.route('**api.inaturalist.org/**', route => {
    const url = new URL(route.request().url());
    // The map asks for the bounds separately
    if (url.pathname === '/v1/observations' && !url.searchParams.has('return_bounds')) {
      searches.push(url.searchParams);
    }
    return route.fulfill({ json: { total_results: 0, results: [] } });
  });
  return searches;
}

const nav = (page: Page, name: string) => (
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name })
);
const usesTable = (page: Page) => expect(page.getByRole('table')).toBeVisible();

test('keeps filters and the view after visiting notifications', async ({ page }) => {
  const searches = await mockInat(page);
  await page.goto('/observations#photos=true&_view=table');
  await expect.poll(() => searches.length).toBe(1);
  await nav(page, 'Notifications').click();
  await expect(page).toHaveURL('/notifications');
  await nav(page, 'Observations').click();
  await expect(page).toHaveURL('/observations#photos=true&_view=table');
  await usesTable(page);
  await expect.poll(() => searches.length).toBe(2);
  expect(searches[1].get('photos')).toBe('true');
});

test('keeps filters on the next visit, without getting in the way of going back', async ({
  page, context
}) => {
  await mockInat(page);
  await page.goto('/observations#photos=true');
  await expect.poll(() => page.evaluate(() => JSON.stringify(localStorage))).toContain('photos');
  await page.close();

  const later = await context.newPage();
  const searches = await mockInat(later);
  await later.goto('/notifications');
  await later.goto('/observations');
  await expect(later).toHaveURL('/observations#photos=true');
  await expect.poll(() => searches.length).toBe(1);
  expect(searches[0].get('photos')).toBe('true');
  await later.goBack();
  await expect(later).toHaveURL('/notifications');
  // Only searches once per visit
  expect(searches).toHaveLength(1);
});

test('filters in the URL replace the ones from last time', async ({ page }) => {
  const searches = await mockInat(page);
  await page.goto('/observations#photos=true');
  await expect.poll(() => searches.length).toBe(1);
  await page.goto('/notifications');
  await page.goto('/observations#sounds=true');
  await expect.poll(() => searches.length).toBe(2);
  expect(searches[1].get('sounds')).toBe('true');
  expect(searches[1].has('photos')).toBe(false);
});

test('remembers that the filters were cleared', async ({ page }) => {
  const searches = await mockInat(page);
  await page.goto('/observations#photos=true');
  await page.getByRole('button', { name: 'Clear filters' }).last().click();
  await expect.poll(() => searches.length).toBe(2);
  await page.goto('/notifications');
  await page.goto('/observations');
  await expect.poll(() => searches.length).toBe(3);
  expect(searches[2].has('photos')).toBe(false);
});
