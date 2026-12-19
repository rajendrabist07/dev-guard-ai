import React from 'react';
import { OG_THEME } from './theme';

export interface OgCardTemplateProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  footerLeft: string;
  footerRight: string;
  badgeText?: string;
  badgeTone?: 'pass' | 'critical' | 'neutral';
}

function clampText(text: string, maxChars: number): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1).trimEnd()}…`;
}

/**
 * Publication-grade 1200x630 OpenGraph card template with 72px safe-zone padding,
 * inline geometric grid SVG, crisp D diff-gutter brand mark, and deterministic text clamping.
 */
export function OgCardTemplate({
  eyebrow,
  title,
  subtitle,
  footerLeft,
  footerRight,
  badgeText,
  badgeTone = 'neutral',
}: OgCardTemplateProps) {
  const badgeColors =
    badgeTone === 'critical'
      ? { bg: 'rgba(242, 85, 90, 0.14)', border: OG_THEME.critical, text: OG_THEME.critical }
      : badgeTone === 'pass'
      ? { bg: 'rgba(63, 182, 122, 0.14)', border: OG_THEME.pass, text: OG_THEME.pass }
      : { bg: OG_THEME.surface2, border: OG_THEME.borderStrong, text: OG_THEME.text2 };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        position: 'relative',
        background: OG_THEME.bg,
        color: OG_THEME.text1,
        padding: 72,
        fontFamily: 'Inter',
      }}
    >
      {/* Subtle geometric hairline grid (Satori-safe inline SVG) */}
      <svg
        width="1200"
        height="630"
        viewBox="0 0 1200 630"
        fill="none"
        style={{ position: 'absolute', top: 0, left: 0 }}
      >
        <defs>
          <pattern id="dg-grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" stroke={OG_THEME.border} strokeWidth="1" opacity="0.35" />
          </pattern>
        </defs>
        <rect width="1200" height="630" fill="url(#dg-grid)" />
      </svg>

      {/* Safe-zone framed content container (1056x486) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          background: OG_THEME.surface1,
          border: `1px solid ${OG_THEME.borderStrong}`,
          borderRadius: 8,
          padding: 48,
          position: 'relative',
        }}
      >
        {/* Header: Brand mark + optional status badge */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <svg width="40" height="40" viewBox="0 0 32 32" fill="none">
              <path
                d="M8 5h7a11 11 0 0 1 0 22H8V5Z"
                stroke={OG_THEME.text1}
                strokeWidth="2.5"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
              <path
                d="M13 16h8"
                stroke={OG_THEME.text1}
                strokeWidth="2.5"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
            </svg>
            <div style={{ display: 'flex', fontSize: 26, fontWeight: 600, color: OG_THEME.text1 }}>
              DevGuard
            </div>
          </div>

          {badgeText ? (
            <div
              style={{
                display: 'flex',
                padding: '8px 16px',
                borderRadius: 4,
                background: badgeColors.bg,
                border: `1px solid ${badgeColors.border}`,
                color: badgeColors.text,
                fontFamily: 'JetBrains Mono',
                fontSize: 16,
                fontWeight: 500,
              }}
            >
              {clampText(badgeText, 32)}
            </div>
          ) : null}
        </div>

        {/* Center Focal Message */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            style={{
              display: 'flex',
              fontFamily: 'JetBrains Mono',
              fontSize: 18,
              fontWeight: 500,
              color: OG_THEME.text3,
            }}
          >
            {clampText(eyebrow, 48)}
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 52,
              fontWeight: 600,
              lineHeight: 1.12,
              letterSpacing: '-0.03em',
              color: OG_THEME.text1,
            }}
          >
            {clampText(title, 72)}
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 24,
              fontWeight: 400,
              lineHeight: 1.35,
              color: OG_THEME.text2,
            }}
          >
            {clampText(subtitle, 130)}
          </div>
        </div>

        {/* Footer Metadata Strip */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: `1px solid ${OG_THEME.border}`,
            paddingTop: 20,
            fontFamily: 'JetBrains Mono',
            fontSize: 18,
            fontWeight: 500,
            color: OG_THEME.text2,
          }}
        >
          <span style={{ display: 'flex' }}>{clampText(footerLeft, 56)}</span>
          <span style={{ display: 'flex', color: OG_THEME.text3 }}>{clampText(footerRight, 36)}</span>
        </div>
      </div>
    </div>
  );
}
