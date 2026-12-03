import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'Privacy & Data Flow — DevGuard AI',
  description:
    'How DevGuard AI processes pull request diffs, redacts secrets before external LLM synthesis, isolates untrusted code with cryptographic nonces, and enforces data retention windows.',
  alternates: {
    canonical: '/privacy',
  },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#09090b] text-zinc-100">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 space-y-10 outline-none">
        <header className="space-y-3 border-b border-white/[0.08] pb-6">
          <p className="text-xs font-mono text-indigo-400">Privacy &amp; Data Flow</p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            How DevGuard AI Handles Your Code
          </h1>
          <p className="text-base text-zinc-300 leading-relaxed">
            DevGuard AI separates deterministic security scanning from optional LLM explanation synthesis.
          </p>
        </header>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">1. What Runs Locally vs. What Goes to External LLMs</h2>
          <ul className="space-y-2.5 text-sm text-zinc-300 list-disc pl-5 leading-relaxed">
            <li>
              <strong>Deterministic analysis runs in-app:</strong> AST static rules (13 CWE classes) and lockfile dependency parsing run directly inside the DevGuard worker. Dependency vulnerability lookups query <code className="font-mono text-zinc-200">api.osv.dev</code> using package names and versions only (no source code).
            </li>
            <li>
              <strong>Redacted diff synthesis (Groq / Gemini):</strong> When LLM explanation synthesis is enabled, DevGuard sends only the changed PR diff (capped at 12,000 characters), deterministic finding metadata, and PR title to Groq (<code className="font-mono text-zinc-200">llama-3.3-70b-versatile</code>) with Google Gemini (<code className="font-mono text-zinc-200">gemini-2.0-flash</code>) as fallback.
            </li>
            <li>
              <strong>Mandatory secret redaction:</strong> Before any prompt leaves the worker, <code className="font-mono text-zinc-200">redactSecrets()</code> replaces PEM private keys, AWS keys, GitHub tokens, Groq/Gemini/Stripe/Slack keys, JWTs, connection string passwords, and credential assignments with <code className="font-mono text-zinc-200">[REDACTED_SECRET]</code>.
            </li>
            <li>
              <strong>Zero training &amp; opt-out:</strong> You can disable external LLM calls completely for a repository by setting <code className="font-mono text-zinc-200">llm_enabled: false</code> in <code className="font-mono text-zinc-200">.devguard.yml</code> on your base branch, or when your daily per-installation LLM budget is reached.
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">2. Data Retention Windows</h2>
          <div tabIndex={0} aria-label="Data retention windows" className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#111114]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#18181c] text-zinc-200 border-b border-white/[0.08]">
                <tr>
                  <th scope="col" className="p-4">Record Type</th>
                  <th scope="col" className="p-4">Retention</th>
                  <th scope="col" className="p-4">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08] text-zinc-300">
                <tr>
                  <td className="p-4 font-mono text-xs">try_runs</td>
                  <td className="p-4 tabular-nums">30 days</td>
                  <td className="p-4">Public playground runs purged automatically by retention cron.</td>
                </tr>
                <tr>
                  <td className="p-4 font-mono text-xs">system_logs</td>
                  <td className="p-4 tabular-nums">14 days</td>
                  <td className="p-4">Structured logs with automatic secret scrubbing.</td>
                </tr>
                <tr>
                  <td className="p-4 font-mono text-xs">webhook_deliveries</td>
                  <td className="p-4 tabular-nums">7 days</td>
                  <td className="p-4">Delivery IDs stored strictly for replay deduplication.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="pt-4 border-t border-white/[0.08] flex flex-wrap gap-4 text-sm">
          <Link href="/" className="text-indigo-400 hover:text-indigo-300 font-medium">
            ← Back to Home
          </Link>
          <Link href="/try" className="text-zinc-300 hover:text-white font-medium">
            Open /try Workbench
          </Link>
        </section>
      </main>
    </div>
  );
}
