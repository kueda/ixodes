import { expect, test, type Browser, type Page } from '@playwright/test';
import { DID, FakePds, HANDLE } from './fakePds';

// atproto only sends people back to this address during development, and not to localhost
const ORIGIN = 'http://127.0.0.1:5173';
const PDS_URL = 'https://pds.test';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Expose-Headers': '*'
};

type Requests = {
  par?: URLSearchParams;
  revoked: number;
  /** Set this to lose the connection when the session needs to be refreshed */
  dropRefresh?: boolean;
};

/** Stand in for iNat, everything that's involved in finding someone's PDS, and the PDS */
async function mockNetwork(
  page: Page,
  pds: FakePds,
  { deny = false, expiresIn = 3600 } = {}
): Promise<Requests> {
  const requests: Requests = { revoked: 0 };
  await page.route('**api.inaturalist.org/v1/**', route => (
    route.fulfill({ json: { total_results: 0, results: [] } })
  ));
  await page.route('https://bsky.social/xrpc/com.atproto.identity.resolveHandle?*', route => {
    const handle = new URL(route.request().url()).searchParams.get('handle');
    return handle === HANDLE
      ? route.fulfill({ headers: cors, json: { did: DID } })
      : route.fulfill({ status: 400, headers: cors, json: { error: 'InvalidRequest' } });
  });
  await page.route('https://plc.directory/**', route => route.fulfill({
    headers: cors,
    json: {
      '@context': ['https://www.w3.org/ns/did/v1'],
      id: DID,
      alsoKnownAs: [`at://${HANDLE}`],
      service: [{
        id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: PDS_URL
      }]
    }
  }));
  await page.route(`${PDS_URL}/**`, route => {
    const request = route.request();
    const url = new URL(request.url());
    const json = (body: object, status = 200) => (
      route.fulfill({ status, headers: cors, json: body })
    );
    switch (url.pathname) {
      case '/.well-known/oauth-protected-resource':
        return json({ resource: PDS_URL, authorization_servers: [PDS_URL] });
      case '/.well-known/oauth-authorization-server':
        return json({
          issuer: PDS_URL,
          authorization_endpoint: `${PDS_URL}/oauth/authorize`,
          token_endpoint: `${PDS_URL}/oauth/token`,
          revocation_endpoint: `${PDS_URL}/oauth/revoke`,
          pushed_authorization_request_endpoint: `${PDS_URL}/oauth/par`,
          require_pushed_authorization_requests: true,
          response_types_supported: ['code'],
          response_modes_supported: ['query', 'fragment'],
          grant_types_supported: ['authorization_code', 'refresh_token'],
          code_challenge_methods_supported: ['S256'],
          token_endpoint_auth_methods_supported: ['none', 'private_key_jwt'],
          token_endpoint_auth_signing_alg_values_supported: ['ES256'],
          dpop_signing_alg_values_supported: ['ES256'],
          authorization_response_iss_parameter_supported: true,
          client_id_metadata_document_supported: true,
          scopes_supported: ['atproto']
        });
      case '/oauth/par':
        requests.par = new URLSearchParams(request.postData()!);
        return json({ request_uri: 'urn:ietf:params:oauth:request_uri:x', expires_in: 60 }, 201);
      case '/oauth/authorize': {
        const params = new URLSearchParams({
          iss: PDS_URL,
          state: requests.par!.get('state')!,
          ...(deny
            ? { error: 'access_denied', error_description: 'You said no' }
            : { code: 'the-code' })
        });
        return route.fulfill({
          contentType: 'text/html',
          body: `<a href="${requests.par!.get('redirect_uri')}#${
            params.toString().replace(/&/g, '&amp;')}">Back to Ixodes</a>`
        });
      }
      case '/oauth/token':
        if (requests.dropRefresh) return route.abort('connectionreset');
        return json({
          access_token: 'access',
          refresh_token: 'refresh',
          token_type: 'DPoP',
          expires_in: expiresIn,
          scope: requests.par!.get('scope'), sub: DID
        });
      case '/oauth/revoke':
        requests.revoked += 1;
        return json({});
      default: {
        const { status, json: body } = pds.handle(
          url.pathname.replace('/xrpc/', ''), url.searchParams, request.postDataJSON() ?? undefined
        );
        return json(body, status);
      }
    }
  });
  return requests;
}

