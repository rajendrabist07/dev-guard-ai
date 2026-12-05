import { describe, it, expect } from 'vitest';
import {
  MODELS,
  calculateModelCost,
  getModelDefinition,
  DEFAULT_PRIMARY_MODEL,
  DEFAULT_FALLBACK_MODEL,
} from '@/lib/config/models';

describe('Centralized Model Configuration (lib/config/models.ts)', () => {
  it('exports the currently configured provider model IDs and labels', () => {
    expect(MODELS.GROQ_GPT_OSS_120B.id).toBe('openai/gpt-oss-120b');
    expect(MODELS.GROQ_GPT_OSS_120B.displayName).toBe('Groq GPT-OSS 120B');

    // Keep UI labels and provider IDs tied to the same model definition.
    expect(MODELS.GEMINI_FLASH.id).toBe('gemini-3.8-flash');
    expect(MODELS.GEMINI_FLASH.displayName).toBe('Gemini 3.8 Flash');
    expect(MODELS.GEMINI_FLASH.displayName).not.toContain('2.5');

    expect(MODELS.DETERMINISTIC.id).toBe('deterministic-rules');
    expect(MODELS.DETERMINISTIC.pricing.promptTokenPriceUsd).toBe(0);
  });

  it('calculates token costs truthfully according to official provider pricing tables', () => {
    // Groq GPT-OSS 120B: $0.33 / 1M prompt, $0.71 / 1M completion
    const groqCost = calculateModelCost(MODELS.GROQ_GPT_OSS_120B.id, 100_000, 50_000);
    // (100,000 * 0.00000033) + (50,000 * 0.00000071) = 0.033 + 0.0355 = 0.0685
    expect(groqCost).toBeCloseTo(0.0685, 4);

    // Gemini 3.8 Flash: $0.75 / 1M prompt, $3.75 / 1M completion (current rates)
    const geminiCost = calculateModelCost(MODELS.GEMINI_FLASH.id, 100_000, 50_000);
    // (100,000 * 0.00000075) + (50,000 * 0.00000375) = 0.075 + 0.1875 = 0.2625
    expect(geminiCost).toBeCloseTo(0.2625, 4);

    // Deterministic engine: 0 cost
    const detCost = calculateModelCost(MODELS.DETERMINISTIC.id, 500_000, 500_000);
    expect(detCost).toBe(0);
  });

  it('resolves model definitions by provider label, model id, or partial string', () => {
    const fromId = getModelDefinition('gemini-3.8-flash');
    expect(fromId?.displayName).toBe('Gemini 3.8 Flash');

    const fromLabel = getModelDefinition('Gemini 3.8 Flash');
    expect(fromLabel?.id).toBe('gemini-3.8-flash');

    const fromGroq = getModelDefinition('openai/gpt-oss-120b');
    expect(fromGroq?.provider).toBe('groq');

    expect(DEFAULT_PRIMARY_MODEL.id).toBe('openai/gpt-oss-120b');
    expect(DEFAULT_FALLBACK_MODEL.id).toBe('gemini-3.8-flash');
  });
});
