import type { Metadata } from 'next';
import React from 'react';
import { AppShell } from '@/components/AppShell';
import {
  Button,
  IconButton,
  Input,
  Select,
  KeyboardHint,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  SeverityBadge,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  StackedList,
  CodeBlock,
  DiffViewer,
  Stepper,
  EmptyState,
  ErrorState,
  SkeletonCard,
} from '@/components/ui';
import {
  AstTreeIcon,
  DiffHunkIcon,
  CveAdvisoryIcon,
  LockfileIcon,
  RunTraceIcon,
  WebhookIcon,
  QueueIcon,
  RepoIcon,
  CheckRunIcon,
  InjectionGuardIcon,
} from '@/components/icons/SecurityIcons';
import { Copy } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Design System',
  description: 'Internal component primitives and token reference.',
  robots: { index: false, follow: false },
};

const SAMPLE_DIFF = `@@ -12,4 +12,4 @@
 export async function getUser(db: any, id: string) {
-  const sql = "SELECT * FROM users WHERE id = '" + id + "'";
-  return db.query(sql);
+  const sql = "SELECT * FROM users WHERE id = $1";
+  return db.query(sql, [id]);
 }`;

export default function DesignSystemPage() {
  return (
    <AppShell>
      <div className="space-y-8">
        <div className="space-y-2 border-b border-[var(--border)] pb-6">
          <h1 className="text-[24px] font-semibold">DevGuard Design System</h1>
          <p className="text-[14px] text-[var(--text-2)] prose-measure">
            Monochrome surface hierarchy with diff-gutter structural motif, semantic-only status colors, and 44px minimum touch targets.
          </p>
        </div>

        {/* Buttons & Inputs */}
        <Card>
          <CardHeader>
            <CardTitle>Controls: Button, IconButton, Input, Select, KeyboardHint</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">Primary Action</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
              <Button variant="primary" isLoading>
                Loading
              </Button>
              <Button variant="primary" disabled>
                Disabled
              </Button>
              <IconButton label="Copy snippet" variant="outline">
                <Copy className="w-4 h-4" strokeWidth={1.5} />
              </IconButton>
              <KeyboardHint keys={['Cmd', 'Enter']} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
              <Input label="Repository slug" placeholder="owner/repo" hint="Example: rajendrabist07/dev-guard-ai" />
              <Input label="Invalid input" defaultValue="bad value" error="Value must match owner/repo." />
              <Select label="Filter severity" defaultValue="all">
                <option value="all">All severities</option>
                <option value="critical">CRITICAL</option>
                <option value="warning">WARNING</option>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Severity & Status Badges */}
        <Card>
          <CardHeader>
            <CardTitle>Semantic Severity and Status Badges</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <SeverityBadge severity="critical" />
            <SeverityBadge severity="warning" />
            <SeverityBadge severity="info" />
            <SeverityBadge severity="clean" />
            <Badge variant="default">DEFAULT</Badge>
            <Badge variant="neutral">NEUTRAL</Badge>
            <Badge variant="success">COMPLETED</Badge>
            <Badge variant="warning">QUEUED</Badge>
            <Badge variant="danger">FAILED</Badge>
            <Badge variant="info">RUNNING</Badge>
          </CardContent>
        </Card>

        {/* Engineering Icons */}
        <Card>
          <CardHeader>
            <CardTitle>Custom Engineering Icons (24x24, 1.5px stroke)</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-[12px] font-mono text-[var(--text-2)]">
            {[
              ['AstTreeIcon', <AstTreeIcon key="1" />],
              ['DiffHunkIcon', <DiffHunkIcon key="2" />],
              ['CveAdvisoryIcon', <CveAdvisoryIcon key="3" />],
              ['LockfileIcon', <LockfileIcon key="4" />],
              ['RunTraceIcon', <RunTraceIcon key="5" />],
              ['WebhookIcon', <WebhookIcon key="6" />],
              ['QueueIcon', <QueueIcon key="7" />],
              ['RepoIcon', <RepoIcon key="8" />],
              ['CheckRunIcon', <CheckRunIcon key="9" />],
              ['InjectionGuardIcon', <InjectionGuardIcon key="10" />],
            ].map(([name, icon]) => (
              <div key={String(name)} className="flex items-center gap-2.5 p-2.5 rounded-[4px] border border-[var(--border)] bg-[var(--surface-2)]">
                {icon}
                <span className="truncate">{name}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Stepper */}
        <Stepper
          steps={[
            { id: '1', label: 'Install GitHub App', description: '2 installations active', status: 'completed' },
            { id: '2', label: 'Select Repositories', description: 'Grant access to repos', status: 'in_progress' },
            { id: '3', label: 'Open Pull Request', description: 'Trigger automated run', status: 'pending' },
            { id: '4', label: 'Review Findings', description: 'Inspect AST & CVE checks', status: 'pending' },
          ]}
        />

        {/* Responsive Table + StackedList */}
        <div className="space-y-3">
          <h2 className="text-[16px] font-semibold">Responsive Table (640px+) and StackedList (&lt; 640px)</h2>
          <div className="hidden sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rule</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>File</TableHead>
                  <TableHead>Line</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-mono">CWE-89</TableCell>
                  <TableCell><SeverityBadge severity="critical" /></TableCell>
                  <TableCell className="font-mono">src/db/users.ts</TableCell>
                  <TableCell className="font-mono">14</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
          <div className="sm:hidden">
            <StackedList
              items={[
                {
                  id: 'row-1',
                  primary: [
                    { label: 'Rule', value: 'CWE-89' },
                    { label: 'Severity', value: <SeverityBadge severity="critical" /> },
                    { label: 'File', value: 'src/db/users.ts:14' },
                  ],
                  secondary: [{ label: 'Source', value: 'ast-analyzer' }],
                },
              ]}
            />
          </div>
        </div>

        {/* CodeBlock & DiffViewer */}
        <div className="space-y-4">
          <h2 className="text-[16px] font-semibold">CodeBlock and DiffViewer (Unified &lt; 1024px, Split &gt;= 1024px)</h2>
          <DiffViewer diff={SAMPLE_DIFF} filename="src/db/users.ts" />
          <CodeBlock code={`const query = 'SELECT * FROM users WHERE id = $1';`} filename="src/db/users.ts" highlightLines={[1]} />
        </div>

        {/* States */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <EmptyState title="No repositories connected" description="Install the GitHub App and run sync." actionLabel="Sync Repositories" />
          <ErrorState title="Sync failed" message="GitHub API returned 401 Unauthorized." correlationId="corr_94a1f2" />
          <SkeletonCard />
        </div>
      </div>
    </AppShell>
  );
}
