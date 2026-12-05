import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTryRunById } from '@/lib/db/supabase';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) notFound();
  const run = await getTryRunById(id);
  if (!run) notFound();
  const expiresAt = run.expires_at
    ? new Date(run.expires_at).getTime()
    : new Date(run.created_at).getTime() + 30 * 24 * 60 * 60 * 1000;
  if (Date.now() > expiresAt) notFound();

  const critical = run.findings.filter((finding) => finding.severity === 'critical').length;
  const warning = run.findings.filter((finding) => finding.severity === 'warning').length;
  const info = run.findings.filter((finding) => finding.severity === 'info').length;
  const title = `Security review: ${critical} critical, ${warning} warning`;
  const description = `${critical} critical, ${warning} warning, and ${info} informational findings. Duration is not recorded for this run.`;
  return {
    title,
    description,
    alternates: { canonical: `/try/result/${id}` },
    openGraph: { title, description },
    twitter: { title, description },
    robots: { index: false, follow: false },
  };
}

export default function TryResultLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
