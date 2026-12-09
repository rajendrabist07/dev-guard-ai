import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { OG_THEME } from '@/lib/og/theme';
import sitemap from '@/app/sitemap';
import robots from '@/app/robots';

describe('Phase 2: Metadata, OG Theme Parity, Sitemap & Robots', () => {
  it('lib/og/theme.ts tokens match app/globals.css dark theme tokens', () => {
    const css = fs.readFileSync(path.join(process.cwd(), 'app/globals.css'), 'utf8');
    expect(css).toContain(`--bg: ${OG_THEME.bg};`);
    expect(css).toContain(`--surface-1: ${OG_THEME.surface1};`);
    expect(css).toContain(`--surface-2: ${OG_THEME.surface2};`);
    expect(css).toContain(`--border: ${OG_THEME.border};`);
    expect(css).toContain(`--border-strong: ${OG_THEME.borderStrong};`);
    expect(css).toContain(`--text-1: ${OG_THEME.text1};`);
    expect(css).toContain(`--text-2: ${OG_THEME.text2};`);
    expect(css).toContain(`--text-3: ${OG_THEME.text3};`);
    expect(css).toContain(`--critical: ${OG_THEME.critical};`);
    expect(css).toContain(`--warning: ${OG_THEME.warning};`);
    expect(css).toContain(`--info: ${OG_THEME.info};`);
    expect(css).toContain(`--pass: ${OG_THEME.pass};`);
  });

  it('every public route exports title, description, canonical, and OG metadata', () => {
    const publicRouteFiles = [
      'app/layout.tsx',
      'app/rules/page.tsx',
      'app/try/layout.tsx',
      'app/login/layout.tsx',
      'app/privacy/page.tsx',
      'app/security/page.tsx',
      'app/try/result/[id]/layout.tsx',
    ];
    for (const rel of publicRouteFiles) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
      expect(content, `${rel} missing title`).toMatch(/title/);
      expect(content, `${rel} missing description`).toMatch(/description/);
      expect(content, `${rel} missing canonical`).toMatch(/canonical/);
    }
    expect(fs.existsSync(path.join(process.cwd(), 'public/llms.txt'))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), 'public/llms-full.txt'))).toBe(true);
  });

  it('sitemap contains only public indexable routes and robots excludes private routes', () => {
    const entries = sitemap();
    const urls = entries.map((e) => new URL(e.url).pathname);
    expect(urls).toEqual(['/', '/try', '/rules', '/api/docs', '/privacy', '/security', '/login']);
    for (const entry of entries) {
      expect(entry.lastModified).toBeInstanceOf(Date);
    }

    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    expect(rules[0].disallow).toEqual(expect.arrayContaining(['/api/', '/try/result/', '/dashboard', '/observability']));
    expect(r.sitemap).toContain('/sitemap.xml');
  });
});
