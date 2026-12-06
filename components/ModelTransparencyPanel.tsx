'use client';

import { useState } from 'react';
import { AgentTraceStep } from '@/lib/db/types';
import { RunTraceIcon } from '@/components/icons/SecurityIcons';
import { SeverityWarningIcon } from '@/components/icons/SeverityIcons';
import { ChevronDown, Clock } from 'lucide-react';

interface ModelTransparencyPanelProps {
  providerUsed?: string | null;
  fallbackReason?: string | null;
  agentTrace?: AgentTraceStep[];
  toolCallsCount?: number;
  initialOpen?: boolean;
}

export default function ModelTransparencyPanel({
  providerUsed = 'Groq Llama 3.3 70B',
  fallbackReason,
  agentTrace = [],
  toolCallsCount,
  initialOpen = false,
}: ModelTransparencyPanelProps) {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [activeStep, setActiveStep] = useState<number | null>(null);

  const displayProvider = providerUsed || 'Groq Llama 3.3 70B';
  const isFallback = Boolean(fallbackReason);
  const totalSteps = agentTrace.length || toolCallsCount || 0;

  return (
    <div className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-1)] overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="w-full px-4 sm:px-5 py-3.5 min-h-[44px] flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[var(--surface-2)] transition-[background-color] duration-[120ms]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center text-[var(--text-2)] shrink-0">
            <RunTraceIcon size={16} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-semibold text-[var(--text-1)]">
                Agent Reasoning Trace &amp; Model Transparency
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[12px] font-mono font-medium border bg-[var(--surface-2)] border-[var(--border-strong)] text-[var(--text-2)]">
                {displayProvider}
              </span>
            </div>
            <p className="text-[12px] text-[var(--text-3)] font-mono mt-0.5 tabular-nums">
              Empirical tool sequence: {totalSteps} step(s) executed
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isFallback && (
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[12px] font-mono font-medium bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)]">
              <SeverityWarningIcon size={12} className="text-[var(--warning)]" />
              <span>Fallback Active</span>
            </span>
          )}
          <span className="text-[12px] text-[var(--text-2)] font-mono flex items-center gap-1">
            {isOpen ? 'Collapse Trace' : 'Inspect Trace'}
            <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} strokeWidth={1.5} />
          </span>
        </div>
      </button>

      {isOpen && (
        <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-[var(--border)] space-y-4 font-mono text-[12px]">
          {fallbackReason && (
            <div className="p-3.5 rounded-[4px] bg-[var(--warning-bg)] border border-[var(--warning-border)] flex items-start gap-2.5 text-[var(--warning-text)]">
              <SeverityWarningIcon size={16} className="text-[var(--warning)] mt-0.5" />
              <div>
                <span className="font-semibold">Provider Fallback Handled: </span>
                <span>{fallbackReason}</span>
              </div>
            </div>
          )}

          {agentTrace.length === 0 ? (
            <div className="p-4 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)] text-center space-y-1">
              <div>Deterministic 3-tool verification completed.</div>
              <p className="text-[12px] text-[var(--text-3)]">AST linter, OSV dependency scanner, and unit assertions ran without model alteration.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-[12px] text-[var(--text-3)] flex items-center justify-between pb-1 border-b border-[var(--border)]">
                <span>Tool Execution Pipeline</span>
                <span>Select step to expand payload</span>
              </div>

              {agentTrace.map((step, idx) => {
                const isExpanded = activeStep === idx;
                const toolName = step.tool;
                const toolLabel =
                  toolName === 'runLinter'
                    ? 'AST Static Code Linter'
                    : toolName === 'scanDependencies'
                    ? 'OSV.dev Dependency Vulnerability Scan'
                    : toolName === 'runTests'
                    ? 'Automated Test Suite Assertion Runner'
                    : toolName;

                return (
                  <div key={idx} className="rounded-[4px] border border-[var(--border)] bg-[var(--surface-2)] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setActiveStep(isExpanded ? null : idx)}
                      aria-expanded={isExpanded}
                      className="w-full p-3.5 min-h-[44px] flex flex-wrap items-center justify-between gap-2 text-left hover:bg-[var(--surface-3)] transition-[background-color] duration-[120ms]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 h-6 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[var(--text-1)] font-semibold flex items-center justify-center text-[12px] tabular-nums shrink-0">
                          {step.step || idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[var(--text-1)] font-sans flex flex-wrap items-center gap-2">
                            <span>{toolLabel}</span>
                            <span className="font-mono text-[12px] px-2 py-0.5 rounded-[2px] bg-[var(--bg)] border border-[var(--border)] text-[var(--text-2)]">
                              {step.tool}
                            </span>
                          </div>
                          {step.timestamp && (
                            <div className="text-[12px] text-[var(--text-3)] mt-0.5 flex items-center gap-1 tabular-nums">
                              <Clock className="w-3 h-3" strokeWidth={1.5} />
                              <span>{new Date(step.timestamp).toLocaleTimeString()}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-[var(--text-2)] shrink-0">
                        <span className="text-[12px] font-mono">
                          {isExpanded ? 'Hide Payload' : 'View Payload'}
                        </span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} strokeWidth={1.5} />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="p-4 border-t border-[var(--border)] bg-[var(--bg)] space-y-3">
                        <div>
                          <div className="text-[12px] uppercase tracking-wider font-semibold text-[var(--text-2)] mb-1">
                            Input Parameters
                          </div>
                          <pre tabIndex={0} className="p-2.5 rounded-[2px] bg-[var(--surface-1)] border border-[var(--border)] text-[12px] text-[var(--text-2)] overflow-x-auto">
                            {JSON.stringify(step.input, null, 2)}
                          </pre>
                        </div>

                        <div>
                          <div className="text-[12px] uppercase tracking-wider font-semibold text-[var(--pass-text)] mb-1">
                            Tool Return Payload
                          </div>
                          <pre tabIndex={0} className="p-2.5 rounded-[2px] bg-[var(--surface-1)] border border-[var(--border)] text-[12px] text-[var(--pass-text)] overflow-x-auto">
                            {JSON.stringify(step.output, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
