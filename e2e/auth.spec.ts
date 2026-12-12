import { expect, test } from '@playwright/test';

test('offers separate public registration pages and no admin registration', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('link', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await page.getByRole('link', { name: 'Farmer registration' }).click();
  await expect(page.getByRole('heading', { name: 'Farmer registration' })).toBeVisible();
  await page.getByRole('link', { name: 'Shopkeeper registration' }).click();
  await expect(page.getByRole('heading', { name: 'Shopkeeper registration' })).toBeVisible();
  expect((await page.goto('/register/admin'))?.status()).toBe(404);
});

test('redirects an unauthenticated visitor from the dashboard to sign-in', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'लॉग इन' })).toBeVisible();
});


test('disables auth forms when hosted Supabase configuration is missing', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByText('लॉग इन सेवा अभी उपलब्ध नहीं है।')).toBeVisible();
  await expect(page.locator('input[name="identity"]')).toHaveCount(0);
  await page.goto('/register/farmer');
  await expect(page.getByText('लॉग इन सेवा अभी उपलब्ध नहीं है।')).toBeVisible();
  await expect(page.locator('input[name="identity"]')).toHaveCount(0);
});

test('CAPTCHA serves a fresh uncached image and an HttpOnly challenge cookie', async ({ request }) => {
  const first = await request.get('/api/captcha');
  const second = await request.get('/api/captcha?n=1');
  expect(first.ok()).toBeTruthy();
  expect(first.headers()['content-type']).toBe('image/png');
  expect(first.headers()['cache-control']).toBe('no-store');
  expect(first.headers()['set-cookie']).toMatch(/khet-captcha=.*HttpOnly/i);
  expect(second.headers()['set-cookie']).not.toBe(first.headers()['set-cookie']);
  expect((await first.body()).subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
});
