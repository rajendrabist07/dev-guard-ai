import type { MetadataRoute } from 'next';
import fs from 'fs';
import path from 'path';
import { getSiteUrl } from '@/lib/site';

function getRouteLastModified(relativeFile: string): Date {
  try {
    const stat = fs.statSync(path.join(process.cwd(), relativeFile));
    return stat.mtime;
  } catch {
    return new Date('2026-01-01T00:00:00.000Z');
  }
}

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  return [
    {
      url: siteUrl.toString(),
      lastModified: getRouteLastModified('app/page.tsx'),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: new URL('/try', siteUrl).toString(),
      lastModified: getRouteLastModified('app/try/page.tsx'),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: new URL('/rules', siteUrl).toString(),
      lastModified: getRouteLastModified('app/rules/page.tsx'),
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: new URL('/api/docs', siteUrl).toString(),
      lastModified: getRouteLastModified('app/api/docs/route.ts'),
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: new URL('/privacy', siteUrl).toString(),
      lastModified: getRouteLastModified('app/privacy/page.tsx'),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: new URL('/security', siteUrl).toString(),
      lastModified: getRouteLastModified('app/security/page.tsx'),
      changeFrequency: 'yearly',
      priority: 0.4,
    },
    {
      url: new URL('/login', siteUrl).toString(),
      lastModified: getRouteLastModified('app/login/page.tsx'),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ];
}
