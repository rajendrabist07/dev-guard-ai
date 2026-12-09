-- Consolidated Idempotent Supabase Migration:
-- Fixes external GitHub/OAuth ID column types, ensures unique upsert constraints,
-- grants service_role & authenticated permissions, and enforces RLS on all 14 public tables.
-- Safe to run standalone in Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Core tables
create table if not exists installations (
  id uuid primary key default gen_random_uuid(),
  github_installation_id text unique not null,
  account_login text not null,
  status text not null default 'active' check (status in ('active', 'suspended', 'deleted')),
  suspended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table installations
  add column if not exists status text not null default 'active',
  add column if not exists suspended_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

-- Ensure github_installation_id is text (never uuid) for numeric GitHub App installation IDs
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'installations'
      and column_name = 'github_installation_id' and data_type <> 'text'
  ) then
    alter table installations alter column github_installation_id type text using github_installation_id::text;
  end if;
end $$;

create unique index if not exists idx_installations_github_installation_id on installations(github_installation_id);

create table if not exists repos (
  id uuid primary key default gen_random_uuid(),
  installation_id uuid not null references installations(id) on delete cascade,
  full_name text not null,
  github_repo_id bigint,
  default_branch text default 'main',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table repos
  add column if not exists github_repo_id bigint,
  add column if not exists default_branch text default 'main',
  add column if not exists is_active boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();

-- Ensure github_repo_id is bigint (never uuid) for numeric GitHub repository IDs
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'repos'
      and column_name = 'github_repo_id' and data_type not in ('bigint', 'int8')
  ) then
    alter table repos alter column github_repo_id type bigint using nullif(regexp_replace(github_repo_id::text, '[^0-9]', '', 'g'), '')::bigint;
  end if;
end $$;

create index if not exists idx_repos_installation_id on repos(installation_id);
create index if not exists idx_repos_full_name on repos(full_name);
create index if not exists idx_repos_github_repo_id on repos(github_repo_id);
create unique index if not exists idx_repos_unique_installation_full_name on repos(installation_id, full_name);

create table if not exists review_runs (
  id uuid primary key default gen_random_uuid(),
  repo_id uuid not null references repos(id) on delete cascade,
  pr_number int not null,
  pr_title text,
  pr_author text,
  commit_sha text not null,
  status text not null check (status in ('queued', 'running', 'completed', 'completed_partial', 'failed', 'timed_out', 'cancelled', 'pending')),
  tool_calls_count int not null default 0,
  agent_trace jsonb not null default '[]'::jsonb,
  error_code text,
  error_message text,
  attempt int not null default 1,
  correlation_id text,
  is_simulation boolean not null default false,
  provider_used text,
  fallback_reason text,
  total_chunks int not null default 0,
  completed_chunks int not null default 0,
  failed_chunks int not null default 0,
  analyzed_files jsonb not null default '[]'::jsonb,
  skipped_files jsonb not null default '[]'::jsonb,
  suppressed_count int not null default 0,
  reducer_claimed_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint unique_repo_pr_commit unique (repo_id, pr_number, commit_sha)
);

alter table review_runs
  add column if not exists error_code text,
  add column if not exists attempt int not null default 1,
  add column if not exists correlation_id text,
  add column if not exists is_simulation boolean not null default false,
  add column if not exists provider_used text,
  add column if not exists fallback_reason text,
  add column if not exists total_chunks int not null default 0,
  add column if not exists completed_chunks int not null default 0,
  add column if not exists failed_chunks int not null default 0,
  add column if not exists analyzed_files jsonb not null default '[]'::jsonb,
  add column if not exists skipped_files jsonb not null default '[]'::jsonb,
  add column if not exists suppressed_count int not null default 0,
  add column if not exists reducer_claimed_at timestamptz,
  add column if not exists started_at timestamptz,
  add column if not exists finished_at timestamptz,
  add column if not exists completed_at timestamptz;

alter table review_runs drop constraint if exists review_runs_status_check;
alter table review_runs add constraint review_runs_status_check
  check (status in ('queued', 'running', 'completed', 'completed_partial', 'failed', 'timed_out', 'cancelled', 'pending'));

create index if not exists idx_review_runs_repo_id on review_runs(repo_id);
create index if not exists idx_review_runs_status_created on review_runs(status, created_at desc);

create table if not exists findings (
  id uuid primary key default gen_random_uuid(),
  review_run_id uuid not null references review_runs(id) on delete cascade,
  severity text not null check (severity in ('critical', 'warning', 'info')),
  file_path text not null,
  line int not null,
  message text not null,
  suggested_fix text,
  tool_source text,
  fingerprint text,
  rule_id text,
  created_at timestamptz not null default now()
);

alter table findings
  add column if not exists fingerprint text,
  add column if not exists rule_id text;

