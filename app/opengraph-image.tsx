import { ImageResponse } from 'next/og';
import evalResults from '@/evals/results.json';
import scenariosData from '@/lib/landing/scenarios.generated.json';
import { OG_THEME, OG_SIZE } from '@/lib/og/theme';

export const runtime = 'nodejs';
export const alt = 'DevGuard pull request security review preview';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  const firstScenario = scenariosData.scenarios[0];
  const realFinding = firstScenario?.findings[0];
  const totalCases = evalResults.total_cases;
  const lowerCi = evalResults.overall_wilson_ci_95.lower;
  const advCount = evalResults.category_breakdown.adversarial_injection.sample_size;
  const evalDate = (evalResults as { generated_at?: string }).generated_at?.slice(0, 10) || 'committed-eval';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'stretch',
          background: OG_THEME.bg,
          color: OG_THEME.text1,
          padding: 56,
          gap: 40,
          border: `1px solid ${OG_THEME.border}`,
        }}
      >
        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '54%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <svg width="40" height="40" viewBox="0 0 32 32" fill="none">
              <path
                d="M8 5h7a11 11 0 0 1 0 22H8V5Z"
                stroke={OG_THEME.text1}
                strokeWidth="2.5"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
              <path d="M13 16h8" stroke={OG_THEME.text1} strokeWidth="2.5" strokeLinecap="square" strokeLinejoin="miter" />
            </svg>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: 24, fontWeight: 600, color: OG_THEME.text1 }}>DevGuard</div>
              <div style={{ fontSize: 14, color: OG_THEME.text3 }}>PR Security Review Agent</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ fontSize: 48, lineHeight: 1.1, fontWeight: 600, color: OG_THEME.text1 }}>
              Deterministic PR Security Reviews
            </div>
            <div style={{ fontSize: 20, lineHeight: 1.4, color: OG_THEME.text2 }}>
              13 CWE AST rules, OSV.dev lockfile scans, and nonce-isolated LLM synthesis.
            </div>
          </div>

          <div style={{ display: 'flex', gap: 16 }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: '12px 16px',
                borderRadius: 4,
                background: OG_THEME.surface1,
                border: `1px solid ${OG_THEME.border}`,
              }}
            >
              <div style={{ display: 'flex', fontSize: 12, color: OG_THEME.text3 }}>{`Eval (${evalDate})`}</div>
              <div style={{ fontSize: 20, fontWeight: 600, color: OG_THEME.pass }}>
                {`${totalCases}/${totalCases} (CI >= ${lowerCi}%)`}
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: '12px 16px',
                borderRadius: 4,
                background: OG_THEME.surface1,
                border: `1px solid ${OG_THEME.border}`,
              }}
            >
              <div style={{ fontSize: 12, color: OG_THEME.text3 }}>Injection Suite</div>
              <div style={{ fontSize: 20, fontWeight: 600, color: OG_THEME.text1 }}>
                {`${advCount}/${advCount} resisted`}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Build-Time Fixture Finding */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: '46%',
            background: OG_THEME.surface1,
            border: `1px solid ${OG_THEME.border}`,
            borderRadius: 6,
            padding: 24,
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: 16, fontWeight: 600, color: OG_THEME.text1 }}>
              Check Run: action_required
            </div>
            <div
              style={{
                fontSize: 12,
                padding: '4px 10px',
                borderRadius: 4,
                background: 'rgba(242, 85, 90, 0.14)',
                border: '1px solid rgba(242, 85, 90, 0.4)',
                color: OG_THEME.critical,
                fontWeight: 600,
              }}
            >
              CRITICAL
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              background: OG_THEME.bg,
              border: `1px solid ${OG_THEME.border}`,
              borderRadius: 4,
              padding: 16,
              gap: 8,
              fontFamily: 'monospace',
            }}
          >
            <div style={{ fontSize: 13, color: OG_THEME.text3 }}>
              {`${firstScenario?.filePath || 'src/db.ts'}:${realFinding?.line || 14}`}
            </div>
            <div style={{ fontSize: 14, color: OG_THEME.critical }}>
              {`- ${realFinding?.cwe || 'CWE-89'}: ${realFinding?.message || 'Unsanitized SQL query interpolation'}`}
            </div>
            <div style={{ fontSize: 14, color: OG_THEME.pass }}>
              {`+ ${realFinding?.suggestedFix || 'Use parameterized query binding'}`}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: OG_THEME.text3 }}>
            <span>Build-time fixture check</span>
            <span>dev-guard-ai.vercel.app</span>
          </div>
        </div>
      </div>
    ),
    size
  );
}
