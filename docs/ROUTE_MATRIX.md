# Route Matrix

This matrix is a source-level inventory, not proof that each route was exercised against production services. `/` denotes the App Router page at the repository root. Dynamic route segments are shown in brackets.

| Route | Access | Purpose | Current browser evidence |
|---|---|---|---|
| `/` | Public | Product landing page | Responsive/axe browser checks |
| `/try` | Public | Playground form | Responsive/axe browser checks |
| `/try/result/[id]` | Public, expiring share | Sanitized playground result | Cookie-free missing-ID request returned 404 without auth redirect |
| `/login` | Public | Sign-in | Responsive/axe browser checks |
| `/design` | Public | Monochrome design system reference | Responsive/axe browser checks |
| `/dashboard` | Authenticated | Review dashboard | Not verified with production auth |
| `/observability` | Admin | Operator telemetry | Not verified with production admin account |
| `/api/docs` | Public | API reference | Responsive browser check |
| `/privacy` | Public | Privacy information | Responsive browser check |
| `/security` | Public | Security reporting instructions | Responsive browser check |
| `/api/health` | Public | Health probe | Security header check |
| `/api/try` | Public, rate limited | Analyze submitted playground input | Prior browser run hit provider failures and Supabase permission denial |
| `/api/webhooks/github` | GitHub HMAC | Receive GitHub events | Automated tests only in this review |
| `/api/jobs/*` | QStash signature | Process queued review jobs | Automated tests only in this review |
| `/api/cron/reconcile` | Cron secret | Reconcile GitHub App installations & repos | Automated tests only in this review |
| `/api/cron/*` | Cron secret | Scheduled maintenance (watchdog, retention, reconcile) | Automated tests only in this review |

For source-of-truth access control, see `middleware.ts`, `lib/security/auth.ts`, and each route handler. Recheck this table when routes or policy change.
