import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/api/docs'],
      disallow: ['/api/', '/try/result/', '/dashboard', '/observability'],
    },
    sitemap: new URL('/sitemap.xml', siteUrl).toString(),
  };
}
