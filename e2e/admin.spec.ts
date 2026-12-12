import { expect, test } from '@playwright/test';

test('requires authentication for the main administration dashboard', async ({ page }) => {
  await page.goto('/dashboard/admin');
  await expect(page).toHaveURL(/\/login\?role=admin$/);
});
