import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  assertSafeOutboundUrl,
  isAllowedOutboundHost,
  safeFetch,
  UnsafeFetchUrlError,
} from '@/lib/net/safeFetch';

describe('safeFetch SSRF & outbound allow-list guard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('allows exact and suffix-matched HTTPS hosts', () => {
    expect(isAllowedOutboundHost('api.github.com')).toBe(true);
    expect(isAllowedOutboundHost('api.osv.dev')).toBe(true);
    expect(isAllowedOutboundHost('api.groq.com')).toBe(true);
    expect(isAllowedOutboundHost('generativelanguage.googleapis.com')).toBe(true);
    expect(isAllowedOutboundHost('xyz.supabase.co')).toBe(true);
    expect(isAllowedOutboundHost('redis.upstash.io')).toBe(true);
    expect(assertSafeOutboundUrl('https://api.github.com/repos/a/b').hostname).toBe('api.github.com');
  });

  it('blocks non-HTTPS, credentials, invalid URLs, and arbitrary/private hosts', () => {
    expect(() => assertSafeOutboundUrl('not-a-url')).toThrow(UnsafeFetchUrlError);
    expect(() => assertSafeOutboundUrl('http://api.github.com/repos')).toThrow(UnsafeFetchUrlError);
    expect(() => assertSafeOutboundUrl('https://user:pass@api.github.com/repos')).toThrow(UnsafeFetchUrlError);
    expect(() => assertSafeOutboundUrl('https://169.254.169.254/latest/meta-data')).toThrow(UnsafeFetchUrlError);
    expect(() => assertSafeOutboundUrl('https://localhost:3000/api/health')).toThrow(UnsafeFetchUrlError);
    expect(() => assertSafeOutboundUrl('https://evil.example.com/exfil')).toThrow(UnsafeFetchUrlError);
    expect(isAllowedOutboundHost('.supabase.co')).toBe(false);
    expect(isAllowedOutboundHost('')).toBe(false);
  });

  it('invokes fetch with redirect: error and AbortSignal for allowed URLs', async () => {
    const mockFetch = vi.fn().mockResolvedValue(new Response('ok', { status: 200 }));
    vi.stubGlobal('fetch', mockFetch);

    const res = await safeFetch('https://api.osv.dev/v1/query', { method: 'POST', timeoutMs: 2500 });
    expect(res.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [, init] = mockFetch.mock.calls[0];
    expect(init.redirect).toBe('error');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('propagates caller abort signal', async () => {
    const controller = new AbortController();
    controller.abort();
    const mockFetch = vi.fn().mockRejectedValue(new Error('Aborted'));
    vi.stubGlobal('fetch', mockFetch);

    await expect(
      safeFetch('https://api.github.com/zen', { signal: controller.signal })
    ).rejects.toThrow();
  });
});
