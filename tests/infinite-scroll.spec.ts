import { test, expect } from '@playwright/test';
import type { Locator } from '@playwright/test';

// Mock observation data generator
function generateMockObservations(startId: number, count: number) {
  return {
    total_results: 500,
    page: 1,
    per_page: count,
    results: Array.from({ length: count }, (_, i) => ({
      id: startId - i,
      taxon: {
        id: 1000 + i,
        name: `Species ${startId - i}`,
        preferred_common_name: `Common Name ${startId - i}`,
        rank: 'species'
      },
      user: {
        id: 100 + i,
        login: `user${i}`,
        icon: null
      },
      observed_on: '2025-10-01',
      time_observed_at: '2025-10-01T12:00:00Z',
      created_at: '2025-10-01T12:00:00Z',
      quality_grade: 'research',
      place_guess: 'Test Location',
      photos: [],
      sounds: [],
      comments: [],
      votes: [],
      identifications: []
    }))
  };
}

// Helper function to verify scrollability and perform natural scrolling
async function verifyScrollabilityAndScroll(mainElement: Locator) {
  // Verify that main element is actually scrollable (has overflow)
  const scrollInfo = await mainElement.evaluate((el) => {
    const computed = window.getComputedStyle(el);
    return {
      overflowY: computed.overflowY,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      isScrollable: el.scrollHeight > el.clientHeight
    };
  });

  // This is the key assertion - ensure the element is actually scrollable
  // This would catch the bug where overflow-hidden was missing on parent
  expect(scrollInfo.isScrollable).toBe(true);
  expect(scrollInfo.overflowY).toBe('auto');

  // Use mouse wheel to scroll naturally (more realistic than setting scrollTop)
  await mainElement.hover();

  // Scroll to bottom by repeatedly wheeling
  for (let i = 0; i < 10; i++) {
    await mainElement.page().mouse.wheel(0, 1000);
    await mainElement.page().waitForTimeout(100);
  }

  // Wait for more observations to load
  await mainElement.page().waitForTimeout(1500);
}

test.describe('Infinite Scroll', () => {
  test.beforeEach(async ({ page }) => {
    let requestCount = 0;

    // Mock the iNaturalist API
    await page.route('**api.inaturalist.org/v1/observations*', async (route) => {
      const url = new URL(route.request().url());
      const idBelow = url.searchParams.get('id_below');

      // First request - return observations starting at id 200
      if (!idBelow) {
        requestCount = 0;
        const body = JSON.stringify(generateMockObservations(200, 20));
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body
        });
      } else {
        // Subsequent requests - return next batch based on id_below
        requestCount++;
        const startId = parseInt(idBelow) - 1;

        // Simulate running out of results after a few requests
        if (requestCount > 3) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ total_results: 500, results: [] })
          });
        } else {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(generateMockObservations(startId, 20))
          });
        }
      }
    });

    await page.goto('/observations');
    // Wait for initial observations to load
    await page.waitForSelector('.observation', { timeout: 10000 });
  });

  test('loads more observations when scrolling in cards view', async ({ page }) => {
    // Ensure we're in cards view (default)
    await page.waitForSelector('.observation', { timeout: 5000 });

    // Count initial observations
    const initialCount = await page.locator('.observation').count();
    expect(initialCount).toBe(20); // Should have loaded 20 mock observations

    // Get the main scrollable element and verify scrollability
    const mainElement = page.locator('main');
    await verifyScrollabilityAndScroll(mainElement);

    // Count observations after scrolling
    const finalCount = await page.locator('.observation').count();

    // Verify more observations were loaded
    expect(finalCount).toBeGreaterThan(initialCount);
  });

  test('loads more observations when scrolling in table view', async ({ page }) => {
    // Switch to table view - look for the table view button
    const viewSwitcher = page.locator('.fixed.bottom-6.right-6');
    await viewSwitcher.locator('label.btn').nth(1).click();

    // Wait for table to be visible
    await page.waitForSelector('table tbody tr', { timeout: 5000 });

    // Count initial rows
    const initialCount = await page.locator('table tbody tr').count();
    expect(initialCount).toBe(20); // Should have loaded 20 mock observations

    // Get the main scrollable element and verify scrollability
    const mainElement = page.locator('main');
    await verifyScrollabilityAndScroll(mainElement);

    // Count rows after scrolling
    const finalCount = await page.locator('table tbody tr').count();

    // Verify more observations were loaded
    expect(finalCount).toBeGreaterThan(initialCount);
  });

  test('shows "No more observations" when reaching the end', async ({ page }) => {
    const mainElement = page.locator('main');

    // Scroll multiple times to exhaust the mock data
    for (let i = 0; i < 5; i++) {
      await mainElement.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      await page.waitForTimeout(1000);
    }

    // Should see "No more observations" message
    await expect(page.locator('text=No more observations')).toBeVisible({ timeout: 5000 });
  });
});
