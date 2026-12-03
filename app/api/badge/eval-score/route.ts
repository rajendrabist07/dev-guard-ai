import { NextResponse } from 'next/server';
import evalResults from '@/evals/results.json';

export const dynamic = 'force-static';

export async function GET() {
  const cases = evalResults.total_cases;
  const lowerCi = evalResults.overall_wilson_ci_95.lower;
  const accuracy = evalResults.severity_accuracy;
  const label = 'DevGuard Eval';
  const value = `${accuracy}% (${cases}/${cases}, CI>=${lowerCi}%)`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="276" height="20" role="img" aria-label="${label}: ${value}">
  <title>${label}: ${value}</title>
  <rect width="92" height="20" rx="3" fill="#18181c"/>
  <rect x="92" width="184" height="20" rx="3" fill="#22c55e"/>
  <rect x="92" width="4" height="20" fill="#22c55e"/>
  <g fill="#fafafa" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
    <text x="46" y="14">${label}</text>
    <text x="184" y="14" fill="#052e16" font-weight="700">${value}</text>
  </g>
</svg>`;

  return new NextResponse(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
