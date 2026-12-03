import { getRedisClient } from '@/lib/cache/redis';
import { logger } from '@/lib/observability/logger';

/**
 * Per-installation daily LLM budget tracker.
 * When exceeded, the review pipeline degrades gracefully to the deterministic engine.
 */

const DEFAULT_DAILY_LLM_BUDGET = 100; // LLM synthesis calls per installation per UTC day

// In-memory fallback for local dev / tests without Redis
const inMemoryBudget = new Map<string, number>();

export function getDailyLLMBudgetLimit(): number {
  const raw = process.env.DEVGUARD_DAILY_LLM_BUDGET_PER_INSTALLATION;
  if (raw) {
    const parsed = parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return DEFAULT_DAILY_LLM_BUDGET;
}

function getTodayUtcKey(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

function getNextUtcMidnightIso(): string {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
  return next.toISOString();
}

export async function checkAndConsumeInstallationLLMBudget(
  installationId: number | string
): Promise<{
  allowed: boolean;
  used: number;
  limit: number;
  resetAt: string;
}> {
  const limit = getDailyLLMBudgetLimit();
  const dayKey = getTodayUtcKey();
  const resetAt = getNextUtcMidnightIso();
  const key = `devguard:llm_budget:${installationId}:${dayKey}`;

  if (limit === 0) {
    return { allowed: false, used: 0, limit, resetAt };
  }

  const redis = getRedisClient();
  if (redis) {
    try {
      const used = await redis.incr(key);
      if (used === 1) {
        await redis.expire(key, 86400);
      }
      const allowed = used <= limit;
      if (!allowed) {
        logger.warn('Daily per-installation LLM budget exceeded; degrading to deterministic engine', {
          module: 'llm-budget',
          installationId: String(installationId),
          used,
          limit,
        });
      }
      return { allowed, used, limit, resetAt };
    } catch (err) {
      logger.warn('Redis LLM budget check failed; falling back to in-memory counter', {
        module: 'llm-budget',
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const current = inMemoryBudget.get(key) ?? 0;
  const next = current + 1;
  inMemoryBudget.set(key, next);
  const allowed = next <= limit;
  if (!allowed) {
    logger.warn('Daily per-installation LLM budget exceeded (in-memory); degrading to deterministic engine', {
      module: 'llm-budget',
      installationId: String(installationId),
      used: next,
      limit,
    });
  }
  return { allowed, used: next, limit, resetAt };
}

export function resetInMemoryLLMBudgetForTesting(): void {
  inMemoryBudget.clear();
}
