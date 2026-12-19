import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import { Button } from '@/components/ui/Button';

const TITLE = 'Security Disclosure';
const DESCRIPTION =
  'Report security vulnerabilities in DevGuard privately through GitHub Security Advisories with affected component details and safe reproduction steps.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/security' },
  openGraph: {
    type: 'website',
    url: '/security',
    title: `${TITLE} | DevGuard`,
    description: DESCRIPTION,
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'DevGuard security disclosure policy' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${TITLE} | DevGuard`,
    description: DESCRIPTION,
    images: ['/opengraph-image'],
  },
};

export default function SecurityPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text-1)] text-[16px]">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-3xl px-4 py-12 outline-none sm:px-6 space-y-6">
        <h1 className="text-[28px] sm:text-[32px] font-semibold">Report a security issue</h1>
        <p className="text-[16px] leading-relaxed text-[var(--text-2)] prose-measure">
          Please report vulnerabilities privately through GitHub Security Advisories. Include the affected
          component, steps to reproduce, and any practical impact. Do not include live credentials or
          customer code in a public issue.
        </p>
        <div>
          <a
            href="https://github.com/rajendrabist07/dev-guard-ai/security/advisories/new"
            rel="noreferrer"
            target="_blank"
          >
            <Button variant="primary">Open a private security advisory</Button>
          </a>
        </div>
        <p className="text-[14px] text-[var(--text-2)]">
          See the <Link className="text-[var(--text-1)] underline underline-offset-4" href="/privacy">privacy and data handling page</Link> for details about code processing.
        </p>
      </main>
    </div>
  );
}
