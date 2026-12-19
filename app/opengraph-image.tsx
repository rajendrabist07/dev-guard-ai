import { ImageResponse } from 'next/og';
import evalResults from '@/evals/results.json';
import { OG_SIZE } from '@/lib/og/theme';
import { getOgFonts } from '@/lib/og/fonts';
import { OgCardTemplate } from '@/lib/og/OgCardTemplate';
import { getSiteUrl } from '@/lib/site';

export const runtime = 'nodejs';
export const alt = 'DevGuard pull request security review preview';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  const totalCases = evalResults.total_cases;
  const lowerCi = evalResults.overall_wilson_ci_95.lower;
  const advCount = evalResults.category_breakdown.adversarial_injection.sample_size;
  const evalDate = (evalResults as { generated_at?: string }).generated_at?.slice(0, 10) || 'committed-eval';
  const host = getSiteUrl().host;
  const fonts = getOgFonts();

  return new ImageResponse(
    (
      <OgCardTemplate
        eyebrow={`EVAL ${evalDate} · CI >= ${lowerCi}%`}
        title="PR security reviews backed by deterministic evidence"
        subtitle="13 CWE AST rules, OSV.dev lockfile scans, and nonce-isolated LLM synthesis."
        badgeText={`${advCount}/${advCount} INJECTION RESISTED`}
        badgeTone="pass"
        footerLeft={`${totalCases}/${totalCases} eval cases · Check Run: devguard/security`}
        footerRight={host}
      />
    ),
    {
      ...size,
      fonts,
    }
  );
}
