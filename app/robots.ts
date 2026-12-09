import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site';

const DISALLOW_PATHS = ['/api/', '/try/result/', '/dashboard', '/observability', '/design'];
const ALLOW_PATHS = ['/', '/rules', '/try', '/api/docs', '/privacy', '/security', '/llms.txt', '/llms-full.txt'];

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: ALLOW_PATHS,
        disallow: DISALLOW_PATHS,
      },
      {
        userAgent: ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'PerplexityBot', 'Googlebot'],
        allow: ALLOW_PATHS,
        disallow: DISALLOW_PATHS,
      },
    ],
    sitemap: new URL('/sitemap.xml', siteUrl).toString(),
    host: siteUrl.toString(),
  };
}
