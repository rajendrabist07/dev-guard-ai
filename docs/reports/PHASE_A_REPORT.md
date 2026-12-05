# Phase A Report — Backend Upgrade

> Historical phase snapshot: this report records earlier implementation status and is superseded by `docs/FINAL_ACCEPTANCE.md` for current acceptance.

**Date:** 2026-12-03  
**Scope:** Phase A (Backend Hardening, Lifecycle Webhooks, Large-PR Fan-out, Reporting, Privacy, Watchdog, `.devguard.yml`, Model Currency)

---

## 1. Initial Security Grep (Client-Trusted Identity & PostgREST Interpolation)

Command run:
```bash
grep -rnE "x-account-login|x-user-id|x-github-installation-id|user_metadata" app/ lib/ actions/ components/ middleware.ts scripts/ __tests__/
grep -rnE "\.or\(|\.filter\(" app/ lib/ actions/ components/ middleware.ts
```

**Results:**
- **Spoofed identity headers (`x-account-login`, `x-user-id`, `x-github-installation-id`):** Stripped at edge in `middleware.ts:5-7` and ignored in `lib/security/auth.ts`. Zero occurrences of trusting these headers anywhere in `app/`, `lib/`, `actions/`, or `components/`.
- **`user_metadata`:** Only referenced in `components/Navbar.tsx:23,93-94` for UI display (`user_name`, `avatar_url`), never for authorization. `lib/security/auth.ts` uses `supabase.auth.getUser()` and verified `user.identities` only.
- **PostgREST `.or()` / `.filter()` interpolation:** Zero matches. All `.filter(` hits are standard `Array.prototype.filter()`. All Supabase queries use parameterized `.eq()` / `.in()`.

---

## 2. Implemented Changes

1. **Lifecycle Webhooks (`/api/webhooks/github/route.ts` & `lib/db/supabase.ts`):**
   - Added handlers for `installation` (`created`, `deleted`, `suspend`, `unsuspend`), `installation_repositories` (`added`, `removed`), `pull_request` (`opened`, `synchronize`, `reopened`, `ready_for_review`, `closed`), `repository` (`renamed`, `transferred`), and `github_app_authorization` (`revoked`).
   - All events are idempotent by `x-github-delivery` (`recordWebhookDelivery`).
   - Added `invalidateInstallationTokenCache(installationId?)` in `lib/github/client.ts` and wired it into `deleted`, `suspend`, `unsuspend`, `transferred`, and `github_app_authorization.revoked`.
   - `pull_request.closed` cancels in-flight runs; `pull_request.synchronize` cancels older in-flight runs for the same PR with a different commit SHA; `suspended` / `deleted` installations skip PR reviews (`202`).

2. **Large-PR Fan-out, Atomic Reducer & Budgets (`lib/github/client.ts`, `lib/queue/qstash.ts`, `lib/jobs/review-pipeline.ts`, `lib/security/budget.ts`, `db/migrations/0003_phase_a_upgrade.sql`):**
   - `fetchPullRequestDetails` paginates `octokit.rest.pulls.listFiles` (`per_page: 100` across pages up to `MAX_PAGINATED_FILES = 500`).
   - `prioritizePRFiles` sorts security-sensitive paths (`auth`, `middleware`, `api`, `db`, `package*.json`, lockfiles) ahead of general code and docs/tests.
   - PRs with `> 15` (`CHUNK_SIZE`) files fan out into QStash chunk messages with `deduplicationId` (`${reviewRunId}-chunk-${i}`) and `flowControl` (`key: inst-${installationId}, parallelism: 2, rate: 10`).
   - Added `review_chunks` table, `completed_partial` and `cancelled` statuses, `transition_review_run_state` update, and `complete_review_chunk_atomic` Postgres RPC (plus in-memory fallback) so only the final chunk claims reduction.
   - Added daily per-installation LLM budget (`checkAndConsumeInstallationLLMBudget` in `lib/security/budget.ts`) degrading to the deterministic engine when exceeded.

3. **GitHub Reporting (`lib/github/client.ts`):**
   - Added `postGitHubCheckRun` creating a Check Run per head SHA with up to 50 annotations and `conclusion: 'action_required'` on critical findings (`'neutral'` on partial/warnings, `'success'` otherwise).
   - Upgraded `postGitHubReviewComment` to maintain **ONE** summary PR comment via `PATCH` (`octokit.rest.issues.updateComment`), located via stored `summary_comment_id` in `pr_comments` or `<!-- devguard-review-marker -->`.
   - Summary comment lists exact analyzed/skipped file counts and paths, partial failure notices, and `"N findings suppressed by config"`.
   - Inline findings are deduplicated by `computeFindingFingerprint` (`rule + file + normalized line content`) stored in `pr_inline_comments`; resolved findings are marked ` Resolved` via `pulls.updateReviewComment` on subsequent pushes.