const section = (page: Page) => page.getByRole('group', { name: 'Saved searches' });
const button = (page: Page, name: string) => (
  section(page).getByRole('button', { name, exact: true })
);

async function open(page: Page, hash = '') {
  // Changing only the hash wouldn't reload the page
  await page.goto('about:blank');
  await page.goto(`${ORIGIN}/observations${hash}`);
  await expect(section(page)).toBeVisible();
}

async function save(page: Page, name: string) {
  await button(page, 'Save this search').click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.keyboard.press('Enter');
}

async function connect(page: Page, handle = HANDLE) {
  await button(page, 'Sync with Atmosphere').click();
  await page.getByLabel('Atmosphere handle').fill(handle);
  await button(page, 'Connect').click();
}

async function connectAndReturn(page: Page) {
  await connect(page);
  await page.getByRole('link', { name: 'Back to Ixodes' }).click();
  await expect(section(page)).toContainText(`Synced with ${HANDLE}`);
}

/** Pretend that someone went to another tab and came back */
async function returnToTab(page: Page) {
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}

async function newDevice(browser: Browser, pds: FakePds) {
  const page = await (await browser.newContext()).newPage();
  await mockNetwork(page, pds);
  return page;
}

test('syncs saved searches between devices', async ({ page, browser }) => {
  const pds = new FakePds();
  const { par } = await (async () => {
    const requests = await mockNetwork(page, pds);
    await open(page, '#taxon_id=6930');
    await save(page, 'Mallards');
    await connectAndReturn(page);
    return requests;
  })();
  // It comes back to the same filters
  await expect(button(page, 'Mallards')).toHaveAttribute('aria-current', 'true');
  expect(par!.get('scope')).toBe('atproto space:net.kueda.ixodes.savedSearches'
    + '?collection=net.kueda.ixodes.savedSearch&manage=create');
  expect(pds.records).toMatchObject([{ name: 'Mallards', query: 'taxon_id=6930' }]);

  const phone = await newDevice(browser, pds);
  await open(phone, '#taxon_id=6933');
  await connectAndReturn(phone);
  await expect(button(phone, 'Mallards')).toBeVisible();
  await save(phone, 'Gadwalls');
  await expect(button(phone, 'Gadwalls')).toBeVisible();

  await returnToTab(page);
  await expect(button(page, 'Gadwalls')).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await button(page, 'Delete Mallards').click();
  await expect(button(page, 'Mallards')).toBeHidden();

  await phone.reload();
  await expect(button(phone, 'Mallards')).toBeHidden();
  await expect(button(phone, 'Gadwalls')).toBeVisible();
  await phone.context().close();
});

test('asks to sign in again when the session expires', async ({ page }) => {
  const pds = new FakePds();
  await mockNetwork(page, pds);
  await open(page, '#taxon_id=6930');
  await save(page, 'Mallards');
  await connectAndReturn(page);

  pds.signedIn = false;
  await open(page, '#taxon_id=6933');
  await expect(section(page).getByRole('alert')).toContainText('Sign in again');
  // It still works
  await expect(button(page, 'Mallards')).toBeEnabled();
  let message = '';
  page.once('dialog', dialog => {
    message = dialog.message();
    return dialog.accept();
  });
  await save(page, 'Gadwalls');
  await expect.poll(() => message).toContain('Sign in again');
  await expect(button(page, 'Gadwalls')).toBeHidden();

  pds.signedIn = true;
  await button(page, 'Sign in again').click();
  await page.getByRole('link', { name: 'Back to Ixodes' }).click();
  await expect(section(page).getByRole('alert')).toBeHidden();
  await save(page, 'Gadwalls');
  await expect(button(page, 'Gadwalls')).toBeVisible();
  expect(pds.records).toHaveLength(2);
});

test('stays signed in after losing the connection', async ({ page }) => {
  const pds = new FakePds();
  const requests = await mockNetwork(page, pds, { expiresIn: 1 });
  await open(page, '#taxon_id=6930');
  await connectAndReturn(page);
  requests.dropRefresh = true;
  await returnToTab(page);
  await expect(section(page).getByRole('alert')).toContainText("Couldn't reach");
  await expect(button(page, 'Sign in again')).toBeHidden();

  requests.dropRefresh = false;
  await returnToTab(page);
  await expect(section(page).getByRole('alert')).toBeHidden();
  await save(page, 'Mallards');
  await expect(button(page, 'Mallards')).toBeVisible();
  expect(pds.records).toHaveLength(1);
});

