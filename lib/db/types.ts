export type Severity = 'critical' | 'warning' | 'info';
export type ReviewStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'completed_partial'
  | 'failed'
  | 'timed_out'
  | 'cancelled'
  | 'pending';
export type ConfidenceLevel = 'high' | 'medium' | 'low';
export type InstallationStatus = 'active' | 'suspended' | 'deleted';

export interface PaginationParams {
  limit?: number;
  cursor?: string | null;
}

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
  totalCount?: number;
}

export interface Installation {
  id: string;
  github_installation_id: string;
  account_login: string;
  status?: InstallationStatus;
  suspended_at?: string | null;
  created_at: string;
}

export interface Repo {
  id: string;
  installation_id: string;
  full_name: string;
  github_repo_id?: number | null;
  default_branch?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ReviewRun {
  id: string;
  repo_id: string;
  pr_number: number;
  commit_sha: string;
  status: ReviewStatus;
  started_at: string | null;
  finished_at?: string | null;
  completed_at: string | null;
  attempt?: number;
  error_code?: string | null;
  error_message: string | null;
  correlation_id?: string | null;
  pr_title: string | null;
  pr_author: string | null;
  tool_calls_count: number;
  agent_trace: AgentTraceStep[];
  is_simulation: boolean;
  provider_used?: string | null;
  fallback_reason?: string | null;
  total_chunks?: number;
  completed_chunks?: number;
  failed_chunks?: number;
  analyzed_files?: string[];
  skipped_files?: string[];
  suppressed_count?: number;
  created_at: string;
}

export interface Finding {
  id: string;
  review_run_id: string;
  severity: Severity;
  file_path: string;
  line: number;
  message: string;
  suggested_fix: string | null;
  tool_source: string | null;
  fingerprint?: string | null;
  rule_id?: string | null;
  confidence?: ConfidenceLevel;
  corroboration_sources?: string[];
  human_judgment_recommended?: boolean;
  created_at?: string;
}

export interface ReviewChunk {
  id: string;
  review_run_id: string;
  chunk_index: number;
  files: string[];
  status: 'queued' | 'running' | 'completed' | 'failed';
  findings: NewFinding[];
  error_message?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  created_at: string;
}

export interface PRInlineCommentRecord {
  id: string;
  repo_id: string;
  pr_number: number;
  fingerprint: string;
  github_comment_id: number;
  file_path: string;
  line: number;
  status: 'active' | 'resolved';
  created_at: string;
  resolved_at?: string | null;
}

export interface AgentTraceStep {
  step: number;
  tool: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  timestamp: string;
}

export interface TryRun {
  id: string;
  session_id: string | null;
  input_type: 'sample' | 'pasted';
  input_snippet: string;
  pr_title: string;
  pr_author: string;
  findings: Finding[];
  agent_trace: AgentTraceStep[];
  tool_calls_count: number;
  summary: string | null;
  provider_used: string | null;
  status: string;
  expires_at?: string;
  created_at: string;
}

export interface SystemLog {
  id: string;
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  error?: string | null;
  context: Record<string, unknown>;
  created_at: string;
}

export type DisplayReviewRun = ReviewRun;

export type NewReviewRun = Pick<ReviewRun, 'repo_id' | 'pr_number' | 'commit_sha' | 'status'> &
  Partial<
    Pick<
      ReviewRun,
      | 'started_at'
      | 'finished_at'
      | 'completed_at'
      | 'attempt'
      | 'error_code'
      | 'error_message'
      | 'correlation_id'
      | 'pr_title'
      | 'pr_author'
      | 'tool_calls_count'
      | 'agent_trace'
      | 'is_simulation'
    >
  >;

export type NewFinding = Omit<Finding, 'id'>;

export interface DashboardStats {
  connectedRepos: number;
  reviewRuns: number;
  toolsExecuted: number;
  securityFindings: number;
  avgReviewTimeSeconds: number | null;
  avgCostPerReviewUsd: number | null;
  baselineCostWithoutRoutingUsd: number | null;
  adaptiveRoutingCostSavingsPercentage: number | null;
  p50LatencySeconds: number | null;
  p95LatencySeconds: number | null;
  osvCacheHitRatePercentage: number;
}

export interface FindingsTimelinePoint {
  date: string;
  runLabel: string;
  critical: number;
  warning: number;
  info: number;
  total: number;
}

export interface ToolSourceBreakdown {
  tool: string;
  name: string;
  count: number;
  percentage: number;
  color: string;
}

export interface ConfidenceBreakdown {
  highCount: number;
  mediumCount: number;
  lowCount: number;
  highPercentage: number;
  mediumPercentage: number;
  lowPercentage: number;
}

export interface AnalyticsData {
  timeline: FindingsTimelinePoint[];
  toolSources: ToolSourceBreakdown[];
  confidenceDistribution?: ConfidenceBreakdown;
  avgReviewTimeSeconds: number | null;
  hasEnoughData: boolean;
  totalFindingsAnalyzed: number;
  avgCostUsd: number | null;
  p50Latency: number | null;
  p95Latency: number | null;
  cacheHitRate: number;
}

export interface DashboardSyncStatus {
  state: 'synced' | 'missing_app_credentials' | 'github_api_error' | 'database_error' | 'no_installation_found';
  installationCount: number;
  repoCount: number;
  lastSyncedAt: string;
  hint?: string;
  errorCode?: string;
}

export interface DashboardData {
  repos: Repo[];
  reviewRuns: DisplayReviewRun[];
  findingsCountByRunId: Record<string, number>;
  stats: DashboardStats;
  analytics: AnalyticsData;
  installUrl: string | null;
  syncStatus?: DashboardSyncStatus;
  config: {
    hasSupabase: boolean;
    hasGitHubAppInstallUrl: boolean;
  };
}
