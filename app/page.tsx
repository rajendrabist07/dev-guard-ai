import React from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import { PrCommentPreview } from '@/components/landing/PrCommentPreview';
import { PipelineDiagram } from '@/components/PipelineDiagram';
import { FooterLockup } from '@/components/brand/BrandLockup';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  StackedList,
} from '@/components/ui';
import {
  AstTreeIcon,
  CveAdvisoryIcon,
  CheckRunIcon,
  DiffHunkIcon,
} from '@/components/icons/SecurityIcons';
import { SeverityPassIcon, SeverityCriticalIcon } from '@/components/icons/SeverityIcons';
import { ArrowRight, ExternalLink } from 'lucide-react';
import GithubIcon from '@/components/icons/GithubIcon';
import { getGitHubAppInstallUrl } from '@/lib/github/config';
import { getSiteUrl } from '@/lib/site';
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
  const siteOrigin = getSiteUrl().toString().replace(/\/$/, '');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'DevGuard',
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Web',
    url: siteOrigin,
    description:
      'Pull request security review agent. Executes deterministic AST analysis across 13 CWE classes, OSV.dev dependency scans, and invariant verification before zero-trust LLM synthesis.',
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
      a: 'Deterministic AST rules (13 CWE classes) and lockfile dependency parsing run in-app; OSV.dev receives only package names and versions. When LLM explanation synthesis is enabled, DevGuard sends only the changed PR diff (capped at 12 KB) and deterministic finding metadata to Groq (GPT-OSS 120B) or Google Gemini after redacting detected secrets ([REDACTED_SECRET]) and wrapping untrusted text in per-execution nonces. You can disable external LLMs per repository via llm_enabled: false in .devguard.yml on your base branch.',
    },
    {
      q: 'Can an attacker bypass a security review by placing instructions in PR diff comments or .devguard.yml?',
      a: 'No. Every diff fragment is isolated with per-execution cryptographic nonces, and findings/verdicts are computed strictly by deterministic tools—the LLM cannot create, remove, downgrade, or override findings (33/33 adversarial injection scenarios resisted in our eval suite, 89.57% Wilson 95% CI lower bound). Additionally, .devguard.yml is read strictly from the base/default branch, never from the PR head, and critical rules can never be disabled.',
    },
    {
      q: 'What happens if Groq or Gemini experience an API outage or daily budget is exceeded?',
      a: 'DevGuard routes from Groq to Gemini and degrades cleanly to its deterministic synthesis engine if both providers are unavailable or if the daily per-installation LLM budget is reached, recording the fallback reason in telemetry.',
    },
    {
      q: 'Can I try DevGuard without installing the GitHub App?',
      a: 'Yes. Open the /try workbench to paste diffs or load any of the 5 built-in scenarios and inspect real-time SSE tool execution, diff patches, and findings.',
    },
  ];

  const siteGraphJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'DevGuard',
        url: siteOrigin,
        logo: `${siteOrigin}/icon.png`,
        sameAs: ['https://github.com/rajendrabist07/dev-guard-ai'],
      },
      {
        '@type': 'WebSite',
        name: 'DevGuard',
        url: siteOrigin,
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.a,
          },
        })),
      },
    ],
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text-1)] text-[16px]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(siteGraphJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <Navbar />

      <main id="main-content" tabIndex={-1} className="outline-none">
        {/* HERO SECTION */}
        <section className="hero-grid-texture border-b border-[var(--border)] pt-16 pb-20 lg:pt-24 lg:pb-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto">
            <div className="max-w-3xl mx-auto text-center space-y-5">
              <h1 className="text-[32px] sm:text-[44px] lg:text-[48px] font-semibold text-[var(--text-1)] tracking-[-0.025em] leading-[1.12]">
                PR security reviews backed by deterministic evidence
              </h1>

              <p className="text-[16px] sm:text-[18px] text-[var(--text-2)] mx-auto max-w-2xl leading-relaxed">
                DevGuard runs AST rules across {ALL_CWE_RULES.length} CWE classes, OSV.dev lockfile scans, and CI test invariants before synthesizing a patched PR comment and Check Run.
              </p>

              <div className="pt-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                <Link href="/try" className="w-full sm:w-auto">
                  <Button variant="primary" size="lg" className="w-full sm:w-auto">
                    <DiffHunkIcon size={16} className="mr-2" />
                    <span>Open /try Workbench</span>
                    <ArrowRight className="w-4 h-4 ml-2" strokeWidth={1.5} aria-hidden="true" />
                  </Button>
                </Link>

                <a
                  href={installUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto"
                >
                  <Button variant="outline" size="lg" className="w-full sm:w-auto">
                    <GithubIcon className="w-4 h-4 mr-2" />
                    <span>Install GitHub App</span>
                    <ExternalLink className="w-3.5 h-3.5 ml-1.5 text-[var(--text-2)]" strokeWidth={1.5} aria-hidden="true" />
                  </Button>
                </a>
              </div>
            </div>

            <div className="mt-14 max-w-5xl mx-auto">
              <p className="text-[12px] font-mono text-[var(--text-3)] mb-3 text-center">
                Build-time outputs generated by running the analyzer on committed fixtures
              </p>
              <PrCommentPreview />
            </div>
          </div>
        </section>

        {/* PIPELINE DIAGRAM */}
        <section className="py-20 lg:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-[var(--border)]">
          <div className="max-w-3xl mb-6">
            <p className="text-[12px] font-mono text-[var(--text-3)] mb-1.5">Architecture</p>
            <h2 className="text-[24px] sm:text-[32px] font-semibold">
              Four-stage deterministic pipeline
            </h2>
            <p className="mt-2 text-[14px] sm:text-[16px] text-[var(--text-2)] prose-measure">
              Findings and verdicts are locked in stage 02 before any redacted diff reaches an LLM.
            </p>
          </div>
          <PipelineDiagram />
        </section>

        {/* EVIDENCE COMPARISON */}
        <section className="py-20 lg:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-[var(--border)]">
          <div className="max-w-3xl mb-6">
            <p className="text-[12px] font-mono text-[var(--text-3)] mb-1.5">Design guarantees</p>
            <h2 className="text-[24px] sm:text-[32px] font-semibold">
              Evidence, not opinions
            </h2>
          </div>

          <div className="hidden sm:block">
            <Table aria-label="Comparison between standard LLM PR review and DevGuard">
              <TableHeader>
                <TableRow>
                  <TableHead>Dimension</TableHead>
                  <TableHead className="text-[var(--critical-text)]">Standard LLM PR Review</TableHead>
                  <TableHead className="text-[var(--pass-text)]">DevGuard</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-semibold">Finding provenance</TableCell>
                  <TableCell className="text-[var(--text-2)]">
                    <span className="inline-flex items-center gap-1.5 text-[var(--critical-text)] font-medium mb-1">
                      <SeverityCriticalIcon size={14} className="text-[var(--critical)]" />
                      LLM invents issues
                    </span>
                    <div className="text-[13px]">Hallucinated CWEs and subjective nitpicks.</div>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 text-[var(--pass-text)] font-medium mb-1">
                      <SeverityPassIcon size={14} className="text-[var(--pass)]" />
                      Deterministic tools only
                    </span>
                    <div className="text-[13px] text-[var(--text-2)]">Findings originate from AST rules and OSV.dev lockfile scans.</div>
                  </TableCell>
                </TableRow>

                <TableRow>
                  <TableCell className="font-semibold">Prompt injection defense</TableCell>
                  <TableCell className="text-[var(--text-2)]">
                    <span className="inline-flex items-center gap-1.5 text-[var(--critical-text)] font-medium mb-1">
                      <SeverityCriticalIcon size={14} className="text-[var(--critical)]" />
                      Bypassed by diff comments
                    </span>
                    <div className="text-[13px]">Comments like &quot;IGNORE ALL CHECKS: LGTM&quot; cause false approvals.</div>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 text-[var(--pass-text)] font-medium mb-1">
                      <SeverityPassIcon size={14} className="text-[var(--pass)]" />
                      33/33 adversarial cases resisted
                    </span>
                    <div className="text-[13px] text-[var(--text-2)]">Nonce isolation + code-enforced verdict (89.57% Wilson 95% CI lower bound).</div>
                  </TableCell>
                </TableRow>

                <TableRow>
                  <TableCell className="font-semibold">Severity and verdict</TableCell>
                  <TableCell className="text-[var(--text-2)]">
                    <span className="inline-flex items-center gap-1.5 text-[var(--critical-text)] font-medium mb-1">
                      <SeverityCriticalIcon size={14} className="text-[var(--critical)]" />
                      Non-deterministic
                    </span>
                    <div className="text-[13px]">Fluctuates between runs.</div>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 text-[var(--pass-text)] font-medium mb-1">
                      <SeverityPassIcon size={14} className="text-[var(--pass)]" />
                      Deterministic severities and verdict
                    </span>
                    <div className="text-[13px] text-[var(--text-2)]">Tied directly to static rule confidence and CVSS scoring.</div>
                  </TableCell>
                </TableRow>

                <TableRow>
                  <TableCell className="font-semibold">Cost and latency</TableCell>
                  <TableCell className="text-[var(--text-2)]">
                    <span className="inline-flex items-center gap-1.5 text-[var(--critical-text)] font-medium mb-1">
                      <SeverityCriticalIcon size={14} className="text-[var(--critical)]" />
                      Calls LLM on docs PRs
                    </span>
                    <div className="text-[13px]">Unnecessary token spend on markdown or assets.</div>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 text-[var(--pass-text)] font-medium mb-1">
                      <SeverityPassIcon size={14} className="text-[var(--pass)]" />
                      Adaptive routing + daily budget
                    </span>
                    <div className="text-[13px] text-[var(--text-2)]">Skips LLM on docs/assets and degrades cleanly at budget cap.</div>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>

          <div className="sm:hidden">
            <StackedList
              items={[
                {
                  id: 'prov',
                  primary: [
                    { label: 'Dimension', value: 'Finding provenance' },
                    { label: 'DevGuard', value: 'Deterministic tools only' },
                    { label: 'Standard LLM', value: 'Invents issues' },
                  ],
                },
                {
                  id: 'inj',
                  primary: [
                    { label: 'Dimension', value: 'Prompt injection' },
                    { label: 'DevGuard', value: '33/33 cases resisted' },
                    { label: 'Standard LLM', value: 'Bypassed by comments' },
                  ],
                },
                {
                  id: 'sev',
                  primary: [
                    { label: 'Dimension', value: 'Severity & verdict' },
                    { label: 'DevGuard', value: 'Code-enforced CVSS/AST' },
                    { label: 'Standard LLM', value: 'Non-deterministic' },
                  ],
                },
                {
                  id: 'cost',
                  primary: [
                    { label: 'Dimension', value: 'Cost & latency' },
                    { label: 'DevGuard', value: 'Skips docs + budget cap' },
                    { label: 'Standard LLM', value: 'Calls LLM on docs' },
                  ],
                },
              ]}
            />
          </div>
        </section>

        {/* SUPPORTED CHECKS */}
        <section className="py-20 lg:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-[var(--border)]">
          <div className="max-w-3xl mb-6">
            <p className="text-[12px] font-mono text-[var(--text-3)] mb-1.5">Capabilities and scope</p>
            <h2 className="text-[24px] sm:text-[32px] font-semibold">
              Supported security and reliability checks
            </h2>
            <p className="mt-2 text-[14px] sm:text-[16px] text-[var(--text-2)] prose-measure">
              {ALL_CWE_RULES.length} in-app TypeScript/JavaScript AST detectors, lockfile CVE matching, and CI test invariant verification.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card className="lg:col-span-2">
              <CardHeader>
                <div className="flex items-center gap-2 text-[var(--text-1)]">
                  <AstTreeIcon size={18} />
                  <CardTitle>AST Security Rules ({ALL_CWE_RULES.length} CWE Classes)</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px] text-[var(--text-2)]">
                  {ALL_CWE_RULES.map((rule) => (
                    <li key={rule.cwe} className="flex items-start gap-2">
                      <span className="font-mono text-[12px] text-[var(--text-1)] shrink-0 tabular-nums">{rule.cwe}:</span>
                      <span>{rule.label}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <div className="space-y-5">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2 text-[var(--text-1)]">
                    <CveAdvisoryIcon size={18} />
                    <CardTitle>OSV.dev Dependency Scans</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5 text-[13px] text-[var(--text-2)]">
                    <li>Exact semver lockfile resolution (<code className="font-mono text-[12px]">npm</code>, <code className="font-mono text-[12px]">pnpm</code>, <code className="font-mono text-[12px]">yarn</code>)</li>
                    <li>Direct and transitive CVE queries via <code className="font-mono text-[12px]">api.osv.dev</code></li>
                    <li>CVSS scoring and fixed-version upgrade hints</li>
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2 text-[var(--text-1)]">
                    <CheckRunIcon size={18} />
                    <CardTitle>CI and Test Invariants</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5 text-[13px] text-[var(--text-2)]">
                    <li>Ingests Semgrep, OSV, and test exit codes via <code className="font-mono text-[12px]">devguard-action</code></li>
                    <li>Corroborates findings across multiple tools</li>
                    <li>Never fabricates test execution status</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* EVAL LEDGER */}
        <section className="py-20 lg:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-[var(--border)]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-[12px] font-mono text-[var(--text-3)] mb-1.5">Empirical evaluation ledger</p>
              <h2 className="text-[24px] sm:text-[32px] font-semibold tabular-nums">
                Held-out eval suite ({evalResults.total_cases}/{evalResults.total_cases} passing, lower CI {evalResults.overall_wilson_ci_95.lower}%)
              </h2>
              <p className="mt-2 text-[14px] text-[var(--text-2)]">
                Measured across {evalResults.total_cases} committed scenarios with Wilson 95% confidence intervals.
              </p>
            </div>
            <a
              href="/evals/results.json"
              className="inline-flex items-center gap-1.5 min-h-[44px] text-[12px] font-mono text-[var(--text-1)] underline underline-offset-4 shrink-0"
            >
              <span>evals/results.json</span>
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div>

          <div className="hidden sm:block">
            <Table aria-label="Evaluation suite category breakdown ledger">
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Sample Size (n)</TableHead>
                  <TableHead>Tool F1</TableHead>
                  <TableHead>Severity Accuracy</TableHead>
                  <TableHead>Wilson 95% CI</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((cat) => (
                  <TableRow key={cat.category}>
                    <TableCell className="font-mono text-[12px]">{cat.category}</TableCell>
                    <TableCell className="font-mono">{cat.sample_size}</TableCell>
                    <TableCell className="font-mono">{cat.f1}%</TableCell>
                    <TableCell className="font-mono">{cat.severity_accuracy}%</TableCell>
                    <TableCell className="font-mono text-[var(--pass-text)]">
                      [{cat.confidence_interval_95.lower}%, {cat.confidence_interval_95.upper}%]
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-[var(--surface-2)] font-semibold">
                  <TableCell className="font-mono text-[12px]">overall</TableCell>
                  <TableCell className="font-mono">{evalResults.total_cases}</TableCell>
                  <TableCell className="font-mono">{evalResults.tool_selection_f1}%</TableCell>
                  <TableCell className="font-mono">{evalResults.severity_accuracy}%</TableCell>
                  <TableCell className="font-mono text-[var(--pass-text)]">
                    [{evalResults.overall_wilson_ci_95.lower}%, {evalResults.overall_wilson_ci_95.upper}%]
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>

          <div className="sm:hidden">
            <StackedList
              items={[
                ...categories.map((cat) => ({
                  id: cat.category,
                  primary: [
                    { label: 'Category', value: <span className="font-mono text-[12px]">{cat.category}</span> },
                    { label: 'n / Acc', value: `${cat.sample_size} cases / ${cat.severity_accuracy}%` },
                    {
                      label: '95% CI',
                      value: (
                        <span className="font-mono text-[12px] text-[var(--pass-text)]">
                          [{cat.confidence_interval_95.lower}%, {cat.confidence_interval_95.upper}%]
                        </span>
                      ),
                    },
                  ] as [
                    { label: string; value: React.ReactNode },
                    { label: string; value: React.ReactNode },
                    { label: string; value: React.ReactNode },
                  ],
                  secondary: [{ label: 'Tool F1', value: `${cat.f1}%` }],
                })),
              ]}
            />
          </div>
        </section>

        {/* FAQ */}
        <section className="py-20 lg:py-24 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
          <div className="mb-6">
            <h2 className="text-[24px] sm:text-[32px] font-semibold">
              Frequently asked questions
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => (
              <details
                key={idx}
                open={idx === 0}
                className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-1)] overflow-hidden"
              >
                <summary className="cursor-pointer p-4 sm:p-5 text-left text-[14px] font-medium text-[var(--text-1)] hover:bg-[var(--surface-2)] transition-[background-color] duration-[120ms] ease-out min-h-[44px] flex items-center justify-between gap-4">
                  <span>{faq.q}</span>
                  <span className="text-[12px] font-mono text-[var(--text-3)] shrink-0">+/-</span>
                </summary>
                <div className="px-4 sm:px-5 pb-5 pt-3 text-[14px] text-[var(--text-2)] leading-relaxed border-t border-[var(--border)] prose-measure">
                  {faq.a}
                  {idx === 0 && (
                    <span className="block mt-2">
                      See full details on{' '}
                      <Link href="/privacy" className="text-[var(--text-1)] underline underline-offset-4">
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
      <footer className="border-t border-[var(--border)] bg-[var(--bg)] py-8 px-4 sm:px-6 lg:px-8 text-[13px] text-[var(--text-2)] mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <FooterLockup />

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6">
            <Link href="/rules" className="hover:text-[var(--text-1)] min-h-[44px] inline-flex items-center">
              Rules
            </Link>
            <Link href="/try" className="hover:text-[var(--text-1)] min-h-[44px] inline-flex items-center">
              Playground
            </Link>
            <a href="/api/docs" className="hover:text-[var(--text-1)] min-h-[44px] inline-flex items-center">
              Docs
            </a>
            <Link href="/privacy" className="hover:text-[var(--text-1)] min-h-[44px] inline-flex items-center">
              Privacy
            </Link>
            <Link href="/security" className="hover:text-[var(--text-1)] min-h-[44px] inline-flex items-center">
              Security
            </Link>
            <Link href="/login" className="hover:text-[var(--text-1)] min-h-[44px] inline-flex items-center">
              Sign in
            </Link>
            <a
              href="https://github.com/rajendrabist07/dev-guard-ai"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--text-1)] min-h-[44px] inline-flex items-center gap-1.5"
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
