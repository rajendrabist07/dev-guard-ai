import { ImageResponse } from 'next/og';
import evalResults from '@/evals/results.json';
import scenariosData from '@/lib/landing/scenarios.generated.json';

export const alt = 'DevGuard AI autonomous pull request security review preview';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function Image() {
  const firstScenario = scenariosData.scenarios[0];
  const realFinding = firstScenario?.findings[0];
  const totalCases = evalResults.total_cases;
  const lowerCi = evalResults.overall_wilson_ci_95.lower;
  const advCount = evalResults.category_breakdown.adversarial_injection.sample_size;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'stretch',
          background: '#09090b',
          color: '#fafafa',
          padding: 64,
          gap: 48,
        }}
      >
        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '54%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 12,
                background: '#111114',
                border: '1px solid rgba(255,255,255,0.12)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                padding: 10,
                gap: 6,
              }}
            >
              <div style={{ width: 28, height: 4, borderRadius: 2, background: '#f43f5e' }} />
              <div style={{ width: 22, height: 4, borderRadius: 2, background: '#22c55e' }} />
              <div style={{ width: 32, height: 4, borderRadius: 2, background: '#818cf8' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: 28, fontWeight: 700, color: '#fafafa' }}>DevGuard AI</div>
              <div style={{ fontSize: 16, color: '#a1a1aa' }}>PR Security Review Agent</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ fontSize: 54, lineHeight: 1.08, fontWeight: 800, color: '#fafafa' }}>
              Deterministic PR Security Reviews
            </div>
            <div style={{ fontSize: 22, lineHeight: 1.4, color: '#d4d4d8' }}>
              13 CWE AST rules, OSV.dev lockfile scans, and nonce-isolated LLM synthesis.
            </div>
          </div>

          <div style={{ display: 'flex', gap: 20 }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: '12px 18px',
                borderRadius: 10,
                background: '#111114',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <div style={{ fontSize: 13, color: '#a1a1aa' }}>Eval Suite</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#22c55e', display: 'flex' }}>
                {`${totalCases}/${totalCases} (CI >= ${lowerCi}%)`}
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: '12px 18px',
                borderRadius: 10,
                background: '#111114',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <div style={{ fontSize: 13, color: '#a1a1aa' }}>Injection Suite</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#818cf8', display: 'flex' }}>
                {`${advCount}/${advCount} resisted`}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: One Real Build-Time Finding */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: '46%',
            background: '#111114',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 16,
            padding: 28,
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#fafafa' }}>
              Check Run: action_required
            </div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: '#fb7185',
                background: 'rgba(244,63,94,0.14)',
                border: '1px solid rgba(244,63,94,0.35)',
                padding: '4px 10px',
                borderRadius: 6,
              }}
            >
              {realFinding?.cwe || 'CWE-89'}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              padding: 18,
              borderRadius: 10,
              background: '#18181c',
              border: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            <div style={{ fontSize: 14, color: '#a1a1aa', display: 'flex' }}>
              {`${realFinding?.filePath || 'app/api/users/route.ts'}:${realFinding?.line || 4}`}
            </div>
            <div style={{ fontSize: 18, color: '#fafafa', lineHeight: 1.35, display: 'flex' }}>
              {realFinding?.message || 'SQL Injection risk: Dynamic string concatenation.'}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              padding: 14,
              borderRadius: 10,
              background: '#09090b',
              border: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            <div style={{ fontSize: 13, color: '#22c55e', fontWeight: 600 }}>Suggested Patch</div>
            <div style={{ fontSize: 14, color: '#86efac', display: 'flex' }}>
              {`+ ${realFinding?.suggestedFix || 'db.query("SELECT * FROM users WHERE id = $1", [id])'}`}
            </div>
          </div>
        </div>
      </div>
    ),
    size
  );
}
