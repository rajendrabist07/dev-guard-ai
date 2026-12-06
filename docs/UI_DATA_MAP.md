# UI Data Map (`docs/UI_DATA_MAP.md`)

| Route / Component | Data Source | Query / Mutation | Empty State |
| :--- | :--- | :--- | :--- |
| `/` (`PrCommentPreview`, Eval Ledger) | Build-time generated `lib/landing/scenarios.generated.json` & `evals/results.json` | Static build-time import from real analyzer runs | N/A (build-time validated) |
| `/dashboard` (`DashboardPage`) | `GET /api/dashboard`, `POST /api/github/sync` | `getDashboardData(accessibleRepoIds)` + `syncGitHubInstallationsForUser()` | Onboarding `Stepper` + `syncStatus` diagnostic banner + `Sync GitHub Repos` CTA |
| `/dashboard` (`AnalyticsSection`) | `dashboardData.analytics` | Aggregated SQL/row telemetry from `review_runs` & `findings` | "Collecting telemetry for visual analytics" honest empty state |
| `/dashboard` (`BadgeGeneratorSection`) | `dashboardData.repos` + `/api/badge/[repoId]` | Live SVG badge endpoint | Falls back to `demo` slug preview |
| `/dashboard/runs/[id]` (`RunDetailPage`) | `GET /api/reviews/[id]` | `getReviewRunById(id)` + `getFindingsForRun(id)` | `ErrorState` with retry |
| `/observability` (`ObservabilityPage`) | `GET /api/observability` | Live DB ping, Redis ping, `review_runs` metrics, ring-buffer logs | Explicit "No reviews processed yet" / "No matching logs" |
| `/try` (`TryPage`) | `POST /api/try`, `GET /api/try/history` | Real SSE pipeline + `try_runs` table | "No test runs recorded in this session yet" |
| `/try/result/[id]` (`TryResultPage`) | `GET /api/try/result/[id]` | `getTryRunById(id)` (public & unexpired) | `notFound()` / Error card |
