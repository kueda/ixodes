import { expect, test, type Page } from '@playwright/test';

const jwt = `x.${btoa(JSON.stringify({ user_id: 99 }))}.x`;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };

/** Stand in for iNat, sending people back with whatever the callback params should be */
async function mockInat(
  page: Page,
  callbackParams: (state: string) => Record<string, string>
) {
  const seen: {
    authorize?: URLSearchParams;
    token?: URLSearchParams;
    bearer?: string;
    revoked?: URLSearchParams;
  } = {};
  await page.route('https://www.inaturalist.org/oauth/authorize?*', route => {
    seen.authorize = new URL(route.request().url()).searchParams;
    const callback = new URL(seen.authorize.get('redirect_uri')!);
    callback.search = String(new URLSearchParams(callbackParams(seen.authorize.get('state')!)));
    return route.fulfill({
      contentType: 'text/html', body: `<a href="${callback.href.replace(/&/g, '&amp;')}">Back to Ixodes</a>`
    });
  });
  await page.route('https://www.inaturalist.org/oauth/token', route => {
    seen.token = new URLSearchParams(route.request().postData()!);
    return route.fulfill({ headers: cors, json: { access_token: 'oauth' } });
  });
  await page.route('https://www.inaturalist.org/users/api_token', route => {
    seen.bearer = route.request().headers().authorization;
    return route.fulfill({ headers: cors, json: { api_token: jwt } });
  });
  await page.route('https://www.inaturalist.org/oauth/revoke', route => {
    seen.revoked = new URLSearchParams(route.request().postData()!);
    return route.fulfill({ headers: cors, json: {} });
  });
  await page.route('**/users/new_updates.json?**', route => route.fulfill({ json: [] }));
  await page.route('**/v2/users/notification_counts', route => (
    route.fulfill({ json: { updates_count: 0 } })
  ));
  return seen;
}

const readStorage = (page: Page) => page.evaluate(() => (
  JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie])
));

async function goToInat(page: Page, { keepSignedIn = false } = {}) {
  await page.goto('/notifications');
  await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click();
  const checkbox = page.getByRole('checkbox', { name: 'Keep me signed in' });
  await expect(checkbox).not.toBeChecked();
  if (keepSignedIn) await checkbox.check();
  await page.getByRole('button', { name: 'Continue to iNaturalist' }).click();
}

async function signIn(page: Page, options?: { keepSignedIn?: boolean }) {
  await goToInat(page, options);
  await page.getByRole('link', { name: 'Back to Ixodes' }).click();
}

test('signs in with PKCE and without a client secret', async ({ page }) => {
  const seen = await mockInat(page, state => ({ code: 'the-code', state }));
  await signIn(page);
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await expect(page).toHaveURL('/notifications');

  expect(seen.token!.get('code')).toBe('the-code');
  expect(seen.token!.has('client_secret')).toBe(false);
  const verifier = new TextEncoder().encode(seen.token!.get('code_verifier')!);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', verifier));
  const challenge = btoa(String.fromCharCode(...digest))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  expect(seen.authorize!.get('code_challenge')).toBe(challenge);
  expect(seen.bearer).toBe('Bearer oauth');

  // The access token never expires, so it shouldn't be left lying around unless someone asks
  expect(await readStorage(page)).not.toContain('oauth');

  await page.reload();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible();
  expect(seen.revoked).toBeUndefined();
});

test('renews an expired sign-in for people who ask to stay signed in', async ({ page }) => {
  const seen = await mockInat(page, state => ({ code: 'the-code', state }));
  await signIn(page, { keepSignedIn: true });
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();

  const expired = `x.${btoa(JSON.stringify({ user_id: 99, exp: 1 }))}.x`;
  await page.evaluate(value => localStorage.setItem('ixodes.jwt', value), expired);
  seen.bearer = undefined;
  await page.reload();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ixodes.jwt'))).toBe(jwt);
  expect(seen.bearer).toBe('Bearer oauth');
  await expect(page.getByText('Your sign-in has expired.')).toBeHidden();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible();
  await expect.poll(() => seen.revoked?.get('token')).toBe('oauth');
  expect(await readStorage(page)).not.toContain('oauth');
});

test('asks to sign in again when iNat no longer accepts the access token', async ({ page }) => {
  await mockInat(page, state => ({ code: 'the-code', state }));
  await signIn(page, { keepSignedIn: true });
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await page.route('https://www.inaturalist.org/users/api_token', route => (
    route.fulfill({ status: 401, headers: cors, json: {} })
  ));
  const expired = `x.${btoa(JSON.stringify({ user_id: 99, exp: 1 }))}.x`;
  await page.evaluate(value => localStorage.setItem('ixodes.jwt', value), expired);
  await page.reload();
  await expect(page.getByText('Your sign-in has expired.')).toBeVisible();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible();
});

test('signs in when the browser loses sessionStorage on the way', async ({ page }) => {
  // Firefox does this on Android
  await mockInat(page, state => ({ code: 'the-code', state }));
  await goToInat(page);
  const callback = await page.getByRole('link', { name: 'Back to Ixodes' }).getAttribute('href');
  await page.goto('/observations');
  await page.evaluate(() => sessionStorage.clear());
  await page.goto(callback!);
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await expect(page).toHaveURL('/notifications');
});

for (const [name, params, message] of [
  ['the state does not match', () => ({ code: 'the-code', state: 'wrong' }), 'not started here'],
  ['access is denied', (state: string) => ({ error: 'access_denied', state }), 'not authorized']
] as const) {
  test(`says why it could not sign in when ${name}`, async ({ page }) => {
    const seen = await mockInat(page, params as (state: string) => Record<string, string>);
    await signIn(page);
    await expect(page.getByRole('alert')).toContainText(message);
    await expect(page.getByRole('main').getByRole('link', { name: 'Try again' }))
      .toHaveAttribute('href', '/auth/login');
    await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible();
    expect(seen.token).toBeUndefined();
  });
}
