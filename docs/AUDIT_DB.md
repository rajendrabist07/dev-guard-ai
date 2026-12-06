# Database & Persistence Audit (`docs/AUDIT_DB.md`)

## 1. Schema & Migrations Inventory
Single migration chain under `db/migrations/`:
1. `0001_initial_schema.sql`: Core `installations`, `repos`, `review_runs`, `findings`, `try_runs`, `webhook_deliveries`, `system_logs` tables, indexes, and initial RLS policies.
2. `0002_phase4_robustness.sql`: Watchdog timeout, `error_code`, `error_message`, `attempt`, `correlation_id`, `started_at`, `finished_at`, `transition_review_run_state`, and `purge_expired_operational_data`.
3. `0003_phase_a_upgrade.sql`: `completed_partial` & `cancelled` states, `review_chunks`, `pr_comments`, `pr_inline_comments`, `installation_llm_usage`, finding `fingerprint` & `rule_id`.
4. `0004_harden_github_repo_sync.sql`: `github_repo_id` uniqueness and sync columns.
5. `0005_phase3_rls_and_persistence.sql`:
   - Added `github_accounts`, `installation_members`, `run_events`, and `audit_log`.
   - Enabled and **FORCED** RLS (`FORCE ROW LEVEL SECURITY`) on all 14 public tables.
   - Removed permissive `with check (true)` insert policy on `try_runs`; restricted `try_runs` public `SELECT` strictly to `is_public = true and expires_at > now()`.
   - Revoked broad `anon`/`authenticated` privileges and granted minimal `SELECT` only where RLS applies.
   - Pinned `search_path = public, pg_temp` on `SECURITY DEFINER` procedures.

## 2. Dummy Data & Fixture Scan
- `scripts/no-dummy.ts` + ESLint `no-restricted-imports` verify 0 imports from `__tests__` or `fixtures` in `app/`, `components/`, `lib/`, and 0 `DEMO_` / placeholder strings.
- `Math.random()` occurrences in `lib/` are strictly non-security (retry jitter in `lib/resilience/fetch-with-retry.ts`, log ring-buffer IDs in `lib/observability/logger.ts`, in-memory fallback IDs in `lib/db/supabase.ts`), while security nonces/tokens use `crypto.randomBytes` / `crypto.timingSafeEqual`.
