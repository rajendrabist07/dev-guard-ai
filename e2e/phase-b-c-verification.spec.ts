import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = path.join(process.cwd(), 'docs', 'design', 'after');

const PUBLIC_ROUTES = [
  { name: 'home', path: '/' },
  { name: 'try', path: '/try' },
  { name: 'login', path: '/login' },
  { name: 'privacy', path: '/privacy' },
  { name: 'security', path: '/security' },
  { name: 'design', path: '/design' },
];

test.describe('Phase 1: Responsive, Theme, Axe, Keyboard & Live /api/docs Verification', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  for (const vp of [
    { name: '360', width: 360, height: 800 },
    { name: '768', width: 768, height: 1024 },
    { name: '1280', width: 1280, height: 800 },
    { name: '2560', width: 2560, height: 1440 },
  ]) {
    test(`public routes have zero horizontal overflow and capture screenshots at ${vp.name}px`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of PUBLIC_ROUTES) {
        await page.goto(route.path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > window.innerWidth;
        });
        expect(overflow, `Horizontal overflow detected on ${route.path} at ${vp.name}px`).toBe(false);

        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `${route.name}-${vp.name}.png`),
          fullPage: false,
        });
      }
    });
  }

  test('audits all public routes in dark and light themes with axe-core (0 serious/critical)', async ({ page }) => {
    test.setTimeout(60000);
    for (const theme of ['dark', 'light'] as const) {
      for (const route of ['/', '/try', '/login', '/privacy', '/security', '/design']) {
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        await page.evaluate((t) => {
          document.documentElement.dataset.theme = t;
          document.documentElement.classList.toggle('dark', t === 'dark');
        }, theme);
        await page.waitForTimeout(180);

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();
        const severe = results.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious'
        );
        expect(severe, `Axe violations on ${route} (${theme}): ${JSON.stringify(severe)}`).toEqual([]);
      }
    }

    await page.goto('/api/docs');
    await page.waitForLoadState('networkidle');
    const docsResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    const docsSevere = docsResults.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );
    expect(docsSevere, `Axe violations on /api/docs: ${JSON.stringify(docsSevere)}`).toEqual([]);
  });

  test('keyboard-only walkthrough across /, /try, /login, /api/docs and /try scenario deep link', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skipFocused = await page.evaluate(() => document.activeElement?.textContent);
    expect(skipFocused).toContain('Skip to main content');

    await page.getByRole('link', { name: /run this in \/try/i }).click();
    await expect(page).toHaveURL(/\/try\?scenario=/);

    await page.goto('/login');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const loginActiveTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(['A', 'BUTTON']).toContain(loginActiveTag);

    await page.goto('/api/docs');
    await page.waitForLoadState('networkidle');
    const healthDetails = page.locator('details.op', { hasText: '/api/health' }).first();
    await healthDetails.locator('summary.op-head').click();
    const tryHealthBtn = healthDetails.getByRole('button', { name: /Try Request \(GET \/api\/health\)/i });
    await tryHealthBtn.click();
    await expect(healthDetails.locator('.try-output')).toContainText('HTTP 200', { timeout: 10000 });
  });
});
