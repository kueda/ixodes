import { test, expect } from '@playwright/test';

test('can be installed as an app', async ({ page }) => {
  await page.route('**api.inaturalist.org/**', route => (
    route.fulfill({ json: { total_results: 0, results: [] } })
  ));
  await page.goto('/observations');
  const client = await page.context().newCDPSession(page);
  const { url, errors } = await client.send('Page.getAppManifest');
  expect(new URL(url).pathname).toBe('/manifest.webmanifest');
  expect(errors).toEqual([]);
  const { installabilityErrors } = await client.send('Page.getInstallabilityErrors');
  // Playwright's contexts are incognito, which is the only thing that should be in the way
  expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([]);
});

test('has app icons that are the size they say they are', async ({ page, request }) => {
  await page.goto('/observations');
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  const icons: { src: string; sizes: string }[] = [
    ...manifest.icons,
    // iOS doesn't use the ones in the manifest if there's one of these
    {
      src: await page.locator('link[rel="apple-touch-icon"]').getAttribute('href'),
      sizes: '180x180'
    }
  ];
  for (const { src, sizes } of icons) {
    const size = await page.evaluate(async url => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, src);
    expect(size, src).toBe(sizes);
  }
});
