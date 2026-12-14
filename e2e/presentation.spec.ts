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
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/images/app-192.png');
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');
  await expect(page.locator('meta[name="mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');
  expect((await request.get('/images/app-512.png')).ok()).toBeTruthy();
  expect((await request.get('/images/indian-farm-field.jpg')).ok()).toBeTruthy();
});

test('mobile navigation shows directory links at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  await page.getByRole('navigation', { name: 'मुख्य सेवाएँ' }).getByRole('link', { name: 'दुकानें' }).click();
  await expect(page).toHaveURL(/\/shops$/);
});

test('iPhone Safari gets the home-screen installation guide', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'userAgent', {
      configurable: true,
      get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1 Safari/605.1',
    });
    Object.defineProperty(Navigator.prototype, 'platform', { configurable: true, get: () => 'iPhone' });
    Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { configurable: true, get: () => 5 });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'ऐप इंस्टॉल करें' }).click();
  const guide = page.getByRole('dialog');
  await expect(guide).toContainText('Safari');
  await expect(guide).toContainText('Share');
  await expect(guide).toContainText('Add to Home Screen');
  await expect(guide).toContainText('Open as Web App');
});

test('unsupported iOS browsers are told to open Safari', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'userAgent', {
      configurable: true,
      get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1 CriOS/130.0 Mobile Safari/605.1',
    });
    Object.defineProperty(Navigator.prototype, 'platform', { configurable: true, get: () => 'iPhone' });
    Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { configurable: true, get: () => 5 });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'ऐप इंस्टॉल करें' }).click();
  await expect(page.getByRole('note')).toContainText('Safari में खोलें');
});

test('Android beforeinstallprompt remains one click and installed apps hide the button', async ({ page }) => {
  await page.goto('/');
  // Wait for the client effect that subscribes to the browser install event.
  await page.waitForTimeout(750);
  await page.evaluate(() => {
    const target = window as typeof window & { __installCalls?: number };
    target.__installCalls = 0;
    const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' }>;
    };
    event.prompt = async () => { target.__installCalls = (target.__installCalls ?? 0) + 1; };
    event.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(event);
  });
  await page.getByRole('button', { name: 'ऐप इंस्टॉल करें' }).click();
  await expect.poll(() => page.evaluate(() => (window as typeof window & { __installCalls?: number }).__installCalls)).toBe(1);
  await expect(page.getByRole('button', { name: 'ऐप इंस्टॉल करें' })).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(page.getByRole('button', { name: 'ऐप इंस्टॉल करें' })).toHaveCount(0);
});

test('iOS standalone mode hides the install button', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'userAgent', {
      configurable: true,
      get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1 Safari/605.1',
    });
    Object.defineProperty(Navigator.prototype, 'platform', { configurable: true, get: () => 'iPhone' });
    Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { configurable: true, get: () => 5 });
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: (query: string) => ({ matches: query.includes('display-mode: standalone') }),
    });
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'ऐप इंस्टॉल करें' })).toHaveCount(0);
});

test('registers the existing root offline service worker only once', async ({ page }) => {
  await page.goto('/');
  const activeWorkerCount = () => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations())
    .filter(({ active }) => active && new URL(active.scriptURL).pathname === '/service-worker.js').length);
  await expect.poll(activeWorkerCount).toBe(1);
  const workers = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations())
    .map(({ active }) => active?.scriptURL).filter((url): url is string => Boolean(url))
    .filter((url) => new URL(url).pathname === '/service-worker.js'));
  expect(workers).toHaveLength(1);
});