4. **Privacy & Secret Redaction (`lib/security/redaction.ts`):**
   - Created `redactSecrets`, `redactObjectSecrets`, and `sanitizeGitHubText` covering PEM keys, AWS keys, GitHub tokens/PATs, Groq keys, Google/Gemini keys, Stripe/OpenAI keys, Slack tokens, JWTs, connection strings, Bearer headers, and credential assignments.
   - Wired redaction into `lib/agent/llm.ts`, `lib/agent/providers/groq-provider.ts`, `lib/agent/providers/gemini-provider.ts`, and `lib/github/client.ts`.

5. **Watchdog & Cron Security (`app/api/cron/watchdog/route.ts`, `app/api/cron/retention/route.ts`, `lib/security/cron-auth.ts`, `lib/queue/qstash.ts`, `.github/workflows/watchdog-heartbeat.yml`):**
   - Replaced `===` with `crypto.timingSafeEqual` (`verifyCronSecretTimingSafe`) for `CRON_SECRET`.
   - `/api/cron/watchdog` now supports both `POST` and `GET`, verifies QStash signatures (`verifyQStashSignature`), and keeps `vercel.json` daily cron as backup + `.github/workflows/watchdog-heartbeat.yml` as secondary heartbeat.
   - Added `ensureWatchdogQStashSchedule()` (`*/5 * * * *`).

6. **`.devguard.yml` (`lib/config/devguard-config.ts`):**
   - Strict Zod schema (`DevGuardConfigSchema`), 32KB size cap, fail-safe defaults, linear-time glob matcher, and ReDoS pattern rejection (`isSafeGlobPattern`).
   - `fetchDevGuardConfigFromBaseBranch` reads **strictly from `baseRef` / `defaultBranch`**, never from PR head SHA.
   - `applyDevGuardConfigToFindings` never suppresses `severity === 'critical'` findings.

7. **Model Currency (`scripts/check-model-currency.ts`, `package.json`):**
   - Added `checkModelCurrency` (`npm run models:check`) querying Groq `/openai/v1/models` and Gemini `/v1beta/models` against `lib/config/models.ts`.
   - Verified all telemetry cost calculations read from `lib/config/models.ts` and `review_runs` persists `provider_used` and `fallback_reason`.

---

## 3. Verification Commands & Output

| Command | Result | Notes |
|---|---|---|
| `npm run ci:all` | **PASS** (exit 0) | `typecheck` (0 errors), `lint` (0 errors, 0 warnings), `test:coverage` (51 files, all tests passed, >=85% line coverage), `eval:gate` (PASS), `build` (22 static pages + API routes built) |
| `npm audit --audit-level=high` | **PASS** (exit 0) | 0 high or critical vulnerabilities (9 moderate in dev/build deps) |
| `npm run models:check` | **PASS** (exit 0, skipped live API calls) | `[SKIP]` for `llama-3.3-70b-versatile` and `gemini-2.0-flash` because `GROQ_API_KEY` / `GEMINI_API_KEY` are not configured in `.env.local` |

New Phase A test suites added and passing:
- `__tests__/security/lifecycle-webhooks.test.ts` (4 tests)
- `__tests__/security/redaction-and-devguard-yml.test.ts` (3 tests)
- `__tests__/jobs/large-pr-fanout.test.ts` (5 tests)
- `__tests__/github/reporting-and-upsert.test.ts` (1 test)

---

## 4. Unverified / Requires Live Environment

- **Supabase SQL migration (`db/migrations/0003_phase_a_upgrade.sql`):** Verified syntactically; not executed against a live Supabase Postgres instance in this offline/local test environment (all tests exercised the TypeScript in-memory fallback).
- **Live Groq & Gemini model-list endpoints:** `npm run models:check` was verified with mocked `fetch` in unit tests; live network calls skipped due to absent `GROQ_API_KEY` / `GEMINI_API_KEY`.
- **Live QStash & GitHub App delivery:** Verified with unit/integration tests and mocked Octokit/QStash; end-to-end live webhook delivery requires deployed `APP_BASE_URL` and GitHub App credentials.
- **Screenshots:** Not applicable in Phase A (backend-only phase; UI screenshots will be captured in Phase B/C).
