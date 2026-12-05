import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const publicPages = [
  { path: '/', name: 'home' },
  { path: '/try', name: 'try' },
  { path: '/login', name: 'login' },
  { path: '/api/docs', name: 'api-docs' },
  { path: '/privacy', name: 'privacy' },
  { path: '/security', name: 'security' },
];
const widths = [360, 768, 1280, 2560];

test('public pages fit target widths and save review screenshots', async ({ page }) => {
  test.setTimeout(120_000);
  await mkdir('docs/design/after', { recursive: true });

  for (const route of publicPages) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route.path);
      await expect(page.locator('body')).toBeVisible();
      const dimensions = await page.evaluate(() => ({
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
      }));
      expect(dimensions.documentWidth, `${route.path} overflows at ${width}px`).toBeLessThanOrEqual(
        dimensions.viewportWidth,
      );
      await page.screenshot({
        path: `docs/design/after/${route.name}-${width}.png`,
        fullPage: true,
      });
    }
  }
});

test('crawler assets and public share URLs do not redirect or require cookies', async ({ request }) => {
  const paths = [
    '/opengraph-image',
    '/twitter-image',
    '/icon.png',
    '/apple-icon.png',
    '/manifest.webmanifest',
    '/sitemap.xml',
    '/robots.txt',
    '/try/result/00000000-0000-4000-8000-000000000000',
  ];
  for (const path of paths) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect([301, 302, 303, 307, 308, 401, 403], `${path} returned an auth redirect or denial`).not.toContain(response.status());
    if (path !== '/try/result/00000000-0000-4000-8000-000000000000') {
      expect(response.status(), `${path} should be available to crawlers`).toBe(200);
    }
  }
});
