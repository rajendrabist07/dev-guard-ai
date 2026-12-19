'use client';

import { useState } from 'react';
import { Repo } from '@/lib/db/types';
import { CheckRunIcon } from '@/components/icons/SecurityIcons';
import { Select } from '@/components/ui/Select';
import { Copy, Check } from 'lucide-react';

interface BadgeGeneratorSectionProps {
  repos: Repo[];
}

export default function BadgeGeneratorSection({ repos }: BadgeGeneratorSectionProps) {
  const [selectedRepoId, setSelectedRepoId] = useState<string>(repos[0]?.id || 'demo');
  const [copiedType, setCopiedType] = useState<string | null>(null);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : (process.env.NEXT_PUBLIC_SITE_URL || 'https://dev-guard-ai.vercel.app');

  const selectedRepo = repos.find((r) => r.id === selectedRepoId);
  const repoSlug = selectedRepo ? selectedRepo.id : 'demo';

  const statusBadgeUrl = `${baseUrl}/api/badge/${repoSlug}`;
  const poweredByBadgeUrl = `${baseUrl}/api/badge/powered-by`;

  const statusMarkdown = `[![DevGuard Status](${statusBadgeUrl})](${baseUrl})`;
  const poweredByMarkdown = `[![Powered by DevGuard](${poweredByBadgeUrl})](${baseUrl})`;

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
    <div className="rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)] shrink-0">
            <CheckRunIcon size={18} />
          </div>
          <div className="min-w-0">
            <h3 className="text-[16px] font-semibold text-[var(--text-1)] flex flex-wrap items-center gap-2">
              <span>Public README Badges</span>
              <span className="text-[12px] font-mono px-2 py-0.5 rounded-[4px] bg-[var(--surface-2)] text-[var(--text-2)] border border-[var(--border)]">
                Shields.io Compatible
              </span>
            </h3>
            <p className="text-[13px] text-[var(--text-2)] mt-0.5">
              Embed verification badges in your repository README files.
            </p>
          </div>
        </div>

        {repos.length > 1 && (
          <div className="flex items-center gap-2 shrink-0">
            <Select
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              aria-label="Select repository for badge"
            >
              {repos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.full_name}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] space-y-3 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--text-1)] font-mono">1. Live Security Status Badge</span>
              <span className="text-[12px] text-[var(--text-3)] font-mono shrink-0">Dynamic SVG</span>
            </div>
            <p className="text-[12px] text-[var(--text-2)] mt-1">
              Reflects PR findings count for the selected repository.
            </p>
          </div>

          <div className="py-2.5 flex items-center justify-center bg-[var(--bg)] rounded-[4px] border border-[var(--border)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={statusBadgeUrl} alt="DevGuard Badge Preview" className="h-5" />
          </div>

          <div className="space-y-2 min-w-0">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-3)] font-mono">
              <span>Markdown Embed</span>
              <button
                type="button"
                onClick={() => copyToClipboard(statusMarkdown, 'status-md')}
                className="flex items-center gap-1 min-h-[44px] px-2 -my-2 text-[var(--text-1)] hover:underline font-medium rounded-[4px]"
              >
                {copiedType === 'status-md' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--pass)]" strokeWidth={1.5} />
                    <span className="text-[var(--pass-text)]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Copy Markdown</span>
                  </>
                )}
              </button>
            </div>
            <pre
              tabIndex={0}
              className="p-2.5 rounded-[2px] bg-[var(--bg)] border border-[var(--border)] text-[12px] text-[var(--text-2)] overflow-x-auto font-mono"
            >
              {statusMarkdown}
            </pre>
          </div>
        </div>

        <div className="p-4 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] space-y-3 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--text-1)] font-mono">2. Powered by DevGuard Badge</span>
              <span className="text-[12px] text-[var(--text-3)] font-mono shrink-0">Footer / Brand</span>
            </div>
            <p className="text-[12px] text-[var(--text-2)] mt-1">
              Static verification badge for open-source project README footers.
            </p>
          </div>

          <div className="py-2.5 flex items-center justify-center bg-[var(--bg)] rounded-[4px] border border-[var(--border)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={poweredByBadgeUrl} alt="Powered by DevGuard" className="h-5" />
          </div>

          <div className="space-y-2 min-w-0">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-3)] font-mono">
              <span>Markdown Embed</span>
              <button
                type="button"
                onClick={() => copyToClipboard(poweredByMarkdown, 'powered-md')}
                className="flex items-center gap-1 min-h-[44px] px-2 -my-2 text-[var(--text-1)] hover:underline font-medium rounded-[4px]"
              >
                {copiedType === 'powered-md' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--pass)]" strokeWidth={1.5} />
                    <span className="text-[var(--pass-text)]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Copy Markdown</span>
                  </>
                )}
              </button>
            </div>
            <pre
              tabIndex={0}
              className="p-2.5 rounded-[2px] bg-[var(--bg)] border border-[var(--border)] text-[12px] text-[var(--text-2)] overflow-x-auto font-mono"
            >
              {poweredByMarkdown}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
