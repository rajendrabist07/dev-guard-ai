# DevGuard AI Go-Live Checklist

1. **Database Migrations (`db/migrations/`):**
   - Apply `0001` through `0005_phase3_rls_and_persistence.sql` to the target Supabase project.
   - Verify `FORCE ROW LEVEL SECURITY` on all 14 `public.*` tables and confirm zero `with check (true)` policies remain.
2. **Environment Variables (`lib/env.ts`):**
   - Set `NEXT_PUBLIC_SITE_URL=https://dev-guard-ai.vercel.app`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
   - Set `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`, `GITHUB_APP_SLUG`.
   - Set `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`.
   - Set `CRON_SECRET`, `ADMIN_GITHUB_LOGINS`, `GROQ_API_KEY`, `GEMINI_API_KEY`.
3. **GitHub App & Supabase Auth:**
   - Enable GitHub OAuth provider in Supabase Auth; configure Site URL and `/auth/callback` redirect URLs.
   - Verify GitHub App webhook URL points to `https://dev-guard-ai.vercel.app/api/webhooks/github` with matching `GITHUB_WEBHOOK_SECRET`.
4. **Scheduled Jobs:**
   - Configure Vercel Cron for `/api/cron/watchdog`, `/api/cron/retention`, and `/api/cron/reconcile` with `Authorization: Bearer <CRON_SECRET>`.
5. **Post-Deploy Smoke Verification:**
   - Confirm `GET /api/health`, `GET /sitemap.xml`, `GET /robots.txt`, `GET /opengraph-image`, and `GET /try/opengraph-image` return HTTP 200.
   - Confirm unauthenticated `GET /dashboard` and `GET /api/dashboard` do not leak tenant data.
