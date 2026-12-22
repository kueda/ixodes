import { test, expect, type Page } from '@playwright/test';

const jwt = `x.${btoa(JSON.stringify({ user_id: 99 }))}.x`;

async function signIn(page: Page, counts: number[]) {
  await page.context().addCookies([
    { name: 'inat_jwt', value: jwt, url: 'http://localhost:5173' }
  ]);
  let requests = 0;
  await page.route('**/api/notifications/count', route => {
    const count = counts[Math.min(requests, counts.length - 1)];
    requests += 1;
    return route.fulfill({ json: { count } });
  });
  return () => requests;
}

const header = (page: Page) => page.getByRole('banner').first();
const notificationsLink = (page: Page) => (
  header(page).getByRole('link', { name: /^Notifications/ })
);

test.beforeEach(async ({ page }) => {
  await page.route('**api.inaturalist.org/**', route => (
    route.fulfill({ json: { total_results: 0, results: [] } })
  ));
  await page.route('**/api/notifications', route => (
    route.fulfill({ json: { updates: [], atLimit: false } })
  ));
});

test('observations are the default page', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/observations/);
  await expect(header(page).getByRole('link', { name: 'Observations' }))
    .toHaveAttribute('aria-current', 'page');
  await expect(notificationsLink(page)).not.toHaveAttribute('aria-current');
});

test('only names the current page in the header', async ({ page }) => {
  await signIn(page, [0]);
  for (const name of ['Observations', 'Notifications']) {
    await page.goto(`/${name.toLowerCase()}`);
    // Still there for screen readers
    const title = page.getByRole('heading', { level: 1, name });
    await expect(title).toHaveCount(1);
    expect((await title.boundingBox())!.height).toBeLessThanOrEqual(1);
  }
});

test('each page has its own title', async ({ page }) => {
  await page.goto('/observations');
  await expect(page).toHaveTitle('Observations | Ixodes');
  // Without reloading
  await notificationsLink(page).click();
  await expect(page).toHaveTitle('Notifications | Ixodes');
  await header(page).getByRole('link', { name: 'Observations' }).click();
  await expect(page).toHaveTitle('Observations | Ixodes');
  await page.goto('/nonexistent');
  await expect(page).toHaveTitle('Not Found | Ixodes');
});

test('offers to sign in and shows no count when signed out', async ({ page }) => {
  let requested = false;
  await page.route('**/api/notifications/count', route => {
    requested = true;
    return route.fulfill({ status: 401 });
  });
  await page.goto('/observations');
  await expect(header(page).getByRole('link', { name: 'Sign in' }))
    .toHaveAttribute('href', '/auth/login');
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications');
  await expect(header(page).getByRole('button', { name: 'Sign out' })).toHaveCount(0);
  expect(requested).toBe(false);
});

test('shows how many notifications are unread on every page', async ({ page }) => {
  await signIn(page, [1234]);
  await page.goto('/observations');
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications 1,234 unread');
  await notificationsLink(page).click();
  await expect(page).toHaveURL(/\/notifications/);
  await expect(notificationsLink(page)).toHaveAttribute('aria-current', 'page');
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications 1,234 unread');
});

test('shows no count when everything has been read', async ({ page }) => {
  const requests = await signIn(page, [0]);
  await page.goto('/observations');
  await expect.poll(requests).toBeGreaterThan(0);
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications');
});

test('updates the count when coming back to the tab', async ({ page }) => {
  await signIn(page, [5, 7]);
  await page.goto('/observations');
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications 5 unread');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications 7 unread');
});

test('updates the count after marking something as read', async ({ page }) => {
  let marked = false;
  await signIn(page, [0]);
  await page.route('**/api/notifications/count', route => (
    route.fulfill({ json: { count: marked ? 2 : 3 } })
  ));
  await page.route('**/api/notifications', route => route.fulfill({
    json: {
      updates: [{
        id: 1, resource_id: 1, notifier_type: 'ActsAsVotable::Vote', notifier_id: 1,
        notification: 'activity', created_at: '2025-10-01T12:00:00Z'
      }],
      atLimit: false
    }
  }));
  await page.route('**/viewed_updates', route => {
    marked = true;
    return route.fulfill({ status: 204 });
  });
  await page.goto('/notifications');
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications 3 unread');
  await page.getByRole('button', { name: 'Mark unknown user as read' }).click();
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications 2 unread');
  // iNat's count includes things that aren't about observations, which this page can't show
  await expect(page.getByText('iNaturalist has 2 more')).toBeVisible();
});

test('signs out from the header', async ({ page }) => {
  await signIn(page, [3]);
  await page.goto('/observations');
  await header(page).getByRole('button', { name: 'Sign out' }).click();
  await expect(header(page).getByRole('link', { name: 'Sign in' })).toBeVisible();
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications');
  await expect(page).toHaveURL(/\/observations/);
});

test('offers to sign in again when the sign-in has expired', async ({ page }) => {
  await signIn(page, [3]);
  await page.route('**/api/notifications/count', async route => {
    // The cookie and the token in it expire together
    await page.context().clearCookies();
    await route.fulfill({ status: 401 });
  });
  await page.goto('/observations');
  await expect(header(page).getByRole('link', { name: 'Sign in' })).toBeVisible();
});

test('fits on a phone and leaves observations the rest of the screen', async ({ page }) => {
  await signIn(page, [1234]);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/observations');
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications 1,234 unread');
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return [root.scrollWidth - root.clientWidth, root.scrollHeight - root.clientHeight];
  });
  expect(overflow).toEqual([0, 0]);
});
