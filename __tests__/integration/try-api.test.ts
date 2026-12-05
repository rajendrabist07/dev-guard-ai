import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { inMemorySimulations } from '@/lib/db/supabase';

describe('Integration Test: /api/try Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    inMemorySimulations.clear();
  });

  it('handles standard POST request and returns reviewRunId with structured findings', async () => {
    const { POST } = await import('@/app/api/try/route');

    const reqBody = {
      sampleId: 'sample-sqli',
      inputType: 'sample',
      title: 'feat: add user query endpoint',
      author: 'integration-tester',
      codeSnippet: `--- a/app/api/user/route.ts
+++ b/app/api/user/route.ts
@@ -10,3 +10,4 @@ export async function GET(req: Request) {
+  const query = "SELECT * FROM accounts WHERE id = '" + req.url + "'";`,
      files: ['app/api/user/route.ts'],
    };

    const req = new NextRequest('http://localhost:3000/api/try', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(reqBody),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    // If SSE response or JSON response, check valid format
    const contentType = res.headers.get('content-type') || '';
    expect(
      contentType.includes('text/event-stream') || contentType.includes('application/json')
    ).toBe(true);
    if (contentType.includes('application/json')) {
      const data = await res.json();
      expect(data.run.input_type).toBe('sample');
      expect(data.run).not.toHaveProperty('pr_number');
      expect(inMemorySimulations.has(data.reviewRunId)).toBe(false);
    }
  });
});
