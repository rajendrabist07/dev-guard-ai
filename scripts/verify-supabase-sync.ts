import fs from 'node:fs';
import {
  getSupabaseAdmin,
  upsertInstallation,
  upsertRepoForInstallation,
} from '@/lib/db/supabase';

function loadDotEnvLocal() {
  for (const file of ['.env', '.env.local']) {
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

async function main() {
  loadDotEnvLocal();

  const db = getSupabaseAdmin();
  if (!db) {
    console.error('FAIL: getSupabaseAdmin() returned null. Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY.');
    process.exit(1);
  }

  const testGithubInstId = '9999990001';
  const testLogin = 'devguard-sync-verify';
  const testRepoName = 'devguard-sync-verify/smoke-repo';

  try {
    console.log('1. Upserting test installation via upsertInstallation()...');
    const inst = await upsertInstallation({
      githubInstallationId: testGithubInstId,
      accountLogin: testLogin,
      status: 'active',
    });
    console.log('   OK installation uuid:', inst.id);

    console.log('2. Upserting test repo via upsertRepoForInstallation()...');
    const repo = await upsertRepoForInstallation({
      githubInstallationId: testGithubInstId,
      installationUuid: inst.id,
      accountLogin: testLogin,
      fullName: testRepoName,
      githubRepoId: 9999990002,
      defaultBranch: 'main',
      isActive: true,
    });
    console.log('   OK repo uuid:', repo.id);

    console.log('3. Querying installations and repos (dashboard & sync path)...');
    const { data: instRows, error: instErr } = await db
      .from('installations')
      .select('id, github_installation_id, account_login')
      .eq('id', inst.id);
    if (instErr) throw instErr;

    const { data: repoRows, error: repoErr } = await db
      .from('repos')
      .select('id, full_name, installation_id')
      .eq('installation_id', inst.id);
    if (repoErr) throw repoErr;

    console.log('   OK queried installations:', instRows?.length, '| repos:', repoRows?.length);
  } finally {
    console.log('4. Cleaning up synthetic test rows...');
    await db.from('repos').delete().eq('full_name', testRepoName);
    await db.from('installations').delete().eq('github_installation_id', testGithubInstId);
    console.log('   Cleanup complete.');
  }
}

main().catch((err) => {
  console.error('LIVE SUPABASE VERIFICATION FAILED:', err);
  process.exit(1);
});
