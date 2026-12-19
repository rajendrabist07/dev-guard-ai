export interface IndexableRouteDef {
  path: string;
  file: string;
  changeFrequency: 'weekly' | 'monthly' | 'yearly';
  priority: number;
}

/**
 * Single immutable source of truth for public indexable routes and private/non-indexable prefixes.
 * Both app/sitemap.ts and app/robots.ts derive from this manifest to prevent configuration drift.
 */
export const PUBLIC_INDEXABLE_ROUTES: readonly IndexableRouteDef[] = [
  { path: '/', file: 'app/page.tsx', changeFrequency: 'weekly', priority: 1 },
  { path: '/try', file: 'app/try/page.tsx', changeFrequency: 'weekly', priority: 0.9 },
  { path: '/rules', file: 'app/rules/page.tsx', changeFrequency: 'weekly', priority: 0.85 },
  { path: '/api/docs', file: 'app/api/docs/route.ts', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/privacy', file: 'app/privacy/page.tsx', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/security', file: 'app/security/page.tsx', changeFrequency: 'yearly', priority: 0.4 },
  { path: '/login', file: 'app/login/page.tsx', changeFrequency: 'monthly', priority: 0.5 },
] as const;

export const NON_INDEXABLE_PREFIXES: readonly string[] = [
  '/api/',
  '/try/result/',
  '/dashboard',
  '/observability',
  '/design',
] as const;

export const CRAWLER_ALLOW_PATHS: readonly string[] = [
  ...PUBLIC_INDEXABLE_ROUTES.map((r) => r.path),
  '/llms.txt',
  '/llms-full.txt',
];
