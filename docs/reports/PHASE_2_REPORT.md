# Phase 2 Report: Crawler Safety, SEO, Open Graph & Social Cards

## Audit Findings & Changes
- **Crawler-Safe Middleware (`middleware.ts`):** Excluded `/_next/`, `/favicon.ico`, `/opengraph-image`, `/twitter-image`, `/icon*`, `/apple-icon*`, `/manifest.webmanifest`, `/sitemap.xml`, `/robots.txt`, and `/try/result/` in `config.matcher` so social crawlers and search bots receive direct HTTP 200 responses without auth redirects or session cookies.
- **Open Graph & Twitter Cards:**
  - Added `lib/og/theme.ts` (`OG_THEME`, `OG_SIZE` = `1200x630`).
  - Updated `app/opengraph-image.tsx` and `app/twitter-image.tsx` to render build-time fixture findings and committed eval metrics (`64/64`).
  - Added `app/try/opengraph-image.tsx` and `app/try/result/[id]/opengraph-image.tsx` + `app/try/result/[id]/twitter-image.tsx` (sanitized rule IDs and severity counts only; never exposes code, paths, or finding messages).
- **Sitemap & Robots:**
  - Updated `app/sitemap.ts` to derive `lastModified` from actual page file mtimes.
  - Updated `app/robots.ts` to set `host` and disallow `/design`, `/dashboard`, `/observability`, `/api/`, and `/try/result/`.
- **Verification:**
  - Unit tests: `__tests__/seo/metadata-and-og.test.ts` passed (`npm run test:coverage`: 60/60 files, 327/327 tests).
  - E2E tests: `e2e/phase2-og-crawler.spec.ts` verified HTTP 200 without redirects on `/`, `/try`, `/login`, `/privacy`, `/security`, `/api/docs`, `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, `/icon.svg`, `/apple-icon.png`, `/opengraph-image`, `/twitter-image`, `/try/opengraph-image` (< 300 KB PNG), plus `SoftwareApplication` JSON-LD on `/`.
