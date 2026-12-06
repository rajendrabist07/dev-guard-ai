/**
 * Outbound SSRF-guarded fetch helper.
 * Enforces HTTPS-only, host allow-list, redirect blocking, and bounded timeout.
 */

const EXACT_ALLOWED_HOSTS = new Set([
  'api.github.com',
  'api.osv.dev',
  'api.groq.com',
  'generativelanguage.googleapis.com',
  'qstash.upstash.io',
]);

const SUFFIX_ALLOWED_HOSTS = ['.supabase.co', '.upstash.io'];

export class UnsafeFetchUrlError extends Error {
  readonly url: string;
  constructor(url: string, reason: string) {
    super(`Blocked outbound fetch to ${url}: ${reason}`);
    this.name = 'UnsafeFetchUrlError';
    this.url = url;
  }
}

export function isAllowedOutboundHost(hostname: string): boolean {
  const normalized = hostname.toLowerCase().trim();
  if (!normalized) return false;
  if (EXACT_ALLOWED_HOSTS.has(normalized)) return true;
  return SUFFIX_ALLOWED_HOSTS.some(
    (suffix) => normalized.endsWith(suffix) && normalized.length > suffix.length
  );
}

export function assertSafeOutboundUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new UnsafeFetchUrlError(rawUrl, 'invalid URL');
  }

  if (parsed.protocol !== 'https:') {
    throw new UnsafeFetchUrlError(rawUrl, `protocol ${parsed.protocol} is not allowed; HTTPS required`);
  }

  if (parsed.username || parsed.password) {
    throw new UnsafeFetchUrlError(rawUrl, 'URL credentials are not allowed');
  }

  if (!isAllowedOutboundHost(parsed.hostname)) {
    throw new UnsafeFetchUrlError(rawUrl, `host ${parsed.hostname} is not in outbound allow-list`);
  }

  return parsed;
}

export interface SafeFetchOptions extends RequestInit {
  timeoutMs?: number;
}

export async function safeFetch(rawUrl: string, options: SafeFetchOptions = {}): Promise<Response> {
  const parsed = assertSafeOutboundUrl(rawUrl);
  const { timeoutMs = 10_000, signal, ...init } = options;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      controller.abort();
    } else {
      signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  try {
    return await fetch(parsed.toString(), {
      ...init,
      redirect: 'error',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
