import { chromium } from '@playwright/test';

const baseUrl = process.argv[2] || 'http://127.0.0.1:3162';
const channel = process.env.PLAYWRIGHT_BROWSER_CHANNEL;
const browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => {
    Object.assign(window, { __khetVitals: { lcp: 0, cls: 0, longestEvent: 0 } });
    new PerformanceObserver((list) => {
      const values = window.__khetVitals;
      for (const entry of list.getEntries()) values.lcp = entry.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((list) => {
      const values = window.__khetVitals;
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) values.cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((list) => {
      const values = window.__khetVitals;
      for (const entry of list.getEntries()) values.longestEvent = Math.max(values.longestEvent, entry.duration);
    }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  });

  let documentLoads = 0;
  page.on('load', () => { documentLoads += 1; });
  const response = await page.goto(baseUrl, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  const pageStartedAt = await page.evaluate(() => performance.now());
  const navigationStartedAt = Date.now();
  await page.locator('.site-header nav a[href="/about"]').click();
  await page.locator('main h1').waitFor({ state: 'visible' });
  const routeMs = Date.now() - navigationStartedAt;
  await page.waitForTimeout(250);

  const metrics = await page.evaluate((startedAt) => {
    const resources = performance.getEntriesByType('resource');
    const nav = performance.getEntriesByType('navigation')[0];
    const assetBytes = (suffix) => resources.filter(({ name }) => name.includes('/_next/static/') && name.endsWith(suffix))
      .reduce((total, item) => total + item.transferSize, 0);
    const routeRequests = resources.filter((item) => item.startTime >= startedAt
      && (item.initiatorType === 'fetch' || item.initiatorType === 'xmlhttprequest'));
    return {
      lcpMs: Math.round(window.__khetVitals.lcp),
      cls: Number(window.__khetVitals.cls.toFixed(3)),
      longestObservedEventMs: Math.round(window.__khetVitals.longestEvent),
      ttfbMs: Math.round(nav.responseStart),
      domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
      initialLoadMs: Math.round(nav.loadEventEnd),
      javascriptBytes: assetBytes('.js'),
      cssBytes: assetBytes('.css'),
      imageBytes: resources.filter(({ initiatorType }) => initiatorType === 'img')
        .reduce((total, item) => total + item.transferSize, 0),
      routeRequestCount: routeRequests.length,
      slowestRouteRequestMs: Math.round(Math.max(0, ...routeRequests.map(({ duration }) => duration))),
    };
  }, pageStartedAt);

  console.log(JSON.stringify({
    url: baseUrl,
    status: response?.status() ?? null,
    viewport: '1280x800',
    routeNavigationMs: routeMs,
    fullDocumentLoads: documentLoads,
    ...metrics,
  }, null, 2));
} finally {
  await browser.close();
}
