import { expect, test } from '@playwright/test';

const invite = 'https://chat.whatsapp.com/FaPEi26RqE777LIX88F3pj';

for (const width of [320, 1280]) {
  test(`contact cards and community links work at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto('/contact');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('संपर्क करें');
    const main = page.locator('main');
    for (const [name, phone, image] of [
      ['GITESH MANGULLE', '919203705045', '/optimized/founder.4dde2e826a64.webp'],
      ['RITESH MANGULLE', '919644705045', '/optimized/co-founder.47e11c5fbddd.webp'],
    ]) {
      const card = main.locator('article').filter({ hasText: name });
      const photo = card.locator('img');
      await expect(photo).toHaveAttribute('src', image);
      await photo.scrollIntoViewIfNeeded();
      await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      await expect(card.locator('a[href^="tel:"]')).toHaveAttribute('href', `tel:+${phone}`);
      await expect(card.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', `https://wa.me/${phone}`);
    }
    await expect(main.getByRole('link', { name: 'व्हाट्सऐप समुदाय से जुड़ें' })).toHaveAttribute('href', invite);
    expect(await page.locator('body').innerText()).not.toContain(invite);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width === 320) {
      const floating = page.getByRole('link', { name: 'खेत कहानी समुदाय से जुड़ें' });
      const nav = page.getByRole('navigation', { name: 'मुख्य सेवाएँ' });
      const [a, b] = await Promise.all([floating.boundingBox(), nav.boundingBox()]);
      expect(a && b && a.y + a.height <= b.y).toBe(true);
    }
    await page.getByRole('button', { name: 'English' }).click();
    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Contact Us');
    await expect(main.getByRole('link', { name: 'Follow us on Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/khet_kahani/');
  });
}

test('admin shortcut opens the shared login without a floating invite', async ({ page }) => {
  await page.goto('/admin/login');
  await expect(page).toHaveURL(/\/login\?role=admin$/);
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await expect(page.getByText('Choose your account type, then sign in with your mobile number or admin ID.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join Khet Kahani Community' })).toHaveCount(0);
  await page.goto('/admin/change-password');
  await expect(page).toHaveURL(/\/login\?role=admin$/);
});
