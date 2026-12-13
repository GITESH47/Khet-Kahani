import { expect, test } from '@playwright/test';

test('serves Hindi by default and persists English across pages and reloads', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('खेती की हर जरूरत, अब एक ही जगह।');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('navigation').getByRole('link', { name: 'About Us' }).click();
  await expect(page).toHaveURL(/\/about$/);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'GITESH MANGULLE' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'RITESH MANGULLE' })).toBeVisible();
  await page.getByRole('button', { name: 'हिन्दी' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('हमारे बारे में');
});

for (const width of [320, 375, 425, 1440]) {
  test(`public pages fit a ${width}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    for (const route of ['/', '/about', '/contact']) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
}

test('original branding files remain available and contact links to Instagram', async ({ page }) => {
  await page.goto('/about');
  for (const src of ['/branding/logo.png', '/branding/founder.jpeg', '/branding/co-founder.jpeg']) {
    const response = await page.request.get(src);
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toMatch(/^image\//);
  }
  await page.goto('/contact');
  await expect(page.locator('main a[href*="instagram.com"]')).toHaveAttribute('href', 'https://www.instagram.com/khet_kahani/');
});

