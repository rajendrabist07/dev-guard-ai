-- Phase 3 Forward-Only Migration:
-- 1. Adds github_accounts, installation_members, run_events, audit_log tables
-- 2. Enforces FORCED RLS on all public tables, drops permissive unrestricted insert policy on try_runs
-- 3. Sets explicit search_path on security definer functions
-- Rollback note: Drop newly added tables (github_accounts, installation_members, run_events, audit_log)
-- and restore prior policies if rolling back prior to Phase 3 deployment.

create table if not exists github_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  github_user_id bigint unique not null,
  login text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists installation_members (
  id uuid primary key default gen_random_uuid(),
  installation_id uuid not null references installations(id) on delete cascade,
  user_id uuid not null,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  verified_at timestamptz not null default now(),
  constraint unique_installation_member unique (installation_id, user_id)
);

create index if not exists idx_installation_members_user_id on installation_members(user_id);

create table if not exists run_events (
  id bigserial primary key,
  run_id uuid not null references review_runs(id) on delete cascade,
  seq int not null,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint unique_run_event_seq unique (run_id, seq)
);

create index if not exists idx_run_events_run_seq on run_events(run_id, seq);

create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  actor text not null,
  action text not null,
  target text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_log_created_at on audit_log(created_at desc);

alter table try_runs
  add column if not exists is_public boolean not null default true,
  add column if not exists input_hash text,
  add column if not exists ip_hash text;

-- Enable AND FORCE RLS on every public table
alter table installations enable row level security;
alter table installations force row level security;
alter table repos enable row level security;
alter table repos force row level security;
alter table review_runs enable row level security;
alter table review_runs force row level security;
alter table findings enable row level security;
alter table findings force row level security;
alter table try_runs enable row level security;
alter table try_runs force row level security;
alter table webhook_deliveries enable row level security;
alter table webhook_deliveries force row level security;
alter table system_logs enable row level security;
alter table system_logs force row level security;
alter table review_chunks enable row level security;
alter table review_chunks force row level security;
alter table pr_comments enable row level security;
alter table pr_comments force row level security;
alter table pr_inline_comments enable row level security;
alter table pr_inline_comments force row level security;
alter table github_accounts enable row level security;
alter table github_accounts force row level security;
alter table installation_members enable row level security;
alter table installation_members force row level security;
alter table run_events enable row level security;
alter table run_events force row level security;
alter table audit_log enable row level security;
alter table audit_log force row level security;

-- Revoke broad anon/authenticated privileges; grant minimal SELECT only where RLS applies
revoke all on all tables in schema public from anon, authenticated;
grant select on installations, repos, review_runs, findings, run_events, github_accounts, installation_members to authenticated;
grant select on try_runs to anon, authenticated;

-- Remove permissive unrestricted insert policy on try_runs; server writes via service_role only
drop policy if exists "Public users can create try runs" on try_runs;
drop policy if exists "Users can view try runs matching their session_id" on try_runs;

create policy "Public can view unexpired public try runs"
  on try_runs for select using (
    is_public = true and expires_at > now()
  );

create policy "Service role has full access to github_accounts"
  on github_accounts for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');
create policy "Users view own github_account"
  on github_accounts for select using (auth.role() = 'authenticated' and user_id = auth.uid());

create policy "Service role has full access to installation_members"
  on installation_members for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');
create policy "Users view own installation_memberships"
  on installation_members for select using (auth.role() = 'authenticated' and user_id = auth.uid());

create policy "Service role has full access to run_events"
  on run_events for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');
create policy "Users view run_events for accessible runs"
  on run_events for select using (
    auth.role() = 'authenticated' and exists (
      select 1 from review_runs rr
      join repos r on r.id = rr.repo_id
      join installation_members im on im.installation_id = r.installation_id
      where rr.id = run_events.run_id and im.user_id = auth.uid()
    )
  );

create policy "Service role has full access to audit_log"
  on audit_log for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

-- Pin search_path on security definer procedures
alter function transition_review_run_state(uuid, text, text, text, text) set search_path = public, pg_temp;
alter function purge_expired_operational_data() set search_path = public, pg_temp;
