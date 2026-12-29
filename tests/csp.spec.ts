import { expect, test } from '@playwright/test';

test('does not run injected scripts', async ({ page }) => {
  await page.route('https://evil.test/**', route => (
    route.fulfill({ contentType: 'text/javascript', body: 'window.injected = true' })
  ));
  await page.goto('/auth/login');
  await expect(page.getByRole('button', { name: 'Continue to iNaturalist' })).toBeVisible();
  const blocked = await page.evaluate(async () => {
    const violations: string[] = [];
    document.addEventListener('securitypolicyviolation', e => violations.push(e.blockedURI));
    const inline = document.createElement('script');
    inline.textContent = 'window.injected = true';
    const external = document.createElement('script');
    external.src = 'https://evil.test/x.js';
    document.body.append(inline, external);
    const image = document.createElement('img');
    image.setAttribute('onerror', 'window.injected = true');
    image.src = 'data:,';
    document.body.append(image);
    await new Promise(resolve => setTimeout(resolve, 500));
    return { violations, injected: 'injected' in window };
  });
  expect(blocked.injected).toBe(false);
  expect(blocked.violations).toContain('inline');
  expect(blocked.violations).toContain('https://evil.test/x.js');
});
