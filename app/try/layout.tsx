import type { Metadata } from 'next';

const TITLE = 'Try the Security Analyzer';
const DESCRIPTION =
  'Run deterministic TypeScript AST analysis, OSV.dev lockfile vulnerability scans, and verified patch generation in the interactive DevGuard workbench.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/try' },
  openGraph: {
    type: 'website',
    url: '/try',
    title: `${TITLE} | DevGuard`,
    description: DESCRIPTION,
    images: [{ url: '/try/opengraph-image', width: 1200, height: 630, alt: 'DevGuard security analyzer workbench' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${TITLE} | DevGuard`,
    description: DESCRIPTION,
    images: ['/try/opengraph-image'],
  },
};

export default function TryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
