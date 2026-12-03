import type { MetadataRoute } from 'next';

const siteUrl = 'https://dev-guard-ai.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/api/docs'],
      disallow: ['/api/', '/try/result/', '/dashboard', '/observability'],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
