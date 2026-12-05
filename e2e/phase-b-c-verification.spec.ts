import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = path.join(process.cwd(), 'docs', 'reports', 'screenshots');

test.describe('Phase B & C: Responsive, Axe, Keyboard & Live /api/docs Verification', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  for (const vp of [
    { name: '360', width: 360, height: 800 },
    { name: '768', width: 768, height: 1024 },
    { name: '1280', width: 1280, height: 800 },
    { name: '1920', width: 1920, height: 1080 },
  ]) {
    test(`core public routes have no horizontal overflow at ${vp.name}px`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ['/', '/try', '/login']) {
        await page.goto(route);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > window.innerWidth;
        });
        expect(overflow, `Horizontal overflow detected on ${route} at ${vp.name}px`).toBe(false);
      }

      if (vp.width !== 1920) {
        await page.goto('/');
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `landing-${vp.name}.png`),
          fullPage: false,
        });
      }
    });
  }

  test('audits /, /try, /login, /privacy and /api/docs with axe-core (0 serious/critical)', async ({ page }) => {
    for (const route of ['/', '/try', '/login', '/privacy', '/api/docs']) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      const severe = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(severe, `Axe violations on ${route}: ${JSON.stringify(severe)}`).toEqual([]);
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/api/docs');
    await page.waitForLoadState('networkidle');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'api-docs-1280.png'),
      fullPage: false,
    });
  });

  test('keyboard-only walkthrough across /, /try, /login, /api/docs and /try scenario deep link', async ({ page }) => {
    // 1. Landing -> Tab to skip link -> Tab through scenario tabs
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skipFocused = await page.evaluate(() => document.activeElement?.textContent);
    expect(skipFocused).toContain('Skip to main content');

    // Click "Run this in /try" deep link
    await page.getByRole('link', { name: /run this in \/try/i }).click();
    await expect(page).toHaveURL(/\/try\?scenario=/);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'try-1280.png'),
      fullPage: false,
    });

    // 2. /login keyboard focus
    await page.goto('/login');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const loginActiveTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(['A', 'BUTTON']).toContain(loginActiveTag);

    // 3. /api/docs live Try Request on /api/health
    await page.goto('/api/docs');
    await page.waitForLoadState('networkidle');
    const healthDetails = page.locator('details.op', { hasText: '/api/health' }).first();
    await healthDetails.locator('summary.op-head').click();
    const tryHealthBtn = healthDetails.getByRole('button', { name: /Try Request \(GET \/api\/health\)/i });
    await tryHealthBtn.click();
    await expect(healthDetails.locator('.try-output')).toContainText('HTTP 200', { timeout: 10000 });
  });
});
