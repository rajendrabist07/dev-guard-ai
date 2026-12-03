import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Octokit } from '@octokit/rest';
import {
  DEVGUARD_COMMENT_MARKER,
  postGitHubReviewComment,
} from '@/lib/github/client';
import {
  inMemoryPrInlineComments,
  inMemoryPrSummaryComments,
} from '@/lib/db/supabase';
import { NewFinding } from '@/lib/db/types';

describe('Phase A: GitHub Check Run, Summary Comment Upsert (3 Pushes) & Inline Fingerprint Resolution', () => {
  beforeEach(() => {
    inMemoryPrSummaryComments.clear();
    inMemoryPrInlineComments.clear();
  });

  it('creates Check Run (action_required on critical), upserts ONE summary comment across 3 pushes, and resolves fixed inline findings', async () => {
    const checkRuns: Array<{ conclusion: string; head_sha: string; annotationsCount: number }> = [];
    const createdSummaryComments: Array<{ id: number; body: string }> = [];
    const updatedSummaryComments: Array<{ comment_id: number; body: string }> = [];
    const createdInlineComments: Array<{ id: number; path: string; line: number; body: string }> = [];
    const updatedInlineComments: Array<{ comment_id: number; body: string }> = [];

    let nextCommentId = 1000;
    let nextInlineId = 2000;

    const mockOctokit = {
      rest: {
        checks: {
          create: vi.fn(async (args: { conclusion: string; head_sha: string; output: { annotations: unknown[] } }) => {
            checkRuns.push({
              conclusion: args.conclusion,
              head_sha: args.head_sha,
              annotationsCount: args.output.annotations.length,
            });
            return { data: { id: 1 } };
          }),
        },
        issues: {
          listComments: vi.fn(async () => ({ data: createdSummaryComments })),
          createComment: vi.fn(async ({ body }: { body: string }) => {
            const id = ++nextCommentId;
            createdSummaryComments.push({ id, body });
            return { data: { id } };
          }),
          updateComment: vi.fn(async ({ comment_id, body }: { comment_id: number; body: string }) => {
            updatedSummaryComments.push({ comment_id, body });
            return { data: { id: comment_id } };
          }),
        },
        pulls: {
          createReviewComment: vi.fn(async (args: { path: string; line: number; body: string }) => {
            const id = ++nextInlineId;
            createdInlineComments.push({ id, path: args.path, line: args.line, body: args.body });
            return { data: { id } };
          }),
          updateReviewComment: vi.fn(async (args: { comment_id: number; body: string }) => {
            updatedInlineComments.push({ comment_id: args.comment_id, body: args.body });
            return { data: { id: args.comment_id } };
          }),
        },
      },
    } as unknown as Octokit;

    const diff = '--- a/src/db.ts\n+++ b/src/db.ts\n@@ -1,1 +1,10 @@\n+line1\n+line2\n+line3\n+line4\n+line5';

    const finding1: NewFinding = {
      review_run_id: 'run-1',
      severity: 'critical',
      file_path: 'src/db.ts',
      line: 3,
      message: 'SQL Injection via string concatenation',
      suggested_fix: 'Use parameterized query',
      tool_source: 'analyze_code',
      rule_id: 'sql-injection',
      confidence: 'high',
    };

    const finding2: NewFinding = {
      review_run_id: 'run-2',
      severity: 'warning',
      file_path: 'src/db.ts',
      line: 5,
      message: 'Missing error handling',
      suggested_fix: null,
      tool_source: 'runLinter',
      rule_id: 'no-empty-catch',
      confidence: 'medium',
    };

    // Push 1: F1 (critical) -> creates 1 summary comment + 1 inline comment + Check Run action_required
    await postGitHubReviewComment(
      mockOctokit,
      'org',
      'repo',
      55,
      'sha-push-1',
      [finding1],
      'Push 1 summary',
      diff,
      undefined,
      undefined,
      { repoId: 'repo-55', suppressedCount: 2 }
    );

    expect(checkRuns[0].conclusion).toBe('action_required');
    expect(createdSummaryComments).toHaveLength(1);
    expect(createdSummaryComments[0].body).toContain(DEVGUARD_COMMENT_MARKER);
    expect(createdSummaryComments[0].body).toContain('2 findings suppressed by config');
    expect(createdInlineComments).toHaveLength(1);

    // Push 2: F1 still present + F2 added -> PATCHes same summary comment, deduplicates F1, posts only F2 inline
    await postGitHubReviewComment(
      mockOctokit,
      'org',
      'repo',
      55,
      'sha-push-2',
      [finding1, finding2],
      'Push 2 summary',
      diff,
      undefined,
      undefined,
      { repoId: 'repo-55' }
    );

    expect(createdSummaryComments).toHaveLength(1); // Still only 1 created!
    expect(updatedSummaryComments).toHaveLength(1);
    expect(updatedSummaryComments[0].comment_id).toBe(createdSummaryComments[0].id);
    expect(createdInlineComments).toHaveLength(2); // F2 added, F1 NOT duplicated!

    // Push 3: F1 is fixed, only F2 remains -> PATCHes summary comment, marks F1 resolved, Check Run neutral
    await postGitHubReviewComment(
      mockOctokit,
      'org',
      'repo',
      55,
      'sha-push-3',
      [finding2],
      'Push 3 summary',
      diff,
      undefined,
      undefined,
      { repoId: 'repo-55' }
    );

    expect(createdSummaryComments).toHaveLength(1);
    expect(updatedSummaryComments).toHaveLength(2);
    expect(updatedInlineComments).toHaveLength(1);
    expect(updatedInlineComments[0].comment_id).toBe(createdInlineComments[0].id);
    expect(updatedInlineComments[0].body).toContain('Resolved');
    expect(checkRuns[2].conclusion).toBe('neutral');
  });
});
