import { ImageResponse } from 'next/og';
import { getTryRunById } from '@/lib/db/supabase';
import { OG_THEME, OG_SIZE } from '@/lib/og/theme';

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

  // Never include code, file paths, or finding messages — only rule/CWE ids and counts
  const ruleIds = validRun
    ? Array.from(new Set(validRun.findings.map((f) => f.rule_id || f.tool_source || 'AST'))).slice(0, 3)
    : [];

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: OG_THEME.bg,
          color: OG_THEME.text1,
          padding: 56,
          border: `1px solid ${OG_THEME.border}`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <svg width="36" height="36" viewBox="0 0 32 32" fill="none">
              <path d="M8 5h7a11 11 0 0 1 0 22H8V5Z" stroke={OG_THEME.text1} strokeWidth="2.5" strokeLinecap="square" strokeLinejoin="miter" />
              <path d="M13 16h8" stroke={OG_THEME.text1} strokeWidth="2.5" strokeLinecap="square" strokeLinejoin="miter" />
            </svg>
            <span style={{ fontSize: 24, fontWeight: 600 }}>DevGuard Review Summary</span>
          </div>

          <div
            style={{
              padding: '6px 14px',
              borderRadius: 4,
              background: critical > 0 ? 'rgba(242, 85, 90, 0.14)' : 'rgba(63, 182, 122, 0.14)',
              border: `1px solid ${critical > 0 ? OG_THEME.critical : OG_THEME.pass}`,
              color: critical > 0 ? OG_THEME.critical : OG_THEME.pass,
              fontSize: 16,
              fontWeight: 600,
            }}
          >
            {verdict}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 24 }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 20, borderRadius: 6, background: OG_THEME.surface1, border: `1px solid ${OG_THEME.border}` }}>
            <span style={{ fontSize: 14, color: OG_THEME.text3 }}>CRITICAL</span>
            <span style={{ fontSize: 44, fontWeight: 600, color: OG_THEME.critical }}>{critical}</span>
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 20, borderRadius: 6, background: OG_THEME.surface1, border: `1px solid ${OG_THEME.border}` }}>
            <span style={{ fontSize: 14, color: OG_THEME.text3 }}>WARNING</span>
            <span style={{ fontSize: 44, fontWeight: 600, color: OG_THEME.warning }}>{warning}</span>
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 20, borderRadius: 6, background: OG_THEME.surface1, border: `1px solid ${OG_THEME.border}` }}>
            <span style={{ fontSize: 14, color: OG_THEME.text3 }}>INFO</span>
            <span style={{ fontSize: 44, fontWeight: 600, color: OG_THEME.info }}>{info}</span>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 15, color: OG_THEME.text2 }}>
          <span>{ruleIds.length > 0 ? `Rules: ${ruleIds.join(', ')}` : 'Deterministic AST & OSV scan'}</span>
          <span>{validRun ? `Run ${validRun.id.slice(0, 8)}` : 'Expired or unavailable'}</span>
        </div>
      </div>
    ),
    size
  );
}
