import { MODELS } from '../lib/config/models';

export interface ModelCurrencyResult {
  ok: boolean;
  checks: Array<{
    provider: 'groq' | 'gemini';
    configuredModelId: string;
    found: boolean;
    skipped?: boolean;
    error?: string;
  }>;
}

/**
 * Canary that queries Groq and Gemini model-list endpoints and fails if any
 * configured model ID in lib/config/models.ts is missing.
 */
export async function checkModelCurrency(options?: {
  groqApiKey?: string;
  geminiApiKey?: string;
  fetchImpl?: typeof fetch;
}): Promise<ModelCurrencyResult> {
  const fetchFn = options?.fetchImpl || fetch;
  const groqKey = options?.groqApiKey ?? process.env.GROQ_API_KEY;
  const geminiKey = options?.geminiApiKey ?? process.env.GEMINI_API_KEY;

  const checks: ModelCurrencyResult['checks'] = [];

  // 1. Check Groq model list
  const groqModelId = MODELS.GROQ_GPT_OSS_120B.id;
  if (!groqKey || groqKey.includes('your_groq_api_key')) {
    checks.push({ provider: 'groq', configuredModelId: groqModelId, found: false, skipped: true });
  } else {
    try {
      const res = await fetchFn('https://api.groq.com/openai/v1/models', {
        headers: { Authorization: `Bearer ${groqKey}` },
      });
      if (!res.ok) {
        checks.push({
          provider: 'groq',
          configuredModelId: groqModelId,
          found: false,
          error: `HTTP ${res.status}`,
        });
      } else {
        const data = (await res.json()) as { data?: Array<{ id: string }> };
        const ids = new Set((data.data || []).map((m) => m.id));
        const found = ids.has(groqModelId);
        checks.push({
          provider: 'groq',
          configuredModelId: groqModelId,
          found,
          error: found ? undefined : `Configured Groq model '${groqModelId}' missing from /v1/models`,
        });
      }
    } catch (err) {
      checks.push({
        provider: 'groq',
        configuredModelId: groqModelId,
        found: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // 2. Check Gemini model list
  const geminiModelId = MODELS.GEMINI_FLASH.id;
  if (!geminiKey || geminiKey.includes('your_gemini_api_key')) {
    checks.push({ provider: 'gemini', configuredModelId: geminiModelId, found: false, skipped: true });
  } else {
    try {
      const res = await fetchFn(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(geminiKey)}`
      );
      if (!res.ok) {
        checks.push({
          provider: 'gemini',
          configuredModelId: geminiModelId,
          found: false,
          error: `HTTP ${res.status}`,
        });
      } else {
        const data = (await res.json()) as { models?: Array<{ name: string }> };
        const names = new Set(
          (data.models || []).map((m) => m.name.replace(/^models\//, ''))
        );
        const found = names.has(geminiModelId);
        checks.push({
          provider: 'gemini',
          configuredModelId: geminiModelId,
          found,
          error: found ? undefined : `Configured Gemini model '${geminiModelId}' missing from /v1beta/models`,
        });
      }
    } catch (err) {
      checks.push({
        provider: 'gemini',
        configuredModelId: geminiModelId,
        found: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const ok = checks.every((c) => c.found || c.skipped);
  return { ok, checks };
}

async function main() {
  const result = await checkModelCurrency();
  for (const c of result.checks) {
    if (c.skipped) {
      console.log(`[SKIP] ${c.provider}: ${c.configuredModelId} (API key not configured)`);
    } else if (c.found) {
      console.log(`[PASS] ${c.provider}: ${c.configuredModelId} is live`);
    } else {
      console.error(`[FAIL] ${c.provider}: ${c.configuredModelId} — ${c.error}`);
    }
  }
  if (!result.ok) {
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
