# Phase 3 Report: Database Schema, Forced RLS & Production Data Integrity

## Audit Findings & Changes
- **Forward-Only Migration (`db/migrations/0005_phase3_rls_and_persistence.sql`):**
  - Added `github_accounts`, `installation_members`, `run_events`, and `audit_log` tables with tenant-scoped indexes.
  - Enabled and forced Row Level Security (`ALTER TABLE ... FORCE ROW LEVEL SECURITY`) across all 14 `public.*` tables.
  - Dropped the permissive unrestricted insert policy on `try_runs` (`Public users can create try runs`) and scoped `anon`/`authenticated` reads to `is_public = true and expires_at > now()`.
  - Pinned `search_path = public, pg_temp` on `SECURITY DEFINER` procedures (`transition_review_run_state`, `purge_expired_operational_data`).
- **No-Dummy & Boundary Enforcement:**
  - Added `scripts/no-dummy.ts` and registered `"no-dummy"` in `package.json` and `ci:all`.
  - Added ESLint `no-restricted-imports` rules in `eslint.config.mjs` to block test/eval fixture imports from production `app/` and `lib/` modules.
- **Documentation & Tests:**
  - Added `docs/AUDIT_DB.md`, `docs/UI_DATA_MAP.md`, and `__tests__/db/rls-schema-audit.test.ts`.
- **Verification:**
  - `npm run no-dummy` passed (0 violations).
  - `npm run lint` passed (0 errors, 0 warnings).
  - `__tests__/db/rls-schema-audit.test.ts` passed in `npm run test:coverage` (60/60 files, 327/327 tests).
