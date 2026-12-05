import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Try the security analyzer',
  description: 'Run a security analysis against source code in the DevGuard playground.',
  alternates: { canonical: '/try' },
  openGraph: { title: 'Try the security analyzer', description: 'Run a security analysis in the DevGuard playground.' },
  twitter: { title: 'Try the security analyzer', description: 'Run a security analysis in the DevGuard playground.' },
};

export default function TryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
