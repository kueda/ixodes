import { test, expect, type Page } from '@playwright/test';

const jwt = `x.${btoa(JSON.stringify({ user_id: 99 }))}.x`;

async function signIn(page: Page, counts: number[], messages = 0) {
  await page.addInitScript(value => localStorage.setItem('ixodes.jwt', value), jwt);
  let requests = 0;
  await page.route('**/v2/users/notification_counts', route => {
    const count = counts[Math.min(requests, counts.length - 1)];
    requests += 1;
    return route.fulfill({ json: { updates_count: count, messages_count: messages } });
  });
  return () => requests;
}

const header = (page: Page) => page.getByRole('banner').first();
const messagesLink = (page: Page) => header(page).getByRole('link', { name: /^Messages/ });
const notificationsLink = (page: Page) => (
  header(page).getByRole('link', { name: /^Notifications/ })
);

test.beforeEach(async ({ page }) => {
  await page.route('**api.inaturalist.org/**', route => (
    route.fulfill({ json: { total_results: 0, results: [] } })
  ));
  await page.route('**/users/new_updates.json?**', route => (
    route.fulfill({ json: [] })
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
  await page.route('**/v2/users/notification_counts', route => {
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

test('links to unread messages on iNat', async ({ page }) => {
  await signIn(page, [5], 2);
  await page.goto('/observations');
  await expect(messagesLink(page)).toHaveAccessibleName('Messages 2 unread');
  await expect(messagesLink(page)).toHaveAttribute('href', 'https://www.inaturalist.org/messages');
  // They're counted separately
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications 5 unread');
  await header(page).getByRole('button', { name: 'Sign out' }).click();
  await expect(messagesLink(page)).toHaveCount(0);
});

test('does not mention messages when they have all been read', async ({ page }) => {
  await signIn(page, [5]);
  await page.goto('/observations');
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications 5 unread');
  await expect(messagesLink(page)).toHaveCount(0);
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
  await page.route('**/v2/users/notification_counts', route => (
    route.fulfill({ json: { updates_count: marked ? 2 : 3 } })
  ));
  await page.route('**/users/new_updates.json?**', route => route.fulfill({
    json: [{
      id: 1, resource_id: 1, notifier_type: 'ActsAsVotable::Vote', notifier_id: 1,
      notification: 'activity', created_at: '2025-10-01T12:00:00Z'
    }]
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
  await page.route('**/v2/users/notification_counts', async route => {
    await page.evaluate(() => localStorage.removeItem('ixodes.jwt'));
    await route.fulfill({ status: 401 });
  });
  await page.goto('/observations');
  await expect(header(page).getByRole('link', { name: 'Sign in' })).toBeVisible();
});

test('fits on a phone and leaves observations the rest of the screen', async ({ page }) => {
  await signIn(page, [1234], 12);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/observations');
  await expect(notificationsLink(page)).toHaveAccessibleName('Notifications 1,234 unread');
  await expect(messagesLink(page)).toBeInViewport({ ratio: 1 });
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return [root.scrollWidth - root.clientWidth, root.scrollHeight - root.clientHeight];
  });
  expect(overflow).toEqual([0, 0]);
});

for (const signedIn of [false, true]) {
  test(`says what this is when signed ${signedIn ? 'in' : 'out'}`, async ({ page }) => {
    if (signedIn) await signIn(page, [1234], 12);
    // The narrowest it needs to fit
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/observations');
    const about = header(page).getByRole('button', { name: 'About' });
    const auth = signedIn
      ? header(page).getByRole('button', { name: 'Sign out' })
      : header(page).getByRole('link', { name: 'Sign in' });
    if (signedIn) {
      const nav = (await header(page).getByRole('navigation').boundingBox())!;
      const messages = (await messagesLink(page).boundingBox())!;
      expect(nav.x + nav.width).toBeLessThanOrEqual(messages.x);
    }
    const [aboutBox, authBox] = [await about.boundingBox(), await auth.boundingBox()];
    expect(aboutBox!.x + aboutBox!.width).toBeLessThanOrEqual(authBox!.x);
    expect(authBox!.x + authBox!.width).toBeLessThanOrEqual(360);

    await about.click();
    const dialog = page.getByRole('dialog', { name: 'About Ixodes' });
    await expect(dialog).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('link', { name: 'https://github.com/kueda/ixodes', exact: true }))
      .toHaveAttribute('href', 'https://github.com/kueda/ixodes');
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();

    await about.click();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(about).toBeFocused();
  });
}
