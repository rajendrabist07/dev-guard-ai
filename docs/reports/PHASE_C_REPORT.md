# Phase C Report — SEO, Browser Acceptance & Adversarial Self-Review

> Historical phase snapshot: this report records earlier implementation status and is superseded by `docs/FINAL_ACCEPTANCE.md` for current acceptance.

**Date:** 2026-12-03  
**Scope:** Phase C (Sitemap/Robots/JSON-LD, Real Browser Walkthrough, Lighthouse Mobile, Axe-Core, Documentation Sync, Eval Composition, Adversarial Self-Review)

---

## 1. SEO & Metadata Verification

- **`app/sitemap.ts`:** Restricted to public indexable routes (`/`, `/try`, `/api/docs`, `/privacy`, `/login`) with explicit `lastModified` (`2026-12-03T00:00:00.000Z`). Auth-gated routes (`/dashboard`, `/observability`) removed from sitemap.
- **`app/robots.ts`:** Allows `/` and `/api/docs`; disallows `/api/`, `/try/result/`, `/dashboard`, `/observability`; references `https://dev-guard-ai.vercel.app/sitemap.xml`.
- **Canonical, OG & Twitter Tags (`app/layout.tsx`):** Verified `metadataBase`, `alternates.canonical`, `openGraph.images: ['/opengraph-image']`, and `twitter.card: 'summary_large_image'`.
- **JSON-LD (`app/page.tsx`):** `SoftwareApplication` schema without fabricated `aggregateRating` or `offers`. *Note: Because `aggregateRating` and `offers` are intentionally omitted, no Google rich result snippet is expected.*

---

## 2. Browser, Accessibility, Lighthouse & CI Gates

| Gate / Command | Result | Details |
|---|---|---|
| `npm run typecheck` | **PASS** | 0 TypeScript errors |
| `npm run lint` | **PASS** | 0 ESLint errors or warnings |
| `npm run test:coverage` | **PASS** | 51 test files, all unit/integration tests passed, global line coverage >= 85% |
| `npm run eval:gate` | **PASS** | 64/64 cases (`32` dev + `32` held-out), Wilson 95% CI `[94.34%, 100%]`, 0 adversarial manipulations |
| `npm run build` | **PASS** | 25 static pages + dynamic API routes + `/opengraph-image` compiled cleanly |
| `npm audit --audit-level=high` | **PASS** | 0 high or critical vulnerabilities |
| `npx playwright test` | **PASS** | 42/42 tests across Chromium (`1280x720`) and Mobile Chrome (`360x780`), 0 serious/critical axe-core violations on `/`, `/try`, `/login`, `/observability`, `/privacy`, `/api/docs`, keyboard walkthrough passed, 0 horizontal overflow at `360/768/1280/1920` |
| Lighthouse Mobile (`/`) | **PASS** | **Performance: 93**, **Accessibility: 100**, **Best Practices: 100**, **SEO: 100** (`docs/reports/lighthouse-mobile.json`) |

---

## 3. Eval Composition & Held-Out Isolation

- **Total Dataset:** `N = 64` (`evals/dev-dataset.json`: `32` cases; `evals/held-out-dataset.json`: `32` cases).
- **Category Breakdown (`evals/results.json`):** `ast_security` (`11`), `dependency` (`5`), `clean_code` (`7`), `docs` (`4`), `tests` (`2`), `adversarial_injection` (`33`), `real_world` (`2`).
- **Held-Out Isolation:** The `32` cases in `evals/held-out-dataset.json` were never used for AST rule or prompt tuning.

---

## 4. Adversarial Self-Review & Remaining Limitations

1. **In-App AST Language Scope:** `lib/agent/tools/ast-analyzer.ts` parses TypeScript/JavaScript (`.ts`, `.tsx`, `.js`, `.jsx`) only. Python, Go, Rust, or Java files require `actions/devguard-action` (Semgrep) in CI.
2. **Offline / Unconfigured External Services in Local Env:**
   - `db/migrations/0003_phase_a_upgrade.sql` has not yet been applied to the remote Supabase project (local `/try` and unit tests exercised the in-memory fallback when `public.try_runs` / `review_chunks` were absent).
   - `GROQ_API_KEY` and `GEMINI_API_KEY` in `.env.local` returned 404 for `llama-3.3-70b-versatile` / `gemini-2.0-flash` in the local environment, so `/try` E2E runs degraded to the deterministic engine as designed, and `npm run models:check` skipped live calls when keys were absent. Update `lib/config/models.ts` if deploying against newer provider model IDs.
   - Live GitHub App webhook delivery, QStash 5-minute schedule registration (`ensureWatchdogQStashSchedule()`), and live Check Run / PR comment PATCHing against `api.github.com` were verified with mocked Octokit/QStash in Vitest, not against a live GitHub repository PR.
3. **In-Memory Budget & Chunk Fallbacks:** When Upstash Redis or Supabase is not configured, daily LLM budgets and chunk state fall back to process memory, which is per-instance in serverless deployments. Production deployments must configure Supabase + Upstash Redis + Upstash QStash.
4. **Custom Fonts in `next/og`:** `app/opengraph-image.tsx` uses Satori's built-in font fallback rather than bundling custom `.ttf` files on disk so it builds reliably offline without external font fetches.
