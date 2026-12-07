import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  DatabasePersistenceError,
  getFindings,
  getPaginatedFindings,
  getPaginatedReviewRuns,
  getRepos,
  getReviewRuns,
  setSupabaseAdminForTesting,
} from '@/lib/db/supabase';

describe('Phase 1 & 3: UUID Query Guards, Error Diagnostics & Consolidated Migration', () => {
  afterEach(() => {
    setSupabaseAdminForTesting(null);
  });

  it('DatabasePersistenceError preserves Postgres error code and message', () => {
    const err = new DatabasePersistenceError('GitHub repository', {
      code: '22P02',
      message: 'invalid input syntax for type uuid: "12345"',
    });
    expect(err.databaseCode).toBe('22P02');
    expect(err.databaseMessage).toContain('invalid input syntax for type uuid');
    expect(err.message).toContain('22P02');
  });

  it('UUID-guarded query helpers never send non-UUID strings to PostgREST', async () => {
    let called = false;
    setSupabaseAdminForTesting({
      from: () => {
        called = true;
        throw new Error('Should not query PostgREST with non-UUID filter');
      },
    });

    expect(await getRepos(['inst-123', 'not-a-uuid'])).toEqual([]);
    expect(await getReviewRuns(['repo-456'])).toEqual([]);
    expect(await getFindings(['run-789'])).toEqual([]);
    expect(await getPaginatedReviewRuns(['bad-id'])).toEqual({
      items: [],
      nextCursor: null,
      hasMore: false,
    });
    expect(await getPaginatedFindings(['bad-id'])).toEqual({
      items: [],
      nextCursor: null,
      hasMore: false,
    });
    expect(called).toBe(false);
  });

  it('migration 0006 consolidates external ID types, grants, and forced RLS', () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), 'db', 'migrations', '0006_consolidate_sync_and_rls.sql'),
      'utf8'
    );
    expect(sql).toContain('github_installation_id text unique not null');
    expect(sql).toContain('github_repo_id bigint');
    expect(sql).toContain('idx_repos_unique_installation_full_name');
    expect(sql).toContain('grant all on all tables in schema public to service_role');
    expect(sql).toContain('force row level security');
    expect(sql).toContain('add column if not exists is_public boolean not null default true');
    expect(sql.indexOf('add column if not exists is_public')).toBeLessThan(
      sql.indexOf('create policy "Public can view unexpired public try runs"')
    );
  });
});
