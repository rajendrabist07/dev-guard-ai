import { afterEach, describe, expect, it } from 'vitest';
import { getSiteUrl } from '@/lib/site';

describe('canonical site URL', () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;

  afterEach(() => {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previous;
  });

  it('uses the configured HTTPS origin and drops paths', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://example.test/subpath';
    expect(getSiteUrl().toString()).toBe('https://example.test/');
  });

  it('rejects non-HTTPS URLs and credentials', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'http://example.test';
    expect(() => getSiteUrl()).toThrow('absolute HTTPS origin');
    process.env.NEXT_PUBLIC_SITE_URL = 'https://user:pass@example.test';
    expect(() => getSiteUrl()).toThrow('absolute HTTPS origin');
  });
});
