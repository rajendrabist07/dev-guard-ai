import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'Security disclosure',
  description: 'How to report a security vulnerability in DevGuard AI.',
  alternates: { canonical: '/security' },
  openGraph: { title: 'Security disclosure', description: 'How to report a security vulnerability in DevGuard AI.' },
  twitter: { title: 'Security disclosure', description: 'How to report a security vulnerability in DevGuard AI.' },
};

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-3xl px-4 py-12 outline-none sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Report a security issue</h1>
        <p className="mt-4 text-sm leading-6 text-zinc-300">
          Please report vulnerabilities privately through GitHub Security Advisories. Include the affected
          component, steps to reproduce, and any practical impact. Do not include live credentials or
          customer code in a public issue.
        </p>
        <a
          className="mt-6 inline-flex min-h-11 items-center rounded border border-white/20 px-4 text-sm font-medium text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          href="https://github.com/rajendrabist07/dev-guard-ai/security/advisories/new"
          rel="noreferrer"
          target="_blank"
        >
          Open a private security advisory
        </a>
        <p className="mt-8 text-sm text-zinc-400">
          See the <Link className="underline underline-offset-4" href="/privacy">privacy and data handling page</Link> for details about code processing.
        </p>
      </main>
    </div>
  );
}
