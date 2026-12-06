# Deterministic Security Rules (`docs/RULES.md`)

All findings, severities, confidence levels, and verdicts in DevGuard originate strictly from deterministic analyzers. The LLM layer only explains existing finding IDs and proposes patches verified by re-analysis.

## AST Rules (TypeScript Compiler API, Intra-File)

| Rule ID | CWE | Severity | Scope & Limitations |
| :--- | :--- | :--- | :--- |
| `sql-injection` | CWE-89 | `critical` | String concatenation or template interpolation into SQL query sinks (`query`, `raw`, `execute`). Intra-file scope. |
| `xss-sink` | CWE-79 | `critical` | Unsanitized assignment to `innerHTML`, `outerHTML`, or `dangerouslySetInnerHTML`. |
| `hardcoded-secret` | CWE-798 | `critical` | Known secret prefixes (`sk_live_`, `ghp_`, `AIza`, `xox*`, `AKIA`) + Shannon entropy check excluding test allow-list. |
| `command-injection` | CWE-78 | `critical` | Dynamic strings passed to `child_process` (`exec`, `execSync`, `spawn`). |
| `ssrf-fetch` | CWE-918 | `warning` | User-controlled URL passed to `fetch` / `axios` without allow-list validation. |
| `dynamic-code-exec` | CWE-20 / CWE-95 | `critical` | `eval(...)` and `new Function(...)` calls. |
| `path-traversal` | CWE-73 / CWE-22 | `critical` | Unnormalized variable concatenation in `fs` file path sinks. |
| `unhandled-promise` | CWE-391 | `warning` | Unhandled async/promise calls without `try/catch` or `.catch()`. |
| `insecure-cookie` | CWE-614 | `warning` | Cookie assignment missing `Secure` / `HttpOnly` attributes. |
| `improper-jwt` | CWE-347 | `critical` | `jwt.decode` used for verification or `algorithms: ['none']`. |
| `weak-crypto` | CWE-327 | `warning` | `md5` / `sha1` used in cryptographic hash contexts. |
| `weak-prng` | CWE-330 | `warning` | `Math.random()` used in token/session/secret generation contexts. |
| `dead-store` | CWE-563 | `info` | Unused assignment / dead store detected in AST scope. |
| `trojan-source-bidi` | CWE-1007 | `critical` | Hidden Unicode bidirectional control or zero-width characters (`detectTrojanSourceBidi`). |