create index if not exists idx_findings_review_run_id on findings(review_run_id);
create index if not exists idx_findings_fingerprint on findings(fingerprint);

create table if not exists try_runs (
  id uuid primary key default gen_random_uuid(),
  session_id text,
  input_type text not null check (input_type in ('sample', 'pasted')),
  input_snippet text not null,
  pr_title text,
  pr_author text,
  findings jsonb not null default '[]'::jsonb,
  agent_trace jsonb not null default '[]'::jsonb,
  tool_calls_count int not null default 0,
  summary text,
  provider_used text,
  status text not null default 'completed',
  is_public boolean not null default true,
  input_hash text,
  ip_hash text,
  expires_at timestamptz not null default (now() + interval '30 days'),
  created_at timestamptz not null default now()
);

alter table try_runs
  add column if not exists is_public boolean not null default true,
  add column if not exists input_hash text,
  add column if not exists ip_hash text,
  add column if not exists expires_at timestamptz not null default (now() + interval '30 days');

create table if not exists webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  delivery_id text unique not null,
  event_type text not null,
  created_at timestamptz not null default now()
);

create table if not exists system_logs (
  id uuid primary key default gen_random_uuid(),
  level text not null check (level in ('debug', 'info', 'warn', 'error')),
  message text not null,
  error text,
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists review_chunks (
  id uuid primary key default gen_random_uuid(),
  review_run_id uuid not null references review_runs(id) on delete cascade,
  chunk_index int not null,
  files jsonb not null default '[]'::jsonb,
  status text not null default 'queued' check (status in ('queued', 'running', 'completed', 'failed')),
  findings jsonb not null default '[]'::jsonb,
  error_message text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  constraint unique_run_chunk unique (review_run_id, chunk_index)
);

create table if not exists pr_comments (
  id uuid primary key default gen_random_uuid(),
  repo_id uuid not null references repos(id) on delete cascade,
  pr_number int not null,
  summary_comment_id bigint not null,
  updated_at timestamptz not null default now(),
  constraint unique_repo_pr_comment unique (repo_id, pr_number)
);

create table if not exists pr_inline_comments (
  id uuid primary key default gen_random_uuid(),
  repo_id uuid not null references repos(id) on delete cascade,
  pr_number int not null,
  fingerprint text not null,
  github_comment_id bigint not null,
  file_path text not null,
  line int not null,
  status text not null default 'active' check (status in ('active', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint unique_repo_pr_inline_fingerprint unique (repo_id, pr_number, fingerprint)
);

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

create table if not exists run_events (
  id bigserial primary key,
  run_id uuid not null references review_runs(id) on delete cascade,
  seq int not null,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint unique_run_event_seq unique (run_id, seq)
);

create table if not exists audit_log (
  id bigserial primary key,
  actor_user_id uuid,
  action text not null,
  target_type text not null,
  target_id text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 2. Grants for service_role, authenticated, and anon
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
revoke all on all tables in schema public from anon, authenticated;
grant select on installations, repos, review_runs, findings, run_events, github_accounts, installation_members to authenticated;
grant select on try_runs to anon, authenticated;

-- 3. Enable & FORCE RLS on all 14 public tables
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

-- 4. Service-role full access policies (bypass-safe for server sync & webhooks)
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'installations', 'repos', 'review_runs', 'findings', 'try_runs',
    'webhook_deliveries', 'system_logs', 'review_chunks', 'pr_comments',
    'pr_inline_comments', 'github_accounts', 'installation_members',
    'run_events', 'audit_log'
  ] loop
    execute format('drop policy if exists "Service role has full access to %I" on %I;', tbl, tbl);
    execute format(
      'create policy "Service role has full access to %I" on %I for all to service_role using (auth.role() = ''service_role'' or current_user = ''service_role'') with check (auth.role() = ''service_role'' or current_user = ''service_role'');',
      tbl, tbl
    );
  end loop;
end $$;

-- 5. User-facing read RLS policies
drop policy if exists "Public can view unexpired public try runs" on try_runs;
create policy "Public can view unexpired public try runs"
  on try_runs for select using (is_public = true and expires_at > now());

drop policy if exists "Users view own installations" on installations;
create policy "Users view own installations"
  on installations for select using (
    auth.role() = 'authenticated' and (
      lower(account_login) = lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'user_name', ''))
      or exists (
        select 1 from installation_members im
        where im.installation_id = installations.id and im.user_id = auth.uid()
      )
    )
  );

drop policy if exists "Users view own repos" on repos;
create policy "Users view own repos"
  on repos for select using (
    auth.role() = 'authenticated' and exists (
      select 1 from installations i
      where i.id = repos.installation_id and (
        lower(i.account_login) = lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'user_name', ''))
        or exists (
          select 1 from installation_members im
          where im.installation_id = i.id and im.user_id = auth.uid()
        )
      )
    )
  );
