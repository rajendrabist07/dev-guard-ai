import type { Metadata } from 'next';

const TITLE = 'Sign in';
const DESCRIPTION =
  'Sign in with your GitHub account to connect repositories, monitor pull request security runs, and inspect deterministic audit findings in DevGuard.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/login' },
  openGraph: {
    type: 'website',
    url: '/login',
    title: `${TITLE} | DevGuard`,
    description: DESCRIPTION,
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'DevGuard pull request security review preview' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${TITLE} | DevGuard`,
    description: DESCRIPTION,
    images: ['/opengraph-image'],
  },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
