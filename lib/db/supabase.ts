import { createClient } from '@supabase/supabase-js';
import {
  AgentTraceStep,
  AnalyticsData,
  DashboardData,
  DisplayReviewRun,
  Finding,
  FindingsTimelinePoint,
  Installation,
  InstallationStatus,
  NewFinding,
  NewReviewRun,
  PRInlineCommentRecord,
  PaginatedResult,
  PaginationParams,
  Repo,
  ReviewChunk,
  ReviewStatus,
  ToolSourceBreakdown,
  TryRun,
} from './types';
import { getCacheStats, getCachedValue, setCachedValue } from '@/lib/cache/redis';
import { calculateModelCost } from '@/lib/config/models';

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey =
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  '';
const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  '';

export const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

let cachedAdminClient: ReturnType<typeof createAdminClientIfConfigured> = null;

function createAdminClientIfConfigured() {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const anon = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
  const serviceKey = (
    process.env.SUPABASE_SERVICE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  ).trim();

  if (!url || !serviceKey) return null;
  if (anon && serviceKey === anon) {
    console.error('Supabase admin client misconfigured: service-role key matches anon key.');
    return null;
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export const supabaseAdmin = supabaseUrl && supabaseServiceKey ? createAdminClientIfConfigured() : null;

// Test override client
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let customAdminClient: any = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function setSupabaseAdminForTesting(client: any) {
  customAdminClient = client;
}

// In-memory simulation cache fallback to ensure simulation always resolves smoothly
export const inMemorySimulations = new Map<string, { run: DisplayReviewRun; findings: Finding[] }>();
export const inMemoryTryRuns = new Map<string, TryRun>();

export function getSupabaseAdmin() {
  if (customAdminClient) return customAdminClient;
  if (!cachedAdminClient) {
    cachedAdminClient = createAdminClientIfConfigured();
  }
  return cachedAdminClient;
}

export class DatabasePersistenceError extends Error {
  readonly operation: string;
  readonly databaseCode?: string;
  readonly databaseMessage?: string;

  constructor(
    operation: string,
    cause: { code?: string; message?: string; details?: string; hint?: string } | null | undefined
  ) {
    const detail = cause?.message ? ` (${cause.code ? `${cause.code}: ` : ''}${cause.message})` : '';
    super(`Supabase could not persist ${operation}.${detail}`);
    this.name = 'DatabasePersistenceError';
    this.operation = operation;
    this.databaseCode = cause?.code;
    this.databaseMessage = cause?.message;
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isMissingSchemaColumn(error: { code?: string; message?: string }): boolean {
  return error.code === '42703' || error.code === 'PGRST204' || /column .* does not exist|could not find .* column/i.test(error.message || '');
}

function assertDatabaseUuid(value: string, operation: string): void {
  if (!UUID_PATTERN.test(value)) {
    throw new DatabasePersistenceError(operation, { code: 'INVALID_UUID', message: 'Database returned a non-UUID primary key.' });
  }
}

/**
 * Pings Supabase PostgreSQL to determine live connection health.
 */
export async function pingDatabase(): Promise<{ ok: boolean; configured: boolean; latencyMs?: number; error?: string }> {
  const db = getSupabaseAdmin();
  if (!db) {
    return { ok: false, configured: false };
  }
  const start = Date.now();
  try {
    const { error } = await db.from('installations').select('id').limit(1);
    if (error) {
      return { ok: false, configured: true, latencyMs: Date.now() - start, error: error.message };
    }
    return { ok: true, configured: true, latencyMs: Date.now() - start };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : 'Database ping error',
    };
  }
}

export function createUserClient(token?: string) {
  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }
  if (!token) {
    return supabase;
  }
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });
}

function requireSupabaseAdmin() {
  const db = getSupabaseAdmin();
  if (!db) {
    throw new Error('Supabase server environment variables are not configured.');
  }

  return db;
}

import { getGitHubAppInstallUrl } from '@/lib/github/config';
export { getGitHubAppInstallUrl };

export async function getRepos(accessibleRepoIds?: string[]): Promise<Repo[]> {
  try {
    const validIds = accessibleRepoIds ? accessibleRepoIds.filter((id) => UUID_PATTERN.test(id)) : undefined;
    if (validIds && validIds.length === 0) return [];
    const db = requireSupabaseAdmin();
    let query = db.from('repos').select('*').order('created_at', { ascending: false });
    if (validIds) {
      query = query.in('id', validIds);
    }

    const { data, error } = await query;
    if (error) {
      console.warn(`Repositories table query: ${error.message}`);
      return [];
    }
    return (data ?? []) as Repo[];
  } catch (err) {
    console.warn('getRepos fallback:', err);
    return [];
  }
}

export async function getReviewRuns(
  accessibleRepoIds?: string[],
  limit = 100
): Promise<DisplayReviewRun[]> {
  try {
    const validIds = accessibleRepoIds ? accessibleRepoIds.filter((id) => UUID_PATTERN.test(id)) : undefined;
    if (validIds && validIds.length === 0) return [];
    const db = requireSupabaseAdmin();
    let query = db
      .from('review_runs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (validIds) {
      query = query.in('repo_id', validIds);
    }

    const { data, error } = await query;
    if (error) {
      console.warn(`Review runs table query: ${error.message}`);
      return [];
    }
    return (data ?? []) as DisplayReviewRun[];
  } catch (err) {
    console.warn('getReviewRuns fallback:', err);
    return [];
  }
}

