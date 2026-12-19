import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site';
import { CRAWLER_ALLOW_PATHS, NON_INDEXABLE_PREFIXES } from '@/lib/seo/routes';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  const allow = [...CRAWLER_ALLOW_PATHS];
  const disallow = [...NON_INDEXABLE_PREFIXES];

  return {
    rules: [
      {
        userAgent: '*',
        allow,
        disallow,
      },
      {
        userAgent: ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'PerplexityBot', 'Googlebot'],
        allow,
        disallow,
      },
    ],
    sitemap: new URL('/sitemap.xml', siteUrl).toString(),
    host: siteUrl.toString(),
  };
}
