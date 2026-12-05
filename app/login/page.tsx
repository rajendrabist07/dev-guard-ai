'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import { BrandMark } from '@/components/BrandMark';
import GithubIcon from '@/components/icons/GithubIcon';
import { ShieldAlert, ArrowRight, Loader2 } from 'lucide-react';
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
    <div className="max-w-md w-full mx-auto p-6 sm:p-8 rounded-xl bg-[#111114] border border-white/[0.08] space-y-6">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center justify-center">
          <BrandMark size={44} />
        </div>
        <h1 className="text-2xl font-bold text-zinc-50 tracking-tight">Sign in to DevGuard AI</h1>
        <p className="text-sm text-zinc-400 leading-relaxed">
          Authenticate with your GitHub account to view connected repositories and pull request security reviews.
        </p>
      </div>

      {authError && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-rose-300 text-xs leading-relaxed">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
          <span>{authError}</span>
        </div>
      )}

      <div className="space-y-4">
        <button
          type="button"
          onClick={handleGitHubLogin}
          disabled={loading}
          className="w-full min-h-[48px] flex items-center justify-center gap-2.5 py-3 px-4 rounded-lg bg-indigo-500 hover:bg-indigo-400 active:bg-indigo-600 text-white font-semibold text-sm border border-indigo-400/30 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Redirecting to GitHub...</span>
            </>
          ) : (
            <>
              <GithubIcon className="w-5 h-5 fill-current" />
              <span>Continue with GitHub</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </button>

        <p className="text-xs text-zinc-400 text-center leading-relaxed">
          Identity is verified directly against GitHub OAuth via Supabase Auth. No passwords or editable profile fields are used for authorization.
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#09090b] text-zinc-100 selection:bg-indigo-500/30 selection:text-indigo-200">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12 outline-none">
        <Suspense
          fallback={
            <div className="text-center text-zinc-400 text-sm">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
              Loading sign in...
            </div>
          }
        >
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}