export async function getPaginatedReviewRuns(
  accessibleRepoIds?: string[],
  pagination: PaginationParams = {}
): Promise<PaginatedResult<DisplayReviewRun>> {
  const limit = Math.min(Math.max(pagination.limit ?? 20, 1), 100);
  try {
    const validIds = accessibleRepoIds ? accessibleRepoIds.filter((id) => UUID_PATTERN.test(id)) : undefined;
    if (validIds && validIds.length === 0) return { items: [], nextCursor: null, hasMore: false };
    const db = requireSupabaseAdmin();
    let query = db
      .from('review_runs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit + 1);

    if (validIds) {
      query = query.in('repo_id', validIds);
    }

    if (pagination.cursor) {
      query = query.lt('created_at', pagination.cursor);
    }

    const { data, error } = await query;
    if (error) {
      console.warn(`Paginated review runs query: ${error.message}`);
      return { items: [], nextCursor: null, hasMore: false };
    }

    const rows = (data ?? []) as DisplayReviewRun[];
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor =
      hasMore && items.length > 0 ? (items[items.length - 1].created_at ?? items[items.length - 1].id) : null;

    return { items, nextCursor, hasMore };
  } catch (err) {
    console.warn('getPaginatedReviewRuns fallback:', err);
    return { items: [], nextCursor: null, hasMore: false };
  }
}

export async function getFindings(
  accessibleRunIds?: string[],
  limit = 200
): Promise<Finding[]> {
  try {
    const validIds = accessibleRunIds ? accessibleRunIds.filter((id) => UUID_PATTERN.test(id)) : undefined;
    if (validIds && validIds.length === 0) return [];
    const db = requireSupabaseAdmin();
    let query = db
      .from('findings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (validIds) {
      query = query.in('review_run_id', validIds);
    }

    const { data, error } = await query;
    if (error) {
      console.warn(`Findings table query: ${error.message}`);
      return [];
    }
    return (data ?? []) as Finding[];
  } catch (err) {
    console.warn('getFindings fallback:', err);
    return [];
  }
}

export async function getPaginatedFindings(
  accessibleRunIds?: string[],
  pagination: PaginationParams = {}
): Promise<PaginatedResult<Finding>> {
  const limit = Math.min(Math.max(pagination.limit ?? 50, 1), 200);
  try {
    const validIds = accessibleRunIds ? accessibleRunIds.filter((id) => UUID_PATTERN.test(id)) : undefined;
    if (validIds && validIds.length === 0) return { items: [], nextCursor: null, hasMore: false };
    const db = requireSupabaseAdmin();
    let query = db
      .from('findings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit + 1);

    if (validIds) {
      query = query.in('review_run_id', validIds);
    }

    if (pagination.cursor) {
      query = query.lt('created_at', pagination.cursor);
    }

    const { data, error } = await query;
    if (error) {
      console.warn(`Paginated findings query: ${error.message}`);
      return { items: [], nextCursor: null, hasMore: false };
    }

    const rows = (data ?? []) as Finding[];
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor =
      hasMore && items.length > 0 ? (items[items.length - 1].created_at ?? items[items.length - 1].id) : null;

    return { items, nextCursor, hasMore };
  } catch (err) {
    console.warn('getPaginatedFindings fallback:', err);
    return { items: [], nextCursor: null, hasMore: false };
  }
}

export async function getDashboardData(accessibleRepoIds?: string[]): Promise<DashboardData> {
  const installUrl = getGitHubAppInstallUrl();

  const cacheStats = getCacheStats();

  const emptyAnalytics: AnalyticsData = {
    timeline: [],
    toolSources: [],
    avgReviewTimeSeconds: null,
    hasEnoughData: false,
    totalFindingsAnalyzed: 0,
    avgCostUsd: null,
    p50Latency: null,
    p95Latency: null,
    cacheHitRate: cacheStats.hitRatePercentage,
  };

  const db = getSupabaseAdmin();
  if (!db) {
    return {
      repos: [],
      reviewRuns: [],
      findingsCountByRunId: {},
      stats: {
        connectedRepos: 0,
        reviewRuns: 0,
        toolsExecuted: 0,
        securityFindings: 0,
        avgReviewTimeSeconds: null,
        avgCostPerReviewUsd: null,
        baselineCostWithoutRoutingUsd: null,
        adaptiveRoutingCostSavingsPercentage: null,
        p50LatencySeconds: null,
        p95LatencySeconds: null,
        osvCacheHitRatePercentage: cacheStats.hitRatePercentage,
      },
      analytics: emptyAnalytics,
      installUrl,
      config: {
        hasSupabase: false,
        hasGitHubAppInstallUrl: Boolean(installUrl),
      },
    };
  }

  const [repos, reviewRuns] = await Promise.all([getRepos(accessibleRepoIds), getReviewRuns(accessibleRepoIds)]);
  const realRepos = repos.filter(
    (repo) => repo.is_active && !repo.full_name.toLowerCase().includes('simulated') && repo.installation_id !== 'simulation'
  );
  const realReviewRuns = reviewRuns.filter((run) => !run.is_simulation);
  const realRunIds = new Set(realReviewRuns.map((run) => run.id));
  const findings = await getFindings(Array.from(realRunIds));
  const realFindings = findings.filter((finding) => realRunIds.has(finding.review_run_id));
  
  // DATA INVARIANT GUARANTEE:
  // findings > 0 while review_runs == 0 is impossible.
  const calculatedSecurityFindings = realReviewRuns.length === 0 ? 0 : realFindings.length;
  const calculatedToolsExecuted =
    realReviewRuns.length === 0 ? 0 : realReviewRuns.reduce((sum, run) => sum + run.tool_calls_count, 0);

  const findingsCountByRunId = findings.reduce<Record<string, number>>((acc, finding) => {
    acc[finding.review_run_id] = (acc[finding.review_run_id] ?? 0) + 1;
    return acc;
  }, {});

  // 1. Calculate Average Review Time, p50, and p95 latencies in seconds
  const durationsSeconds: number[] = [];
  for (const run of realReviewRuns) {
    if (run.completed_at && (run.started_at || run.created_at)) {
      const start = new Date(run.started_at || run.created_at).getTime();
      const end = new Date(run.completed_at).getTime();
      const durationSec = (end - start) / 1000;
      if (durationSec > 0 && durationSec < 600) { // filter outliers > 10m
        durationsSeconds.push(durationSec);
      }
    }
  }

  durationsSeconds.sort((a, b) => a - b);
  const avgReviewTimeSeconds =
    durationsSeconds.length > 0
      ? Number((durationsSeconds.reduce((sum, d) => sum + d, 0) / durationsSeconds.length).toFixed(1))
      : null;

  const p50Index = Math.floor(durationsSeconds.length * 0.5);
  const p95Index = Math.min(durationsSeconds.length - 1, Math.floor(durationsSeconds.length * 0.95));
  const p50LatencySeconds = durationsSeconds.length > 0 ? Number(durationsSeconds[p50Index].toFixed(2)) : null;
  const p95LatencySeconds = durationsSeconds.length > 0 ? Number(durationsSeconds[p95Index].toFixed(2)) : null;

  // Real cost calculation across recorded runs based on model used & token telemetry
  let avgCostPerReviewUsd: number | null = null;
  let baselineCostWithoutRoutingUsd: number | null = null;
  let adaptiveRoutingCostSavingsPercentage: number | null = null;

  if (realReviewRuns.length > 0) {
    const costs: number[] = [];
    const baselines: number[] = [];

    for (const run of realReviewRuns) {
      const synthesisStep = Array.isArray(run.agent_trace)
        ? run.agent_trace.find((s) => s.tool === 'synthesizeReview')
        : undefined;

      const runCost = typeof synthesisStep?.output?.estimatedCostUsd === 'number'
        ? synthesisStep.output.estimatedCostUsd
        : run.provider_used?.toLowerCase().includes('deterministic')
        ? 0
        : calculateModelCost(run.provider_used || 'Groq GPT-OSS 120B', 1500, 400);

      const baseline = calculateModelCost('openai/gpt-oss-120b', 1500, 400);

      costs.push(runCost);
      baselines.push(baseline);
    }

    const totalActual = costs.reduce((sum, c) => sum + c, 0);
    const totalBaseline = baselines.reduce((sum, b) => sum + b, 0);

    avgCostPerReviewUsd = Number((totalActual / costs.length).toFixed(6));
    baselineCostWithoutRoutingUsd = Number((totalBaseline / baselines.length).toFixed(6));

    if (totalBaseline > 0) {
      const savings = ((totalBaseline - totalActual) / totalBaseline) * 100;
      adaptiveRoutingCostSavingsPercentage = Number(Math.max(0, savings).toFixed(1));
    } else {
      adaptiveRoutingCostSavingsPercentage = 0;
    }
  }

  // 2. Build Timeline (Findings per review run over last 30 days)
  const timelineMap = new Map<string, { critical: number; warning: number; info: number; total: number; date: string }>();
  for (const run of realReviewRuns) {
    const dateStr = run.created_at ? new Date(run.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Recent';
    const runFindings = realFindings.filter((f) => f.review_run_id === run.id);
    const critical = runFindings.filter((f) => f.severity === 'critical').length;
    const warning = runFindings.filter((f) => f.severity === 'warning').length;
    const info = runFindings.filter((f) => f.severity === 'info').length;

    const existing = timelineMap.get(dateStr) || { critical: 0, warning: 0, info: 0, total: 0, date: dateStr };
    existing.critical += critical;
    existing.warning += warning;
    existing.info += info;
    existing.total += runFindings.length;
    timelineMap.set(dateStr, existing);
  }

  const timeline: FindingsTimelinePoint[] = Array.from(timelineMap.entries()).map(([dateStr, entry]) => ({
    date: dateStr,
    runLabel: dateStr,
    critical: entry.critical,
    warning: entry.warning,
    info: entry.info,
    total: entry.total,
  }));

  // 3. Build Tool Source Breakdown (AST Linter vs OSV CVE Scanner vs Test Suite)
  let linterCount = 0;
  let depsCount = 0;
  let testCount = 0;

  for (const f of realFindings) {
    const src = (f.tool_source || '').toLowerCase();
    if (src.includes('lint') || src.includes('ast') || src.includes('eslint')) {
      linterCount++;
    } else if (src.includes('dep') || src.includes('scan') || src.includes('cve') || src.includes('osv')) {
      depsCount++;
    } else if (src.includes('test') || src.includes('jest') || src.includes('vitest')) {
      testCount++;
    }
  }

  const totalToolFindings = realFindings.length;
  const toolSources: ToolSourceBreakdown[] = totalToolFindings > 0
    ? [
        {
          tool: 'runLinter',
          name: 'AST Linter (Static Analysis)',
          count: linterCount,
          percentage: Math.round((linterCount / totalToolFindings) * 100),
          color: '#10b981', // emerald-500
        },
        {
          tool: 'scanDependencies',
          name: 'OSV.dev CVE Scanner',
          count: depsCount,
          percentage: Math.round((depsCount / totalToolFindings) * 100),
          color: '#06b6d4', // cyan-500
        },
        {
          tool: 'runTests',
          name: 'Automated Test Suite',
          count: testCount,
          percentage: Math.round((testCount / totalToolFindings) * 100),
          color: '#f59e0b', // amber-500
        },
      ].filter((t) => t.count > 0 || totalToolFindings === 0)
    : [];

  // 4. Build Confidence Distribution Breakdown
  let highConfCount = 0;
  let medConfCount = 0;
  let lowConfCount = 0;

  for (const f of realFindings) {
    if (f.confidence === 'high' || f.tool_source === 'scanDependencies' || f.tool_source === 'runTests') {
      highConfCount++;
    } else if (f.confidence === 'low' || f.severity === 'info') {
      lowConfCount++;
    } else {
      medConfCount++;
    }
  }

  const confidenceDistribution = {
    highCount: highConfCount,
    mediumCount: medConfCount,
    lowCount: lowConfCount,
    highPercentage: totalToolFindings > 0 ? Math.round((highConfCount / totalToolFindings) * 100) : 0,
    mediumPercentage: totalToolFindings > 0 ? Math.round((medConfCount / totalToolFindings) * 100) : 0,
    lowPercentage: totalToolFindings > 0 ? Math.round((lowConfCount / totalToolFindings) * 100) : 0,
  };

  const analytics: AnalyticsData = {
    timeline,
    toolSources,
    confidenceDistribution,
    avgReviewTimeSeconds,
    hasEnoughData: realReviewRuns.length >= 1,
    totalFindingsAnalyzed: totalToolFindings,
    avgCostUsd: avgCostPerReviewUsd,
    p50Latency: p50LatencySeconds,
    p95Latency: p95LatencySeconds,
    cacheHitRate: cacheStats.hitRatePercentage,
  };

  return {
    repos: realRepos,
    reviewRuns: realReviewRuns,
    findingsCountByRunId,
    stats: {
      connectedRepos: realRepos.length,
      reviewRuns: realReviewRuns.length,
      toolsExecuted: calculatedToolsExecuted,
      securityFindings: calculatedSecurityFindings,
      avgReviewTimeSeconds,
      avgCostPerReviewUsd,
      baselineCostWithoutRoutingUsd,
      adaptiveRoutingCostSavingsPercentage,
      p50LatencySeconds,
      p95LatencySeconds,
      osvCacheHitRatePercentage: cacheStats.hitRatePercentage,
    },
    analytics,
    installUrl,
    config: {
      hasSupabase: true,
      hasGitHubAppInstallUrl: Boolean(installUrl),
    },
  };
}

export async function saveSimulationRun(
  run: DisplayReviewRun,
  findings: Finding[]
): Promise<void> {
  // 1. Always update local cache
  inMemorySimulations.set(run.id, { run, findings });

  // 2. Persist to Redis (24h TTL) for zero-loss multi-instance serverless retrieval
  try {
    await setCachedValue(`sim_run:${run.id}`, { run, findings }, 86400);
  } catch (err) {
    console.warn('Redis simulation persistence fallback:', err);
  }
}

export async function getReviewRunById(id: string): Promise<{ run: DisplayReviewRun | null; findings: Finding[] }> {
  // Tier 1: Check in-memory simulation cache first
  if (inMemorySimulations.has(id)) {
    return inMemorySimulations.get(id)!;
  }

  // Tier 2: Check persistent Redis cache (for cross-instance serverless simulation sharing)
  try {
    const cachedSimulation = await getCachedValue<{ run: DisplayReviewRun; findings: Finding[] }>(`sim_run:${id}`);
    if (cachedSimulation) {
      inMemorySimulations.set(id, cachedSimulation);
      return cachedSimulation;
    }
  } catch (err) {
    console.warn('Redis simulation lookup failed:', err);
  }

  // Tier 3: Query persistent Supabase PostgreSQL
  try {
    const db = requireSupabaseAdmin();
    const { data: run, error: runError } = await db.from('review_runs').select('*').eq('id', id).maybeSingle();

    if (runError) {
      console.warn(`Failed to load review run from DB: ${runError.message}`);
      return { run: null, findings: [] };
    }
    if (!run) return { run: null, findings: [] };

    const { data: findings, error: findingsError } = await db
      .from('findings')
      .select('*')
      .eq('review_run_id', id)
      .order('created_at', { ascending: false });

    if (findingsError) {
      console.warn(`Failed to load findings: ${findingsError.message}`);
      return { run: run as DisplayReviewRun, findings: [] };
    }
    return { run: run as DisplayReviewRun, findings: (findings ?? []) as Finding[] };
  } catch (err) {
    console.warn('getReviewRunById fallback:', err);
    return { run: null, findings: [] };
  }
}

export async function ensureRepoForInstallation(input: {
  githubInstallationId: string;
  accountLogin: string;
  fullName: string;
  githubRepoId?: number;
  defaultBranch?: string;
  isActive?: boolean;
}): Promise<Repo> {
  return upsertRepoForInstallation(input);
}

export async function findRepoByFullName(fullName: string): Promise<Repo | null> {
  try {
    const db = requireSupabaseAdmin();
    const { data, error } = await db
      .from('repos')
      .select('*')
      .eq('full_name', fullName)
      .maybeSingle();

    if (error || !data) return null;
    return data as Repo;
  } catch {
    return null;
  }
}

export async function findExistingReviewRun(repoId: string, prNumber: number, commitSha: string): Promise<DisplayReviewRun | null> {
  try {
    const db = getSupabaseAdmin();
    if (db) {
      const { data, error } = await db
        .from('review_runs')
        .select('*')
        .eq('repo_id', repoId)
        .eq('pr_number', prNumber)
        .eq('commit_sha', commitSha)
        .maybeSingle();

      if (error) {
        console.warn(`Idempotency check query failed: ${error.message}`);
      } else if (data) {
        return data as DisplayReviewRun;
      }
    }
  } catch (err) {
    console.warn('findExistingReviewRun fallback:', err);
  }

  for (const entry of inMemorySimulations.values()) {
    if (
      entry.run.repo_id === repoId &&
      entry.run.pr_number === prNumber &&
      entry.run.commit_sha === commitSha
    ) {
      return entry.run;
    }
  }
  return null;
}

const inMemoryDeliveries = new Set<string>();

export async function recordWebhookDelivery(deliveryId: string, eventType: string): Promise<boolean> {
  const db = getSupabaseAdmin();
  if (db) {
    const { error } = await db.from('webhook_deliveries').insert({
      delivery_id: deliveryId,
      event_type: eventType,
    });
    if (error) {
      if (error.code === '23505' || error.message?.includes('unique') || error.message?.includes('duplicate')) {
        return false;
      }
      throw new DatabasePersistenceError('GitHub webhook delivery', error);
    }
    return true;
  }
  if (process.env.NODE_ENV !== 'test') {
    throw new DatabasePersistenceError('GitHub webhook delivery', { code: 'DATABASE_NOT_CONFIGURED' });
  }
  if (inMemoryDeliveries.has(deliveryId)) {
    return false;
  }
  inMemoryDeliveries.add(deliveryId);
  if (inMemoryDeliveries.size > 1000) {
    const [first] = inMemoryDeliveries;
    inMemoryDeliveries.delete(first);
  }
  return true;
}

export async function releaseWebhookDelivery(deliveryId: string): Promise<void> {
  inMemoryDeliveries.delete(deliveryId);
  const db = getSupabaseAdmin();
  if (!db) return;
  const { error } = await db.from('webhook_deliveries').delete().eq('delivery_id', deliveryId);
  if (error) throw new DatabasePersistenceError('failed GitHub webhook delivery release', error);
}

export async function createReviewRunOnConflictDoNothing(
  data: NewReviewRun
): Promise<{ created: boolean; reviewRun: DisplayReviewRun }> {
  const db = getSupabaseAdmin();
  if (db) assertDatabaseUuid(data.repo_id, 'review run repository reference');
  const insertData = {
    repo_id: data.repo_id,
    pr_number: data.pr_number,
    pr_title: data.pr_title ?? null,
    pr_author: data.pr_author ?? null,
    commit_sha: data.commit_sha,
    status: data.status,
    tool_calls_count: data.tool_calls_count ?? 0,
    agent_trace: data.agent_trace ?? [],
    error_code: data.error_code ?? null,
    error_message: data.error_message ?? null,
    attempt: data.attempt ?? 1,
    correlation_id: data.correlation_id ?? null,
    is_simulation: data.is_simulation ?? false,
    started_at: data.started_at ?? (data.status === 'running' ? new Date().toISOString() : null),
    finished_at: data.finished_at ?? null,
    completed_at: data.completed_at ?? null,
  };

  if (db) {
    const { data: created, error } = await db
      .from('review_runs')
      .insert(insertData)
      .select()
      .maybeSingle();

    if (!error && created) {
      assertDatabaseUuid(created.id, 'review run');
      assertDatabaseUuid(created.repo_id, 'review run repository reference');
      return { created: true, reviewRun: created as DisplayReviewRun };
    }

    if (error?.code === '23505') {
      const { data: existing, error: lookupError } = await db
        .from('review_runs')
        .select('*')
        .eq('repo_id', data.repo_id)
        .eq('pr_number', data.pr_number)
        .eq('commit_sha', data.commit_sha)
        .maybeSingle();
      if (lookupError) throw new DatabasePersistenceError('review run idempotency lookup', lookupError);
      if (existing) {
        assertDatabaseUuid(existing.id, 'existing review run');
        assertDatabaseUuid(existing.repo_id, 'existing review run repository reference');
        return { created: false, reviewRun: existing as DisplayReviewRun };
      }
    }

    throw new DatabasePersistenceError('review run', error);
  }

  if (process.env.NODE_ENV !== 'test') {
    throw new DatabasePersistenceError('review run', { code: 'DATABASE_NOT_CONFIGURED' });
  }

  const existing = await findExistingReviewRun(data.repo_id, data.pr_number, data.commit_sha);
  if (existing) {
    return { created: false, reviewRun: existing };
  }

  const memoryRun: DisplayReviewRun = {
    id: crypto.randomUUID(),
    repo_id: data.repo_id,
    pr_number: data.pr_number,
    pr_title: data.pr_title ?? null,
    pr_author: data.pr_author ?? null,
    commit_sha: data.commit_sha,
    status: data.status,
    tool_calls_count: data.tool_calls_count ?? 0,
    agent_trace: data.agent_trace ?? [],
    error_code: data.error_code ?? null,
    error_message: data.error_message ?? null,
    attempt: data.attempt ?? 1,
    correlation_id: data.correlation_id ?? null,
    is_simulation: data.is_simulation ?? false,
    started_at: data.started_at ?? (data.status === 'running' ? new Date().toISOString() : null),
    finished_at: data.finished_at ?? null,
    completed_at: data.completed_at ?? null,
    created_at: new Date().toISOString(),
  };
  inMemorySimulations.set(memoryRun.id, { run: memoryRun, findings: [] });
  return { created: true, reviewRun: memoryRun };
}

export async function createReviewRun(data: NewReviewRun): Promise<DisplayReviewRun> {
  const db = requireSupabaseAdmin();
  const insertData = {
    repo_id: data.repo_id,
    pr_number: data.pr_number,
    pr_title: data.pr_title ?? null,
    pr_author: data.pr_author ?? null,
    commit_sha: data.commit_sha,
    status: data.status,
    tool_calls_count: data.tool_calls_count ?? 0,
    agent_trace: data.agent_trace ?? [],
    error_code: data.error_code ?? null,
    error_message: data.error_message ?? null,
    attempt: data.attempt ?? 1,
    correlation_id: data.correlation_id ?? null,
    is_simulation: data.is_simulation ?? false,
    started_at: data.started_at ?? (data.status === 'running' ? new Date().toISOString() : null),
    finished_at: data.finished_at ?? null,
    completed_at: data.completed_at ?? null,
  };

  const { data: created, error } = await db.from('review_runs').insert(insertData).select().single();
  if (error) throw new Error(`Failed to create review run: ${error.message}`);
  return created as DisplayReviewRun;
}

const VALID_STATE_TRANSITIONS: Record<ReviewStatus, ReviewStatus[]> = {
  queued: ['running', 'failed', 'cancelled'],
  running: ['completed', 'completed_partial', 'failed', 'timed_out', 'cancelled'],
  pending: ['running', 'completed', 'completed_partial', 'failed', 'cancelled'],
  completed: [],
  completed_partial: [],
  failed: [],
  timed_out: [],
  cancelled: [],
};

export async function transitionReviewRunState(
  id: string,
  targetStatus: ReviewStatus,
  details?: {
    errorCode?: string | null;
    errorMessage?: string | null;
    correlationId?: string | null;
    attempt?: number;
    startedAt?: string | null;
    finishedAt?: string | null;
    toolCallsCount?: number;
    agentTrace?: AgentTraceStep[];
    providerUsed?: string | null;
    fallbackReason?: string | null;
    analyzedFiles?: string[];
    skippedFiles?: string[];
    suppressedCount?: number;
  }
): Promise<{ success: boolean; run: DisplayReviewRun | null; reason?: string }> {
  const db = getSupabaseAdmin();
  const nowIso = new Date().toISOString();

  // 1. Fetch current run
  let currentRun: DisplayReviewRun | null = null;
  if (db) {
    assertDatabaseUuid(id, 'review run state lookup');
    const { data, error } = await db.from('review_runs').select('*').eq('id', id).maybeSingle();
    if (error) throw new DatabasePersistenceError('review run state lookup', error);
    if (data) currentRun = data as DisplayReviewRun;
  } else if (process.env.NODE_ENV !== 'test') {
    throw new DatabasePersistenceError('review run state transition', { code: 'DATABASE_NOT_CONFIGURED' });
  }

  if (!db && !currentRun && inMemorySimulations.has(id)) {
    currentRun = inMemorySimulations.get(id)!.run;
  }

  if (!currentRun) {
    return { success: false, run: null, reason: `Review run ${id} not found.` };
  }

  // Idempotent no-op if status matches
  if (currentRun.status === targetStatus) {
    return { success: true, run: currentRun };
  }

  // Validate state machine transition
  const allowed = VALID_STATE_TRANSITIONS[currentRun.status] || [];
  if (!allowed.includes(targetStatus)) {
    return {
      success: false,
      run: currentRun,
      reason: `Invalid state transition: Cannot transition from '${currentRun.status}' to '${targetStatus}'.`,
    };
  }

  const updates: Record<string, unknown> = {
    status: targetStatus,
  };

  if (targetStatus === 'running') {
    updates.started_at = details?.startedAt ?? currentRun.started_at ?? nowIso;
    if (details?.attempt !== undefined) updates.attempt = details.attempt;
  } else if (
    targetStatus === 'completed' ||
    targetStatus === 'completed_partial' ||
    targetStatus === 'failed' ||
    targetStatus === 'timed_out' ||
    targetStatus === 'cancelled'
  ) {
    updates.finished_at = details?.finishedAt ?? nowIso;
    updates.completed_at = details?.finishedAt ?? nowIso;
  }

  if (details?.errorCode !== undefined) updates.error_code = details.errorCode;
  if (details?.errorMessage !== undefined) updates.error_message = details.errorMessage;
  if (details?.correlationId !== undefined) updates.correlation_id = details.correlationId;
  if (details?.toolCallsCount !== undefined) updates.tool_calls_count = details.toolCallsCount;
  if (details?.agentTrace !== undefined) updates.agent_trace = details.agentTrace;
  if (details?.providerUsed !== undefined) updates.provider_used = details.providerUsed;
  if (details?.fallbackReason !== undefined) updates.fallback_reason = details.fallbackReason;
  if (details?.analyzedFiles !== undefined) updates.analyzed_files = details.analyzedFiles;
  if (details?.skippedFiles !== undefined) updates.skipped_files = details.skippedFiles;
  if (details?.suppressedCount !== undefined) updates.suppressed_count = details.suppressedCount;

  if (db) {
    const { data: updated, error } = await db
      .from('review_runs')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error || !updated) throw new DatabasePersistenceError('review run state update', error);
    return { success: true, run: updated as DisplayReviewRun };
  }

  // In-memory fallback update
  const updatedRun: DisplayReviewRun = {
    ...currentRun,
    ...updates,
  } as DisplayReviewRun;

  if (inMemorySimulations.has(id)) {
    const sim = inMemorySimulations.get(id)!;
    inMemorySimulations.set(id, { run: updatedRun, findings: sim.findings });
  }

  return { success: true, run: updatedRun };
}

export async function updateReviewRun(
  id: string,
  data: Partial<{
    status: ReviewStatus;
    tool_calls_count: number;
    agent_trace: AgentTraceStep[];
    error_code: string | null;
    error_message: string | null;
    completed_at: string | null;
    finished_at: string | null;
    started_at: string | null;
    attempt: number;
    correlation_id: string | null;
  }>
): Promise<void> {
  const db = requireSupabaseAdmin();
  const { error } = await db.from('review_runs').update(data).eq('id', id);
  if (error) throw new Error(`Failed to update review run: ${error.message}`);
}

export async function findStuckRunningReviewRuns(timeoutSeconds = 300): Promise<DisplayReviewRun[]> {
  const db = getSupabaseAdmin();
  if (!db) return [];

  const threshold = new Date(Date.now() - timeoutSeconds * 1000).toISOString();
  const { data, error } = await db
    .from('review_runs')
    .select('*')
    .eq('status', 'running')
    .lt('started_at', threshold);

  if (error) {
    console.warn('findStuckRunningReviewRuns query error:', error.message);
    return [];
  }
  return (data ?? []) as DisplayReviewRun[];
}

export async function runDataRetentionCleanup(): Promise<{
  tryRunsDeleted: number;
  logsDeleted: number;
  deliveriesDeleted: number;
  timestamp: string;
}> {
  const db = getSupabaseAdmin();
  const timestamp = new Date().toISOString();
  if (!db) {
    return { tryRunsDeleted: 0, logsDeleted: 0, deliveriesDeleted: 0, timestamp };
  }

  let tryRunsDeleted = 0;
  let logsDeleted = 0;
  let deliveriesDeleted = 0;

  try {
    const { count: tryCount } = await db
      .from('try_runs')
      .delete({ count: 'exact' })
      .lt('expires_at', timestamp);
    tryRunsDeleted = tryCount ?? 0;

    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const { count: logCount } = await db
      .from('system_logs')
      .delete({ count: 'exact' })
      .lt('created_at', fourteenDaysAgo);
    logsDeleted = logCount ?? 0;

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { count: deliveryCount } = await db
      .from('webhook_deliveries')
      .delete({ count: 'exact' })
      .lt('created_at', sevenDaysAgo);
    deliveriesDeleted = deliveryCount ?? 0;
  } catch (err) {
    console.warn('Data retention cleanup warning:', err);
  }

  return { tryRunsDeleted, logsDeleted, deliveriesDeleted, timestamp };
}

export async function saveFindings(findings: NewFinding[]): Promise<Finding[]> {
  if (findings.length === 0) return [];

  const db = getSupabaseAdmin();
  const insertData = findings.map((finding) => ({
    review_run_id: finding.review_run_id,
    severity: finding.severity,
    file_path: finding.file_path,
    line: finding.line,
    message: finding.message,
    suggested_fix: finding.suggested_fix,
    tool_source: finding.tool_source,
    fingerprint: finding.fingerprint ?? null,
    rule_id: finding.rule_id ?? null,
  }));

  if (db) {
    insertData.forEach((finding) => assertDatabaseUuid(finding.review_run_id, 'finding review run reference'));
    const { data, error } = await db.from('findings').insert(insertData).select();
    if (error) throw new Error(`Failed to save findings: ${error.message}`);
    return (data ?? []) as Finding[];
  }

  // In-memory fallback for tests/local dev without Supabase
  const saved: Finding[] = insertData.map((f, idx) => ({
    id: `mem-finding-${Date.now()}-${idx}`,
    ...f,
    created_at: new Date().toISOString(),
  }));
  const existing = inMemorySimulations.get(findings[0].review_run_id);
  if (existing) {
    existing.findings.push(...saved);
  }
  return saved;
}

export async function createTryRun(input: {
  id?: string;
  session_id?: string | null;
  input_type: 'sample' | 'pasted';
  input_snippet: string;
  pr_title: string;
  pr_author: string;
  findings: Finding[];
  agent_trace: AgentTraceStep[];
  tool_calls_count: number;
  summary?: string | null;
  provider_used?: string | null;
  status?: string;
}): Promise<TryRun> {
  const tryId = input.id || crypto.randomUUID();
  const now = new Date().toISOString();

  const record: TryRun = {
    id: tryId,
    session_id: input.session_id || null,
    input_type: input.input_type,
    input_snippet: input.input_snippet.slice(0, 4000),
    pr_title: input.pr_title,
    pr_author: input.pr_author,
    findings: input.findings,
    agent_trace: input.agent_trace,
    tool_calls_count: input.tool_calls_count,
    summary: input.summary || null,
    provider_used: input.provider_used || 'local-agent',
    status: input.status || 'completed',
    created_at: now,
  };

  const db = getSupabaseAdmin();
  if (db) {
    if (!UUID_PATTERN.test(tryId)) {
      throw new DatabasePersistenceError('playground run', { code: 'INVALID_UUID', message: 'Run IDs must be UUIDs.' });
    }

    const { data, error } = await db
      .from('try_runs')
      .insert({
        id: tryId,
        session_id: record.session_id,
        input_type: record.input_type,
        input_snippet: record.input_snippet,
        pr_title: record.pr_title,
        pr_author: record.pr_author,
        findings: record.findings,
        agent_trace: record.agent_trace,
        tool_calls_count: record.tool_calls_count,
        summary: record.summary,
        provider_used: record.provider_used,
        status: record.status,
      })
      .select()
      .single();

    if (error || !data) throw new DatabasePersistenceError('playground run', error);

    const saved: TryRun = {
      id: data.id,
      session_id: data.session_id,
      input_type: data.input_type,
      input_snippet: data.input_snippet,
      pr_title: data.pr_title,
      pr_author: data.pr_author,
      findings: data.findings || [],
      agent_trace: data.agent_trace || [],
      tool_calls_count: data.tool_calls_count || 0,
      summary: data.summary,
      provider_used: data.provider_used,
      status: data.status,
      created_at: data.created_at,
    };
    inMemoryTryRuns.set(saved.id, saved);
    try {
      await setCachedValue(`try_run:${saved.id}`, saved, 86400);
    } catch (cacheError) {
      console.warn('Redis cache write failed after playground run persistence:', cacheError);
    }
    return saved;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new DatabasePersistenceError('playground run', { code: 'DATABASE_NOT_CONFIGURED' });
  }

  // Local development and tests may use process-local state; production never does.
  inMemoryTryRuns.set(tryId, record);
  try {
    await setCachedValue(`try_run:${tryId}`, record, 86400);
  } catch (cacheError) {
    console.warn('Redis cache unavailable for local playground run:', cacheError);
  }
  return record;
}

export async function getTryRunById(id: string): Promise<TryRun | null> {
  // Tier 1: Check in-memory map first
  if (inMemoryTryRuns.has(id)) {
    return inMemoryTryRuns.get(id)!;
  }

  // Tier 2: Check persistent Redis cache (for cross-instance serverless execution)
  try {
    const cached = await getCachedValue<TryRun>(`try_run:${id}`);
    if (cached) {
      inMemoryTryRuns.set(id, cached);
      return cached;
    }
  } catch (err) {
    console.warn('Redis try_run lookup failed:', err);
  }

  // Tier 3: Query Supabase PostgreSQL database
  const db = getSupabaseAdmin();
  if (db) {
    try {
      const { data, error } = await db
        .from('try_runs')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        console.warn(`Failed to fetch try_run ${id}:`, error.message);
      } else if (data) {
        const run: TryRun = {
          id: data.id,
          session_id: data.session_id,
          input_type: data.input_type,
          input_snippet: data.input_snippet,
          pr_title: data.pr_title,
          pr_author: data.pr_author,
          findings: data.findings || [],
          agent_trace: data.agent_trace || [],
          tool_calls_count: data.tool_calls_count || 0,
          summary: data.summary,
          provider_used: data.provider_used,
          status: data.status,
          created_at: data.created_at,
        };
        inMemoryTryRuns.set(run.id, run);
        return run;
      }
    } catch (err) {
      console.warn('getTryRunById fallback:', err);
    }
  }

  return null;
}

export async function getTryRunsBySession(sessionId: string, limit = 20): Promise<TryRun[]> {
  const matchingInMemory = Array.from(inMemoryTryRuns.values())
    .filter((r) => r.session_id === sessionId)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, limit);

  const db = getSupabaseAdmin();
  if (db) {
    try {
      const { data, error } = await db
        .from('try_runs')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.warn('Failed to query try_runs by session:', error.message);
        return matchingInMemory;
      }

      if (data && data.length > 0) {
        const dbRuns: TryRun[] = (data as unknown as TryRun[]).map((d) => ({
          id: d.id,
          session_id: d.session_id,
          input_type: d.input_type,
          input_snippet: d.input_snippet,
          pr_title: d.pr_title,
          pr_author: d.pr_author,
          findings: d.findings || [],
          agent_trace: d.agent_trace || [],
          tool_calls_count: d.tool_calls_count || 0,
          summary: d.summary,
          provider_used: d.provider_used,
          status: d.status,
          created_at: d.created_at,
        }));

        // Merge with in-memory if any
        const map = new Map<string, TryRun>();
        dbRuns.forEach((r) => map.set(r.id, r));
        matchingInMemory.forEach((r) => map.set(r.id, r));

        return Array.from(map.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
    } catch (err) {
      console.warn('getTryRunsBySession fallback:', err);
    }
  }

  return matchingInMemory;
}


// ============================================================================
// PHASE A: LIFECYCLE, CHUNK FAN-OUT, & COMMENT UPSERT HELPERS
// ============================================================================

export const inMemoryInstallations = new Map<string, Installation>();
export const inMemoryRepos = new Map<string, Repo>();
export const inMemoryChunks = new Map<string, ReviewChunk[]>();
export const inMemoryPrSummaryComments = new Map<string, number>();
export const inMemoryPrInlineComments = new Map<string, PRInlineCommentRecord[]>();

function prKey(repoId: string, prNumber: number): string {
  return `${repoId}:${prNumber}`;
}

export async function upsertInstallation(input: {
  githubInstallationId: string;
  accountLogin: string;
  status?: InstallationStatus;
}): Promise<Installation> {
  const status = input.status ?? 'active';
  const db = getSupabaseAdmin();
  if (db) {
    const values = {
      github_installation_id: input.githubInstallationId,
      account_login: input.accountLogin.toLowerCase(),
      status,
      suspended_at: status === 'suspended' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };
    let result = await db
      .from('installations')
      .upsert(values, { onConflict: 'github_installation_id' })
      .select()
      .single();

    // Older installations may not have received the lifecycle migration. Only
    // omit optional lifecycle fields for that specific schema-compatibility error.
    if (result.error && isMissingSchemaColumn(result.error)) {
      result = await db
        .from('installations')
        .upsert(
          {
            github_installation_id: input.githubInstallationId,
            account_login: input.accountLogin.toLowerCase(),
          },
          { onConflict: 'github_installation_id' }
        )
        .select()
        .single();
    }

    if (result.error || !result.data) {
      throw new DatabasePersistenceError('GitHub installation', result.error);
    }
    assertDatabaseUuid(result.data.id, 'GitHub installation');
    return result.data as Installation;
  }

  const existingMem = inMemoryInstallations.get(input.githubInstallationId);
  const inst: Installation = {
    id: existingMem?.id ?? `inst-${input.githubInstallationId}`,
    github_installation_id: input.githubInstallationId,
    account_login: input.accountLogin.toLowerCase(),
    status,
    suspended_at: status === 'suspended' ? new Date().toISOString() : null,
    created_at: existingMem?.created_at ?? new Date().toISOString(),
  };
  inMemoryInstallations.set(input.githubInstallationId, inst);
  return inst;
}

export async function getInstallationByGithubId(githubInstallationId: string): Promise<Installation | null> {
  const db = getSupabaseAdmin();
  if (db) {
    const { data, error } = await db
      .from('installations')
      .select('*')
      .eq('github_installation_id', githubInstallationId)
      .maybeSingle();
    if (!error && data) return data as Installation;
  }
  return inMemoryInstallations.get(githubInstallationId) ?? null;
}

export async function updateInstallationStatus(
  githubInstallationId: string,
  status: InstallationStatus
): Promise<Installation | null> {
  const db = getSupabaseAdmin();
  const suspendedAt = status === 'suspended' ? new Date().toISOString() : null;
  if (db) {
    const { data, error } = await db
      .from('installations')
      .update({
        status,
        suspended_at: suspendedAt,
        updated_at: new Date().toISOString(),
      })
      .eq('github_installation_id', githubInstallationId)
      .select()
      .maybeSingle();
    if (!error && data) return data as Installation;
  }
  const existing = inMemoryInstallations.get(githubInstallationId);
  if (existing) {
    const updated: Installation = { ...existing, status, suspended_at: suspendedAt };
    inMemoryInstallations.set(githubInstallationId, updated);
    return updated;
  }
  return null;
}

export async function upsertRepoForInstallation(input: {
  githubInstallationId: string;
  installationUuid?: string;
  accountLogin: string;
  fullName: string;
  githubRepoId?: number;
  defaultBranch?: string;
  isActive?: boolean;
}): Promise<Repo> {
  const isActive = input.isActive ?? true;
  const db = getSupabaseAdmin();
  if (db) {
    let instId = input.installationUuid && UUID_PATTERN.test(input.installationUuid) ? input.installationUuid : '';
    if (!instId) {
      const inst = await upsertInstallation({
        githubInstallationId: input.githubInstallationId,
        accountLogin: input.accountLogin,
      });
      instId = inst.id;
    }
    assertDatabaseUuid(instId, 'repository installation reference');

    const values = {
      installation_id: instId,
      full_name: input.fullName,
      github_repo_id: input.githubRepoId ?? null,
      default_branch: input.defaultBranch ?? 'main',
      is_active: isActive,
      updated_at: new Date().toISOString(),
    };
    let result = await db
      .from('repos')
      .upsert(values, { onConflict: 'installation_id,full_name' })
      .select()
      .single();

    if (result.error && isMissingSchemaColumn(result.error)) {
      result = await db
        .from('repos')
        .upsert(
          {
            installation_id: instId,
            full_name: input.fullName,
            is_active: isActive,
          },
          { onConflict: 'installation_id,full_name' }
        )
        .select()
        .single();
    }

    if (result.error || !result.data) {
      throw new DatabasePersistenceError('GitHub repository', result.error);
    }
    assertDatabaseUuid(result.data.id, 'GitHub repository');
    assertDatabaseUuid(result.data.installation_id, 'GitHub repository installation reference');
    return result.data as Repo;
  }

  const inst = await upsertInstallation({
    githubInstallationId: input.githubInstallationId,
    accountLogin: input.accountLogin,
  });
  const key = `${inst.id}:${input.fullName}`;
  const existingMem = inMemoryRepos.get(key);
  const repo: Repo = {
    id: existingMem?.id ?? `repo-${input.fullName.replace(/[^a-zA-Z0-9]/g, '-')}`,
    installation_id: inst.id,
    full_name: input.fullName,
    github_repo_id: input.githubRepoId ?? existingMem?.github_repo_id ?? null,
    default_branch: input.defaultBranch ?? existingMem?.default_branch ?? 'main',
    is_active: isActive,
    created_at: existingMem?.created_at ?? new Date().toISOString(),
  };
  inMemoryRepos.set(key, repo);
  return repo;
}

export async function deactivateReposByInstallation(githubInstallationId: string): Promise<string[]> {
  const deactivatedRepoIds: string[] = [];
  const db = getSupabaseAdmin();
  if (db) {
    const inst = await getInstallationByGithubId(githubInstallationId);
    if (inst) {
      const { data } = await db
        .from('repos')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('installation_id', inst.id)
        .select('id');
      if (data) {
        for (const r of data) deactivatedRepoIds.push(r.id);
      }
    }
  }
  const instId = `inst-${githubInstallationId}`;
  for (const [k, repo] of inMemoryRepos.entries()) {
    if (repo.installation_id === instId || repo.installation_id === githubInstallationId) {
      inMemoryRepos.set(k, { ...repo, is_active: false });
      deactivatedRepoIds.push(repo.id);
    }
  }
  return deactivatedRepoIds;
}

export async function deactivateReposByNames(
  githubInstallationId: string,
  fullNames: string[]
): Promise<string[]> {
  if (fullNames.length === 0) return [];
  const deactivatedIds: string[] = [];
  const db = getSupabaseAdmin();
  if (db) {
    const inst = await getInstallationByGithubId(githubInstallationId);
    if (inst) {
      const { data } = await db
        .from('repos')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('installation_id', inst.id)
        .in('full_name', fullNames)
        .select('id');
      if (data) {
        for (const r of data) deactivatedIds.push(r.id);
      }
    }
  }
  for (const [k, repo] of inMemoryRepos.entries()) {
    if (fullNames.includes(repo.full_name)) {
      inMemoryRepos.set(k, { ...repo, is_active: false });
      deactivatedIds.push(repo.id);
    }
  }
  return deactivatedIds;
}

export async function renameOrTransferRepo(input: {
  oldFullName: string;
  newFullName: string;
  githubRepoId?: number;
  newGithubInstallationId?: string;
  newAccountLogin?: string;
}): Promise<Repo | null> {
  const db = getSupabaseAdmin();
  if (db) {
    let query = db.from('repos').select('*');
    if (input.githubRepoId) {
      query = query.eq('github_repo_id', input.githubRepoId);
    } else {
      query = query.eq('full_name', input.oldFullName);
    }
    const { data: existing } = await query.maybeSingle();

    if (existing) {
      let targetInstallationId = existing.installation_id;
      if (input.newGithubInstallationId && input.newAccountLogin) {
        const inst = await upsertInstallation({
          githubInstallationId: input.newGithubInstallationId,
          accountLogin: input.newAccountLogin,
        });
        targetInstallationId = inst.id;
      }
      const { data: updated, error } = await db
        .from('repos')
        .update({
          full_name: input.newFullName,
          installation_id: targetInstallationId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .select()
        .single();
      if (!error && updated) return updated as Repo;
    }
  }

  for (const [k, repo] of inMemoryRepos.entries()) {
    if (
      (input.githubRepoId && repo.github_repo_id === input.githubRepoId) ||
      repo.full_name === input.oldFullName
    ) {
      let installationId = repo.installation_id;
      if (input.newGithubInstallationId && input.newAccountLogin) {
        const inst = await upsertInstallation({
          githubInstallationId: input.newGithubInstallationId,
          accountLogin: input.newAccountLogin,
        });
        installationId = inst.id;
      }
      const updated: Repo = {
        ...repo,
        full_name: input.newFullName,
        installation_id: installationId,
      };
      inMemoryRepos.delete(k);
      inMemoryRepos.set(`${installationId}:${input.newFullName}`, updated);
      return updated;
    }
  }
  return null;
}

export async function cancelInFlightRunsForPr(
  repoId: string,
  prNumber: number,
  reason: string,
  excludeCommitSha?: string
): Promise<string[]> {
  const cancelledIds: string[] = [];
  const inFlightStatuses: ReviewStatus[] = ['queued', 'running', 'pending'];
  const nowIso = new Date().toISOString();

  const db = getSupabaseAdmin();
  if (db) {
    let query = db
      .from('review_runs')
      .select('id, commit_sha')
      .eq('repo_id', repoId)
      .eq('pr_number', prNumber)
      .in('status', inFlightStatuses);

    if (excludeCommitSha) {
      query = query.neq('commit_sha', excludeCommitSha);
    }

    const { data: runs } = await query;
    if (runs && runs.length > 0) {
      for (const r of runs) {
        const res = await transitionReviewRunState(r.id, 'cancelled', {
          finishedAt: nowIso,
          errorCode: 'CANCELLED',
          errorMessage: reason,
        });
        if (res.success) cancelledIds.push(r.id);
      }
    }
  }

  for (const [id, entry] of inMemorySimulations.entries()) {
    if (
      entry.run.repo_id === repoId &&
      entry.run.pr_number === prNumber &&
      inFlightStatuses.includes(entry.run.status) &&
      (!excludeCommitSha || entry.run.commit_sha !== excludeCommitSha)
    ) {
      inMemorySimulations.set(id, {
        ...entry,
        run: {
          ...entry.run,
          status: 'cancelled',
          finished_at: nowIso,
          completed_at: nowIso,
          error_code: 'CANCELLED',
          error_message: reason,
        },
      });
      cancelledIds.push(id);
    }
  }

  return cancelledIds;
}

export async function cancelInFlightRunsForRepos(
  repoIds: string[],
  reason: string
): Promise<string[]> {
  if (repoIds.length === 0) return [];
  const cancelledIds: string[] = [];
  const inFlightStatuses: ReviewStatus[] = ['queued', 'running', 'pending'];
  const nowIso = new Date().toISOString();

  const db = getSupabaseAdmin();
  if (db) {
    const { data: runs } = await db
      .from('review_runs')
      .select('id')
      .in('repo_id', repoIds)
      .in('status', inFlightStatuses);

    if (runs) {
      for (const r of runs) {
        const res = await transitionReviewRunState(r.id, 'cancelled', {
          finishedAt: nowIso,
          errorCode: 'CANCELLED',
          errorMessage: reason,
        });
        if (res.success) cancelledIds.push(r.id);
      }
    }
  }

  for (const [id, entry] of inMemorySimulations.entries()) {
    if (repoIds.includes(entry.run.repo_id) && inFlightStatuses.includes(entry.run.status)) {
      inMemorySimulations.set(id, {
        ...entry,
        run: {
          ...entry.run,
          status: 'cancelled',
          finished_at: nowIso,
          completed_at: nowIso,
          error_code: 'CANCELLED',
          error_message: reason,
        },
      });
      cancelledIds.push(id);
    }
  }

  return cancelledIds;
}

// ============================================================================
// CHUNK FAN-OUT & ATOMIC REDUCER COORDINATION
// ============================================================================

export async function initReviewChunks(
  reviewRunId: string,
  chunks: string[][],
  analyzedFiles: string[],
  skippedFiles: string[]
): Promise<void> {
  const db = getSupabaseAdmin();
  if (db) {
    assertDatabaseUuid(reviewRunId, 'review chunk run reference');
    const { error: runError } = await db
      .from('review_runs')
      .update({
        total_chunks: chunks.length,
        completed_chunks: 0,
        failed_chunks: 0,
        analyzed_files: analyzedFiles,
        skipped_files: skippedFiles,
        reducer_claimed_at: null,
      })
      .eq('id', reviewRunId);
    if (runError) throw new DatabasePersistenceError('review chunk summary initialization', runError);

    if (chunks.length > 0) {
      const rows = chunks.map((files, index) => ({
        review_run_id: reviewRunId,
        chunk_index: index,
        files,
        status: 'queued',
      }));
      const { error } = await db.from('review_chunks').upsert(rows, { onConflict: 'review_run_id,chunk_index' });
      if (error) throw new DatabasePersistenceError('review chunks initialization', error);
    }
    return;
  }

  if (process.env.NODE_ENV !== 'test') {
    throw new DatabasePersistenceError('review chunks initialization', { code: 'DATABASE_NOT_CONFIGURED' });
  }

  const memChunks: ReviewChunk[] = chunks.map((files, index) => ({
    id: `chunk-${reviewRunId}-${index}`,
    review_run_id: reviewRunId,
    chunk_index: index,
    files,
    status: 'queued',
    findings: [],
    created_at: new Date().toISOString(),
  }));
  inMemoryChunks.set(reviewRunId, memChunks);
  const sim = inMemorySimulations.get(reviewRunId);
  if (sim) {
    sim.run.total_chunks = chunks.length;
    sim.run.completed_chunks = 0;
    sim.run.failed_chunks = 0;
    sim.run.analyzed_files = analyzedFiles;
    sim.run.skipped_files = skippedFiles;
  }
}

export async function completeReviewChunkAtomic(
  reviewRunId: string,
  chunkIndex: number,
  status: 'completed' | 'failed',
  findings: NewFinding[],
  errorMessage?: string
): Promise<{
  found: boolean;
  alreadyFinished: boolean;
  totalChunks: number;
  completedChunks: number;
  failedChunks: number;
  shouldReduce: boolean;
}> {
  const db = getSupabaseAdmin();
  if (db) {
    assertDatabaseUuid(reviewRunId, 'review chunk run reference');
    const { data, error } = await db.rpc('complete_review_chunk_atomic', {
      p_run_id: reviewRunId,
      p_chunk_index: chunkIndex,
      p_status: status,
      p_findings: findings,
      p_error_message: errorMessage ?? null,
    });
    if (error || !data) throw new DatabasePersistenceError('review chunk completion', error);
    return {
      found: Boolean(data.found),
      alreadyFinished: Boolean(data.already_finished),
      totalChunks: Number(data.total_chunks ?? 0),
      completedChunks: Number(data.completed_chunks ?? 0),
      failedChunks: Number(data.failed_chunks ?? 0),
      shouldReduce: Boolean(data.should_reduce),
    };
  }

  if (process.env.NODE_ENV !== 'test') {
    throw new DatabasePersistenceError('review chunk completion', { code: 'DATABASE_NOT_CONFIGURED' });
  }

  const chunks = inMemoryChunks.get(reviewRunId);
  if (!chunks) {
    return {
      found: false,
      alreadyFinished: false,
      totalChunks: 0,
      completedChunks: 0,
      failedChunks: 0,
      shouldReduce: false,
    };
  }
  const chunk = chunks.find((c) => c.chunk_index === chunkIndex);
  if (!chunk) {
    return {
      found: false,
      alreadyFinished: false,
      totalChunks: chunks.length,
      completedChunks: 0,
      failedChunks: 0,
      shouldReduce: false,
    };
  }
  if (chunk.status === 'completed' || chunk.status === 'failed') {
    const completedChunks = chunks.filter((c) => c.status === 'completed').length;
    const failedChunks = chunks.filter((c) => c.status === 'failed').length;
    return {
      found: true,
      alreadyFinished: true,
      totalChunks: chunks.length,
      completedChunks,
      failedChunks,
      shouldReduce: false,
    };
  }

  chunk.status = status;
  chunk.findings = findings;
  chunk.error_message = errorMessage ?? null;
  chunk.finished_at = new Date().toISOString();

  const completedChunks = chunks.filter((c) => c.status === 'completed').length;
  const failedChunks = chunks.filter((c) => c.status === 'failed').length;
  const allDone = completedChunks + failedChunks >= chunks.length;

  const sim = inMemorySimulations.get(reviewRunId);
  let shouldReduce = allDone;
  if (sim) {
    sim.run.completed_chunks = completedChunks;
    sim.run.failed_chunks = failedChunks;
    if ((sim.run as unknown as { _reducerClaimed?: boolean })._reducerClaimed) {
      shouldReduce = false;
    } else if (allDone) {
      (sim.run as unknown as { _reducerClaimed?: boolean })._reducerClaimed = true;
    }
  }

  return {
    found: true,
    alreadyFinished: false,
    totalChunks: chunks.length,
    completedChunks,
    failedChunks,
    shouldReduce,
  };
}

export async function getReviewChunks(reviewRunId: string): Promise<ReviewChunk[]> {
  const db = getSupabaseAdmin();
  if (db) {
    assertDatabaseUuid(reviewRunId, 'review chunk run lookup');
    const { data, error } = await db
      .from('review_chunks')
      .select('*')
      .eq('review_run_id', reviewRunId)
      .order('chunk_index', { ascending: true });
    if (error) throw new DatabasePersistenceError('review chunk lookup', error);
    return (data ?? []) as ReviewChunk[];
  }
  if (process.env.NODE_ENV !== 'test') {
    throw new DatabasePersistenceError('review chunk lookup', { code: 'DATABASE_NOT_CONFIGURED' });
  }
  return inMemoryChunks.get(reviewRunId) ?? [];
}

// ============================================================================
// PR COMMENT UPSERT & INLINE FINGERPRINT PERSISTENCE
// ============================================================================

export async function getStoredSummaryCommentId(repoId: string, prNumber: number): Promise<number | null> {
  const db = getSupabaseAdmin();
  if (db) {
    const { data, error } = await db
      .from('pr_comments')
      .select('summary_comment_id')
      .eq('repo_id', repoId)
      .eq('pr_number', prNumber)
      .maybeSingle();
    if (!error && data?.summary_comment_id) {
      return Number(data.summary_comment_id);
    }
  }
  return inMemoryPrSummaryComments.get(prKey(repoId, prNumber)) ?? null;
}

export async function upsertStoredSummaryCommentId(
  repoId: string,
  prNumber: number,
  commentId: number
): Promise<void> {
  const db = getSupabaseAdmin();
  if (db) {
    await db
      .from('pr_comments')
      .upsert(
        {
          repo_id: repoId,
          pr_number: prNumber,
          summary_comment_id: commentId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'repo_id,pr_number' }
      );
  }
  inMemoryPrSummaryComments.set(prKey(repoId, prNumber), commentId);
}

export async function getActiveInlineComments(
  repoId: string,
  prNumber: number
): Promise<PRInlineCommentRecord[]> {
  const db = getSupabaseAdmin();
  if (db) {
    const { data, error } = await db
      .from('pr_inline_comments')
      .select('*')
      .eq('repo_id', repoId)
      .eq('pr_number', prNumber)
      .eq('status', 'active');
    if (!error && data) return data as PRInlineCommentRecord[];
  }
  const list = inMemoryPrInlineComments.get(prKey(repoId, prNumber)) ?? [];
  return list.filter((c) => c.status === 'active');
}

export async function upsertInlineCommentRecord(input: {
  repoId: string;
  prNumber: number;
  fingerprint: string;
  githubCommentId: number;
  filePath: string;
  line: number;
}): Promise<void> {
  const db = getSupabaseAdmin();
  if (db) {
    await db.from('pr_inline_comments').upsert(
      {
        repo_id: input.repoId,
        pr_number: input.prNumber,
        fingerprint: input.fingerprint,
        github_comment_id: input.githubCommentId,
        file_path: input.filePath,
        line: input.line,
        status: 'active',
        resolved_at: null,
      },
      { onConflict: 'repo_id,pr_number,fingerprint' }
    );
  }
  const key = prKey(input.repoId, input.prNumber);
  const list = inMemoryPrInlineComments.get(key) ?? [];
  const idx = list.findIndex((c) => c.fingerprint === input.fingerprint);
  const record: PRInlineCommentRecord = {
    id: idx >= 0 ? list[idx].id : `inline-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    repo_id: input.repoId,
    pr_number: input.prNumber,
    fingerprint: input.fingerprint,
    github_comment_id: input.githubCommentId,
    file_path: input.filePath,
    line: input.line,
    status: 'active',
    created_at: idx >= 0 ? list[idx].created_at : new Date().toISOString(),
    resolved_at: null,
  };
  if (idx >= 0) list[idx] = record;
  else list.push(record);
  inMemoryPrInlineComments.set(key, list);
}

export async function markInlineCommentsResolved(
  repoId: string,
  prNumber: number,
  fingerprints: string[]
): Promise<void> {
  if (fingerprints.length === 0) return;
  const nowIso = new Date().toISOString();
  const db = getSupabaseAdmin();
  if (db) {
    await db
      .from('pr_inline_comments')
      .update({ status: 'resolved', resolved_at: nowIso })
      .eq('repo_id', repoId)
      .eq('pr_number', prNumber)
      .in('fingerprint', fingerprints);
  }
  const key = prKey(repoId, prNumber);
  const list = inMemoryPrInlineComments.get(key) ?? [];
  for (const c of list) {
    if (fingerprints.includes(c.fingerprint)) {
      c.status = 'resolved';
      c.resolved_at = nowIso;
    }
  }
}
