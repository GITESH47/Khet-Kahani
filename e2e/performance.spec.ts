import { expect, test } from '@playwright/test';

declare global {
  interface Window {
    __khetVitals: { lcp: number; cls: number; longestEvent: number };
  }
}

test('public navigation stays client-side and records local performance indicators', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    Object.assign(window, { __khetVitals: { lcp: 0, cls: 0, longestEvent: 0 } });
    new PerformanceObserver((list) => {
      const values = window.__khetVitals as { lcp: number; cls: number; longestEvent: number };
      for (const entry of list.getEntries()) values.lcp = entry.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((list) => {
      const values = window.__khetVitals as { lcp: number; cls: number; longestEvent: number };
      for (const entry of list.getEntries()) {
        if (!(entry as PerformanceEntry & { hadRecentInput?: boolean }).hadRecentInput) {
          values.cls += (entry as PerformanceEntry & { value: number }).value;
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((list) => {
      const values = window.__khetVitals as { lcp: number; cls: number; longestEvent: number };
      for (const entry of list.getEntries()) values.longestEvent = Math.max(values.longestEvent, entry.duration);
    }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  });

  let documentLoads = 0;
  page.on('load', () => { documentLoads += 1; });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(300);
  const loadsBeforeClick = documentLoads;
  const started = performance.now();
  await page.locator('.header-inner nav a[href="/about"]').click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const routeMs = Math.round(performance.now() - started);
  expect(documentLoads).toBe(loadsBeforeClick);

  const metrics = await page.evaluate(() => {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    const sizes = (suffix: string) => resources.filter(({ name }) => name.includes('/_next/static/') && name.endsWith(suffix))
      .reduce((total, resource) => total + resource.transferSize, 0);
    return {
      lcpMs: Math.round((window.__khetVitals as { lcp: number }).lcp),
      cls: Number((window.__khetVitals as { cls: number }).cls.toFixed(3)),
      longestObservedEventMs: Math.round((window.__khetVitals as { longestEvent: number }).longestEvent),
      ttfbMs: Math.round(nav.responseStart),
      javascriptBytes: sizes('.js'),
      cssBytes: sizes('.css'),
      imageBytes: resources.filter(({ initiatorType }) => initiatorType === 'img').reduce((total, resource) => total + resource.transferSize, 0),
    };
  });
  console.info('KHET_LOCAL_PERFORMANCE_SAMPLE', JSON.stringify({ routeMs, documentReloaded: false, ...metrics }));
  expect(routeMs).toBeGreaterThanOrEqual(0);
});
