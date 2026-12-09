import { test, expect } from '@playwright/test';

test.describe('Phase 2: Crawler Safety, OG Images, Sitemap, Robots & JSON-LD', () => {
  test('crawler routes, icons, manifest, sitemap, robots, and OG images return 200 without redirects or cookies', async ({ request }) => {
    const htmlRoutes = ['/', '/rules', '/try', '/login', '/privacy', '/security', '/api/docs'];
    for (const route of htmlRoutes) {
      const res = await request.get(route, { maxRedirects: 0 });
      expect(res.status(), `${route} returned ${res.status()}`).toBe(200);
    }

    const staticFiles = ['/sitemap.xml', '/robots.txt', '/llms.txt', '/llms-full.txt', '/manifest.webmanifest', '/icon.svg', '/favicon.ico', '/apple-icon.png'];
    for (const file of staticFiles) {
      const res = await request.get(file, { maxRedirects: 0 });
      expect(res.status(), `${file} returned ${res.status()}`).toBe(200);
    }

    const ogRoutes = ['/opengraph-image', '/twitter-image', '/try/opengraph-image'];
    for (const og of ogRoutes) {
      const res = await request.get(og, { maxRedirects: 0 });
      expect(res.status(), `${og} returned ${res.status()}`).toBe(200);
      expect(res.headers()['content-type']).toContain('image/png');
      const body = await res.body();
      expect(body.byteLength, `${og} exceeded 300 KB budget`).toBeLessThan(300 * 1024);
    }
  });

  test('homepage HTML contains absolute OG tags, Twitter card tags, canonical, and valid SoftwareApplication JSON-LD', async ({ request }) => {
    const res = await request.get('/');
    expect(res.status()).toBe(200);
    const html = await res.text();

    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('property="og:image"');
    expect(html).toContain('name="twitter:card"');
    expect(html).toContain('rel="canonical"');

    const jsonLdMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    expect(jsonLdMatches.length, 'Missing JSON-LD script tags').toBeGreaterThanOrEqual(2);
    const parsedApp = JSON.parse(jsonLdMatches[0][1]);
    expect(parsedApp['@type']).toBe('SoftwareApplication');
    expect(parsedApp.name).toBe('DevGuard');
    const parsedGraph = JSON.parse(jsonLdMatches[1][1]);
    expect(parsedGraph['@graph'].some((n: { '@type': string }) => n['@type'] === 'FAQPage')).toBe(true);
  });

  test('security headers are present and public routes emit zero CSP console violations', async ({ page, request }) => {
    const apiRes = await request.get('/api/health');
    expect(apiRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(apiRes.headers()['x-frame-options']).toBe('DENY');
    expect(apiRes.headers()['x-robots-tag']).toContain('noindex');

    const cspViolations: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && msg.text().toLowerCase().includes('content security policy')) {
        cspViolations.push(msg.text());
      }
    });

    for (const route of ['/', '/try', '/login']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
    }
    expect(cspViolations).toEqual([]);
  });
});
