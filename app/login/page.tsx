'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import { MarkOnly } from '@/components/brand/BrandLockup';
import GithubIcon from '@/components/icons/GithubIcon';
import { Button } from '@/components/ui/Button';
import { SeverityCriticalIcon } from '@/components/icons/SeverityIcons';
import { ArrowRight } from 'lucide-react';
import { createBrowserClient } from '@supabase/ssr';

function LoginForm() {
  const searchParams = useSearchParams();
  const errorParam = searchParams.get('error');
  const errorDescParam = searchParams.get('error_description');
  const redirectParam = searchParams.get('redirect') || '/dashboard';
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(
    errorParam === 'admin_required'
      ? 'Admin access is required to view the operational observability dashboard.'
      : errorDescParam
      ? errorDescParam
      : errorParam
      ? `Authentication failed (${errorParam}). Please try again.`
      : null
  );

  const handleGitHubLogin = async () => {
    setLoading(true);
    setAuthError(null);

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const client = supabaseUrl && supabaseAnonKey ? createBrowserClient(supabaseUrl, supabaseAnonKey) : null;
    if (!client) {
      setAuthError('Supabase authentication client is not configured.');
      setLoading(false);
      return;
    }

    try {
      const redirectUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectParam)}`;
      const { error } = await client.auth.signInWithOAuth({
        provider: 'github',
        options: {
          redirectTo: redirectUrl,
        },
      });

      if (error) {
        throw error;
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'GitHub authentication failed.');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full mx-auto p-6 sm:p-8 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-6">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center justify-center">
          <MarkOnly size={40} />
        </div>
        <h1 className="text-[24px] font-semibold text-[var(--text-1)]">Sign in to DevGuard</h1>
        <p className="text-[14px] text-[var(--text-2)] leading-relaxed">
          Authenticate with your GitHub account to view connected repositories and pull request security reviews.
        </p>
      </div>

      {authError && (
        <div
          role="alert"
          className="p-3.5 rounded-[4px] bg-[var(--critical-bg)] border border-[var(--critical-border)] flex items-start gap-2.5 text-[var(--critical-text)] text-[13px] leading-relaxed"
        >
          <SeverityCriticalIcon size={16} className="text-[var(--critical)] mt-0.5" />
          <span>{authError}</span>
        </div>
      )}

      <div className="space-y-4">
        <Button
          type="button"
          variant="primary"
          size="lg"
          onClick={handleGitHubLogin}
          isLoading={loading}
          className="w-full"
          leftIcon={<GithubIcon className="w-4 h-4 fill-current" />}
          rightIcon={<ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />}
        >
          {loading ? 'Redirecting to GitHub...' : 'Continue with GitHub'}
        </Button>

        <p className="text-[12px] text-[var(--text-3)] text-center leading-relaxed">
          Identity is verified directly against GitHub OAuth via Supabase Auth. No passwords or editable profile fields are used for authorization.
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text-1)]">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center px-4 py-12 outline-none">
        <Suspense
          fallback={
            <div className="max-w-md w-full mx-auto p-8 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] text-center text-[13px] font-mono text-[var(--text-3)]">
              Loading authentication...
            </div>
          }
        >
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}
