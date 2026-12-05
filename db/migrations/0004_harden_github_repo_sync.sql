-- Ensure GitHub repository reconciliation is idempotent under retries and concurrency.
-- Existing duplicates must be reconciled before this migration can be applied, so no
-- review history is deleted implicitly by an automated cleanup.
do $$
begin
  if exists (
    select 1
    from repos
    group by installation_id, full_name
    having count(*) > 1
  ) then
    raise exception 'Duplicate repos exist for an installation and full_name; reconcile rows and preserve review_run references before retrying migration 0004.';
  end if;
end;
$$;

create unique index if not exists idx_repos_unique_installation_full_name
  on repos (installation_id, full_name);
