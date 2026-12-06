import { ImageResponse } from 'next/og';
import { OG_THEME, OG_SIZE } from '@/lib/og/theme';

export const runtime = 'nodejs';
export const alt = 'DevGuard security analyzer workbench';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function TryOpengraphImage() {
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
          padding: 64,
          border: `1px solid ${OG_THEME.border}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <svg width="40" height="40" viewBox="0 0 32 32" fill="none">
              <path d="M8 5h7a11 11 0 0 1 0 22H8V5Z" stroke={OG_THEME.text1} strokeWidth="2.5" strokeLinecap="square" strokeLinejoin="miter" />
              <path d="M13 16h8" stroke={OG_THEME.text1} strokeWidth="2.5" strokeLinecap="square" strokeLinejoin="miter" />
            </svg>
            <span style={{ fontSize: 26, fontWeight: 600 }}>DevGuard Workbench</span>
          </div>
          <div
            style={{
              padding: '6px 12px',
              borderRadius: 4,
              background: OG_THEME.surface2,
              border: `1px solid ${OG_THEME.border}`,
              fontSize: 14,
              color: OG_THEME.text2,
            }}
          >
            /try
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 52, fontWeight: 600, lineHeight: 1.1 }}>
            Test source diffs against the analyzer
          </div>
          <div style={{ fontSize: 22, color: OG_THEME.text2 }}>
            Runs AST static analysis, OSV.dev CVE matching, and verified patch generation in real time.
          </div>
        </div>

        <div style={{ display: 'flex', gap: 16, fontSize: 15, color: OG_THEME.text3 }}>
          <span>No GitHub App install required</span>
          <span>•</span>
          <span>Shareable deterministic reports</span>
        </div>
      </div>
    ),
    size
  );
}
