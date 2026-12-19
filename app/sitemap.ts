import type { MetadataRoute } from 'next';
import fs from 'fs';
import path from 'path';
import { getSiteUrl } from '@/lib/site';
import { PUBLIC_INDEXABLE_ROUTES } from '@/lib/seo/routes';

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
  return PUBLIC_INDEXABLE_ROUTES.map((route) => ({
    url: new URL(route.path, siteUrl).toString(),
    lastModified: getRouteLastModified(route.file),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
