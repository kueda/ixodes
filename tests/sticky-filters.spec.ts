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

test.describe('the map', () => {
  // The map zooms to 12 to fit results this close together, and OSM's tiles are a level deeper
  const FITTED = 13;

  /** Mock the map's requests and return the zoom levels of the tiles it asks for */
  async function mockMap(page: Page) {
    const zooms: number[] = [];
    // Otherwise it takes several seconds to fly to the results
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**api.inaturalist.org/**', route => route.fulfill({
      json: {
        total_results: 0,
        results: [],
        total_bounds: { swlat: 38, swlng: -122.001, nelat: 38.001, nelng: -122 }
      }
    }));
    await page.route('https://tiles.inaturalist.org/**', route => route.fulfill({ status: 404 }));
    await page.route('https://tile.openstreetmap.org/**', route => {
      zooms.push(Number(new URL(route.request().url()).pathname.split('/')[1]));
      return route.fulfill({ status: 404 });
    });
    return zooms;
  }

  const position = (page: Page) => new URL(page.url()).hash.match(/_map=([^&]+)/)?.[1];

  /** Zoom out by hand and wait for the map to stop */
  async function zoomOut(page: Page) {
    const before = position(page);
    const box = (await page.locator('.maplibregl-canvas').boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 600);
    await expect.poll(() => position(page)).not.toBe(before);
    return position(page)!;
  }

  async function openMap(page: Page, zooms: number[], hash = '#photos=true&_view=map') {
    await page.goto(`/observations${hash}`);
    await expect.poll(() => zooms).toContain(FITTED);
    // Let it finish fitting the results
    await page.waitForTimeout(1000);
  }

  test('stays where I left it until the filters change', async ({ page }) => {
    const zooms = await mockMap(page);
    await openMap(page, zooms);
    // Fitting the results isn't a choice worth remembering
    expect(position(page)).toBeUndefined();
    const moved = await zoomOut(page);

    await nav(page, 'Notifications').click();
    await expect(page).toHaveURL('/notifications');
    zooms.length = 0;
    await nav(page, 'Observations').click();
    await expect.poll(() => position(page)).toBe(moved);
    await expect.poll(() => zooms.length).toBeGreaterThan(0);
    await page.waitForTimeout(1000);
    expect(zooms).not.toContain(FITTED);

    zooms.length = 0;
    await page.getByRole('button', { name: 'Clear filters' }).last().click();
    await expect.poll(() => zooms).toContain(FITTED);
    expect(position(page)).toBeUndefined();
  });

  test('opens where the URL says', async ({ page }) => {
    const zooms = await mockMap(page);
    await page.goto('/observations#_view=map&_map=10,20,5');
    await expect.poll(() => zooms).toContain(5 + 1);
    await page.waitForTimeout(1000);
    expect(zooms).not.toContain(FITTED);
    expect(position(page)).toBe('10,20,5');
  });

  test('moving it does not add to the history', async ({ page }) => {
    const zooms = await mockMap(page);
    await page.goto('/notifications');
    await openMap(page, zooms);
    const length = await page.evaluate(() => history.length);
    const first = await zoomOut(page);
    expect(await zoomOut(page)).not.toBe(first);
    expect(await page.evaluate(() => history.length)).toBe(length);
    await page.goBack();
    await expect(page).toHaveURL('/notifications');
  });
});
