import { ImageResponse } from 'next/og';
import { getTryRunById } from '@/lib/db/supabase';
import { OG_SIZE } from '@/lib/og/theme';
import { getOgFonts } from '@/lib/og/fonts';
import { OgCardTemplate } from '@/lib/og/OgCardTemplate';
import { getSiteUrl } from '@/lib/site';

export const runtime = 'nodejs';
export const revalidate = 86400;
export const alt = 'DevGuard shared security review summary';
export const size = OG_SIZE;
export const contentType = 'image/png';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function TryResultOpengraphImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const run = UUID_REGEX.test(id) ? await getTryRunById(id) : null;
  const expiresAt = run
    ? run.expires_at
      ? new Date(run.expires_at).getTime()
      : new Date(run.created_at).getTime() + 30 * 24 * 60 * 60 * 1000
    : 0;
  const validRun = run && Date.now() <= expiresAt ? run : null;

  const critical = validRun ? validRun.findings.filter((f) => f.severity === 'critical').length : 0;
  const warning = validRun ? validRun.findings.filter((f) => f.severity === 'warning').length : 0;
  const info = validRun ? validRun.findings.filter((f) => f.severity === 'info').length : 0;
  const verdict = !validRun
    ? 'REPORT UNAVAILABLE'
    : critical > 0
    ? 'CHANGES REQUESTED'
    : 'NO BLOCKING FINDINGS';

  const ruleIds = validRun
    ? Array.from(new Set(validRun.findings.map((f) => f.rule_id || f.tool_source || 'AST'))).slice(0, 3)
    : [];
  const host = getSiteUrl().host;
  const fonts = getOgFonts();

  return new ImageResponse(
    (
      <OgCardTemplate
        eyebrow={validRun ? `SHARED REPORT · RUN ${validRun.id.slice(0, 8)}` : 'SHARED REPORT'}
        title={
          validRun
            ? `${critical} critical, ${warning} warning, ${info} info`
            : 'Security report expired or unavailable'
        }
        subtitle={
          ruleIds.length > 0
            ? `Triggered rules: ${ruleIds.join(', ')}`
            : 'Deterministic AST static analysis & OSV.dev dependency audit.'
        }
        badgeText={verdict}
        badgeTone={critical > 0 ? 'critical' : validRun ? 'pass' : 'neutral'}
        footerLeft="Sanitized report · No source code exposed"
        footerRight={host}
      />
    ),
    {
      ...size,
      fonts,
    }
  );
}
