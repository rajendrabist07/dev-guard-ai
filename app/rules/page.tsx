import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import { FooterLockup } from '@/components/brand/BrandLockup';
import {
  Badge,
  Button,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  StackedList,
} from '@/components/ui';
import { ArrowRight } from 'lucide-react';
import { getSiteUrl } from '@/lib/site';

const PAGE_TITLE = 'Deterministic Security Rules (13 CWEs + OSV)';
const PAGE_DESCRIPTION =
  'Catalog of DevGuard deterministic TypeScript/JavaScript AST security rules, CWE mappings, Trojan Source (CWE-1007) detection, and OSV.dev lockfile scans.';

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: '/rules' },
  openGraph: {
    type: 'website',
    title: `${PAGE_TITLE} | DevGuard`,
    description: PAGE_DESCRIPTION,
    url: '/rules',
    images: [{ url: '/rules/opengraph-image', width: 1200, height: 630, alt: 'DevGuard deterministic CWE security rules' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${PAGE_TITLE} | DevGuard`,
    description: PAGE_DESCRIPTION,
    images: ['/rules/opengraph-image'],
  },
};

const RULES_CATALOG = [
  { id: 'security/no-unsafe-sql-query', cwe: 'CWE-89', severity: 'critical', title: 'SQL Injection', summary: 'Detects string concatenation or template interpolation passed into db.query / sql sinks.' },
  { id: 'security/no-eval-xss', cwe: 'CWE-79', severity: 'critical', title: 'Cross-Site Scripting & Dynamic Eval', summary: 'Flags dangerouslySetInnerHTML, innerHTML, eval(), and new Function() sinks.' },
  { id: 'security/no-hardcoded-credentials', cwe: 'CWE-798', severity: 'critical', title: 'Hardcoded Secrets & Credentials', summary: 'Matches known token prefixes, PEM keys, and high-entropy credential assignments.' },
  { id: 'security/no-command-injection', cwe: 'CWE-78', severity: 'critical', title: 'OS Command Injection', summary: 'Detects unsanitized input flowing to child_process exec, execSync, or shell spawn.' },
  { id: 'security/no-ssrf', cwe: 'CWE-918', severity: 'critical', title: 'Server-Side Request Forgery (SSRF)', summary: 'Flags dynamic user-controlled URLs passed to fetch, axios, or http.request.' },
  { id: 'security/tainted-input', cwe: 'CWE-20', severity: 'warning', title: 'Untrusted Input Propagation', summary: 'Intra-file taint tracking from request body/query/headers into sensitive sinks.' },
  { id: 'security/path-traversal', cwe: 'CWE-73', severity: 'critical', title: 'Path Traversal', summary: 'Detects unvalidated file path joins or reads from user-controlled parameters.' },
  { id: 'promise/catch-or-return', cwe: 'CWE-391', severity: 'warning', title: 'Unhandled Promise Rejection', summary: 'Flags async calls lacking await, .catch(), or try/catch handling.' },
  { id: 'security/insecure-cookies-jwt', cwe: 'CWE-614', severity: 'warning', title: 'Insecure Cookie Flags', summary: 'Detects session/auth cookies missing Secure or HttpOnly flags.' },
  { id: 'security/jwt-verify', cwe: 'CWE-347', severity: 'critical', title: 'Improper JWT Verification', summary: 'Flags jwt.decode() used without signature verification or alg: none.' },
  { id: 'security/no-weak-crypto', cwe: 'CWE-327', severity: 'warning', title: 'Weak Cryptographic Hash', summary: 'Detects MD5 or SHA-1 usage in security-sensitive hashing contexts.' },
  { id: 'security/weak-prng', cwe: 'CWE-330', severity: 'warning', title: 'Insecure Randomness for Tokens', summary: 'Flags Math.random() used to generate tokens, secrets, or session IDs.' },
  { id: 'eslint/no-unused-vars', cwe: 'CWE-563', severity: 'info', title: 'Dead Store / Unused Assignment', summary: 'Highlights unused variables and dead assignments in modified TypeScript/JS files.' },
  { id: 'trojan-source-bidi', cwe: 'CWE-1007', severity: 'critical', title: 'Trojan Source Bidi Control', summary: 'Detects invisible Unicode bidirectional and zero-width control characters.' },
] as const;

export default function RulesPage() {
  const siteOrigin = getSiteUrl().toString().replace(/\/$/, '');
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'DevGuard', item: siteOrigin },
      { '@type': 'ListItem', position: 2, name: 'Security Rules', item: `${siteOrigin}/rules` },
    ],
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text-1)] text-[16px]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 space-y-10 outline-none">
        <header className="space-y-3 border-b border-[var(--border)] pb-8 max-w-3xl">
          <p className="text-[12px] font-mono text-[var(--text-3)]">Deterministic Analysis Catalog</p>
          <h1 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.02em] leading-[1.15]">
            AST security rules &amp; CWE coverage
          </h1>
          <p className="text-[16px] text-[var(--text-2)] leading-relaxed">
            Every finding and pull request verdict is produced deterministically by the TypeScript Compiler API, Trojan Source scanner, and OSV.dev lockfile audit before any LLM explanation is synthesized.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link href="/try">
              <Button variant="primary" size="md">
                <span>Test rules in /try Workbench</span>
                <ArrowRight className="w-4 h-4 ml-2" strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </Link>
            <Link href="/privacy">
              <Button variant="outline" size="md">
                <span>Read Privacy &amp; Redaction</span>
              </Button>
            </Link>
          </div>
        </header>

        <section className="space-y-4">
          <div className="hidden sm:block">
            <Table aria-label="Deterministic AST and Trojan Source security rules">
              <TableHeader>
                <TableRow>
                  <TableHead>CWE</TableHead>
                  <TableHead>Rule ID</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Rule &amp; Detection Scope</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {RULES_CATALOG.map((rule) => (
                  <TableRow key={rule.id}>
                    <TableCell className="font-mono text-[12px] whitespace-nowrap">{rule.cwe}</TableCell>
                    <TableCell className="font-mono text-[12px] text-[var(--text-2)]">{rule.id}</TableCell>
                    <TableCell>
                      <Badge variant={rule.severity === 'critical' ? 'danger' : rule.severity === 'warning' ? 'warning' : 'info'}>
                        {rule.severity}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-[var(--text-1)]">{rule.title}</div>
                      <div className="text-[13px] text-[var(--text-2)]">{rule.summary}</div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="sm:hidden">
            <StackedList
              items={RULES_CATALOG.map((rule) => ({
                id: rule.id,
                primary: [
                  { label: rule.cwe, value: rule.title },
                  { label: 'Severity', value: rule.severity.toUpperCase() },
                ],
                secondary: [
                  { label: 'Rule ID', value: rule.id },
                  { label: 'Scope', value: rule.summary },
                ],
              }))}
            />
          </div>
        </section>
      </main>
      <footer className="border-t border-[var(--border)] bg-[var(--bg)] py-8 px-4 sm:px-6 lg:px-8 text-[13px] text-[var(--text-2)] mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <FooterLockup />
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6">
            <Link href="/" className="hover:text-[var(--text-1)] min-h-[44px] inline-flex items-center">Home</Link>
            <Link href="/try" className="hover:text-[var(--text-1)] min-h-[44px] inline-flex items-center">Playground</Link>
            <a href="/api/docs" className="hover:text-[var(--text-1)] min-h-[44px] inline-flex items-center">Docs</a>
            <Link href="/privacy" className="hover:text-[var(--text-1)] min-h-[44px] inline-flex items-center">Privacy</Link>
            <Link href="/security" className="hover:text-[var(--text-1)] min-h-[44px] inline-flex items-center">Security</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
