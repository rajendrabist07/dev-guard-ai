'use client';

import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { AnalyticsData, ToolSourceBreakdown } from '@/lib/db/types';
import { TrendingUp, PieChart as PieIcon, ShieldCheck, Activity } from 'lucide-react';

interface AnalyticsSectionProps {
  analytics?: AnalyticsData;
  loading?: boolean;
}

export default function AnalyticsSection({ analytics, loading = false }: AnalyticsSectionProps) {
  const [activeChartTab, setActiveChartTab] = useState<'timeline' | 'sources' | 'confidence'>('timeline');

  const timeline = analytics?.timeline ?? [];
  const toolSources = analytics?.toolSources ?? [];
  const confidence = analytics?.confidenceDistribution ?? {
    highCount: 0,
    mediumCount: 0,
    lowCount: 0,
    highPercentage: 0,
    mediumPercentage: 0,
    lowPercentage: 0,
  };
  const hasEnoughData = Boolean(analytics?.hasEnoughData && (timeline.length > 0 || toolSources.length > 0));

  const CustomTooltip = ({
    active,
    payload,
    label,
  }: {
    active?: boolean;
    payload?: Array<{ name: string; value: number; color: string }>;
    label?: string;
  }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[var(--surface-1)] border border-[var(--border-strong)] p-3 rounded-[6px] shadow-[var(--shadow-popover)] font-mono text-[12px] space-y-1.5 tabular-nums">
          <p className="text-[var(--text-1)] font-semibold mb-1 border-b border-[var(--border)] pb-1">{label}</p>
          {payload.map((entry, index) => (
            <div key={`item-${index}`} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5" style={{ color: entry.color }}>
                <span className="w-2 h-2 rounded-[2px]" style={{ backgroundColor: entry.color }} />
                <span className="capitalize">{entry.name}:</span>
              </span>
              <span className="font-semibold text-[var(--text-1)]">{entry.value}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  const CustomPieTooltip = ({
    active,
    payload,
  }: {
    active?: boolean;
    payload?: Array<{ payload: ToolSourceBreakdown }>;
  }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-[var(--surface-1)] border border-[var(--border-strong)] p-3 rounded-[6px] shadow-[var(--shadow-popover)] font-mono text-[12px] space-y-1 tabular-nums">
          <p className="text-[var(--text-1)] font-semibold">{data.name}</p>
          <div className="flex items-center justify-between gap-4 text-[var(--text-2)]">
            <span>Findings:</span>
            <span className="font-semibold text-[var(--text-1)]">{data.count}</span>
          </div>
          <div className="flex items-center justify-between gap-4 text-[var(--text-2)]">
            <span>Share:</span>
            <span className="font-semibold text-[var(--text-1)]">{data.percentage}%</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--text-2)] shrink-0" strokeWidth={1.5} />
            <h2 className="text-[18px] font-semibold text-[var(--text-1)]">Security findings analytics</h2>
          </div>
          <p className="text-[13px] text-[var(--text-2)] mt-0.5">
            Vulnerability frequency, AST linter flags, and review velocity over time.
          </p>
        </div>

        <div className="flex flex-wrap items-center bg-[var(--surface-2)] border border-[var(--border)] rounded-[4px] p-1 self-start sm:self-center gap-1">
          <button
            type="button"
            onClick={() => setActiveChartTab('timeline')}
            className={`px-3 py-2 min-h-[44px] rounded-[4px] text-[12px] font-medium flex items-center gap-1.5 border transition-[background-color,color,border-color] duration-[120ms] ease-out ${
              activeChartTab === 'timeline'
                ? 'bg-[var(--surface-1)] text-[var(--text-1)] border-[var(--border-strong)]'
                : 'text-[var(--text-2)] hover:text-[var(--text-1)] border-transparent'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Timeline</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveChartTab('sources')}
            className={`px-3 py-2 min-h-[44px] rounded-[4px] text-[12px] font-medium flex items-center gap-1.5 border transition-[background-color,color,border-color] duration-[120ms] ease-out ${
              activeChartTab === 'sources'
                ? 'bg-[var(--surface-1)] text-[var(--text-1)] border-[var(--border-strong)]'
                : 'text-[var(--text-2)] hover:text-[var(--text-1)] border-transparent'
            }`}
          >
            <PieIcon className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Tool Breakdown</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveChartTab('confidence')}
            className={`px-3 py-2 min-h-[44px] rounded-[4px] text-[12px] font-medium flex items-center gap-1.5 border transition-[background-color,color,border-color] duration-[120ms] ease-out ${
              activeChartTab === 'confidence'
                ? 'bg-[var(--surface-1)] text-[var(--text-1)] border-[var(--border-strong)]'
                : 'text-[var(--text-2)] hover:text-[var(--text-1)] border-transparent'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Confidence</span>
          </button>
        </div>
      </div>

      <div className="bg-[var(--surface-1)] border border-[var(--border)] rounded-[6px] p-5 overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-[var(--text-2)] text-[12px] font-mono space-y-2">
            <div>Aggregating review analytics...</div>
          </div>
        ) : !hasEnoughData ? (
          <div className="py-10 px-4 text-center max-w-md mx-auto space-y-3">
            <div className="w-11 h-11 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center mx-auto text-[var(--text-2)]">
              <ShieldCheck className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-[14px] font-semibold text-[var(--text-1)]">Collecting telemetry for visual analytics</h3>
            <p className="text-[13px] text-[var(--text-2)] leading-relaxed">
              Charts plot severity trends and tool attribution as PR reviews are processed on your connected repositories.
            </p>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-mono text-[var(--text-2)] bg-[var(--surface-2)] border border-[var(--border)] px-3 py-1.5 rounded-[4px]">
              <Activity className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Supabase telemetry tracking enabled</span>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {activeChartTab === 'timeline' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-2)] font-mono">
                  <span>Findings by Severity (30-Day Window)</span>
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--critical)]" /> Critical
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--warning)]" /> Warning
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--info)]" /> Info
                    </span>
                  </div>
                </div>

                <div className="w-full h-64 sm:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={timeline} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="date" stroke="var(--text-3)" fontSize={12} tickLine={false} />
                      <YAxis stroke="var(--text-3)" fontSize={12} allowDecimals={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="critical" name="Critical" fill="#F2555A" stackId="a" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="warning" name="Warning" fill="#E5A53B" stackId="a" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="info" name="Info" fill="#5B9DF5" stackId="a" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <table className="sr-only">
                  <caption>Findings by Severity (30-Day Timeline)</caption>
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Critical</th>
                      <th scope="col">Warning</th>
                      <th scope="col">Info</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeline.map((row, i) => (
                      <tr key={i}>
                        <td>{row.date}</td>
                        <td>{row.critical}</td>
                        <td>{row.warning}</td>
                        <td>{row.info}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : activeChartTab === 'sources' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-2)] font-mono tabular-nums">
                  <span>Findings Attribution by Tool</span>
                  <span>{analytics?.totalFindingsAnalyzed ?? 0} Total Verified Findings</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  <div className="w-full h-56 sm:h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={toolSources}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={4}
                          dataKey="count"
                        >
                          {toolSources.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} stroke="var(--bg)" strokeWidth={2} />
                          ))}
                        </Pie>
                        <Tooltip content={<CustomPieTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-3">
                    {toolSources.map((item) => (
                      <div
                        key={item.tool}
                        className="p-3 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-3 h-3 rounded-[2px] shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="text-[13px] font-medium text-[var(--text-1)] truncate">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-3 text-[12px] font-mono tabular-nums shrink-0">
                          <span className="text-[var(--text-2)]">{item.count} findings</span>
                          <span className="font-semibold px-2 py-0.5 rounded-[2px] bg-[var(--surface-3)]" style={{ color: item.color }}>
                            {item.percentage}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-2)] font-mono">
                  <span>Finding Confidence Distribution</span>
                  <span>Corroboration-Calibrated</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] space-y-2">
                    <div className="flex items-center justify-between text-[12px] text-[var(--pass-text)] font-medium">
                      <span>High Confidence</span>
                      <span className="font-mono font-semibold tabular-nums">{confidence.highPercentage}%</span>
                    </div>
                    <div className="text-[24px] font-semibold text-[var(--text-1)] font-mono tabular-nums">{confidence.highCount}</div>
                    <p className="text-[12px] text-[var(--text-2)]">
                      Corroborated by 2+ independent tools or deterministic CVE lookups.
                    </p>
                  </div>

                  <div className="p-4 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] space-y-2">
                    <div className="flex items-center justify-between text-[12px] text-[var(--info-text)] font-medium">
                      <span>Medium Confidence</span>
                      <span className="font-mono font-semibold tabular-nums">{confidence.mediumPercentage}%</span>
                    </div>
                    <div className="text-[24px] font-semibold text-[var(--text-1)] font-mono tabular-nums">{confidence.mediumCount}</div>
                    <p className="text-[12px] text-[var(--text-2)]">
                      Single-tool critical AST pattern match with direct fix recommendation.
                    </p>
                  </div>

                  <div className="p-4 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] space-y-2">
                    <div className="flex items-center justify-between text-[12px] text-[var(--warning-text)] font-medium">
                      <span>Low Confidence (Hedged)</span>
                      <span className="font-mono font-semibold tabular-nums">{confidence.lowPercentage}%</span>
                    </div>
                    <div className="text-[24px] font-semibold text-[var(--text-1)] font-mono tabular-nums">{confidence.lowCount}</div>
                    <p className="text-[12px] text-[var(--text-2)]">
                      Single-source static heuristic. Routed for human engineer judgment.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
