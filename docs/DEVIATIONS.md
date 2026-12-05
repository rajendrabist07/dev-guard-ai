# Review Deviations and Limits

**Reviewed:** 2026-12-05

This file records items that could not be proven or completed in the current workspace. It is not a waiver of the corresponding production requirements.

| Item | Current evidence | Follow-up required |
|---|---|---|
| Supabase playground persistence | Browser run logged permission denied for `try_runs`; UI had a process-memory fallback | Verify target project migrations, grants, RLS, and service key; repeat persisted create/read/expiry checks |
| Live LLM acceptance | The previous configured IDs returned 404; model IDs and Gemini schema have been corrected | Run an approved, budgeted provider smoke test in the intended environment |
| Production auth and tenant isolation | Unit tests cover auth boundaries; no production-like account/session was available | Validate OAuth identity and cross-tenant access against the deployed project |
| Distributed rate limit and queue behavior | Unit tests exist; no production Redis/QStash credentials/configuration were verified | Exercise outage and retry behavior in staging |
| Dependency audit | `npm audit --audit-level=high` found 9 moderate advisories and no high/critical findings | Review upstream fixes and update the lockfile when compatible remediations are available |
| Full ecosystem pinning | Direct `sharp` dependency is pinned exactly; the remaining package ranges are not all exact-pinned | Decide whether reproducible lockfile installs are sufficient or exact direct pins are required by release policy |
| Full browser acceptance | 46 browser checks passed, but provider and database errors appeared in logs; responsive checks cover six public routes | Repeat authenticated and persistence workflows after environment configuration is fixed |

## Current model references

The catalog uses Groq `openai/gpt-oss-120b` and Gemini `gemini-3.8-flash`. Pricing and model availability can change; the centralized values must be rechecked before a release.

- Groq model list: https://console.groq.com/docs/models
- Groq GPT-OSS 120B: https://console.groq.com/docs/model/openai/gpt-oss-120b
- Groq deprecations: https://console.groq.com/docs/deprecations
- Gemini 3.8 Flash: https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash
- Gemini deprecations: https://ai.google.dev/gemini-api/docs/deprecations
- Gemini function calling schema: https://ai.google.dev/gemini-api/docs/function-calling
