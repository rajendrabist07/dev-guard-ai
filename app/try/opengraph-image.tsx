import { ImageResponse } from 'next/og';
import { OG_SIZE } from '@/lib/og/theme';
import { getOgFonts } from '@/lib/og/fonts';
import { OgCardTemplate } from '@/lib/og/OgCardTemplate';
import { getSiteUrl } from '@/lib/site';

export const runtime = 'nodejs';
export const alt = 'DevGuard security analyzer workbench';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function TryOpengraphImage() {
  const host = getSiteUrl().host;
  const fonts = getOgFonts();

  return new ImageResponse(
    (
      <OgCardTemplate
        eyebrow="INTERACTIVE WORKBENCH · /try"
        title="Test source diffs against the analyzer"
        subtitle="Runs AST static analysis, OSV.dev CVE matching, and verified patch generation in real time."
        badgeText="NO INSTALL REQUIRED"
        badgeTone="neutral"
        footerLeft="SSE streaming trace · Shareable reports"
        footerRight={host}
      />
    ),
    {
      ...size,
      fonts,
    }
  );
}
