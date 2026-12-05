'use client';

import { useState } from 'react';
import { Repo } from '@/lib/db/types';
import { ShieldCheck, Copy, Check } from 'lucide-react';

interface BadgeGeneratorSectionProps {
  repos: Repo[];
}

export default function BadgeGeneratorSection({ repos }: BadgeGeneratorSectionProps) {
  const [selectedRepoId, setSelectedRepoId] = useState<string>(repos[0]?.id || 'demo');
  const [copiedType, setCopiedType] = useState<string | null>(null);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://dev-guard-ai.vercel.app';

  const selectedRepo = repos.find((r) => r.id === selectedRepoId);
  const repoSlug = selectedRepo ? selectedRepo.id : 'demo';

  const statusBadgeUrl = `${baseUrl}/api/badge/${repoSlug}`;
  const poweredByBadgeUrl = `${baseUrl}/api/badge/powered-by`;

  const statusMarkdown = `[![DevGuard AI Status](${statusBadgeUrl})](${baseUrl})`;
  const poweredByMarkdown = `[![Powered by DevGuard AI](${poweredByBadgeUrl})](${baseUrl})`;

  const copyToClipboard = async (text: string, typeKey: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(typeKey);
      setTimeout(() => setCopiedType(null), 2000);
    } catch (err) {
      console.error('Failed to copy badge snippet:', err);
    }
  };

  return (
    <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-[#18181c] border border-white/[0.08] text-indigo-400 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-zinc-100 tracking-tight flex flex-wrap items-center gap-2">
              <span>Public README Badges</span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[#18181c] text-zinc-300 border border-white/[0.12]">
                Shields.io Compatible
              </span>
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Embed real-time security verification badges directly in your repository README files.
            </p>
          </div>
        </div>

        {repos.length > 1 && (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-zinc-400 font-mono">Select Repo:</span>
            <select
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              aria-label="Select repository for badge"
              className="bg-[#18181c] border border-white/[0.12] rounded-xl px-3 py-2 min-h-[44px] text-xs text-zinc-200 font-mono focus:outline-none focus:border-indigo-400"
            >
              {repos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.full_name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Badge Option 1: Live Status Badge */}
        <div className="p-4 rounded-xl bg-[#18181c] border border-white/[0.08] space-y-3 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-100 font-mono">1. Live Security Status Badge</span>
              <span className="text-[11px] text-indigo-400 font-mono shrink-0">Dynamic SVG</span>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Reflects live PR findings count (0 critical, warnings, or monitoring state).
            </p>
          </div>

          <div className="py-2.5 flex items-center justify-center bg-[#09090b] rounded-lg border border-white/[0.08]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={statusBadgeUrl} alt="DevGuard AI Badge Preview" className="h-5" />
          </div>

          <div className="space-y-2 min-w-0">
            <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono">
              <span>Markdown Embed</span>
              <button
                type="button"
                onClick={() => copyToClipboard(statusMarkdown, 'status-md')}
                className="flex items-center gap-1 min-h-[44px] px-2 -my-2 text-indigo-400 hover:text-indigo-300 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-lg"
              >
                {copiedType === 'status-md' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Markdown</span>
                  </>
                )}
              </button>
            </div>
            <pre
              tabIndex={0}
              className="p-2.5 rounded-lg bg-[#09090b] border border-white/[0.08] text-[11px] text-zinc-300 overflow-x-auto font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              {statusMarkdown}
            </pre>
          </div>
        </div>

        {/* Badge Option 2: Powered By Footer Badge */}
        <div className="p-4 rounded-xl bg-[#18181c] border border-white/[0.08] space-y-3 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-100 font-mono">2. &quot;Powered by DevGuard&quot; Badge</span>
              <span className="text-[11px] text-sky-400 font-mono shrink-0">Footer / Brand</span>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Static verification badge for open-source project README footers.
            </p>
          </div>

          <div className="py-2.5 flex items-center justify-center bg-[#09090b] rounded-lg border border-white/[0.08]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={poweredByBadgeUrl} alt="Powered by DevGuard AI" className="h-5" />
          </div>

          <div className="space-y-2 min-w-0">
            <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono">
              <span>Markdown Embed</span>
              <button
                type="button"
                onClick={() => copyToClipboard(poweredByMarkdown, 'powered-md')}
                className="flex items-center gap-1 min-h-[44px] px-2 -my-2 text-indigo-400 hover:text-indigo-300 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-lg"
              >
                {copiedType === 'powered-md' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Markdown</span>
                  </>
                )}
              </button>
            </div>
            <pre
              tabIndex={0}
              className="p-2.5 rounded-lg bg-[#09090b] border border-white/[0.08] text-[11px] text-zinc-300 overflow-x-auto font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              {poweredByMarkdown}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
