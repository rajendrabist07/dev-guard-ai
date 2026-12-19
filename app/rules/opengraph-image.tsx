import { ImageResponse } from 'next/og';
import { OG_SIZE } from '@/lib/og/theme';
import { getOgFonts } from '@/lib/og/fonts';
import { OgCardTemplate } from '@/lib/og/OgCardTemplate';
import { getSiteUrl } from '@/lib/site';

export const runtime = 'nodejs';
export const alt = 'DevGuard deterministic CWE security rules';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function RulesOpengraphImage() {
  const host = getSiteUrl().host;
  const fonts = getOgFonts();

  return new ImageResponse(
    (
      <OgCardTemplate
        eyebrow="RULE CATALOG · /rules"
        title="Deterministic AST & CWE security rules"
        subtitle="CWE-89 SQLi, CWE-79 XSS, CWE-78 CMDi, CWE-918 SSRF, CWE-798 Secrets, CWE-1007 Trojan Source."
        badgeText="13 CWE CLASSES + OSV"
        badgeTone="pass"
        footerLeft="TypeScript Compiler API · Lockfile CVE audit"
        footerRight={host}
      />
    ),
    {
      ...size,
      fonts,
    }
  );
}
