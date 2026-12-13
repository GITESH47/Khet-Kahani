import { expect, test } from '@playwright/test';

test('favourites are private and redirect anonymous visitors to sign-in', async ({ page }) => {
  await page.goto('/dashboard/favourites');
  await expect(page).toHaveURL(/\/login$/);
});
