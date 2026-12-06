import { NextRequest, NextResponse } from 'next/server';
import { verifyQStashSignature } from '@/lib/queue/qstash';
import { syncInstallationReposById } from '@/lib/github/sync';
import { getSupabaseAdmin } from '@/lib/db/supabase';
import { logger } from '@/lib/observability/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get('upstash-signature') || '';

  const valid = await verifyQStashSignature(rawBody, signature);
  if (!valid) {
    return NextResponse.json({ error: 'Unauthorized: Invalid QStash signature' }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: true, skipped: true, reason: 'Supabase not configured' });
  }

  const { data: installations, error } = await supabase
    .from('installations')
    .select('github_installation_id, account_login, status')
    .eq('status', 'active')
    .limit(100);

  if (error) {
    logger.error('Scheduled repo reconcile failed to query installations', error.message, {
      module: 'cron-reconcile',
    });
    return NextResponse.json({ error: 'Database query failed' }, { status: 500 });
  }

  let reconciled = 0;
  let totalRepos = 0;
  const errors: string[] = [];

  for (const inst of installations || []) {
    try {
      const res = await syncInstallationReposById(
        Number(inst.github_installation_id),
        inst.account_login
      );
      reconciled += 1;
      totalRepos += res.count;
    } catch (err) {
      errors.push(`${inst.github_installation_id}: ${err instanceof Error ? err.message : 'sync failed'}`);
    }
  }

  return NextResponse.json({
    ok: errors.length === 0,
    reconciledInstallations: reconciled,
    totalRepos,
    errors,
  });
}
