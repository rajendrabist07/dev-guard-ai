import crypto from 'crypto';

/**
 * Constant-time Bearer token comparison for CRON_SECRET.
 */
export function verifyCronSecretTimingSafe(
  authHeader: string | null,
  cronSecret: string | undefined
): boolean {
  if (!cronSecret) {
    return process.env.NODE_ENV !== 'production';
  }
  if (!authHeader) return false;
  const expected = `Bearer ${cronSecret}`;
  const a = Buffer.from(authHeader, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
