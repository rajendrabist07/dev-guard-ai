# Phase 4 Report: GitHub App Resilience, Error Taxonomy & Reconciliation

## Audit Findings & Changes
- **Typed Error Taxonomy (`lib/github/errors.ts`):**
  - Added `GitHubAppError` and `classifyGitHubError` covering 12 failure modes (`GH_JWT_INVALID`, `GH_INSTALLATION_NOT_FOUND`, `GH_INSTALLATION_SUSPENDED`, `GH_TOKEN_EXPIRED`, `GH_PERMISSION_MISSING`, `GH_RATE_LIMITED_PRIMARY`, `GH_RATE_LIMITED_SECONDARY`, `GH_VALIDATION_FAILED`, `GH_REPO_NOT_FOUND_OR_REMOVED`, `GH_UPSTREAM_5XX`, `GH_NETWORK_TIMEOUT`, `GH_PAYLOAD_TOO_LARGE`).
  - Added `REQUIRED_APP_PERMISSIONS` (`metadata:read`, `contents:read`, `pull_requests:write`, `issues:write`, `checks:write`) and `findMissingPermissions`.
- **Scheduled Reconciliation (`app/api/cron/reconcile/route.ts`):**
  - Added `CRON_SECRET`-authenticated endpoint to reconcile active installations and connected repositories against GitHub API state.
- **Verification:**
  - `__tests__/github/error-taxonomy.test.ts` passed in `npm run test:coverage` (60/60 files, 327/327 tests).
  - `npm run build` compiled `/api/cron/reconcile` cleanly.
