import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Download, ShieldAlert } from 'lucide-react';
import { apiFetch, downloadPdfReport, type PredictionDetail } from '../services/api.ts';
import { SequenceDiffViewer } from '../components/SequenceDiffViewer.tsx';
import { MutationGraphSvg, type GraphEdgeItem } from '../components/MutationGraphSvg.tsx';

interface ResultsPageProps {
  predictionId: number;
  onNavigate: (path: string) => void;
}

export const ResultsPage: React.FC<ResultsPageProps> = ({ predictionId, onNavigate }) => {
  const [data, setData] = useState<PredictionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    apiFetch<PredictionDetail>(`/api/predict/${predictionId}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load prediction results.'))
      .finally(() => setLoading(false));
  }, [predictionId]);

  const handleDownloadPdf = async () => {
    if (!data) return;
    setDownloading(true);
    try {
      await downloadPdfReport(data.id, data.sequence.geneName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download PDF report.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="border border-[#232D3F] bg-[#121721] rounded p-10 text-center text-xs text-slate-400">
          Loading variant analysis dossier #{predictionId}...
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-4">
        <div role="alert" className="rounded border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200">
          {error ?? 'Prediction not found.'}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/history')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-400 hover:text-teal-300 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Prediction History</span>
        </button>
      </div>
    );
  }

  const { prediction, sequence, mutations, interactions } = data;
  const primaryMut = mutations[0];
  const expl = prediction.explanation;

  const uncertaintyLevel =
    prediction.uncertaintyScore < 0.28
      ? 'Low'
      : prediction.uncertaintyScore < 0.52
        ? 'Moderate'
        : 'High';

  const impactColor = prediction.predictedClass.startsWith('High')
    ? 'text-rose-400'
    : prediction.predictedClass.startsWith('Low')
      ? 'text-emerald-400'
      : 'text-amber-400';

  const probData = [
    { name: 'Low / Benign', probability: Number((expl.classProbabilities.lowBenign * 100).toFixed(1)), fill: '#10B981' },
    { name: 'Uncertain (VUS)', probability: Number((expl.classProbabilities.uncertain * 100).toFixed(1)), fill: '#F59E0B' },
    { name: 'High / Damaging', probability: Number((expl.classProbabilities.highDamaging * 100).toFixed(1)), fill: '#F43F5E' },
  ];

  const attentionData = (expl.importantRegions ?? []).map((r) => ({
    label: `${r.token} (${r.index})`,
    weight: Number((r.weight * 100).toFixed(2)),
    isMutationSite: r.isMutationSite,
  }));

  const graphEdges: GraphEdgeItem[] = interactions.map((edge, idx) => ({
    source: `M${(idx % Math.max(1, mutations.length)) + 1}`,
    target: `M${((idx + 1) % Math.max(1, mutations.length)) + 1}`,
    mutationPair: edge.mutationPair,
    interactionScore: edge.interactionScore,
    interactionResult: edge.interactionResult,
    evidenceType: edge.evidenceType,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#232D3F] pb-5">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onNavigate('/history')}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-teal-400 cursor-pointer mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Prediction History</span>
          </button>
          <h1 className="font-display text-2xl font-bold text-slate-100">
            Analysis Dossier #{data.id} — {sequence.geneName}
          </h1>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
            <span>Variant ID: {primaryMut?.mutationIdLabel || 'Unassigned'}</span>
            <span aria-hidden="true">·</span>
            <span>Model: {prediction.modelVersion}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{new Date(prediction.createdAt).toLocaleString()}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={downloading}
          className="inline-flex items-center gap-1.5 rounded bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{downloading ? 'Generating PDF...' : 'Download PDF Report'}</span>
        </button>
      </div>

      {/* Unified 4-Column Outcome Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#232D3F] bg-[#121721] divide-y sm:divide-y-0 sm:divide-x divide-[#232D3F] rounded">
        <div className="p-5">
          <p className="text-[11px] text-slate-400">Predicted Functional Impact</p>
          <p className={`mt-1.5 font-display text-base font-bold ${impactColor}`}>
            {prediction.predictedClass}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {prediction.isMultiMutation ? 'Multi-Mutation Graph Mode' : primaryMut?.mutationType}
          </p>
        </div>

        <div className="p-5">
          <p className="text-[11px] text-slate-400">Prediction Confidence</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {(prediction.confidenceScore * 100).toFixed(1)}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Calibrated Softmax Mean</p>
        </div>

        <div className="p-5">
          <p className="text-[11px] text-slate-400">Uncertainty Level</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {(prediction.uncertaintyScore * 100).toFixed(1)}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">{uncertaintyLevel} Epistemic Entropy</p>
        </div>

        <div className="p-5">
          <p className="text-[11px] text-slate-400">Mutation Coordinates</p>
          <p className="mt-1.5 font-mono text-lg font-bold text-teal-400 tabular-nums">
            Pos {primaryMut?.mutationPosition ?? '—'} ({primaryMut?.referenceNucleotide}→{primaryMut?.alternateNucleotide})
          </p>
          <p className="mt-1 text-[11px] text-slate-400 truncate">
            {primaryMut?.annotation || 'No domain annotation'}
          </p>
        </div>
      </div>

      {/* Probability Chart & Sequence Alignment Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#232D3F] bg-[#121721] divide-y lg:divide-y-0 lg:divide-x divide-[#232D3F] rounded">
        <div className="lg:col-span-5 p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-slate-100 border-b border-[#232D3F] pb-2">
            Class Probability Distribution (%)
          </h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={probData} layout="vertical" margin={{ top: 4, right: 20, left: 20, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#232D3F" />
                <XAxis type="number" domain={[0, 100]} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={115} tick={{ fill: '#CBD5E1', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#121721',
                    borderColor: '#2E3B52',
                    color: '#F1F5F9',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="probability" radius={[0, 2, 2, 0]}>
                  {probData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#232D3F] pb-2">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Original vs. Mutated DNA Sequence Alignment
            </h2>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              {sequence.referenceSequence.length} bp REF · {sequence.mutatedSequence.length} bp MUT
            </span>
          </div>
          <SequenceDiffViewer
            referenceSequence={sequence.referenceSequence}
            mutatedSequence={sequence.mutatedSequence}
            mutationPosition={primaryMut?.mutationPosition ?? 1}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-[11px] font-mono pt-1">
            <div className="rounded bg-[#0B0E14] border border-[#232D3F] p-2.5 break-all text-slate-300">
              <span className="block text-slate-200 font-semibold mb-0.5">Reference Excerpt</span>
              {sequence.referenceSequence.slice(0, 120)}{sequence.referenceSequence.length > 120 ? '...' : ''}
            </div>
            <div className="rounded bg-teal-950/30 border border-teal-500/40 p-2.5 break-all text-teal-200">
              <span className="block text-teal-400 font-semibold mb-0.5">Mutated Excerpt</span>
              {sequence.mutatedSequence.slice(0, 120)}{sequence.mutatedSequence.length > 120 ? '...' : ''}
            </div>
          </div>
        </div>
      </div>

      {/* AI Explanation Dossier */}
      <section className="border border-[#232D3F] bg-[#121721] rounded p-6 space-y-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-[#232D3F] pb-3">
          <h2 className="font-display text-lg font-bold text-slate-100">AI Explanation</h2>
          <span className="text-xs font-mono font-medium text-teal-400 tabular-nums">
            Transformer Δz = {expl.transformerDeltaNorm.toFixed(3)} · GNN Activation = {expl.gnnActivationScore.toFixed(3)}
          </span>
        </div>

        <p className="text-sm leading-relaxed text-slate-300">{expl.summary}</p>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 border-t border-[#232D3F] pt-5">
          <div className="space-y-2.5">
            <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-300">
              Important Sequence Regions (3-mer Attention Weights)
            </h3>
            <div className="h-56 rounded border border-[#232D3F] bg-[#0B0E14] p-3">
              {attentionData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={attentionData} margin={{ top: 8, right: 12, left: -16, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#232D3F" />
                    <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 10 }} angle={-20} textAnchor="end" />
                    <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#121721',
                        borderColor: '#2E3B52',
                        color: '#F1F5F9',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="weight" name="Attention %" radius={[2, 2, 0, 0]}>
                      {attentionData.map((d, i) => (
                        <Cell key={i} fill={d.isMutationSite ? '#14B8A6' : '#475569'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No token attention profile available.
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-300">
              Model Feature Attribution Breakdown
            </h3>
            <div className="rounded border border-[#232D3F] bg-[#0B0E14] divide-y divide-[#232D3F]">
              {expl.featureAttributions.map((attr, idx) => (
                <div key={idx} className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-medium text-slate-100">{attr.feature}</p>
                    <p className="text-slate-400 mt-0.5">{attr.value}</p>
                  </div>
                  <span
                    className={`font-mono font-semibold tabular-nums shrink-0 ${
                      attr.contribution > 0.2
                        ? 'text-rose-400'
                        : attr.contribution < -0.1
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                    }`}
                  >
                    {attr.contribution >= 0 ? '+' : ''}
                    {attr.contribution.toFixed(3)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-[#232D3F] pt-4 space-y-1.5">
          <p className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Model Limitations & Scope</span>
          </p>
          <ul className="list-disc pl-5 space-y-1 text-xs text-slate-400">
            {expl.limitations.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
        </div>
      </section>

      {prediction.isMultiMutation && expl.graphNodes && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-100">
            Multi-Mutation Interaction Graph
          </h2>
          <MutationGraphSvg nodes={expl.graphNodes} edges={graphEdges} />
        </section>
      )}
    </div>
  );
};
