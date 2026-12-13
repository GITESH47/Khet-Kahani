import { expect, test } from '@playwright/test';

test('visitors can open and filter Mandi Bhav without signing in', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Mandi Bhav' }).click();
  await expect(page.getByRole('heading', { name: 'Mandi Bhav' })).toBeVisible();
  await page.getByLabel('Search mandis').fill('Indore');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/q=Indore/);
  await page.getByRole('link', { name: 'Today’s rates' }).click();
  await expect(page).toHaveURL(/today=1/);
});

test('anonymous users cannot open mandi administration or call the cleanup endpoint', async ({ page, request }) => {
  await page.goto('/dashboard/mandi');
  await expect(page).toHaveURL(/\/login\?role=admin$/);
  expect([401, 503]).toContain((await request.post('/api/maintenance/mandi')).status());
});
