import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';

export const metadata: Metadata = {
  title: 'Privacy & Data Flow',
  description:
    'How DevGuard processes pull request diffs, redacts secrets before external LLM synthesis, isolates untrusted code with nonces, and enforces retention.',
  alternates: {
    canonical: '/privacy',
  },
  openGraph: {
    type: 'website',
    title: 'Privacy & Data Flow | DevGuard',
    description:
      'How DevGuard processes pull request diffs, redacts secrets before external LLM synthesis, and enforces retention windows.',
    url: '/privacy',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'DevGuard privacy and data flow' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Privacy & Data Flow | DevGuard',
    description:
      'How DevGuard processes pull request diffs, redacts secrets before external LLM synthesis, and enforces retention windows.',
    images: ['/opengraph-image'],
  },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text-1)] text-[16px]">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 space-y-10 outline-none">
        <header className="space-y-3 border-b border-[var(--border)] pb-6">
          <p className="text-[12px] font-mono text-[var(--text-3)]">Privacy and Data Flow</p>
          <h1 className="text-[28px] sm:text-[32px] font-semibold">
            How DevGuard handles your code
          </h1>
          <p className="text-[16px] text-[var(--text-2)] prose-measure leading-relaxed">
            DevGuard separates deterministic security scanning from optional LLM explanation synthesis.
          </p>
        </header>

        <section className="space-y-4">
          <h2 className="text-[20px] font-semibold">1. What runs locally vs. external LLMs</h2>
          <ul className="space-y-2.5 text-[14px] text-[var(--text-2)] list-disc pl-5 leading-relaxed prose-measure">
            <li>
              <strong className="text-[var(--text-1)]">Deterministic analysis runs in-app:</strong> AST static rules (13 CWE classes) and lockfile dependency parsing run directly inside the DevGuard worker. Dependency vulnerability lookups query <code className="font-mono text-[12px] text-[var(--text-1)]">api.osv.dev</code> using package names and versions only (no source code).
            </li>
            <li>
              <strong className="text-[var(--text-1)]">Redacted diff synthesis (Groq / Gemini):</strong> When LLM explanation synthesis is enabled, DevGuard sends only the changed PR diff (capped at 12,000 characters), deterministic finding metadata, and PR title to Groq (<code className="font-mono text-[12px] text-[var(--text-1)]">openai/gpt-oss-120b</code>) with Google Gemini as fallback.
            </li>
            <li>
              <strong className="text-[var(--text-1)]">Mandatory secret redaction:</strong> Before any prompt leaves the worker, <code className="font-mono text-[12px] text-[var(--text-1)]">redactSecrets()</code> replaces PEM private keys, AWS keys, GitHub tokens, Groq/Gemini/Stripe/Slack keys, JWTs, connection string passwords, and credential assignments with <code className="font-mono text-[12px] text-[var(--text-1)]">[REDACTED_SECRET]</code>.
            </li>
            <li>
              <strong className="text-[var(--text-1)]">Zero training &amp; opt-out:</strong> You can disable external LLM calls completely for a repository by setting <code className="font-mono text-[12px] text-[var(--text-1)]">llm_enabled: false</code> in <code className="font-mono text-[12px] text-[var(--text-1)]">.devguard.yml</code> on your base branch, or when your daily per-installation LLM budget is reached.
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-[20px] font-semibold">2. Data retention windows</h2>
          <Table aria-label="Data retention windows">
            <TableHeader>
              <TableRow>
                <TableHead>Record Type</TableHead>
                <TableHead>Retention</TableHead>
                <TableHead>Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-mono text-[12px]">try_runs</TableCell>
                <TableCell className="font-mono">30 days</TableCell>
                <TableCell className="text-[var(--text-2)]">Public playground runs purged automatically by retention cron.</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-mono text-[12px]">system_logs</TableCell>
                <TableCell className="font-mono">14 days</TableCell>
                <TableCell className="text-[var(--text-2)]">Structured logs with automatic secret scrubbing.</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-mono text-[12px]">webhook_deliveries</TableCell>
                <TableCell className="font-mono">7 days</TableCell>
                <TableCell className="text-[var(--text-2)]">Delivery IDs stored strictly for replay deduplication.</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </section>

        <section className="pt-4 border-t border-[var(--border)] flex flex-wrap gap-4 text-[14px]">
          <Link href="/" className="min-h-[44px] inline-flex items-center text-[var(--text-1)] underline underline-offset-4 font-medium">
            Back to Home
          </Link>
          <Link href="/try" className="min-h-[44px] inline-flex items-center text-[var(--text-2)] hover:text-[var(--text-1)] font-medium">
            Open /try Workbench
          </Link>
        </section>
      </main>
    </div>
  );
}
