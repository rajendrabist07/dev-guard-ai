const DEFAULT_SITE_URL = 'https://dev-guard-ai.vercel.app';

/** A single canonical URL prevents metadata, sitemap, and OAuth links drifting apart. */
export function getSiteUrl(): URL {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('NEXT_PUBLIC_SITE_URL must be an absolute HTTPS URL.');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('NEXT_PUBLIC_SITE_URL must be an absolute HTTPS origin without credentials, query, or fragment.');
  }
  return new URL(url.origin);
}
