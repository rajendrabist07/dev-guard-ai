import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DevGuard AI — OpenAPI 3.1 Workbench</title>
  <style>
    :root {
      --bg: #09090b;
      --surface: #111114;
      --surface-2: #18181c;
      --border: rgba(255, 255, 255, 0.08);
      --text: #fafafa;
      --muted: #a1a1aa;
      --brand: #818cf8;
      --brand-bg: #6366f1;
      --pass: #22c55e;
      --info: #38bdf8;
      --warn: #f59e0b;
    }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--text); font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; line-height: 1.5; }
    header { border-bottom: 1px solid var(--border); padding: 1.5rem 2rem; background: var(--surface); }
    .container { max-width: 1100px; margin: 0 auto; padding: 2rem 1.25rem; }
    h1 { margin: 0 0 0.5rem; font-size: 1.6rem; color: var(--text); }
    .meta { color: var(--muted); font-size: 0.875rem; display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; }
    .pill { display: inline-flex; align-items: center; min-height: 36px; padding: 0.25rem 0.75rem; border-radius: 6px; font-size: 0.8rem; font-weight: 600; border: 1px solid var(--border); background: var(--surface-2); color: var(--text); text-decoration: none; }
    .pill:hover { border-color: rgba(255,255,255,0.2); }
    .tag-group { margin-top: 2rem; }
    .tag-title { font-size: 1.1rem; font-weight: 700; border-bottom: 1px solid var(--border); padding-bottom: 0.5rem; margin-bottom: 1rem; color: #e4e4e7; }
    details.op { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; margin-bottom: 0.75rem; overflow: hidden; }
    summary.op-head { cursor: pointer; padding: 0.85rem 1rem; display: flex; align-items: center; gap: 0.75rem; list-style: none; min-height: 44px; }
    summary.op-head:hover { background: var(--surface-2); }
    .method { font-family: ui-monospace, monospace; font-size: 0.75rem; font-weight: 700; padding: 0.2rem 0.55rem; border-radius: 4px; min-width: 4.2rem; text-align: center; text-transform: uppercase; }
    .GET { background: rgba(34,197,94,0.14); color: var(--pass); border: 1px solid rgba(34,197,94,0.35); }
    .POST { background: rgba(56,189,248,0.14); color: var(--info); border: 1px solid rgba(56,189,248,0.35); }
    .path { font-family: ui-monospace, monospace; font-size: 0.875rem; font-weight: 600; color: var(--text); }
    .summary { color: var(--muted); font-size: 0.85rem; margin-left: auto; }
    .op-body { padding: 1rem 1.25rem; border-top: 1px solid var(--border); background: var(--bg); font-size: 0.875rem; }
    pre { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 0.75rem; overflow-x: auto; font-size: 0.78rem; color: #d4d4d8; font-family: ui-monospace, monospace; }
    .sec-badge { font-size: 0.75rem; color: var(--warn); font-family: ui-monospace, monospace; }
    .try-box { margin: 1rem 0; padding: 0.85rem; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); display: flex; flex-direction: column; gap: 0.65rem; }
    .try-input { width: 100%; background: var(--bg); color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 0.6rem; font-family: ui-monospace, monospace; font-size: 0.8rem; }
    .try-btn { align-self: flex-start; min-height: 40px; padding: 0.45rem 0.9rem; border-radius: 6px; border: none; background: var(--brand-bg); color: #fff; font-weight: 600; font-size: 0.8rem; cursor: pointer; }
    .try-btn:hover { background: #4f46e5; }
    .try-btn:disabled { opacity: 0.6; cursor: not-allowed; }
    :focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
    @media (max-width: 720px) { .summary { display: none; } }
  </style>
</head>
<body>
  <header>
    <div class="container" style="padding: 0;">
      <h1 id="api-title">DevGuard AI — OpenAPI 3.1.0 Workbench</h1>
      <div class="meta">
        <span id="api-version" class="pill">OpenAPI 3.1.0</span>
        <a class="pill" href="/api/docs.json" target="_blank" rel="noopener noreferrer">Raw /api/docs.json</a>
        <a class="pill" href="/">Back to Home</a>
      </div>
      <p id="api-desc" style="color: var(--muted); margin: 0.75rem 0 0; font-size: 0.9rem;">Live Try Request is enabled for same-origin public endpoints (/api/health, /api/try, /api/badge/eval-score).</p>
    </div>
  </header>
  <main class="container" id="app">Loading OpenAPI specification...</main>
  <script src="/docs-workbench.js" defer></script>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    },
  });
}
