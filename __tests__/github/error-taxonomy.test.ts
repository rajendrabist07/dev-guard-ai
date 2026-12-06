import { describe, it, expect } from 'vitest';
import {
  classifyGitHubError,
  findMissingPermissions,
  GitHubAppError,
  REQUIRED_APP_PERMISSIONS,
} from '@/lib/github/errors';

describe('Phase 4: GitHub App Error Taxonomy & Permission Audit', () => {
  it('classifies HTTP status codes into typed GitHubAppError taxonomy', () => {
    expect(classifyGitHubError({ status: 401, message: 'Bad credentials' }).code).toBe('GH_TOKEN_EXPIRED');
    expect(classifyGitHubError({ status: 403, message: 'Installation suspended' }).code).toBe('GH_INSTALLATION_SUSPENDED');
    expect(classifyGitHubError({ status: 403, message: 'You have exceeded a secondary rate limit' }).code).toBe('GH_RATE_LIMITED_SECONDARY');
    expect(classifyGitHubError({ status: 429, message: 'API rate limit exceeded' }).code).toBe('GH_RATE_LIMITED_PRIMARY');
    expect(classifyGitHubError({ status: 403, message: 'Resource not accessible by integration' }).code).toBe('GH_PERMISSION_MISSING');
    expect(classifyGitHubError({ status: 404, message: 'Not Found' }).code).toBe('GH_REPO_NOT_FOUND_OR_REMOVED');
    expect(classifyGitHubError({ status: 422, message: 'Validation Failed' }).code).toBe('GH_VALIDATION_FAILED');
    expect(classifyGitHubError(new Error('Request timeout aborted')).code).toBe('GH_NETWORK_TIMEOUT');
    expect(classifyGitHubError({ status: 502, message: 'Bad Gateway' }).code).toBe('GH_UPSTREAM_5XX');

    const existing = new GitHubAppError({
      code: 'GH_JWT_INVALID',
      httpStatus: 401,
      retryable: true,
      userMessage: 'Invalid JWT',
      remediation: 'Check key',
    });
    expect(classifyGitHubError(existing)).toBe(existing);
  });

  it('detects missing or downgraded GitHub App permissions against REQUIRED_APP_PERMISSIONS', () => {
    expect(Object.keys(REQUIRED_APP_PERMISSIONS)).toEqual([
      'metadata',
      'contents',
      'pull_requests',
      'issues',
      'checks',
    ]);

    expect(
      findMissingPermissions({
        metadata: 'read',
        contents: 'read',
        pull_requests: 'write',
        issues: 'write',
        checks: 'write',
      })
    ).toEqual([]);

    expect(
      findMissingPermissions({
        metadata: 'read',
        contents: 'read',
        pull_requests: 'read',
        issues: 'write',
      })
    ).toEqual(['pull_requests:write (currently read)', 'checks:write']);
  });
});
