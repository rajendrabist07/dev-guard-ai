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
        <div className="bg-[#111114] border border-white/[0.12] p-3 rounded-xl shadow-xl font-mono text-xs space-y-1.5 tabular-nums">
          <p className="text-zinc-200 font-semibold mb-1 border-b border-white/[0.08] pb-1">{label}</p>
          {payload.map((entry, index) => (
            <div key={`item-${index}`} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5" style={{ color: entry.color }}>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
                <span className="capitalize">{entry.name}:</span>
              </span>
              <span className="font-semibold text-zinc-100">{entry.value}</span>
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
        <div className="bg-[#111114] border border-white/[0.12] p-3 rounded-xl shadow-xl font-mono text-xs space-y-1 tabular-nums">
          <p className="text-zinc-100 font-semibold">{data.name}</p>
          <div className="flex items-center justify-between gap-4 text-zinc-300">
            <span>Findings:</span>
            <span className="font-semibold text-indigo-400">{data.count}</span>
          </div>
          <div className="flex items-center justify-between gap-4 text-zinc-300">
            <span>Share:</span>
            <span className="font-semibold text-sky-400">{data.percentage}%</span>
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
            <TrendingUp className="w-5 h-5 text-indigo-400 shrink-0" />
            <h2 className="text-lg font-semibold text-zinc-100 tracking-tight">Security Findings Analytics &amp; Trends</h2>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            Empirical telemetry showing vulnerability frequency, AST linter flags, and review velocity over time
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap items-center bg-[#111114] border border-white/[0.08] rounded-xl p-1 self-start sm:self-center gap-1">
          <button
            type="button"
            onClick={() => setActiveChartTab('timeline')}
            className={`px-3 py-2 min-h-[44px] rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              activeChartTab === 'timeline'
                ? 'bg-indigo-500 text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Timeline</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveChartTab('sources')}
            className={`px-3 py-2 min-h-[44px] rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              activeChartTab === 'sources'
                ? 'bg-indigo-500 text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <PieIcon className="w-3.5 h-3.5" />
            <span>Tool Breakdown</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveChartTab('confidence')}
            className={`px-3 py-2 min-h-[44px] rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              activeChartTab === 'confidence'
                ? 'bg-indigo-500 text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Confidence</span>
          </button>
        </div>
      </div>

      {/* Main Analytics Container */}
      <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-5 sm:p-6 overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-zinc-400 text-xs font-mono space-y-3">
            <div className="w-7 h-7 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <div>Aggregating review analytics &amp; trend data...</div>
          </div>
        ) : !hasEnoughData ? (
          <div className="py-10 px-4 text-center max-w-md mx-auto space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#18181c] border border-white/[0.08] flex items-center justify-center mx-auto text-indigo-400">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-zinc-100">Collecting Telemetry for Visual Analytics</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Charts automatically plot severity trends (Critical, Warning, Info) and tool attribution (AST Linter vs OSV CVEs vs Tests) as PR reviews are processed on your connected repositories.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-300 bg-[#18181c] border border-white/[0.08] px-3 py-1.5 rounded-xl">
              <Activity className="w-3.5 h-3.5 text-indigo-400" />
              <span>Real-time Supabase telemetry tracking enabled</span>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {activeChartTab === 'timeline' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 font-mono">
                  <span>Findings by Severity (30-Day Window)</span>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded bg-rose-500" /> Critical
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded bg-amber-500" /> Warning
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded bg-sky-500" /> Info
                    </span>
                  </div>
                </div>

                <div className="w-full h-64 sm:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={timeline} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                      <XAxis dataKey="date" stroke="#a1a1aa" fontSize={11} tickLine={false} />
                      <YAxis stroke="#a1a1aa" fontSize={11} allowDecimals={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="critical" name="Critical" fill="#f43f5e" stackId="a" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="warning" name="Warning" fill="#f59e0b" stackId="a" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="info" name="Info" fill="#0ea5e9" stackId="a" radius={[4, 4, 0, 0]} />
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
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 font-mono tabular-nums">
                  <span>Empirical Findings Attribution by Tool</span>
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
                            <Cell key={`cell-${index}`} fill={entry.color} stroke="#09090b" strokeWidth={2} />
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
                        className="p-3 rounded-xl bg-[#18181c] border border-white/[0.08] flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-3 h-3 rounded-md shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="text-xs font-semibold text-zinc-200 truncate">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
                          <span className="text-zinc-400">{item.count} findings</span>
                          <span className="font-semibold px-2 py-0.5 rounded bg-[#202026]" style={{ color: item.color }}>
                            {item.percentage}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <table className="sr-only">
                  <caption>Tool Breakdown Statistics</caption>
                  <thead>
                    <tr>
                      <th scope="col">Tool Name</th>
                      <th scope="col">Count</th>
                      <th scope="col">Percentage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {toolSources.map((item, i) => (
                      <tr key={i}>
                        <td>{item.name}</td>
                        <td>{item.count}</td>
                        <td>{item.percentage}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 font-mono">
                  <span>Finding Confidence Distribution (Corroboration-Calibrated)</span>
                  <span>Selective Autonomy Telemetry</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-[#18181c] border border-white/[0.08] space-y-2">
                    <div className="flex items-center justify-between text-xs text-emerald-400 font-semibold">
                      <span>High Confidence</span>
                      <span className="font-mono text-emerald-300 font-semibold tabular-nums">{confidence.highPercentage}%</span>
                    </div>
                    <div className="text-2xl font-bold text-zinc-100 font-mono tabular-nums">{confidence.highCount}</div>
                    <p className="text-xs text-zinc-400">
                      Corroborated by 2+ independent tools or deterministic CVE lookups.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#18181c] border border-white/[0.08] space-y-2">
                    <div className="flex items-center justify-between text-xs text-sky-400 font-semibold">
                      <span>Medium Confidence</span>
                      <span className="font-mono text-sky-300 font-semibold tabular-nums">{confidence.mediumPercentage}%</span>
                    </div>
                    <div className="text-2xl font-bold text-zinc-100 font-mono tabular-nums">{confidence.mediumCount}</div>
                    <p className="text-xs text-zinc-400">
                      Single-tool critical AST pattern match with direct fix recommendation.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#18181c] border border-white/[0.08] space-y-2">
                    <div className="flex items-center justify-between text-xs text-amber-400 font-semibold">
                      <span>Low Confidence (Hedged)</span>
                      <span className="font-mono text-amber-300 font-semibold tabular-nums">{confidence.lowPercentage}%</span>
                    </div>
                    <div className="text-2xl font-bold text-zinc-100 font-mono tabular-nums">{confidence.lowCount}</div>
                    <p className="text-xs text-zinc-400">
                      Single-source static heuristic. Explicitly routed for human engineer judgment.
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
