import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in with GitHub to manage repositories and review activity in DevGuard.',
  alternates: { canonical: '/login' },
  openGraph: { title: 'Sign in', description: 'Sign in to DevGuard with GitHub.' },
  twitter: { title: 'Sign in', description: 'Sign in to DevGuard with GitHub.' },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
