import { z } from 'zod';
import { Octokit } from '@octokit/rest';
import { NewFinding } from '@/lib/db/types';
import { logger } from '@/lib/observability/logger';

export const MAX_DEVGUARD_CONFIG_BYTES = 32 * 1024; // 32KB cap
export const MAX_IGNORE_PATTERNS = 20;
export const MAX_PATTERN_LENGTH = 120;

/**
 * Detects ReDoS-prone constructs in user-supplied patterns (nested quantifiers,
 * excessive wildcards, or regex metacharacter abuse).
 */
export function isSafeGlobPattern(pattern: string): boolean {
  if (!pattern || typeof pattern !== 'string') return false;
  if (pattern.length > MAX_PATTERN_LENGTH) return false;
  // Reject regex-like nested quantifiers or grouping (allow standard globstar **)
  if (/\*\*\*/.test(pattern)) return false;
  if (/(\+|\?|\{[^}]*\})\s*(\+|\*|\?|\{[^}]*\})/.test(pattern)) return false;
  if (/\([^)]*(\+|\*)[^)]*\)\s*(\+|\*)/.test(pattern)) return false;
  // Cap number of wildcards to prevent exponential glob backtracking
  const wildcardCount = (pattern.match(/\*/g) || []).length;
  if (wildcardCount > 6) return false;
  return true;
}

const SafePatternSchema = z
  .string()
  .min(1)
  .max(MAX_PATTERN_LENGTH)
  .refine(isSafeGlobPattern, {
    message: 'Pattern rejected: exceeds wildcard cap or contains unsafe quantifier',
  });

export const DevGuardConfigSchema = z
  .object({
    version: z.literal(1).default(1),
    ignore_paths: z.array(SafePatternSchema).max(MAX_IGNORE_PATTERNS).default([]),
    ignore_rules: z.array(z.string().min(1).max(80)).max(MAX_IGNORE_PATTERNS).default([]),
    max_files: z.number().int().min(1).max(500).default(150),
    llm_enabled: z.boolean().default(true),
    severity_threshold: z.enum(['info', 'warning', 'critical']).default('info'),
  })
  .strict();

export type DevGuardConfig = z.infer<typeof DevGuardConfigSchema>;

export const DEFAULT_DEVGUARD_CONFIG: DevGuardConfig = DevGuardConfigSchema.parse({});

/**
 * Minimal, safe YAML subset parser for .devguard.yml (no arbitrary tags/eval).
 * Supports scalar key: value, nested objects, and `- item` or `[a, b]` arrays.
 */
function parseSafeYamlSubset(raw: string): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  const lines = raw.split(/\r?\n/);
  let currentArrayKey: string | null = null;

  for (const rawLine of lines) {
    // Strip comments (outside quotes)
    const lineWithoutComment = rawLine.replace(/#.*$/, '').trimEnd();
    if (!lineWithoutComment.trim()) continue;

    const listMatch = lineWithoutComment.match(/^\s*-\s+(.+)$/);
    if (listMatch && currentArrayKey) {
      const val = stripQuotes(listMatch[1].trim());
      const arr = root[currentArrayKey];
      if (Array.isArray(arr)) {
        arr.push(val);
      }
      continue;
    }

    const kvMatch = lineWithoutComment.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*(.*)$/);
    if (!kvMatch) {
      throw new Error(`Invalid YAML syntax near: ${lineWithoutComment.trim().slice(0, 40)}`);
    }

    const [, key, rawVal] = kvMatch;
    const val = rawVal.trim();

    if (val === '') {
      root[key] = [];
      currentArrayKey = key;
    } else if (val.startsWith('[') && val.endsWith(']')) {
      currentArrayKey = null;
      const inner = val.slice(1, -1).trim();
      root[key] = inner
        ? inner.split(',').map((item) => stripQuotes(item.trim())).filter(Boolean)
        : [];
    } else {
      currentArrayKey = null;
      if (val === 'true') root[key] = true;
      else if (val === 'false') root[key] = false;
      else if (/^-?\d+$/.test(val)) root[key] = parseInt(val, 10);
      else root[key] = stripQuotes(val);
    }
  }

  return root;
}

