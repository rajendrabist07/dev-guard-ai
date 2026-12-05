# ADR 0003: Refresh LLM Provider Models and Gemini Tool Schema

- **Status:** Accepted
- **Date:** 2026-12-05

## Context

Browser-driven `/try` checks surfaced 404 responses for the configured Groq and Gemini model IDs. Gemini tool calls also rejected the `files` array schema because it did not define `items`. The earlier model catalog was stale, so UI fallback behavior did not demonstrate that either hosted provider worked.

## Decision

Configure Groq `openai/gpt-oss-120b` and Gemini `gemini-3.8-flash` in the centralized model catalog. Keep pricing and context metadata alongside the IDs. Declare the string item type for the `files` array in both the tool definition and Gemini schema conversion. Preserve the deterministic fallback when hosted providers fail.

## Consequences

- Provider IDs, labels, cost estimates, health checks, and documentation now share one current catalog.
- Current published pricing is represented in code but can change; recheck the official provider pages at release time.
- This source update does not prove the configured credentials can invoke either model. Credentialed smoke checks remain required for deployment acceptance.

## References checked 2026-12-05

- Groq supported models: https://console.groq.com/docs/models
- Groq GPT-OSS 120B: https://console.groq.com/docs/model/openai/gpt-oss-120b
- Groq deprecations: https://console.groq.com/docs/deprecations
- Gemini 3.8 Flash: https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash
- Gemini function calling: https://ai.google.dev/gemini-api/docs/function-calling
