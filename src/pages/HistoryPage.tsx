import React, { useCallback, useEffect, useState } from 'react';
import { Download, Eye, Search, Trash2 } from 'lucide-react';
import { apiFetch, downloadPdfReport } from '../services/api.ts';

interface HistoryItem {
  id: number;
  geneName: string;
  predictedClass: string;
  confidenceScore: number;
  uncertaintyScore: number;
  modelVersion: string;
  isMultiMutation: boolean;
  createdAt: string;
  mutations: Array<{
    mutationIdLabel: string | null;
    mutationPosition: number;
    referenceNucleotide: string;
    alternateNucleotide: string;
    mutationType: string;
  }>;
}

interface HistoryPageProps {
  onNavigate: (path: string) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ onNavigate }) => {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [impactFilter, setImpactFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (impactFilter !== 'all') params.set('impact', impactFilter);
      params.set('sort', sortBy);
      const res = await apiFetch<{ predictions: HistoryItem[] }>(`/api/predict/history?${params.toString()}`);
      setItems(res.predictions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load prediction history.');
    } finally {
      setLoading(false);
    }
  }, [search, impactFilter, sortBy]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/predict/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete prediction.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#232D3F] pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-100">
            Prediction Archive
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Search, filter, inspect, or export your saved PostgreSQL genetic mutation analyses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/analyze')}
          className="rounded bg-teal-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 cursor-pointer whitespace-nowrap shrink-0"
        >
          New Mutation Analysis
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 border border-[#232D3F] bg-[#121721] rounded p-3.5">
        <div className="sm:col-span-5 relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by gene, mutation ID, or type..."
            className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-4">
          <select
            aria-label="Filter by impact class"
            value={impactFilter}
            onChange={(e) => setImpactFilter(e.target.value)}
            className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-1.5 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
          >
            <option value="all">All Impact Categories</option>
            <option value="High / Potentially Damaging">High / Potentially Damaging</option>
            <option value="Uncertain Functional Impact">Uncertain Functional Impact</option>
            <option value="Low / Likely Benign">Low / Likely Benign</option>
          </select>
        </div>

        <div className="sm:col-span-3">
          <select
            aria-label="Sort predictions"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-1.5 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="confidence_desc">Highest Confidence</option>
            <option value="confidence_asc">Lowest Confidence</option>
          </select>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="border border-[#232D3F] bg-[#121721] rounded overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232D3F] bg-[#171E2B] text-slate-300">
              <tr>
                <th className="px-4 py-2.5 font-medium">ID</th>
                <th className="px-4 py-2.5 font-medium">Gene</th>
                <th className="px-4 py-2.5 font-medium">Mutation Info</th>
                <th className="px-4 py-2.5 font-medium">Prediction Category</th>
                <th className="px-4 py-2.5 font-medium">Confidence</th>
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232D3F]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    Loading prediction records...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No matching prediction records found.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const mutSummary = item.mutations
                    .map((m) => `${m.referenceNucleotide}${m.mutationPosition}${m.alternateNucleotide} (${m.mutationType})`)
                    .join(' · ');

                  return (
                    <tr key={item.id} className="hover:bg-[#171E2B]/60">
                      <td className="px-4 py-2.5 font-mono tabular-nums text-slate-300">#{item.id}</td>
                      <td className="px-4 py-2.5 font-semibold text-slate-100">{item.geneName}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-300 max-w-xs truncate" title={mutSummary}>
                        {mutSummary || '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={
                            item.predictedClass.startsWith('High')
                              ? 'text-rose-400 font-medium'
                              : item.predictedClass.startsWith('Low')
                                ? 'text-emerald-400 font-medium'
                                : 'text-amber-400 font-medium'
                          }
                        >
                          {item.predictedClass.startsWith('High')
                            ? '● '
                            : item.predictedClass.startsWith('Low')
                              ? '● '
                              : '▲ '}
                          {item.predictedClass}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-slate-200">
                        {(item.confidenceScore * 100).toFixed(1)}%
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-slate-400">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-3">
                          <button
                            type="button"
                            onClick={() => onNavigate(`/results/${item.id}`)}
                            title="View Details"
                            className="inline-flex items-center gap-1 text-teal-400 hover:text-teal-300 font-medium cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Inspect</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadPdfReport(item.id, item.geneName)}
                            title="Download PDF Report"
                            className="text-slate-400 hover:text-slate-100 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            title="Delete Record"
                            className="text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
