import { ImageResponse } from 'next/og';

export const alt = 'DevGuard source code security review';
export const size = { width: 1200, height: 600 };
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
          background: '#0A0A0B',
          color: '#EDEDEF',
          padding: 72,
          fontFamily: 'Arial, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{ width: 48, height: 48, border: '2px solid #EDEDEF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28 }}>
            D
          </div>
          <span style={{ fontSize: 32, fontWeight: 600 }}>DevGuard</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ fontSize: 58, fontWeight: 600, lineHeight: 1.08 }}>Security reviews for pull requests</div>
          <div style={{ fontSize: 26, color: '#A8A8B0' }}>Static analysis and dependency checks with reviewable findings.</div>
        </div>
      </div>
    ),
    size,
  );
}
