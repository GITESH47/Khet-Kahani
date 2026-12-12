import { expect, test } from '@playwright/test';

test('visitors can search medicines by district and shopkeepers sign in to manage their shop', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Krishi Dawai Shops' }).click();
  await expect(page.getByRole('heading', { name: 'Krishi Dawai Shops' })).toBeVisible();
  await page.getByLabel('Medicine or product name').fill('Fertilizer');
  await page.getByLabel('District', { exact: true }).selectOption('Indore');
  await page.getByText('Filter by tehsil').click();
  await page.getByLabel('Tehsil', { exact: true }).fill('Depalpur');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/q=Fertilizer.*district=Indore.*tehsil=Depalpur/);
  await page.goto('/dashboard/shop');
  await expect(page).toHaveURL(/\/login\?role=shopkeeper&next=%2Fdashboard%2Fshop$/);
});
