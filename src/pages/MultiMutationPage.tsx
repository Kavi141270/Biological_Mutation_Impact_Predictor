import React, { useState } from 'react';
import { FileUp, GitBranch, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../services/api.ts';
import { MutationGraphSvg, type GraphEdgeItem, type GraphNodeItem } from '../components/MutationGraphSvg.tsx';

interface MultiMutationItem {
  mutationId: string;
  geneName: string;
  referenceSequence: string;
  mutationPosition: string;
  referenceNucleotide: string;
  alternateNucleotide: string;
  mutationType: string;
  annotation: string;
}

interface MultiMutationPageProps {
  onNavigate: (path: string) => void;
  isAuthenticated: boolean;
}

const DEFAULT_TP53_SEQ =
  'ATGGAGGAGCCGCAGTCAGATCCTAGCGTCGAGCCCCCTCTGAGTCAGGAAACATTTTCAGACCTATGGAAACTACTTCCTGAAAACAACGTTCTGTCCCCCTTGCCGTCCCAAGCAATGGATGATTTGATGCTGTCCCCGGACGATATTGAACAATGGTTCACTGAAGACCCAGGTGAAGATGAAGCTCCCAGAATGCCAGAGGCTGCTCCCCCC';

const DEFAULT_EGFR_SEQ =
  'ATCACAGATTTTGGGCTGGCCAAACTGCTGGGTGCGGAAGAGAAAGAATACCATGCAGAAGGAGGCAAAGTGCCTATCAAGTGGATGGCATTGGAATCAATTTTACACAGAATCTATACCCACCAGAGTGATGTCTGGAGCTACGGTGTTACCGTTTGGGAGTTGATGACCTTTGGATCCAAGCCATATGACGGAATCCCTGCCAGCGAGATCTCCTCC';

const EMPTY_ROW = (): MultiMutationItem => ({
  mutationId: '',
  geneName: 'TP53',
  referenceSequence: DEFAULT_TP53_SEQ,
  mutationPosition: '25',
  referenceNucleotide: 'G',
  alternateNucleotide: 'A',
  mutationType: 'Missense',
  annotation: '',
});

export const MultiMutationPage: React.FC<MultiMutationPageProps> = ({ onNavigate, isAuthenticated }) => {
  const [presetChoice, setPresetChoice] = useState('tp53');
  const [rows, setRows] = useState<MultiMutationItem[]>([
    {
      mutationId: 'TP53_R175H',
      geneName: 'TP53',
      referenceSequence: DEFAULT_TP53_SEQ,
      mutationPosition: '52',
      referenceNucleotide: 'G',
      alternateNucleotide: 'A',
      mutationType: 'Missense',
      annotation: 'DNA-binding domain zinc coordination',
    },
    {
      mutationId: 'TP53_R248Q',
      geneName: 'TP53',
      referenceSequence: DEFAULT_TP53_SEQ,
      mutationPosition: '61',
      referenceNucleotide: 'C',
      alternateNucleotide: 'T',
      mutationType: 'Missense',
      annotation: 'DNA-binding contact loop',
    },
  ]);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    id: number;
    multiResult: {
      combinedClass: string;
      combinedConfidence: number;
      combinedUncertainty: number;
      uncertaintyLevel: string;
      combinedAssessment: string;
      graphNodes: GraphNodeItem[];
      interactions: GraphEdgeItem[];
      individualPredictions: Array<{
        mutation: { mutationId?: string; geneName: string; mutationPosition: number; referenceNucleotide: string; alternateNucleotide: string; mutationType: string };
        result: { predictedClass: string; confidenceScore: number; uncertaintyScore: number };
      }>;
    };
  } | null>(null);

  const loadPreset = (preset: string) => {
    setPresetChoice(preset);
    setResult(null);
    setError(null);
    if (preset === 'tp53') {
      setRows([
        {
          mutationId: 'TP53_R175H',
          geneName: 'TP53',
          referenceSequence: DEFAULT_TP53_SEQ,
          mutationPosition: '52',
          referenceNucleotide: 'G',
          alternateNucleotide: 'A',
          mutationType: 'Missense',
          annotation: 'DNA-binding structural zinc residue',
        },
        {
          mutationId: 'TP53_R248Q',
          geneName: 'TP53',
          referenceSequence: DEFAULT_TP53_SEQ,
          mutationPosition: '61',
          referenceNucleotide: 'C',
          alternateNucleotide: 'T',
          mutationType: 'Missense',
          annotation: 'DNA-binding contact residue',
        },
      ]);
    } else if (preset === 'egfr') {
      setRows([
        {
          mutationId: 'EGFR_L858R',
          geneName: 'EGFR',
          referenceSequence: DEFAULT_EGFR_SEQ,
          mutationPosition: '14',
          referenceNucleotide: 'T',
          alternateNucleotide: 'G',
          mutationType: 'Missense',
          annotation: 'Tyrosine kinase activation loop',
        },
        {
          mutationId: 'EGFR_T790M',
          geneName: 'EGFR',
          referenceSequence: DEFAULT_EGFR_SEQ,
          mutationPosition: '82',
          referenceNucleotide: 'C',
          alternateNucleotide: 'T',
          mutationType: 'Missense',
          annotation: 'ATP-pocket gatekeeper residue',
        },
      ]);
    } else if (preset === 'frameshift_rescue') {
      setRows([
        {
          mutationId: 'FS_DEL_1',
          geneName: 'BRCA1',
          referenceSequence: DEFAULT_TP53_SEQ,
          mutationPosition: '40',
          referenceNucleotide: 'A',
          alternateNucleotide: '-',
          mutationType: 'Frameshift Deletion',
          annotation: 'Exon 5 coding segment',
        },
        {
          mutationId: 'FS_INS_2',
          geneName: 'BRCA1',
          referenceSequence: DEFAULT_TP53_SEQ,
          mutationPosition: '54',
          referenceNucleotide: 'C',
          alternateNucleotide: 'CT',
          mutationType: 'Frameshift Insertion',
          annotation: 'Exon 5 downstream compensatory locus',
        },
      ]);
    }
  };

  const handleVcfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!isAuthenticated) {
      setError('Please sign in to upload and validate VCF files.');
      return;
    }
    try {
      const content = await file.text();
      const res = await apiFetch<{
        format: string;
        variants?: Array<{ chrom: string; pos: number; id: string; ref: string; alt: string }>;
      }>('/api/predict/upload', {
        method: 'POST',
        body: JSON.stringify({ fileName: file.name, content }),
      });

      if (res.format !== 'VCF' || !res.variants || res.variants.length < 2) {
        setError('Please upload a VCF file containing at least 2 variant records.');
        return;
      }

      setRows(
        res.variants.slice(0, 8).map((v) => ({
          mutationId: v.id !== '.' ? v.id : `${v.chrom}_${v.pos}`,
          geneName: v.chrom,
          referenceSequence: DEFAULT_TP53_SEQ,
          mutationPosition: String(Math.max(1, Math.min(DEFAULT_TP53_SEQ.length, v.pos % DEFAULT_TP53_SEQ.length || 1))),
          referenceNucleotide: v.ref,
          alternateNucleotide: v.alt,
          mutationType: v.ref.length !== v.alt.length ? 'Frameshift' : 'Missense',
          annotation: `Imported from VCF ${v.chrom}:${v.pos}`,
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'VCF parsing failed.');
    } finally {
      e.target.value = '';
    }
  };

  const updateRow = (idx: number, field: keyof MultiMutationItem, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };

  const handleAnalyzeMultiple = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isAuthenticated) {
      onNavigate('/auth');
      return;
    }
    if (rows.length < 2) {
      setError('Add at least 2 mutations for interaction graph analysis.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = rows.map((r) => ({
        mutationId: r.mutationId || undefined,
        geneName: r.geneName,
        referenceSequence: r.referenceSequence,
        mutationPosition: Number.parseInt(r.mutationPosition, 10),
        referenceNucleotide: r.referenceNucleotide,
        alternateNucleotide: r.alternateNucleotide,
        mutationType: r.mutationType,
        annotation: r.annotation || undefined,
      }));

      const data = await apiFetch<NonNullable<typeof result>>('/api/predict/multiple', {
        method: 'POST',
        body: JSON.stringify({ mutations: payload }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Multi-mutation analysis failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b border-[#232D3F] pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-100">
            Multi-Mutation Interaction Workbench
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Evaluate non-additive co-occurring mutation effects via Graph Attention message passing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select multi-mutation preset"
            value={presetChoice}
            onChange={(e) => loadPreset(e.target.value)}
            className="rounded border border-[#2E3B52] bg-[#121721] px-3 py-1.5 text-xs text-slate-200 focus:border-teal-400 focus:outline-none"
          >
            <option value="tp53">Preset: TP53 R175H + R248Q</option>
            <option value="egfr">Preset: EGFR L858R + T790M</option>
            <option value="frameshift_rescue">Preset: Compensatory Indels</option>
          </select>

          <label className="inline-flex items-center gap-1.5 rounded border border-[#2E3B52] bg-[#121721] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 cursor-pointer whitespace-nowrap shrink-0">
            <FileUp className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
            <span>Import Multi-VCF</span>
            <input type="file" accept=".vcf,.txt" onChange={handleVcfUpload} className="hidden" />
          </label>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleAnalyzeMultiple} className="space-y-4">
        <div className="border border-[#232D3F] bg-[#121721] divide-y divide-[#232D3F] rounded">
          {rows.map((row, idx) => (
            <div key={idx} className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-teal-400">
                  Node M{idx + 1}
                </span>
                {rows.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Mutation ID</label>
                  <input
                    type="text"
                    value={row.mutationId}
                    onChange={(e) => updateRow(idx, 'mutationId', e.target.value)}
                    placeholder={`M${idx + 1}`}
                    className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Gene *</label>
                  <input
                    type="text"
                    required
                    value={row.geneName}
                    onChange={(e) => updateRow(idx, 'geneName', e.target.value)}
                    className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Position *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={row.mutationPosition}
                    onChange={(e) => updateRow(idx, 'mutationPosition', e.target.value)}
                    className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Ref / Alt *</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      required
                      value={row.referenceNucleotide}
                      onChange={(e) => updateRow(idx, 'referenceNucleotide', e.target.value.toUpperCase())}
                      className="w-1/2 rounded border border-[#2E3B52] bg-[#0B0E14] px-2 py-1.5 font-mono text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={row.alternateNucleotide}
                      onChange={(e) => updateRow(idx, 'alternateNucleotide', e.target.value.toUpperCase())}
                      className="w-1/2 rounded border border-[#2E3B52] bg-[#0B0E14] px-2 py-1.5 font-mono text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Type</label>
                  <select
                    value={row.mutationType}
                    onChange={(e) => updateRow(idx, 'mutationType', e.target.value)}
                    className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-2 py-1.5 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
                  >
                    <option value="Missense">Missense</option>
                    <option value="Nonsense">Nonsense</option>
                    <option value="Synonymous">Synonymous</option>
                    <option value="Frameshift Deletion">Frameshift Deletion</option>
                    <option value="Frameshift Insertion">Frameshift Insertion</option>
                    <option value="Splice Site">Splice Site</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Domain Annotation</label>
                  <input
                    type="text"
                    value={row.annotation}
                    onChange={(e) => updateRow(idx, 'annotation', e.target.value)}
                    placeholder="Optional domain context"
                    className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Reference DNA Sequence Context *</label>
                <input
                  type="text"
                  required
                  value={row.referenceSequence}
                  onChange={(e) => updateRow(idx, 'referenceSequence', e.target.value)}
                  className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-teal-400 focus:outline-none"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            disabled={rows.length >= 10}
            onClick={() => setRows((prev) => [...prev, EMPTY_ROW()])}
            className="inline-flex items-center gap-1.5 rounded border border-[#2E3B52] bg-[#121721] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Mutation Node</span>
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded bg-teal-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <GitBranch className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Building Interaction Graph...' : 'Analyze Multi-Mutation Interaction'}</span>
          </button>
        </div>
      </form>

      {result && (
        <div className="space-y-6 border-t border-[#232D3F] pt-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-100">
                Combined Interaction Assessment · Analysis #{result.id}
              </h2>
              <p className="text-xs text-slate-400 mt-1">{result.multiResult.combinedAssessment}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(`/results/${result.id}`)}
              className="rounded bg-teal-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 cursor-pointer whitespace-nowrap shrink-0"
            >
              Open Full Report Dossier
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#232D3F] bg-[#121721] divide-y sm:divide-y-0 sm:divide-x divide-[#232D3F] rounded">
            <div className="p-4">
              <p className="text-[11px] text-slate-400">Combined Impact Classification</p>
              <p className="mt-1 font-display text-base font-bold text-teal-400">
                {result.multiResult.combinedClass}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-slate-400">Combined Confidence</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                {(result.multiResult.combinedConfidence * 100).toFixed(1)}%
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-slate-400">Epistemic Uncertainty</p>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                {(result.multiResult.combinedUncertainty * 100).toFixed(1)}% ({result.multiResult.uncertaintyLevel})
              </p>
            </div>
          </div>

          <MutationGraphSvg
            nodes={result.multiResult.graphNodes}
            edges={result.multiResult.interactions}
          />

          <div className="border border-[#232D3F] bg-[#121721] rounded overflow-hidden">
            <div className="border-b border-[#232D3F] px-4 py-2.5 text-xs font-semibold text-slate-200">
              Individual Variant Contributions
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#232D3F] bg-[#171E2B] text-slate-300">
                  <tr>
                    <th className="px-4 py-2">Node</th>
                    <th className="px-4 py-2">Gene</th>
                    <th className="px-4 py-2">Change</th>
                    <th className="px-4 py-2">Type</th>
                    <th className="px-4 py-2">Individual Prediction</th>
                    <th className="px-4 py-2">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#232D3F]">
                  {result.multiResult.individualPredictions.map((ip, i) => (
                    <tr key={i} className="hover:bg-[#171E2B]/60">
                      <td className="px-4 py-2.5 font-mono font-medium text-teal-400">M{i + 1}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-100">{ip.mutation.geneName}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-300">
                        {ip.mutation.referenceNucleotide}{ip.mutation.mutationPosition}{ip.mutation.alternateNucleotide}
                      </td>
                      <td className="px-4 py-2.5 text-slate-400">{ip.mutation.mutationType}</td>
                      <td className="px-4 py-2.5 text-slate-200">{ip.result.predictedClass}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-slate-200">
                        {(ip.result.confidenceScore * 100).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
