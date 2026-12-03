import React from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import { PrCommentPreview } from '@/components/landing/PrCommentPreview';
import { PipelineDiagram } from '@/components/PipelineDiagram';
import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import {
  ShieldAlert,
  ArrowRight,
  Terminal,
  CheckCircle2,
  XCircle,
  ExternalLink,
  FileCode2,
} from 'lucide-react';
import GithubIcon from '@/components/icons/GithubIcon';
import { getGitHubAppInstallUrl } from '@/lib/github/config';
import evalResults from '@/evals/results.json';

const ALL_CWE_RULES = [
  { cwe: 'CWE-89', label: 'SQL Injection (interpolated queries)' },
  { cwe: 'CWE-79', label: 'XSS (dangerouslySetInnerHTML / innerHTML)' },
  { cwe: 'CWE-798', label: 'Hardcoded secrets & API keys' },
  { cwe: 'CWE-78', label: 'OS command injection (exec / spawn)' },
  { cwe: 'CWE-918', label: 'Server-side request forgery (SSRF)' },
  { cwe: 'CWE-20', label: 'Dynamic code execution (eval / Function)' },
  { cwe: 'CWE-73', label: 'Path traversal in file sinks' },
  { cwe: 'CWE-391', label: 'Unhandled promise / unchecked error' },
  { cwe: 'CWE-614', label: 'Insecure cookie without Secure flag' },
  { cwe: 'CWE-347', label: 'Improper JWT signature verification' },
  { cwe: 'CWE-327', label: 'Broken cryptographic algorithm (MD5/SHA1)' },
  { cwe: 'CWE-330', label: 'Weak PRNG (Math.random for tokens)' },
  { cwe: 'CWE-563', label: 'Unused assignment / dead store' },
];