test('asks before replacing a search from another device', async ({ page, browser }) => {
  const pds = new FakePds();
  await mockNetwork(page, pds);
  await open(page, '#taxon_id=6930');
  await connectAndReturn(page);
  const phone = await newDevice(browser, pds);
  await open(phone, '#taxon_id=6912');
  await connectAndReturn(phone);
  await save(phone, 'Ducks');
  await expect(button(phone, 'Ducks')).toBeVisible();
  await phone.context().close();

  const messages: string[] = [];
  page.once('dialog', dialog => {
    messages.push(dialog.message());
    return dialog.dismiss();
  });
  await save(page, 'Ducks');
  await expect.poll(() => messages).toHaveLength(1);
  expect(messages[0]).toContain('another device');
  expect(pds.records).toMatchObject([{ query: 'taxon_id=6912' }]);

  await button(page, 'Replace').click();
  await expect(button(page, 'Ducks')).toHaveAttribute('aria-current', 'true');
  expect(pds.records).toMatchObject([{ query: 'taxon_id=6930' }]);
});

test('says when the PDS is too old, and signs out', async ({ page }) => {
  const pds = new FakePds();
  pds.supportsSpaces = false;
  const requests = await mockNetwork(page, pds);
  await open(page);
  await connect(page);
  await page.getByRole('link', { name: 'Back to Ixodes' }).click();
  await expect(page.getByRole('alert')).toContainText("doesn't support");
  await expect.poll(() => requests.revoked).toBe(1);
});

test('disconnects in every tab', async ({ page, context }) => {
  const pds = new FakePds();
  await mockNetwork(page, pds);
  await open(page);
  await connectAndReturn(page);
  const other = await context.newPage();
  await mockNetwork(other, pds);
  pds.signedIn = false;
  await open(other);
  await returnToTab(page);
  await expect(section(page).getByRole('alert')).toBeVisible();
  await button(other, 'Disconnect').click();
  await expect(button(page, 'Sync with Atmosphere')).toBeVisible();
  await expect(section(page).getByRole('alert')).toBeHidden();
});

test('disconnects and keeps the searches', async ({ page }) => {
  const pds = new FakePds();
  const requests = await mockNetwork(page, pds);
  await open(page, '#taxon_id=6930');
  await save(page, 'Mallards');
  await connectAndReturn(page);
  await button(page, 'Disconnect').click();
  await expect(button(page, 'Sync with Atmosphere')).toBeVisible();
  await expect(button(page, 'Mallards')).toBeVisible();
  await expect.poll(() => requests.revoked).toBe(1);
  expect(pds.records).toHaveLength(1);
});

test('says why it could not connect', async ({ page }) => {
  await mockNetwork(page, new FakePds(), { deny: true });
  await open(page);
  await connect(page, 'nobody.test');
  await expect(section(page).getByRole('alert')).toContainText('nobody.test');

  await page.getByLabel('Atmosphere handle').fill(`@${HANDLE}`);
  await button(page, 'Connect').click();
  await page.getByRole('link', { name: 'Back to Ixodes' }).click();
  await expect(page.getByRole('alert')).toContainText('You said no');
  await page.getByRole('link', { name: 'Back to observations' }).click();
  await expect(button(page, 'Sync with Atmosphere')).toBeVisible();
});

test('does not load anything from atproto without an account', async ({ page }) => {
  const urls: string[] = [];
  page.on('request', request => urls.push(request.url()));
  await mockNetwork(page, new FakePds());
  await open(page, '#taxon_id=6930');
  await save(page, 'Mallards');
  await expect(button(page, 'Mallards')).toBeVisible();
  await expect(section(page).getByRole('link', { name: 'About Atmosphere accounts' }))
    .toHaveAttribute('href', 'https://atmosphereaccount.com');
  expect(urls.filter(url => /oauth-client|bsky|plc\.directory|pds\.test/.test(url))).toEqual([]);
});
