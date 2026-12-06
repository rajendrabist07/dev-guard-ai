import { ImageResponse } from 'next/og';
import { OG_THEME, OG_SIZE } from '@/lib/og/theme';

export const runtime = 'nodejs';
export const alt = 'DevGuard pull request security reviews';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function TwitterImage() {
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <svg width="44" height="44" viewBox="0 0 32 32" fill="none">
            <path
              d="M8 5h7a11 11 0 0 1 0 22H8V5Z"
              stroke={OG_THEME.text1}
              strokeWidth="2.5"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
            <path d="M13 16h8" stroke={OG_THEME.text1} strokeWidth="2.5" strokeLinecap="square" strokeLinejoin="miter" />
          </svg>
          <span style={{ fontSize: 28, fontWeight: 600 }}>DevGuard</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 54, fontWeight: 600, lineHeight: 1.08 }}>
            Security reviews for pull requests
          </div>
          <div style={{ fontSize: 24, color: OG_THEME.text2 }}>
            Deterministic AST rules across 13 CWE classes, OSV.dev lockfile scans, and CI test invariants.
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, color: OG_THEME.text3 }}>
          <span>Zero-trust LLM synthesis</span>
          <span>dev-guard-ai.vercel.app</span>
        </div>
      </div>
    ),
    size
  );
}
