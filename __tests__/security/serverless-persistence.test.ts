import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as simulateReviewRoute } from '@/app/api/simulate-review/route';
import { createTryRun, getTryRunById, inMemoryTryRuns } from '@/lib/db/supabase';
import * as redisModule from '@/lib/cache/redis';
import * as orchestratorModule from '@/lib/agent/orchestrator';

describe('Sprint 3 & 4 — DoW Hardening & Cross-Instance Serverless State Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    inMemoryTryRuns.clear();
  });

  it('rejects payload exceeding 100KB with 400 Bad Request to prevent DoW memory abuse', async () => {
    const hugeDiff = 'a'.repeat(105000); // Exceeds 100KB Zod limit
    const req = new NextRequest('http://localhost:3000/api/simulate-review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prTitle: 'Huge PR',
        diff: hugeDiff,
      }),
    });

    const res = await simulateReviewRoute(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('Invalid request payload');
  });

  it('rejects malformed non-JSON payloads with 400 Bad Request', async () => {
    const req = new NextRequest('http://localhost:3000/api/simulate-review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'invalid-json-{broken',
    });

    const res = await simulateReviewRoute(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('Malformed JSON payload');
  });

  it('persists the real simulation result as a playground run without fake PR metadata', async () => {
    vi.spyOn(orchestratorModule, 'runAgentOrchestrator').mockResolvedValue({
      findings: [],
      trace: [],
      toolCallsCount: 2,
      summary: 'Deterministic sample review complete.',
      providerUsed: 'Deterministic Engine (Fallback)',
      modelUsed: 'deterministic-rules',
      fallbackTriggered: true,
      latencies: { linterMs: 1, depsScanMs: 1, testRunnerMs: 1, synthesisMs: 1, totalDurationMs: 4 },
      tokenCount: 0,
      estimatedCostUsd: 0,
    } as any);
    const req = new NextRequest('http://localhost:3000/api/simulate-review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prTitle: 'Sample review',
        diff: '--- a/src/example.ts\n+++ b/src/example.ts\n@@ -1 +1 @@\n-const value = 1;\n+const value = 2;',
        fileNames: ['src/example.ts'],
      }),
    });

    const res = await simulateReviewRoute(req);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.tryRunId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(body.shareUrl).toBe(`/try/result/${body.tryRunId}`);
    expect(body).not.toHaveProperty('repo_id');
    expect(body).not.toHaveProperty('prNumber');
  });

  it('verifies a UUID playground run can be read from Redis after a process-local cache miss', async () => {
    const runId = '30000000-0000-4000-8000-000000000001';
    const persistentStore = new Map<string, unknown>();
    vi.spyOn(redisModule, 'setCachedValue').mockImplementation(async (key, value) => {
      persistentStore.set(key, value);
    });
    vi.spyOn(redisModule, 'getCachedValue').mockImplementation(async (key) => {
      return (persistentStore.get(key) as unknown) || null;
    });

    // Local test mode permits in-memory fallback while exercising the shared cache contract.
    const created = await createTryRun({
      id: runId,
      input_type: 'sample',
      input_snippet: 'const value = 1;',
      pr_title: 'Sample playground review',
      pr_author: 'visitor',
      findings: [{
        id: '40000000-0000-4000-8000-000000000001',
        review_run_id: runId,
        severity: 'warning',
        file_path: 'lib/utils.ts',
        line: 12,
        message: 'Unvalidated input parameter',
        suggested_fix: null,
        tool_source: 'runLinter',
      }],
      agent_trace: [],
      tool_calls_count: 2,
      summary: 'One input validation finding.',
    });
    expect(created.id).toBe(runId);

    // 2. Simulate Instance B: clear inMemorySimulations to mimic new cold-started serverless instance
    inMemoryTryRuns.clear();
    expect(inMemoryTryRuns.has(runId)).toBe(false);

    // 3. Instance B loads simulation run -> must resolve seamlessly from persistent store
    const retrieved = await getTryRunById(runId);
    expect(retrieved).not.toBeNull();
    expect(retrieved?.id).toBe(runId);
    expect(retrieved?.findings.length).toBe(1);
    expect(retrieved?.findings[0].message).toBe('Unvalidated input parameter');
  });
});
