import React, { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, GitBranch, Microscope, RefreshCw } from 'lucide-react';
import {
  apiFetch,
  type DashboardStats,
  type ModelMetricsResponse,
  type ModelStatusResponse,
} from '../services/api.ts';

interface DashboardPageProps {
  onNavigate: (path: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [modelStatus, setModelStatus] = useState<ModelStatusResponse | null>(null);
  const [modelMetrics, setModelMetrics] = useState<ModelMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [training, setTraining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, ms, mm] = await Promise.all([
        apiFetch<DashboardStats>('/api/dashboard/stats'),
        apiFetch<ModelStatusResponse>('/api/model/status'),
        apiFetch<ModelMetricsResponse>('/api/model/metrics'),
      ]);
      setStats(s);
      setModelStatus(ms);
      setModelMetrics(mm);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRetrain = async () => {
    setTraining(true);
    setError(null);
    try {
      await apiFetch('/api/model/train', { method: 'POST' });
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Model training failed.');
    } finally {
      setTraining(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="border border-[#232D3F] bg-[#121721] rounded p-8 text-center text-xs text-slate-400">
          Querying PostgreSQL prediction ledger and checkpoint metrics...
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#232D3F] pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-100">
            Researcher Dashboard
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Personal variant analysis metrics retrieved directly from PostgreSQL
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('/analyze')}
            className="inline-flex items-center gap-1.5 rounded bg-teal-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Microscope className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Single Analysis</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/multi-mutation')}
            className="inline-flex items-center gap-1.5 rounded border border-[#2E3B52] bg-[#121721] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GitBranch className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
            <span>Multi-Mutation Graph</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Unified 4-Column KPI Telemetry Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#232D3F] bg-[#121721] divide-y sm:divide-y-0 sm:divide-x divide-[#232D3F] rounded">
        <div className="p-5">
          <p className="text-[11px] font-medium text-slate-400">Total Predictions Performed</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {stats?.totalPredictions ?? 0}
          </p>
          <p className="mt-1 text-[11px] font-mono text-slate-400 tabular-nums">
            Mean confidence {((stats?.avgConfidence ?? 0) * 100).toFixed(1)}%
          </p>
        </div>

        <div className="p-5">
          <p className="text-[11px] font-medium text-slate-400">High-Impact Predictions</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-rose-400 tabular-nums">
            {stats?.highImpact ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Potentially damaging variants</p>
        </div>

        <div className="p-5">
          <p className="text-[11px] font-medium text-slate-400">Uncertain Impact (VUS)</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {stats?.uncertain ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Uncertain functional significance</p>
        </div>

        <div className="p-5">
          <p className="text-[11px] font-medium text-slate-400">Low-Impact / Benign</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {stats?.lowImpact ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Likely tolerated variants</p>
        </div>
      </div>

      {/* Unified Charts Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 border border-[#232D3F] bg-[#121721] divide-y lg:divide-y-0 lg:divide-x divide-[#232D3F] rounded">
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#232D3F] pb-2.5">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Mutation Impact Distribution
            </h2>
            <span className="text-[11px] font-mono text-slate-400">DB Aggregate</span>
          </div>
          <div className="h-56">
            {stats && stats.totalPredictions > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.impactDistribution} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#232D3F" />
                  <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#121721',
                      borderColor: '#2E3B52',
                      color: '#F1F5F9',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                    {stats.impactDistribution.map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-2">
                <p>No predictions saved to your account yet.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('/analyze')}
                  className="text-teal-400 hover:text-teal-300 font-semibold cursor-pointer"
                >
                  Run your first mutation analysis →
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#232D3F] pb-2.5">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Prediction Activity Timeline
            </h2>
            <span className="text-[11px] font-mono text-slate-400">Daily Count</span>
          </div>
          <div className="h-56">
            {stats && stats.activitySeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.activitySeries} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#232D3F" />
                  <XAxis dataKey="date" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#121721',
                      borderColor: '#2E3B52',
                      color: '#F1F5F9',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#14B8A6"
                    fill="#14B8A6"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Activity timeline populates as analyses are saved.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Model Checkpoint Status & Convergence Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#232D3F] bg-[#121721] divide-y lg:divide-y-0 lg:divide-x divide-[#232D3F] rounded">
        <div className="lg:col-span-5 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-[#232D3F] pb-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Active Model Checkpoint
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">{modelStatus?.modelName}</p>
            </div>
            <button
              type="button"
              onClick={handleRetrain}
              disabled={training}
              className="inline-flex items-center gap-1.5 rounded border border-[#2E3B52] bg-[#171E2B] px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:border-slate-500 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3 w-3 ${training ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{training ? 'Training...' : 'Re-train Baseline'}</span>
            </button>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Classification Status</span>
              <span className="font-medium text-teal-400 text-right">{modelStatus?.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Checkpoint Version</span>
              <span className="font-mono text-slate-200">{modelStatus?.modelVersion}</span>
            </div>
            {modelMetrics?.latestMetrics && (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-400">Validation Accuracy</span>
                  <span className="font-mono tabular-nums text-slate-100 font-medium">
                    {(modelMetrics.latestMetrics.validationAccuracy * 100).toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Macro F1 Score</span>
                  <span className="font-mono tabular-nums text-slate-100 font-medium">
                    {modelMetrics.latestMetrics.f1Score.toFixed(4)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Precision / Recall</span>
                  <span className="font-mono tabular-nums text-slate-100 font-medium">
                    {modelMetrics.latestMetrics.precisionScore.toFixed(3)} / {modelMetrics.latestMetrics.recallScore.toFixed(3)}
                  </span>
                </div>
              </>
            )}
          </div>
          <p className="text-[11px] leading-relaxed text-amber-300 border-t border-[#232D3F] pt-3">
            {modelStatus?.disclaimer}
          </p>
        </div>

        <div className="lg:col-span-7 p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#232D3F] pb-2.5">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Training & Validation Cross-Entropy Loss
            </h2>
            <span className="text-[11px] font-mono text-slate-400">Epochs 1–50</span>
          </div>
          <div className="h-48">
            {modelMetrics && modelMetrics.lossHistory.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={modelMetrics.lossHistory} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#232D3F" />
                  <XAxis dataKey="epoch" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#121721',
                      borderColor: '#2E3B52',
                      color: '#F1F5F9',
                      fontSize: '12px',
                    }}
                  />
                  <Line type="monotone" dataKey="trainLoss" name="Train Loss" stroke="#2DD4BF" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="valLoss" name="Val Loss" stroke="#F59E0B" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No training curve recorded.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Prediction History Table */}
      <div className="border border-[#232D3F] bg-[#121721] rounded overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#232D3F] px-5 py-3.5">
          <h2 className="font-display text-sm font-semibold text-slate-100">Recent Variant Analyses</h2>
          <button
            type="button"
            onClick={() => onNavigate('/history')}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-400 hover:text-teal-300 cursor-pointer"
          >
            <span>All Records</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232D3F] bg-[#171E2B] text-slate-300">
              <tr>
                <th className="px-4 py-2.5 font-medium">ID</th>
                <th className="px-4 py-2.5 font-medium">Gene</th>
                <th className="px-4 py-2.5 font-medium">Variant(s)</th>
                <th className="px-4 py-2.5 font-medium">Predicted Impact</th>
                <th className="px-4 py-2.5 font-medium">Confidence</th>
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232D3F]">
              {stats && stats.recentPredictions.length > 0 ? (
                stats.recentPredictions.map((row) => (
                  <tr key={row.id} className="hover:bg-[#171E2B]/60">
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-300">#{row.id}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-100">{row.geneName}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-300">{row.mutationSummary || '—'}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={
                          row.predictedClass.startsWith('High')
                            ? 'text-rose-400 font-medium'
                            : row.predictedClass.startsWith('Low')
                              ? 'text-emerald-400 font-medium'
                              : 'text-amber-400 font-medium'
                        }
                      >
                        {row.predictedClass.startsWith('High')
                          ? '● '
                          : row.predictedClass.startsWith('Low')
                            ? '● '
                            : '▲ '}
                        {row.predictedClass}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-200">
                      {(row.confidenceScore * 100).toFixed(1)}%
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-400">
                      {new Date(row.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/results/${row.id}`)}
                        className="text-teal-400 hover:text-teal-300 font-medium cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No analyses recorded yet. Submit a sequence on the Single Analysis workbench.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
