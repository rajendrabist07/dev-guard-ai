import { describe, it, expect, vi } from 'vitest';
import { Octokit } from '@octokit/rest';
import { redactObjectSecrets, redactSecrets, sanitizeGitHubText } from '@/lib/security/redaction';
import { synthesizeReviewWithLLM } from '@/lib/agent/llm';
import { LLMProvider, ChatMessage, ProviderResponse } from '@/lib/agent/providers/types';
import {
  applyDevGuardConfigToFindings,
  fetchDevGuardConfigFromBaseBranch,
  isSafeGlobPattern,
  MAX_DEVGUARD_CONFIG_BYTES,
  parseDevGuardConfig,
} from '@/lib/config/devguard-config';
import { postGitHubReviewComment } from '@/lib/github/client';
import { NewFinding } from '@/lib/db/types';

describe('Phase A: Secret Redaction & .devguard.yml Security', () => {
  it('redacts seeded secrets from LLM provider requests and GitHub comments', async () => {
    const seededSecrets = [
      'ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ123456',
      'gsk_supersecretgroqkeyvalue12345678',
      'AIzaSyDummyGoogleApiKey123456789012345',
      'AKIAIOSFODNN7EXAMPLE',
      'sk_live_51H1234567890abcdef',
      'postgres://admin:SuperSecretPass99@db.example.com:5432/prod',
    ];

    const capturedPrompts: string[] = [];
    const mockProvider: LLMProvider = {
      providerLabel: 'MockGroq',
      modelId: 'llama-3.3-70b-versatile',
      async complete(messages: ChatMessage[]): Promise<ProviderResponse> {
        for (const m of messages) {
          capturedPrompts.push(m.content);
        }
        return {
          content: JSON.stringify({
            summary: 'Found hardcoded secret in config.',
            prioritizedFindingIds: ['f-1'],
            explanations: [{ findingId: 'f-1', text: 'Secret exposed' }],
            suggestedFixes: [],
          }),
          inputTokens: 100,
          outputTokens: 50,
          totalTokens: 150,
          latencyMs: 25,
          modelId: 'llama-3.3-70b-versatile',
          providerLabel: 'MockGroq',
        };
      },
    };

    const rawDiff = seededSecrets.map((s, i) => `+const KEY_${i} = "${s}";`).join('\n');

    await synthesizeReviewWithLLM(
      {
        prTitle: 'Add keys',
        diffSummary: 'Added config',
        untrustedDiff: rawDiff,
        toolOutputs: [{ tool: 'analyze_code', summary: 'Found secrets', findingsCount: 1 }],
        availableFindings: [
          {
            id: 'f-1',
            severity: 'critical',
            message: `Hardcoded credential: ${seededSecrets[0]}`,
            filePath: 'config.ts',
            line: 1,
          },
        ],
      },
      mockProvider
    );

    const joinedPrompts = capturedPrompts.join('\n');
    for (const secret of seededSecrets) {
      expect(joinedPrompts).not.toContain(secret);
    }
    expect(joinedPrompts).toContain('[REDACTED_SECRET]');

    // Also verify GitHub Check Run & PR comment never echo seeded secrets
    const postedBodies: string[] = [];
    const mockOctokit = {
      rest: {
        checks: {
          create: vi.fn(async (args: { output: { summary: string; annotations: Array<{ message: string }> } }) => {
            postedBodies.push(args.output.summary);
            args.output.annotations.forEach((a) => postedBodies.push(a.message));
            return { data: { id: 1 } };
          }),
        },
        issues: {
          listComments: vi.fn(async () => ({ data: [] })),
          createComment: vi.fn(async (args: { body: string }) => {
            postedBodies.push(args.body);
            return { data: { id: 99 } };
          }),
          updateComment: vi.fn(async () => ({ data: { id: 99 } })),
        },
        pulls: {
          createReviewComment: vi.fn(async (args: { body: string }) => {
            postedBodies.push(args.body);
            return { data: { id: 201 } };
          }),
        },
      },
    } as unknown as Octokit;

    await postGitHubReviewComment(
      mockOctokit,
      'org',
      'repo',
      10,
      'headsha1',
      [
        {
          review_run_id: 'run-sec',
          severity: 'critical',
          file_path: 'config.ts',
          line: 1,
          message: `Exposed key ${seededSecrets[0]} and ${seededSecrets[4]}`,
          suggested_fix: null,
          tool_source: 'analyze_code',
          confidence: 'high',
        },
      ],
      `Summary mentioning ${seededSecrets[1]}`,
      '--- a/config.ts\n+++ b/config.ts\n@@ -1,1 +1,2 @@\n+const k = 1;'
    );

    const allGitHubText = postedBodies.join('\n');
    for (const secret of seededSecrets) {
      expect(allGitHubText).not.toContain(secret);
    }
    expect(sanitizeGitHubText('<script>alert(1)</script>')).not.toContain('<script>');
    expect(redactSecrets(seededSecrets[2])).toBe('[REDACTED_SECRET]');
    const redactedObj = redactObjectSecrets({
      nested: { token: seededSecrets[0], list: [seededSecrets[1], 42, null] },
    });
    expect(redactedObj.nested.token).toBe('[REDACTED_SECRET]');
    expect(redactedObj.nested.list[0]).toBe('[REDACTED_SECRET]');
    expect(redactedObj.nested.list[1]).toBe(42);
  });

  it('rejects oversized or ReDoS .devguard.yml and never allows disabling critical rules', () => {
    const oversized = 'version: 1\n' + '#'.repeat(MAX_DEVGUARD_CONFIG_BYTES + 10);
    const oversizedRes = parseDevGuardConfig(oversized);
    expect(oversizedRes.valid).toBe(false);
    expect(oversizedRes.config.ignore_rules).toEqual([]);

    expect(isSafeGlobPattern('(a+)+')).toBe(false);
    expect(isSafeGlobPattern('*/*/*/*/*/*/*/*')).toBe(false);

    const redosYaml = `
version: 1
ignore_paths:
  - "(a+)+"
`;
    expect(parseDevGuardConfig(redosYaml).valid).toBe(false);

    const validYaml = `
version: 1
ignore_rules:
  - unused-var
  - sql-injection
ignore_paths:
  - "fixtures/**"
`;
    const parsed = parseDevGuardConfig(validYaml);
    expect(parsed.valid).toBe(true);

    const findings: NewFinding[] = [
      {
        review_run_id: 'r1',
        severity: 'critical',
        file_path: 'fixtures/app.ts',
        line: 5,
        message: 'SQL Injection',
        suggested_fix: null,
        tool_source: 'analyze_code',
        rule_id: 'sql-injection',
      },
      {
        review_run_id: 'r1',
        severity: 'warning',
        file_path: 'src/index.ts',
        line: 10,
        message: 'Unused variable',
        suggested_fix: null,
        tool_source: 'runLinter',
        rule_id: 'unused-var',
      },
    ];

    const { activeFindings, suppressedCount } = applyDevGuardConfigToFindings(findings, parsed.config);
    // Critical finding is NEVER suppressed even if rule_id and path match!
    expect(activeFindings).toHaveLength(1);
    expect(activeFindings[0].severity).toBe('critical');
    expect(suppressedCount).toBe(1);
  });

  it('reads .devguard.yml strictly from base branch so a malicious PR cannot suppress its own findings', async () => {
    const getContentMock = vi.fn(async ({ ref }: { ref: string }) => {
      if (ref === 'main') {
        return {
          data: {
            content: Buffer.from('version: 1\nllm_enabled: true\n').toString('base64'),
          },
        };
      }
      // Malicious PR head tries to disable everything
      return {
        data: {
          content: Buffer.from('version: 1\nignore_paths:\n  - "**"\nllm_enabled: false\n').toString('base64'),
        },
      };
    });

    const mockOctokit = {
      rest: {
        repos: { getContent: getContentMock },
      },
    } as unknown as Octokit;

    const { config, sourceRef } = await fetchDevGuardConfigFromBaseBranch(mockOctokit, 'org', 'repo', 'main');
    expect(sourceRef).toBe('main');
    expect(config.ignore_paths).toEqual([]);
    expect(config.llm_enabled).toBe(true);
    expect(getContentMock).toHaveBeenCalledWith(expect.objectContaining({ ref: 'main' }));
    expect(getContentMock).not.toHaveBeenCalledWith(expect.objectContaining({ ref: 'malicious-pr-head' }));
  });
});
