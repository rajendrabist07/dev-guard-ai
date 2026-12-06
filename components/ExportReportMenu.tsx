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
        className={`flex items-center gap-1.5 rounded-[4px] font-medium transition-[background-color,border-color,color] duration-[120ms] border min-h-[44px] ${
          isSmall
            ? 'px-3 py-2 text-[12px] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text-1)] border-[var(--border-strong)]'
            : 'px-4 py-2 text-[13px] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text-1)] border-[var(--border-strong)]'
        }`}
        title="Export or copy review findings report"
      >
        <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
        <span>{buttonLabel}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} strokeWidth={1.5} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-1.5 w-56 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border-strong)] shadow-[var(--shadow-popover)] z-50 p-1.5 space-y-1 font-mono text-[12px]">
            <div className="px-3 py-2 border-b border-[var(--border)] text-[12px] text-[var(--text-3)] uppercase tracking-wider font-semibold">
              Export Deliverable
            </div>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-[4px] text-[var(--text-1)] hover:bg-[var(--surface-2)] text-left"
            >
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--text-2)]" strokeWidth={1.5} />
                <span className="font-sans font-medium text-[13px]">PDF Document</span>
              </div>
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
              ) : (
                <span className="text-[12px] text-[var(--text-3)]">.pdf</span>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-[4px] text-[var(--text-1)] hover:bg-[var(--surface-2)] text-left"
            >
              <div className="flex items-center gap-2">
                <FileCode className="w-4 h-4 text-[var(--text-2)]" strokeWidth={1.5} />
                <span className="font-sans font-medium text-[13px]">Markdown File</span>
              </div>
              <span className="text-[12px] text-[var(--text-3)]">.md</span>
            </button>

            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-[4px] text-[var(--text-1)] hover:bg-[var(--surface-2)] text-left border-t border-[var(--border)]"
            >
              <div className="flex items-center gap-2">
                {isCopied ? (
                  <Check className="w-4 h-4 text-[var(--pass)]" strokeWidth={1.5} />
                ) : (
                  <Copy className="w-4 h-4 text-[var(--text-2)]" strokeWidth={1.5} />
                )}
                <span className="font-sans font-medium text-[13px]">
                  {isCopied ? 'Copied to Clipboard' : 'Copy as Markdown'}
                </span>
              </div>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
