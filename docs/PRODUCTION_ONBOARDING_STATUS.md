# Production Onboarding and Sprint Verification

**Reviewed:** 2026-12-05  
**Production verdict:** **Not yet verified end to end**

The Vercel error is consistent with the old sync implementation: Supabase write errors were swallowed, then fallback IDs such as `inst-123` and `repo-owner-project` were returned as if they were database primary keys. The dashboard uses `repos.id` and `repos.installation_id` UUID columns, so a subsequent PostgREST filter can raise `invalid input syntax for type uuid`. That explains the observed symptom from source behavior, though the production database error detail and actual key configuration cannot be independently inspected from this workspace.

## Fixes in this change

- Installation and repository upserts now fail explicitly when Supabase rejects them. The process-local fallback is limited to tests and local development; production sync cannot report success without persistence.
- Database-returned installation and repository IDs are checked as UUIDs before use. The dashboard route also filters malformed IDs before any UUID column query.
- Sync diagnostics distinguish GitHub API failures from database persistence failures. Manual sync returns HTTP 503 on persistence failure; the dashboard returns a `database_error` diagnostic instead of issuing the failing UUID query.
- Repositories are upserted idempotently on `(installation_id, full_name)`. Migration `db/migrations/0004_harden_github_repo_sync.sql` adds the needed unique index and refuses to guess how to reconcile duplicates.
- Webhook delivery rows are released if event handling throws, so GitHub can retry failed installation or PR event processing. Delivery persistence errors no longer silently fall back to an instance-local set in production.
- Playground/simulation results use UUID `try_runs` records. Production database failures now fail the request instead of returning an in-memory run as durable. Removed generated PR number, commit SHA, and fake repository IDs from `/api/simulate-review` and its modal callback.

## Current step-by-step evidence

| Onboarding step | Code-level status | Production verification |
|---|---|---|
| 1. Install GitHub App | App URL is centrally configured as `https://github.com/apps/devguard-agent/installations/new`; authenticated installation discovery exists | User reports one installation detected. App registration and Vercel credential values were not inspected here |
| 2. Select repositories | Sync now requires persisted Supabase installation/repository rows with valid UUIDs | Blocked until migration 0004 is applied and Vercel uses a valid server-side Supabase service-role/secret key; no authenticated production sync was run after this code change |
| 3. Open a pull request | Verified webhook HMAC, delivery dedupe, repository resolution, review-run creation, and QStash enqueue paths have automated tests | No real production pull request was opened in this run |
| 4. Verify findings | Review pipeline runs deterministic tools, persists findings, and posts GitHub review output in code; database write failures now propagate | No production `review_runs`/`findings` row or GitHub comment was verified in this run |

## Earlier implementation sprints F–K

| Sprint | Status | Evidence / remaining gap |
|---|---|---|
| F. Real data pipeline | **Code corrected; production blocked** | Dashboard aggregates real repository, review-run, and findings data. Production sync still needs the migration and correct service key. GitHub App registration/env settings are not accessible in this workspace |
| G. Live demo path | **Partially complete** | `/api/try` and the legacy simulation endpoint invoke the real orchestrator and now require production persistence. The older acceptance criterion to store simulations in `review_runs` with `is_simulation=true` is not met; results use the separate `try_runs` model so they do not need a fake repo foreign key |
| H. Error/loading states | **Partially verified** | Loading and empty states exist, and API failures surface as diagnostics. Public route responsive checks passed previously, but authenticated dashboard failure states were not tested against production |
| I. SEO foundations | **Implemented in source** | Metadata, canonical URL, OG/Twitter metadata, generated icons, manifest, sitemap, robots, and SoftwareApplication JSON-LD exist. External social preview and rich-results validators were not run |
| J. Performance/accessibility | **Partially verified** | Accessibility and public responsive browser checks exist. Lighthouse scores and 375px authenticated-dashboard checks were not recorded |
| K. Portfolio packaging | **Partially complete** | README and case study exist. No real end-to-end demo GIF/video was captured |

## Deployment prerequisites and acceptance checks

1. Apply `db/migrations/0004_harden_github_repo_sync.sql` to the production Supabase project. If it reports duplicates, reconcile them while preserving `review_runs` and related foreign-key history, then rerun the migration.
2. Confirm Vercel's server-only Supabase key is the project's service-role/secret key, not an anon/publishable key. The application accepts `SUPABASE_SERVICE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or `SUPABASE_SECRET_KEY`.
3. Redeploy and run authenticated `POST /api/github/sync`. Acceptance is `200`, `syncStatus.state = synced`, and a nonzero `syncedRepos` count. Confirm the corresponding rows exist in Supabase and are listed by `GET /api/dashboard`.
4. Open a test PR in an app-installed test repository. Verify a signed `pull_request.opened` webhook, one persisted review run, a queued worker, a terminal run status, persisted findings, and the posted GitHub review/check. Then verify the same run and findings on the dashboard.

Until these production checks pass, Steps 2–4 and the overall project are not production-ready.
