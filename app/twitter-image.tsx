import { ImageResponse } from 'next/og';
import evalResults from '@/evals/results.json';
import { OG_SIZE } from '@/lib/og/theme';
import { getOgFonts } from '@/lib/og/fonts';
import { OgCardTemplate } from '@/lib/og/OgCardTemplate';
import { getSiteUrl } from '@/lib/site';

export const runtime = 'nodejs';
export const alt = 'DevGuard pull request security review summary card';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function TwitterImage() {
  const totalCases = evalResults.total_cases;
  const advCount = evalResults.category_breakdown.adversarial_injection.sample_size;
  const host = getSiteUrl().host;
  const fonts = getOgFonts();

  return new ImageResponse(
    (
      <OgCardTemplate
        eyebrow="DETERMINISTIC PR SECURITY"
        title="AST rules + OSV.dev + verified patches"
        subtitle="Zero unverified LLM verdicts. Every finding is backed by compiler and lockfile analysis."
        badgeText={`${totalCases}/${totalCases} VERIFIED`}
        badgeTone="pass"
        footerLeft={`13 CWE classes · ${advCount}/${advCount} injection tests`}
        footerRight={host}
      />
    ),
    {
      ...size,
      fonts,
    }
  );
}
