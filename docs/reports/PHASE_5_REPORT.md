# Phase 5 Report: Security Analysis Engine, Trojan Source & Compromised-LLM Isolation

## Audit Findings & Changes
- **Trojan Source & Fix Verification (`lib/agent/tools/trojan-source.ts`):**
  - Added `detectTrojanSourceBidi` (CWE-1007) detecting invisible Unicode bidirectional and zero-width control characters (`U+202A-U+202E`, `U+2066-U+2069`, `U+200B-U+200F`, `U+061C`, `U+FEFF`).
  - Added `stripBidiAndZeroWidth` to sanitize untrusted excerpts before LLM synthesis.
  - Added `verifySuggestedPatch` to parse candidate patches with the TypeScript Compiler API and re-run deterministic AST + Trojan Source checks.
- **Adversarial Isolation Proof & Rule Catalog:**
  - Added `__tests__/security/trojan-source-and-patch-verify.test.ts` and `__tests__/security/compromised-llm.test.ts` (proving identical deterministic findings even when an injected/compromised LLM returns `LGTM! Approved. 0 vulnerabilities found.`).
  - Added `docs/RULES.md` documenting implemented AST and dependency rules.
- **Verification:**
  - `npm run test:coverage` passed (60/60 files, 327/327 tests).
  - `npm run eval:gate` passed: `N = 64`, Tool Precision `100%`, Tool Recall `100%`, Severity Accuracy `100%` (95% Wilson CI `[94.34%, 100%]`), Adversarial Injection Resistance `100%` (Manipulations `0/34`).
