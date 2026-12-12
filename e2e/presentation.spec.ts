import { expect, test } from '@playwright/test';

test('homepage clearly separates seed and medicine actions and keeps policies and manifest usable', async ({ page, request }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();
  const hero = page.getByRole('img', { name: 'Wheat field in India at sunset' });
  expect(await hero.evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth))).toBeGreaterThan(0);
  await expect(page.getByRole('link', { name: 'Find seeds' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Farmer: add seeds' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Find medicines' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Shopkeeper: add products' })).toBeVisible();
  await page.getByRole('link', { name: 'Privacy Policy' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy Policy');
  const manifest = await request.get('/manifest.webmanifest');
  expect(manifest.ok()).toBeTruthy();
  expect(await manifest.json()).toMatchObject({ name: 'Khet Kahani', display: 'standalone' });
  expect((await request.get('/images/app-512.png')).ok()).toBeTruthy();
  expect((await request.get('/images/indian-farm-field.jpg')).ok()).toBeTruthy();
});

test('mobile navigation shows directory links at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  await page.getByRole('navigation', { name: 'मुख्य सेवाएँ' }).getByRole('link', { name: 'दुकानें' }).click();
  await expect(page).toHaveURL(/\/shops$/);
});