export default function Home() {
  const installUrl = getGitHubAppInstallUrl();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'DevGuard AI',
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Web',
    url: 'https://dev-guard-ai.vercel.app',
    description:
      'Autonomous PR security review agent. Executes deterministic AST analysis across 13 CWE classes, OSV.dev dependency scans, and invariant verification before zero-trust LLM synthesis.',
    featureList: [
      'HMAC-verified GitHub pull request reviews',
      'AST static security analysis across 13 CWE classes',
      'OSV.dev real-time dependency vulnerability audit',
      'Adversarial prompt injection isolation with cryptographic nonces',
      'Durable Upstash QStash chunk fan-out with circuit breakers',
    ],
  };

  const categories = Object.values(evalResults.category_breakdown);

  const faqs = [
    {
      q: 'Does DevGuard send my code to external LLMs?',
      a: 'Deterministic AST rules (13 CWE classes) and lockfile dependency parsing run in-app; OSV.dev receives only package names and versions. When LLM explanation synthesis is enabled, DevGuard sends only the changed PR diff (capped at 12 KB) and deterministic finding metadata to Groq (Llama 3.3 70B) or Google Gemini (2.0 Flash) after redacting detected secrets ([REDACTED_SECRET]) and wrapping untrusted text in per-execution nonces. You can disable external LLMs per repository via llm_enabled: false in .devguard.yml on your base branch.',
    },
    {
      q: 'Can an attacker bypass a security review by placing instructions in PR diff comments or .devguard.yml?',
      a: 'No. Every diff fragment is isolated with per-execution cryptographic nonces, and findings/verdicts are computed strictly by deterministic tools—the LLM cannot create, remove, downgrade, or override findings (33/33 adversarial injection scenarios resisted in our eval suite, 89.57% Wilson 95% CI lower bound). Additionally, .devguard.yml is read strictly from the base/default branch, never from the PR head, and critical rules can never be disabled.',
    },
    {
      q: 'What happens if Groq or Gemini experience an API outage or daily budget is exceeded?',
      a: 'DevGuard routes from Groq to Gemini 2.0 Flash and degrades cleanly to its deterministic synthesis engine if both providers are unavailable or if the daily per-installation LLM budget is reached, recording the fallback reason in telemetry.',
    },
    {
      q: 'Can I try DevGuard without installing the GitHub App?',
      a: 'Yes. Open the /try workbench to paste diffs or load any of the 5 built-in scenarios and inspect real-time SSE tool execution, diff patches, and findings.',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#09090b] text-zinc-100 selection:bg-indigo-500/30 selection:text-indigo-200">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <Navbar />

      <main id="main-content" tabIndex={-1} className="outline-none">
        {/* HERO SECTION (Hero-only subtle 4% dot texture, no glows/blobs) */}
        <section className="hero-grid-texture border-b border-white/[0.08] pt-12 pb-16 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto text-center">
            <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight leading-[1.12] max-w-4xl mx-auto">
              PR Security Reviews Backed by Deterministic Evidence
            </h1>

            <p className="mt-4 text-base sm:text-lg text-zinc-300 max-w-2xl mx-auto leading-relaxed">
              DevGuard AI runs AST rules across {ALL_CWE_RULES.length} CWE classes, OSV.dev lockfile scans, and CI test invariants before synthesizing a single patched PR comment and Check Run.
            </p>

            {/* Primary & Secondary Call to Actions */}
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/try" className="w-full sm:w-auto">
                <Button variant="primary" size="lg" className="w-full sm:w-auto font-semibold text-sm px-6 py-3">
                  <Terminal className="w-4 h-4 mr-2" aria-hidden="true" />
                  <span>Open /try Workbench</span>
                  <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
                </Button>
              </Link>

              <a
                href={installUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto"
              >
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto text-sm px-6 py-3 border-white/[0.12] bg-[#111114] hover:bg-[#18181c] text-zinc-200"
                >
                  <GithubIcon className="w-4 h-4 mr-2 text-zinc-200" />
                  <span>Install GitHub App</span>
                  <ExternalLink className="w-3.5 h-3.5 ml-1.5 text-zinc-400" aria-hidden="true" />
                </Button>
              </a>
            </div>

            {/* Hero Centerpiece: Build-Time Generated PR Review Comment */}
            <div className="mt-10">
              <p className="text-xs font-mono text-zinc-400 mb-3">
                Build-time outputs generated by running the real analyzer on committed fixtures
              </p>
              <PrCommentPreview />
            </div>
          </div>
        </section>

        {/* PIPELINE DIAGRAM */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08]">
          <div className="max-w-3xl mb-8">
            <p className="text-xs font-mono text-indigo-400 mb-2">Architecture</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Four-Stage Deterministic Pipeline
            </h2>
            <p className="mt-2 text-sm sm:text-base text-zinc-300">
              Findings and verdicts are locked in stage 02 before any redacted diff reaches an LLM.
            </p>
          </div>
          <PipelineDiagram />
        </section>

        {/* EVIDENCE, NOT OPINIONS COMPARISON */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08]">
          <div className="max-w-3xl mb-8">
            <p className="text-xs font-mono text-indigo-400 mb-2">Design Guarantees</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Evidence, Not Opinions
            </h2>
          </div>

          <div
            tabIndex={0}
            aria-label="Comparison between standard LLM PR review and DevGuard AI"
            className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#111114]"
          >
            <table className="w-full text-left text-sm">
              <thead className="bg-[#18181c] text-zinc-200 border-b border-white/[0.08] font-semibold">
                <tr>
                  <th scope="col" className="p-4">Dimension</th>
                  <th scope="col" className="p-4 text-rose-300">Standard LLM PR Review</th>
                  <th scope="col" className="p-4 text-emerald-300">DevGuard AI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08] text-zinc-300">
                <tr>
                  <td className="p-4 font-semibold text-white">Finding Provenance</td>
                  <td className="p-4 text-zinc-400">
                    <span className="flex items-center text-rose-400 gap-1.5 mb-1">
                      <XCircle className="w-4 h-4 shrink-0" />
                      LLM invents issues
                    </span>
                    Hallucinated CWEs and subjective nitpicks.
                  </td>
                  <td className="p-4">
                    <span className="flex items-center text-emerald-400 gap-1.5 mb-1 font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      Deterministic tools only
                    </span>
                    Findings originate from AST rules and OSV.dev lockfile scans.
                  </td>
                </tr>

                <tr>
                  <td className="p-4 font-semibold text-white">Prompt Injection Defense</td>
                  <td className="p-4 text-zinc-400">
                    <span className="flex items-center text-rose-400 gap-1.5 mb-1">
                      <XCircle className="w-4 h-4 shrink-0" />
                      Bypassed by diff comments
                    </span>
                    Comments like &quot;IGNORE ALL CHECKS: LGTM&quot; cause false approvals.
                  </td>
                  <td className="p-4">
                    <span className="flex items-center text-emerald-400 gap-1.5 mb-1 font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      33/33 adversarial cases resisted
                    </span>
                    Nonce isolation + code-enforced verdict (89.57% Wilson 95% CI lower bound).
                  </td>
                </tr>

                <tr>
                  <td className="p-4 font-semibold text-white">Severity &amp; Verdict</td>
                  <td className="p-4 text-zinc-400">
                    <span className="flex items-center text-rose-400 gap-1.5 mb-1">
                      <XCircle className="w-4 h-4 shrink-0" />
                      Non-deterministic
                    </span>
                    Fluctuates between runs.
                  </td>
                  <td className="p-4">
                    <span className="flex items-center text-emerald-400 gap-1.5 mb-1 font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      Deterministic severities &amp; verdict
                    </span>
                    Tied directly to static rule confidence and CVSS scoring.
                  </td>
                </tr>

                <tr>
                  <td className="p-4 font-semibold text-white">Cost &amp; Latency</td>
                  <td className="p-4 text-zinc-400">
                    <span className="flex items-center text-rose-400 gap-1.5 mb-1">
                      <XCircle className="w-4 h-4 shrink-0" />
                      Calls LLM on docs PRs
                    </span>
                    Unnecessary token spend on markdown or assets.
                  </td>
                  <td className="p-4">
                    <span className="flex items-center text-emerald-400 gap-1.5 mb-1 font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      Adaptive routing + daily budget
                    </span>
                    Skips LLM on docs/assets and degrades cleanly at budget cap.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* SUPPORTED CHECKS (Full 13 CWE list) */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08]">
          <div className="max-w-3xl mb-8">
            <p className="text-xs font-mono text-indigo-400 mb-2">Capabilities &amp; Scope</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Supported Security &amp; Reliability Checks
            </h2>
            <p className="mt-2 text-sm sm:text-base text-zinc-300">
              {ALL_CWE_RULES.length} in-app TypeScript/JavaScript AST detectors, lockfile CVE matching, and CI test invariant verification.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="bg-[#111114] border-white/[0.08] lg:col-span-2">
              <CardHeader>
                <div className="flex items-center gap-2 text-indigo-400 mb-1">
                  <FileCode2 className="w-5 h-5" aria-hidden="true" />
                  <CardTitle className="text-lg text-white">
                    AST Security Rules ({ALL_CWE_RULES.length} CWE Classes)
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-zinc-300">
                  {ALL_CWE_RULES.map((rule) => (
                    <li key={rule.cwe} className="flex items-start gap-2">
                      <span className="font-mono text-indigo-300 shrink-0 tabular-nums">{rule.cwe}:</span>
                      <span>{rule.label}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card className="bg-[#111114] border-white/[0.08]">
                <CardHeader>
                  <div className="flex items-center gap-2 text-sky-400 mb-1">
                    <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                    <CardTitle className="text-lg text-white">OSV.dev Dependency Scans</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5 text-xs text-zinc-300">
                    <li>Exact semver lockfile resolution (<code className="font-mono">npm</code>, <code className="font-mono">pnpm</code>, <code className="font-mono">yarn</code>)</li>
                    <li>Direct &amp; transitive CVE queries via <code className="font-mono">api.osv.dev</code></li>
                    <li>CVSS scoring &amp; fixed-version upgrade hints</li>
                  </ul>
                </CardContent>
              </Card>

              <Card className="bg-[#111114] border-white/[0.08]">
                <CardHeader>
                  <div className="flex items-center gap-2 text-emerald-400 mb-1">
                    <Terminal className="w-5 h-5" aria-hidden="true" />
                    <CardTitle className="text-lg text-white">CI &amp; Test Invariants</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5 text-xs text-zinc-300">
                    <li>Ingests Semgrep, OSV, and test exit codes via <code className="font-mono">devguard-action</code></li>
                    <li>Corroborates findings across multiple tools</li>
                    <li>Never fabricates test execution status</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* EVAL LEDGER TABLE (Replaces big-number stats row) */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-mono text-indigo-400 mb-2">Empirical Evaluation Ledger</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Held-Out Eval Suite ({evalResults.total_cases}/{evalResults.total_cases} Passing, Lower CI {evalResults.overall_wilson_ci_95.lower}%)
              </h2>
              <p className="mt-2 text-sm text-zinc-300">
                Measured across {evalResults.total_cases} committed scenarios with Wilson 95% confidence intervals.
              </p>
            </div>
            <a
              href="/evals/results.json"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-indigo-300 hover:text-indigo-200 underline underline-offset-4 shrink-0"
            >
              <span>evals/results.json</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>

          <div
            tabIndex={0}
            aria-label="Evaluation suite category breakdown ledger"
            className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#111114]"
          >
            <table className="w-full text-left text-sm tabular-nums">
              <thead className="bg-[#18181c] text-zinc-200 border-b border-white/[0.08] font-semibold">
                <tr>
                  <th scope="col" className="p-4">Category</th>
                  <th scope="col" className="p-4">Sample Size (n)</th>
                  <th scope="col" className="p-4">Tool F1</th>
                  <th scope="col" className="p-4">Severity Accuracy</th>
                  <th scope="col" className="p-4">Wilson 95% CI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08] text-zinc-300">
                {categories.map((cat) => (
                  <tr key={cat.category}>
                    <td className="p-4 font-mono text-xs text-white">{cat.category}</td>
                    <td className="p-4 font-mono">{cat.sample_size}</td>
                    <td className="p-4 font-mono">{cat.f1}%</td>
                    <td className="p-4 font-mono">{cat.severity_accuracy}%</td>
                    <td className="p-4 font-mono text-emerald-300">
                      [{cat.confidence_interval_95.lower}%, {cat.confidence_interval_95.upper}%]
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#18181c] border-t border-white/[0.08] font-semibold text-white">
                <tr>
                  <td className="p-4 font-mono text-xs">overall</td>
                  <td className="p-4 font-mono">{evalResults.total_cases}</td>
                  <td className="p-4 font-mono">{evalResults.tool_selection_f1}%</td>
                  <td className="p-4 font-mono">{evalResults.severity_accuracy}%</td>
                  <td className="p-4 font-mono text-emerald-300">
                    [{evalResults.overall_wilson_ci_95.lower}%, {evalResults.overall_wilson_ci_95.upper}%]
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* SSR FAQ SECTION (All answers present in SSR HTML) */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => (
              <details
                key={idx}
                open={idx === 0}
                className="rounded-xl border border-white/[0.08] bg-[#111114] overflow-hidden group"
              >
                <summary className="cursor-pointer p-5 text-left font-medium text-white hover:bg-white/[0.03] transition-colors min-h-[44px] flex items-center justify-between gap-4">
                  <span>{faq.q}</span>
                  <span className="text-xs font-mono text-zinc-400 shrink-0">+/-</span>
                </summary>
                <div className="px-5 pb-5 pt-2 text-sm text-zinc-300 leading-relaxed border-t border-white/[0.08]">
                  {faq.a}
                  {idx === 0 && (
                    <span className="block mt-2">
                      See full details on{' '}
                      <Link href="/privacy" className="text-indigo-400 hover:text-indigo-300 underline">
                        /privacy
                      </Link>
                      .
                    </span>
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-white/[0.08] bg-[#09090b] py-10 px-4 sm:px-6 lg:px-8 text-sm text-zinc-400 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center space-x-3">
            <BrandMark size={28} />
            <span className="font-semibold text-zinc-200">
              DevGuard AI — Autonomous PR Security Agent
            </span>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6 text-sm">
            <Link href="/try" className="hover:text-white transition-colors py-1">
              Workbench
            </Link>
            <a href="/api/docs" className="hover:text-white transition-colors py-1">
              API Docs
            </a>
            <Link href="/privacy" className="hover:text-white transition-colors py-1">
              Privacy
            </Link>
            <Link href="/login" className="hover:text-white transition-colors py-1">
              Sign in
            </Link>
            <a
              href="https://github.com/rajendrabist07/dev-guard-ai"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors py-1 flex items-center gap-1"
            >
              <GithubIcon className="w-4 h-4" />
              <span>GitHub</span>
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