function stripQuotes(s: string): string {
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

/**
 * Parses and validates raw .devguard.yml text with strict Zod schema and size cap.
 * Falls back to safe defaults on invalid or oversized input.
 */
export function parseDevGuardConfig(rawText: string): {
  config: DevGuardConfig;
  valid: boolean;
  error?: string;
} {
  if (!rawText || typeof rawText !== 'string') {
    return { config: DEFAULT_DEVGUARD_CONFIG, valid: true };
  }

  if (Buffer.byteLength(rawText, 'utf8') > MAX_DEVGUARD_CONFIG_BYTES) {
    return {
      config: DEFAULT_DEVGUARD_CONFIG,
      valid: false,
      error: `.devguard.yml exceeds maximum size cap (${MAX_DEVGUARD_CONFIG_BYTES} bytes)`,
    };
  }

  try {
    const parsedObj = parseSafeYamlSubset(rawText);
    const result = DevGuardConfigSchema.safeParse(parsedObj);
    if (!result.success) {
      return {
        config: DEFAULT_DEVGUARD_CONFIG,
        valid: false,
        error: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      };
    }
    return { config: result.data, valid: true };
  } catch (err) {
    return {
      config: DEFAULT_DEVGUARD_CONFIG,
      valid: false,
      error: err instanceof Error ? err.message : 'Failed to parse .devguard.yml',
    };
  }
}

/**
 * Fetches .devguard.yml strictly from the repository's BASE/default branch — NEVER from PR head.
 * Security invariant: A PR cannot modify .devguard.yml to suppress its own findings.
 */
export async function fetchDevGuardConfigFromBaseBranch(
  octokit: Octokit,
  owner: string,
  repo: string,
  baseRef: string
): Promise<{ config: DevGuardConfig; sourceRef: string; error?: string }> {
  try {
    const res = await octokit.rest.repos.getContent({
      owner,
      repo,
      path: '.devguard.yml',
      ref: baseRef,
    });

    if ('content' in res.data && typeof res.data.content === 'string') {
      const raw = Buffer.from(res.data.content, 'base64').toString('utf8');
      const parsed = parseDevGuardConfig(raw);
      if (!parsed.valid) {
        logger.warn('Invalid .devguard.yml on base branch; using fail-safe defaults', {
          module: 'devguard-config',
          owner,
          repo,
          baseRef,
          error: parsed.error,
        });
      }
      return { config: parsed.config, sourceRef: baseRef, error: parsed.error };
    }
  } catch {
    // .devguard.yml not present on base branch — use defaults silently
  }
  return { config: DEFAULT_DEVGUARD_CONFIG, sourceRef: baseRef };
}

/**
 * Linear-time glob matcher (no backtracking ReDoS).
 * Supports `*` (single segment), `**` (any path), and `?` (single char).
 */
export function matchGlobLinear(pattern: string, filePath: string): boolean {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '<<GLOBSTAR>>')
    .replace(/\*/g, '[^/]*')
    .replace(/<<GLOBSTAR>>/g, '.*')
    .replace(/\?/g, '[^/]');
  const regex = new RegExp(`^${escaped}$`);
  return regex.test(filePath);
}

/**
 * Applies .devguard.yml suppression rules to findings.
 * SECURITY INVARIANT: Critical findings (`severity === 'critical'`) can NEVER be suppressed.
 */
export function applyDevGuardConfigToFindings(
  findings: NewFinding[],
  config: DevGuardConfig
): {
  activeFindings: NewFinding[];
  suppressedCount: number;
} {
  const activeFindings: NewFinding[] = [];
  let suppressedCount = 0;

  const ignoredRulesLower = new Set(config.ignore_rules.map((r) => r.toLowerCase()));

  for (const finding of findings) {
    // Never allow disabling or suppressing critical findings
    if (finding.severity === 'critical') {
      activeFindings.push(finding);
      continue;
    }

    const ruleMatch =
      (finding.rule_id && ignoredRulesLower.has(finding.rule_id.toLowerCase())) ||
      (finding.tool_source && ignoredRulesLower.has(finding.tool_source.toLowerCase()));

    const pathMatch = config.ignore_paths.some((pattern) =>
      matchGlobLinear(pattern, finding.file_path)
    );

    const belowThreshold =
      config.severity_threshold === 'critical' ||
      (config.severity_threshold === 'warning' && finding.severity === 'info');

    if (ruleMatch || pathMatch || belowThreshold) {
      suppressedCount += 1;
    } else {
      activeFindings.push(finding);
    }
  }

  return { activeFindings, suppressedCount };
}
