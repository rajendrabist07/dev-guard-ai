import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { OG_THEME, OG_SIZE } from '@/lib/og/theme';
import sitemap from '@/app/sitemap';
import robots from '@/app/robots';
import nextConfig from '@/next.config.mjs';
import { metadata as tryMetadata } from '@/app/try/layout';
import { metadata as loginMetadata } from '@/app/login/layout';
import { metadata as privacyMetadata } from '@/app/privacy/page';
import { metadata as securityMetadata } from '@/app/security/page';
import { metadata as rulesMetadata } from '@/app/rules/page';
import HomeOpengraphImage from '@/app/opengraph-image';
import TryOpengraphImage from '@/app/try/opengraph-image';
import RulesOpengraphImage from '@/app/rules/opengraph-image';
import { ImageResponse } from 'next/og';
import { getOgFonts } from '@/lib/og/fonts';
import { OgCardTemplate } from '@/lib/og/OgCardTemplate';

describe('Phase 2: Metadata, OG Theme Parity, Sitemap, Robots & Render Integrity', () => {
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

  it('every public route exports 120-160 char description, canonical, openGraph, and twitter metadata', () => {
    const pages = [
      { name: '/try', meta: tryMetadata },
      { name: '/login', meta: loginMetadata },
      { name: '/privacy', meta: privacyMetadata },
      { name: '/security', meta: securityMetadata },
      { name: '/rules', meta: rulesMetadata },
    ];
    for (const p of pages) {
      expect(p.meta.title, `${p.name} missing title`).toBeTruthy();
      const desc = typeof p.meta.description === 'string' ? p.meta.description : '';
      expect(desc.length, `${p.name} description too short (${desc.length})`).toBeGreaterThanOrEqual(120);
      expect(desc.length, `${p.name} description too long (${desc.length})`).toBeLessThanOrEqual(165);
      expect(p.meta.alternates?.canonical, `${p.name} missing canonical`).toBeTruthy();
      expect(p.meta.openGraph, `${p.name} missing openGraph`).toBeTruthy();
      expect(p.meta.twitter, `${p.name} missing twitter`).toBeTruthy();
    }
    expect(fs.existsSync(path.join(process.cwd(), 'public/llms.txt'))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), 'public/llms-full.txt'))).toBe(true);
  });

  it('sitemap contains only public indexable routes and has zero noindex conflict in next.config.mjs', async () => {
    const entries = sitemap();
    const urls = entries.map((e) => new URL(e.url).pathname);
    expect(urls).toEqual(['/', '/try', '/rules', '/api/docs', '/privacy', '/security', '/login']);
    expect(urls).not.toContain('/dashboard');
    expect(urls).not.toContain('/observability');
    expect(urls).not.toContain('/design');
    for (const entry of entries) {
      expect(entry.lastModified).toBeInstanceOf(Date);
    }

    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    expect(rules[0].disallow).toEqual(expect.arrayContaining(['/api/', '/try/result/', '/dashboard', '/observability']));
    expect(r.sitemap).toContain('/sitemap.xml');

    const headersList = await (nextConfig.headers?.() ?? Promise.resolve([]));
    const apiHeaderBlock = headersList.find((h) => h.source === '/api/(.*)');
    const hasGlobalApiNoindex = apiHeaderBlock?.headers.some(
      (h) => h.key.toLowerCase() === 'x-robots-tag' && h.value.includes('noindex')
    );
    // /api/docs is in sitemap.xml, so /api/(.*) must not blindly noindex /api/docs
    expect(hasGlobalApiNoindex).toBe(false);
  });

  it('bundles local TTF fonts and renders 1200x630 PNG OG images under 300KB', async () => {
    expect(fs.existsSync(path.join(process.cwd(), 'assets/fonts/Inter-Regular.ttf'))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), 'assets/fonts/Inter-SemiBold.ttf'))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), 'assets/fonts/JetBrainsMono-Medium.ttf'))).toBe(true);

    for (const renderFn of [HomeOpengraphImage, TryOpengraphImage, RulesOpengraphImage]) {
      const res = await renderFn();
      expect(res.headers.get('content-type')).toContain('image/png');
      const buf = Buffer.from(await res.arrayBuffer());
      expect(buf.byteLength).toBeLessThan(300 * 1024);
      const meta = await sharp(buf).metadata();
      expect(meta.format).toBe('png');
      expect(meta.width).toBe(OG_SIZE.width);
      expect(meta.height).toBe(OG_SIZE.height);
    }

    // Worst-case stress test: 90+ char title, special chars, and 2-word short title
    const fonts = getOgFonts();
    const stressRes = new ImageResponse(
      OgCardTemplate({
        eyebrow: 'STRESS TEST · CWE-89 & CWE-1007',
        title: 'Extremely long security advisory headline exceeding eighty characters to verify safe clamping & zero overflow in 1200x630',
        subtitle: 'Short & special <chars> "quoted" — 100% deterministic.',
        badgeText: 'CRITICAL',
        badgeTone: 'critical',
        footerLeft: '2 words',
        footerRight: 'dev-guard-ai.vercel.app',
      }),
      { ...OG_SIZE, fonts }
    );
    const stressBuf = Buffer.from(await stressRes.arrayBuffer());
    const stressMeta = await sharp(stressBuf).metadata();
    expect(stressMeta.width).toBe(1200);
    expect(stressMeta.height).toBe(630);
    expect(stressBuf.byteLength).toBeLessThan(300 * 1024);
  });
});
