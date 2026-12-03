-- DevGuard AI Phase A Upgrade Migration
-- Adds lifecycle statuses, completed_partial & cancelled states, chunk fan-out tracking,
-- PR comment upsert tracking, finding fingerprints, and atomic chunk completion.

-- 1. Installations lifecycle columns
alter table installations
  add column if not exists status text not null default 'active' check (status in ('active', 'suspended', 'deleted')),
  add column if not exists suspended_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

-- 2. Repos metadata columns
alter table repos
  add column if not exists github_repo_id bigint,
  add column if not exists default_branch text default 'main',
  add column if not exists updated_at timestamptz not null default now();

create index if not exists idx_repos_github_repo_id on repos(github_repo_id);

-- 3. Review Runs status constraint + fan-out + telemetry columns
alter table review_runs drop constraint if exists review_runs_status_check;
alter table review_runs add constraint review_runs_status_check
  check (status in ('queued', 'running', 'completed', 'completed_partial', 'failed', 'timed_out', 'cancelled', 'pending'));

alter table review_runs
  add column if not exists provider_used text,
  add column if not exists fallback_reason text,
  add column if not exists total_chunks int not null default 0,
  add column if not exists completed_chunks int not null default 0,
  add column if not exists failed_chunks int not null default 0,
  add column if not exists analyzed_files jsonb not null default '[]'::jsonb,
  add column if not exists skipped_files jsonb not null default '[]'::jsonb,
  add column if not exists suppressed_count int not null default 0,
  add column if not exists reducer_claimed_at timestamptz;

-- 4. Findings fingerprint & rule_id
alter table findings
  add column if not exists fingerprint text,
  add column if not exists rule_id text;

create index if not exists idx_findings_fingerprint on findings(fingerprint);

-- 5. Review Chunks for Large-PR Fan-out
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

create index if not exists idx_review_chunks_run_id on review_chunks(review_run_id);

alter table review_chunks enable row level security;
create policy "Service role has full access to review_chunks"
  on review_chunks for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

-- 6. PR Summary Comment Upsert Tracking
create table if not exists pr_comments (
  id uuid primary key default gen_random_uuid(),
  repo_id uuid not null references repos(id) on delete cascade,
  pr_number int not null,
  summary_comment_id bigint not null,
  updated_at timestamptz not null default now(),
  constraint unique_repo_pr_comment unique (repo_id, pr_number)
);

alter table pr_comments enable row level security;
create policy "Service role has full access to pr_comments"
  on pr_comments for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

-- 7. PR Inline Comment Fingerprints for Deduplication & Resolution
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

create index if not exists idx_pr_inline_comments_lookup on pr_inline_comments(repo_id, pr_number, status);

alter table pr_inline_comments enable row level security;
create policy "Service role has full access to pr_inline_comments"
  on pr_inline_comments for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

-- 8. Updated State Machine Transition Function (supports completed_partial & cancelled)
create or replace function transition_review_run_state(
  p_run_id uuid,
  p_target_status text,
  p_error_code text default null,
  p_error_message text default null,
  p_correlation_id text default null
) returns boolean as $$
declare
  v_current_status text;
begin
  select status into v_current_status from review_runs where id = p_run_id for update;
  if not found then
    return false;
  end if;

  if v_current_status = p_target_status then
    return true;
  end if;

  if (v_current_status = 'queued' and p_target_status in ('running', 'failed', 'cancelled')) or
     (v_current_status = 'running' and p_target_status in ('completed', 'completed_partial', 'failed', 'timed_out', 'cancelled')) or
     (v_current_status = 'pending' and p_target_status in ('running', 'completed', 'completed_partial', 'failed', 'cancelled')) then

    update review_runs set
      status = p_target_status,
      started_at = case when p_target_status = 'running' and started_at is null then now() else started_at end,
      finished_at = case when p_target_status in ('completed', 'completed_partial', 'failed', 'timed_out', 'cancelled') then now() else finished_at end,
      completed_at = case when p_target_status in ('completed', 'completed_partial', 'failed', 'timed_out', 'cancelled') then now() else completed_at end,
      error_code = coalesce(p_error_code, error_code),
      error_message = coalesce(p_error_message, error_message),
      correlation_id = coalesce(p_correlation_id, correlation_id)
    where id = p_run_id;
    return true;
  end if;

  return false;
end;
$$ language plpgsql security definer;

-- 9. Atomic Chunk Completion & Reducer Claim Function
create or replace function complete_review_chunk_atomic(
  p_run_id uuid,
  p_chunk_index int,
  p_status text,
  p_findings jsonb default '[]'::jsonb,
  p_error_message text default null
) returns jsonb as $$
declare
  v_prev_status text;
  v_total int;
  v_completed int;
  v_failed int;
  v_should_reduce boolean := false;
  v_claimed_at timestamptz;
begin
  select status into v_prev_status
  from review_chunks
  where review_run_id = p_run_id and chunk_index = p_chunk_index
  for update;

  if not found then
    return jsonb_build_object('found', false, 'should_reduce', false);
  end if;

  -- Idempotent if chunk already in terminal state
  if v_prev_status in ('completed', 'failed') then
    select total_chunks, completed_chunks, failed_chunks
    into v_total, v_completed, v_failed
    from review_runs where id = p_run_id;
    return jsonb_build_object(
      'found', true,
      'already_finished', true,
      'total_chunks', v_total,
      'completed_chunks', v_completed,
      'failed_chunks', v_failed,
      'should_reduce', false
    );
  end if;

  update review_chunks set
    status = p_status,
    findings = coalesce(p_findings, '[]'::jsonb),
    error_message = p_error_message,
    finished_at = now()
  where review_run_id = p_run_id and chunk_index = p_chunk_index;

  update review_runs set
    completed_chunks = completed_chunks + case when p_status = 'completed' then 1 else 0 end,
    failed_chunks = failed_chunks + case when p_status = 'failed' then 1 else 0 end
  where id = p_run_id
  returning total_chunks, completed_chunks, failed_chunks, reducer_claimed_at
  into v_total, v_completed, v_failed, v_claimed_at;

  if v_total > 0 and (v_completed + v_failed) >= v_total and v_claimed_at is null then
    update review_runs set reducer_claimed_at = now()
    where id = p_run_id and reducer_claimed_at is null;
    if found then
      v_should_reduce := true;
    end if;
  end if;

  return jsonb_build_object(
    'found', true,
    'already_finished', false,
    'total_chunks', v_total,
    'completed_chunks', v_completed,
    'failed_chunks', v_failed,
    'should_reduce', v_should_reduce
  );
end;
$$ language plpgsql security definer;
