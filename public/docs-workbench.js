(async function () {
  const ALLOWED_TRY_ENDPOINTS = new Map([
    ['GET /api/health', { method: 'GET', path: '/api/health' }],
    ['POST /api/try', { method: 'POST', path: '/api/try' }],
    ['GET /api/badge/eval-score', { method: 'GET', path: '/api/badge/eval-score' }],
  ]);

  const root = document.getElementById('app');
  if (!root) return;

  try {
    const res = await fetch('/api/docs.json', { credentials: 'same-origin' });
    const spec = await res.json();
    const titleEl = document.getElementById('api-title');
    const verEl = document.getElementById('api-version');
    const descEl = document.getElementById('api-desc');
    if (titleEl) titleEl.textContent = spec.info.title;
    if (verEl) verEl.textContent = 'OpenAPI ' + spec.openapi + ' • v' + spec.info.version;
    if (descEl) descEl.textContent = spec.info.description || '';

    const groups = new Map();
    for (const [path, methods] of Object.entries(spec.paths || {})) {
      for (const [method, op] of Object.entries(methods)) {
        const tag = (op.tags && op.tags[0]) || 'General';
        if (!groups.has(tag)) groups.set(tag, []);
        groups.get(tag).push({ path, method: method.toUpperCase(), op });
      }
    }

    root.textContent = '';
    for (const [tag, items] of groups.entries()) {
      const sec = document.createElement('section');
      sec.className = 'tag-group';
      const h2 = document.createElement('h2');
      h2.className = 'tag-title';
      h2.textContent = tag;
      sec.appendChild(h2);

      for (const { path, method, op } of items) {
        const det = document.createElement('details');
        det.className = 'op';
        const sum = document.createElement('summary');
        sum.className = 'op-head';

        const mSpan = document.createElement('span');
        mSpan.className = 'method ' + method;
        mSpan.textContent = method;
        const pSpan = document.createElement('span');
        pSpan.className = 'path';
        pSpan.textContent = path;
        const sSpan = document.createElement('span');
        sSpan.className = 'summary';
        sSpan.textContent = op.summary || '';
        sum.appendChild(mSpan);
        sum.appendChild(pSpan);
        sum.appendChild(sSpan);
        det.appendChild(sum);

        const body = document.createElement('div');
        body.className = 'op-body';

        const descP = document.createElement('p');
        descP.style.marginTop = '0';
        descP.textContent = op.description || '';
        body.appendChild(descP);

        const secNames = (op.security && op.security.length > 0)
          ? op.security.map((s) => Object.keys(s).join(', ')).join(' | ')
          : 'Public (no auth required)';
        const secP = document.createElement('p');
        secP.className = 'sec-badge';
        secP.textContent = 'Auth: ' + secNames;
        body.appendChild(secP);

        const key = method + ' ' + path;
        if (ALLOWED_TRY_ENDPOINTS.has(key)) {
          const tryBox = document.createElement('div');
          tryBox.className = 'try-box';
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'try-btn';
          btn.textContent = 'Try Request (' + key + ')';

          const outPre = document.createElement('pre');
          outPre.className = 'try-output';
          outPre.tabIndex = 0;
          outPre.hidden = true;

          let textarea = null;
          if (method === 'POST') {
            textarea = document.createElement('textarea');
            textarea.className = 'try-input';
            textarea.rows = 5;
            textarea.setAttribute('aria-label', 'JSON request body for ' + path);
            textarea.value = JSON.stringify({
              prTitle: 'fix: query builder',
              prAuthor: 'docs-tester',
              diff: "--- a/app/api/users/route.ts\n+++ b/app/api/users/route.ts\n@@ -1,1 +1,2 @@\n+const q = \"SELECT * FROM users WHERE id = '\" + id + \"'\";"
            }, null, 2);
            tryBox.appendChild(textarea);
          }

          btn.addEventListener('click', async () => {
            btn.disabled = true;
            btn.textContent = 'Running...';
            outPre.hidden = false;
            outPre.textContent = 'Sending same-origin request...';
            try {
              const target = ALLOWED_TRY_ENDPOINTS.get(key);
              const fetchOpts = {
                method: target.method,
                credentials: 'same-origin',
                headers: target.method === 'POST' ? { 'Content-Type': 'application/json' } : {},
                body: target.method === 'POST' && textarea ? textarea.value : undefined,
              };
              const resp = await fetch(target.path, fetchOpts);
              const text = await resp.text();
              outPre.textContent = 'HTTP ' + resp.status + ' ' + resp.statusText + '\n\n' + text.slice(0, 4000);
            } catch (err) {
              outPre.textContent = 'Request failed: ' + (err && err.message ? err.message : String(err));
            } finally {
              btn.disabled = false;
              btn.textContent = 'Try Request (' + key + ')';
            }
          });

          tryBox.appendChild(btn);
          tryBox.appendChild(outPre);
          body.appendChild(tryBox);
        }

        const respLabel = document.createElement('strong');
        respLabel.textContent = 'Responses';
        body.appendChild(respLabel);
        const respPre = document.createElement('pre');
        respPre.tabIndex = 0;
        respPre.textContent = JSON.stringify(op.responses, null, 2);
        body.appendChild(respPre);

        det.appendChild(body);
        sec.appendChild(det);
      }
      root.appendChild(sec);
    }
  } catch (err) {
    root.textContent = 'Failed to load /api/docs.json: ' + (err && err.message ? err.message : String(err));
  }
})();
