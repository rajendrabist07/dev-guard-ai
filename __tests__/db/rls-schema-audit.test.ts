import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Phase 3: Database Schema, Forced RLS & Migration Invariants', () => {
  it('migration 0005 enforces FORCE ROW LEVEL SECURITY on every public table and drops permissive try_runs insert', () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), 'db/migrations/0005_phase3_rls_and_persistence.sql'),
      'utf8'
    );

    const tables = [
      'installations',
      'repos',
      'review_runs',
      'findings',
      'try_runs',
      'webhook_deliveries',
      'system_logs',
      'review_chunks',
      'pr_comments',
      'pr_inline_comments',
      'github_accounts',
      'installation_members',
      'run_events',
      'audit_log',
    ];

    for (const table of tables) {
      expect(sql).toContain(`alter table ${table} enable row level security;`);
      expect(sql).toContain(`alter table ${table} force row level security;`);
    }

    expect(sql).toContain('drop policy if exists "Public users can create try runs" on try_runs;');
    expect(sql).not.toMatch(/using\s*\(\s*true\s*\)/i);
    expect(sql).not.toMatch(/with\s+check\s*\(\s*true\s*\)/i);
    expect(sql).toContain('set search_path = public, pg_temp');
  });
});
