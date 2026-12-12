import { expect, test } from '@playwright/test';

test('visitors can search simple crop details and seed publishing opens farmer sign-in', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Beej Bazaar' }).click();
  await expect(page.getByRole('heading', { name: 'Beej Bazaar' })).toBeVisible();
  await page.getByLabel('Crop', { exact: true }).fill('Soyabean');
  await page.getByLabel('Variety', { exact: true }).fill('JS 9560');
  await page.getByLabel('District', { exact: true }).selectOption('Indore');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/crop=Soyabean.*variety=JS\+9560.*district=Indore/);
  await page.goto('/dashboard/seeds');
  await expect(page).toHaveURL(/\/login\?role=farmer&next=%2Fdashboard%2Fseeds$/);
});
