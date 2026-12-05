# Current Acceptance Status

**Reviewed:** 2026-12-05
**Verdict:** **NOT READY FOR PRODUCTION ACCEPTANCE**

The GitHub onboarding UUID/persistence remediation and its current deployment gates are tracked in [PRODUCTION_ONBOARDING_STATUS.md](./PRODUCTION_ONBOARDING_STATUS.md). That report supersedes earlier assumptions about repository sync and explicitly records that production Steps 2–4 have not been verified.

The repository has meaningful automated coverage, but a passing local build does not prove production readiness. This status replaces the stale 2026-11-25 acceptance report, which claimed a clean acceptance despite live provider and database failures observed during this review.

## Verified in this workspace

| Area | Evidence | Result |
|---|---|---|
| TypeScript and lint | `npm run typecheck`, `npm run lint` | Passed |
| Unit/integration tests and coverage | `npm test -- --reporter=dot`; `npm run test:coverage` | 54 files, 306 tests passed; 85.86% line coverage |
| Evaluation corpus | `npm run eval:gate`; 64 cases, adversarial slice 0/34 | Passed; 100% benchmark metrics |
| No pictographic characters | `npm run no-emoji` | Passed |
| Production compilation | `npm run build` | Passed; 29 static pages generated |
| Report, transparency, badge, consistency checks | `npm run test:reports`, `test:transparency`, `test:badge`, `test:consistency` | Passed |
| Public route responsive checks | `e2e/public-routes-responsive.spec.ts`, 360/768/1280/2560px | Passed in Playwright run |
| Browser suite | `npm run test:e2e`; 46 passed | UI assertions passed; run also exposed provider and DB failures below |
| Dependency audit | `npm audit --audit-level=high` | No high/critical advisories; 9 moderate advisories remain |

## Blocking evidence

1. The browser run against the configured local environment returned provider errors for the retired Groq and Gemini model IDs. The IDs have since been updated to `openai/gpt-oss-120b` and `gemini-3.8-flash`, and the Gemini array tool schema now supplies `items`. A fresh credentialed provider call has not yet been used as acceptance evidence.
2. Supabase denied access to `try_runs` during browser testing. This prevents claiming durable playground persistence; in-memory fallback masked this in some UI assertions. Production grants, RLS policies, and service-role configuration must be verified against the intended database.
3. Protected routes and production deployment settings were not validated against a production-like account, GitHub App, Redis/QStash, or deployed Vercel project.
4. The model-list canary was not run with credentials after the model configuration change, and no credentialed provider invocation was used as acceptance evidence.

## Decision rule

Production acceptance requires fresh green CI and build results, a successful provider model check (or documented intentional deterministic-only deployment), verified Supabase persistence and tenant isolation against the target project, and end-to-end checks using production-like auth and queue configuration. Do not infer those facts from local mocks or screenshots.

## Operational limitations

- The in-app analyzer is scoped to TypeScript and JavaScript; broader language coverage depends on the companion action.
- Untrusted PR tests are not executed inside the web app.
- The curated evaluation corpus is small and cannot establish real-world precision on arbitrary repositories.
- `npm audit` currently reports 9 moderate advisories; no high or critical advisories were reported by the configured threshold.
