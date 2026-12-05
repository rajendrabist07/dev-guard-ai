'use client';

import { useState } from 'react';
import {
  Download,
  FileText,
  FileCode,
  Copy,
  Check,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import {
  ReportData,
  downloadPdfReport,
  downloadMarkdownReport,
  copyMarkdownReport,
} from '@/lib/reports/export';

interface ExportReportMenuProps {
  reportData: ReportData;
  buttonLabel?: string;
  size?: 'sm' | 'md';
}

export default function ExportReportMenu({
  reportData,
  buttonLabel = 'Export Report',
  size = 'md',
}: ExportReportMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleCopyMarkdown = async () => {
    const success = await copyMarkdownReport(reportData);
    if (success) {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      downloadPdfReport(reportData);
    } catch (err) {
      console.error('Error generating PDF report:', err);
    } finally {
      setIsExportingPdf(false);
      setIsOpen(false);
    }
  };

  const handleDownloadMarkdown = () => {
    downloadMarkdownReport(reportData);
    setIsOpen(false);
  };

  const isSmall = size === 'sm';

  return (
    <div className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className={`flex items-center gap-1.5 rounded-xl font-semibold transition-colors border min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
          isSmall
            ? 'px-3 py-2 text-xs bg-[#18181c] hover:bg-[#202026] text-zinc-200 border-white/[0.12]'
            : 'px-4 py-2 text-xs bg-[#18181c] hover:bg-[#202026] text-indigo-300 border-white/[0.12]'
        }`}
        title="Export or copy review findings report"
      >
        <Download className="w-3.5 h-3.5 text-indigo-400" />
        <span>{buttonLabel}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#111114] border border-white/[0.12] shadow-2xl z-50 p-1.5 space-y-1 font-mono text-xs">
            <div className="px-3 py-2 border-b border-white/[0.08] text-[10px] text-zinc-400 uppercase tracking-wider font-semibold">
              Export Compliance Deliverable
            </div>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl text-zinc-200 hover:bg-[#18181c] hover:text-indigo-300 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-400" />
                <span className="font-sans font-medium text-xs">PDF Document</span>
              </div>
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
              ) : (
                <span className="text-[11px] text-zinc-500">.pdf</span>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl text-zinc-200 hover:bg-[#18181c] hover:text-indigo-300 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <div className="flex items-center gap-2">
                <FileCode className="w-4 h-4 text-sky-400" />
                <span className="font-sans font-medium text-xs">Markdown File</span>
              </div>
              <span className="text-[11px] text-zinc-500">.md</span>
            </button>

            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl text-zinc-200 hover:bg-[#18181c] hover:text-indigo-300 transition-colors text-left border-t border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <div className="flex items-center gap-2">
                {isCopied ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4 text-amber-400" />
                )}
                <span className="font-sans font-medium text-xs">
                  {isCopied ? 'Copied to Clipboard!' : 'Copy as Markdown'}
                </span>
              </div>
              {isCopied && <span className="text-[11px] text-emerald-400 font-semibold">✓</span>}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
