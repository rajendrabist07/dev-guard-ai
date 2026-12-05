# Phase B Report — Design System & Frontend Upgrade

> Historical phase snapshot: this report records earlier implementation status and is superseded by `docs/FINAL_ACCEPTANCE.md` for current acceptance.

**Date:** 2026-12-03  
**Scope:** Phase B (Neutral Dark Design System, Brand SVGs, Build-Time Landing Scenarios, Eval Ledger, `/privacy`, Nav Role Gating, `/try` Workbench, `/api/docs` Workbench, OG Image, Responsive Viewports)

---

## 1. Implemented Changes

1. **Concrete Design System (`app/globals.css`, `app/layout.tsx`, `app/loading.tsx`, `components/BrandMark.tsx`, `components/PipelineDiagram.tsx`):**
   - Switched canvas to neutral near-black (`#09090b`) with 2–3% surface steps (`#111114`, `#18181c`, `#202026`) and 1px `rgba(255,255,255,0.08)` borders.
   - Removed all colored glows and gradient blur blobs; restricted dot/grid texture (`.hero-grid-texture`, ~4% opacity) to the hero section only.
   - Separated brand accent (Indigo `#6366f1` / `#818cf8`) from semantic severity tokens (`--severity-critical: #f43f5e`, `--severity-warning: #f59e0b`, `--severity-info: #38bdf8`, `--severity-pass: #22c55e`).
   - Loaded `Inter` and `JetBrains Mono` via `next/font/google`, applied `tabular-nums` for metrics/tables, and removed the blocking SSR loading overlay from `app/loading.tsx`.
   - Created custom diff-gutter SVG `BrandMark` (`components/BrandMark.tsx`) and 4-stage `PipelineDiagram` (`components/PipelineDiagram.tsx`).

2. **Build-Time Landing Scenarios & Eval Ledger (`scripts/generate-landing-fixtures.ts`, `components/landing/PrCommentPreview.tsx`, `app/page.tsx`, `app/evals/results.json/route.ts`):**
   - `scripts/generate-landing-fixtures.ts` (hooked into `prebuild`) runs `analyzeAst`, `scanDependencies`, `computeDeterministicVerdict`, and `redactSecrets` on 5 committed scenarios (`sqli`, `xss`, `secret`, `dependency`, `prompt-injection`) and writes real outputs + measured latency to `lib/landing/scenarios.generated.json`.
   - Hero centers on the tabbed `PrCommentPreview` with `"Run this in /try"` deep links (`/try?scenario=<id>`).
   - Replaced big-number stats cards with an Eval Ledger table reading `evals/results.json` (category `n`, Tool F1, Severity Accuracy, Wilson 95% CI, and link to `/evals/results.json`).
   - Removed absolute claims (`"100% Injection Resistance"`) in favor of exact counts (`33/33`, Wilson 95% CI lower bound `89.57%`; overall `64/64`, lower CI bound `94.34%`).
   - Made CWE count consistent with the full list (**13 CWE classes** listed) and fixed `"CI & Invariant Invariants"` -> `"CI & Test Invariants"`.
   - Server-rendered `app/page.tsx` and native `<details>` FAQ answers (present in SSR HTML), answering `"Does DevGuard send my code to external LLMs?"` with the exact data flow and linking to `/privacy`.

3. **`/privacy` & Role-Gated Nav (`app/privacy/page.tsx`, `components/Navbar.tsx`, `app/api/auth/me/route.ts`, `lib/security/auth.ts`):**
   - Added `/privacy` documenting local deterministic execution, secret redaction before Groq/Gemini, `.devguard.yml` `llm_enabled: false` opt-out, and retention windows (`try_runs` 30d, `system_logs` 14d, `webhook_deliveries` 7d).
   - Updated `Navbar.tsx`: logged-out users see `Workbench`, `API Docs`, and `Sign in` (no `Dashboard`, no `Telemetry`, no duplicate CTAs); `Telemetry` is shown only when `isAdmin === true` (`DEVGUARD_ADMIN_LOGINS`).

4. **`/try` Workbench, `/api/docs`, `/api/badge/eval-score`, & OG Image (`app/try/page.tsx`, `app/api/docs/route.ts`, `public/docs-workbench.js`, `app/api/badge/eval-score/route.ts`, `app/opengraph-image.tsx`):**
   - `/try`: added `?scenario=<id>` deep-link prefill, `Cmd/Ctrl+Enter` keyboard shortcut, `AbortController` SSE cancel button, Vulnerable vs Suggested Patch diff block, and empty/loading/error/`429` states.
   - `/api/docs`: dark workbench with live `"Try Request"` restricted to same-origin allow-list (`/api/health`, `/api/try`, `/api/badge/eval-score`) and strict `'self'` CSP (`script-src 'self'; connect-src 'self'`).
   - `app/opengraph-image.tsx`: flex-only layout using build-time `evals/results.json` metrics and one real finding from `scenarios.generated.json` (no live telemetry).

---

## 2. Screenshots & Responsive Verification

Screenshots captured via Playwright at `360px`, `768px`, and `1280px` with zero horizontal overflow (`scrollWidth <= innerWidth` verified at `360/768/1280/1920`):
- [landing-360.png](file:///Users/rajendrabist/Desktop/DevGuard%20AI/docs/reports/screenshots/landing-360.png)
- [landing-768.png](file:///Users/rajendrabist/Desktop/DevGuard%20AI/docs/reports/screenshots/landing-768.png)
- [landing-1280.png](file:///Users/rajendrabist/Desktop/DevGuard%20AI/docs/reports/screenshots/landing-1280.png)
- [try-1280.png](file:///Users/rajendrabist/Desktop/DevGuard%20AI/docs/reports/screenshots/try-1280.png)
- [api-docs-1280.png](file:///Users/rajendrabist/Desktop/DevGuard%20AI/docs/reports/screenshots/api-docs-1280.png)

---

## 3. Unverified / Notes

- OSV.dev live batch API was unreachable in the local offline sandbox during `generate:scenarios`, so the `dependency` scenario (`axios@0.19.0`, `lodash@4.17.15`) used `deps-scan.ts`'s deterministic offline known-vulnerability fallback.
