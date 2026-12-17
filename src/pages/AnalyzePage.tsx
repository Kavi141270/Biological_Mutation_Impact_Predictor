import React, { useEffect, useState } from 'react';
import { FileUp, FlaskConical, RotateCcw } from 'lucide-react';
import { apiFetch, type PredictionDetail } from '../services/api.ts';
import { SequenceDiffViewer } from '../components/SequenceDiffViewer.tsx';

interface ExampleItem {
  id: string;
  source: string;
  labelMeaning: string;
  input: {
    mutationId?: string;
    geneName: string;
    referenceSequence: string;
    mutatedSequence: string;
    mutationPosition: number;
    referenceNucleotide: string;
    alternateNucleotide: string;
    mutationType: string;
    annotation?: string;
    conservationScore?: number;
    alleleFrequency?: number;
  };
}

interface AnalyzePageProps {
  onNavigate: (path: string) => void;
  isAuthenticated: boolean;
}

const MUTATION_TYPES = [
  'Missense',
  'Nonsense',
  'Synonymous',
  'Frameshift Deletion',
  'Frameshift Insertion',
  'In-Frame Deletion',
  'Splice Site',
  'Non-Coding',
];

export const AnalyzePage: React.FC<AnalyzePageProps> = ({ onNavigate, isAuthenticated }) => {
  const [examples, setExamples] = useState<ExampleItem[]>([]);
  const [selectedExampleId, setSelectedExampleId] = useState('');
  const [mutationId, setMutationId] = useState('');
  const [geneName, setGeneName] = useState('');
  const [referenceSequence, setReferenceSequence] = useState('');
  const [mutatedSequence, setMutatedSequence] = useState('');
  const [mutationPosition, setMutationPosition] = useState('1');
  const [referenceNucleotide, setReferenceNucleotide] = useState('G');
  const [alternateNucleotide, setAlternateNucleotide] = useState('A');
  const [mutationType, setMutationType] = useState('Missense');
  const [annotation, setAnnotation] = useState('');
  const [conservationScore, setConservationScore] = useState('');
  const [alleleFrequency, setAlleleFrequency] = useState('');
  const [autoGenerateMutated, setAutoGenerateMutated] = useState(true);

  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ examples: ExampleItem[] }>('/api/datasets/examples')
      .then((res) => setExamples(res.examples))
      .catch(() => setExamples([]));
  }, []);

  useEffect(() => {
    if (!autoGenerateMutated || !referenceSequence) return;
    const cleanRef = referenceSequence.replace(/[\s\r\n0-9]/g, '').toUpperCase();
    const pos = Number.parseInt(mutationPosition, 10);
    if (!cleanRef || !Number.isInteger(pos) || pos < 1 || pos > cleanRef.length) return;
    const idx = pos - 1;
    const refAllele = referenceNucleotide.trim().toUpperCase() || cleanRef[idx] || 'A';
    const altAllele = alternateNucleotide.trim().toUpperCase() || 'A';
    const updated =
      altAllele === '-'
        ? cleanRef.slice(0, idx) + cleanRef.slice(idx + refAllele.length)
        : cleanRef.slice(0, idx) + altAllele + cleanRef.slice(idx + refAllele.length);
    setMutatedSequence(updated);
  }, [autoGenerateMutated, referenceSequence, mutationPosition, referenceNucleotide, alternateNucleotide]);

  const applyExample = (ex: ExampleItem) => {
    setAutoGenerateMutated(false);
    setMutationId(ex.input.mutationId ?? ex.id);
    setGeneName(ex.input.geneName);
    setReferenceSequence(ex.input.referenceSequence);
    setMutatedSequence(ex.input.mutatedSequence);
    setMutationPosition(String(ex.input.mutationPosition));
    setReferenceNucleotide(ex.input.referenceNucleotide);
    setAlternateNucleotide(ex.input.alternateNucleotide);
    setMutationType(ex.input.mutationType);
    setAnnotation(ex.input.annotation ?? '');
    setConservationScore(
      ex.input.conservationScore !== undefined ? String(ex.input.conservationScore) : '',
    );
    setAlleleFrequency(
      ex.input.alleleFrequency !== undefined ? String(ex.input.alleleFrequency) : '',
    );
    setUploadStatus(`Loaded benchmark variant ${ex.id} (${ex.source})`);
    setError(null);
  };

  const handleSelectExample = (id: string) => {
    setSelectedExampleId(id);
    const found = examples.find((e) => e.id === id);
    if (found) applyExample(found);
  };

  const handleReset = () => {
    setSelectedExampleId('');
    setMutationId('');
    setGeneName('');
    setReferenceSequence('');
    setMutatedSequence('');
    setMutationPosition('1');
    setReferenceNucleotide('A');
    setAlternateNucleotide('G');
    setMutationType('Missense');
    setAnnotation('');
    setConservationScore('');
    setAlleleFrequency('');
    setAutoGenerateMutated(true);
    setUploadStatus(null);
    setError(null);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadStatus(null);

    if (!isAuthenticated) {
      setError('Please sign in first to validate and upload FASTA/VCF sequence files.');
      return;
    }

    try {
      const content = await file.text();
      const res = await apiFetch<{
        format: 'FASTA' | 'VCF';
        records?: Array<{ header: string; sequence: string }>;
        variants?: Array<{
          chrom: string;
          pos: number;
          id: string;
          ref: string;
          alt: string;
          info: string;
        }>;
      }>('/api/predict/upload', {
        method: 'POST',
        body: JSON.stringify({ fileName: file.name, content }),
      });

      if (res.format === 'FASTA' && res.records && res.records.length > 0) {
        const rec = res.records[0];
        setReferenceSequence(rec.sequence);
        if (!geneName) setGeneName(rec.header.split(/\s|\|/)[0].slice(0, 24) || 'FASTA_GENE');
        setAutoGenerateMutated(true);
        setUploadStatus(
          `Validated FASTA (${rec.header}): ${rec.sequence.length} bp loaded into Reference DNA Sequence.`,
        );
      } else if (res.format === 'VCF' && res.variants && res.variants.length > 0) {
        const v = res.variants[0];
        setMutationId(v.id !== '.' ? v.id : `${v.chrom}:${v.pos}`);
        setReferenceNucleotide(v.ref);
        setAlternateNucleotide(v.alt);
        if (!referenceSequence) {
          setError(
            `Parsed VCF variant ${v.chrom}:${v.pos} (${v.ref}→${v.alt}). Please also supply or upload the flanking Reference DNA sequence (or select an example gene template) before running analysis.`,
          );
        } else {
          setMutationPosition(String(Math.min(v.pos, referenceSequence.length)));
        }
        setUploadStatus(`Validated VCF (${res.variants.length} record(s)). Loaded variant ${v.ref}→${v.alt}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File upload validation failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isAuthenticated) {
      onNavigate('/auth');
      return;
    }

    const cleanRef = referenceSequence.replace(/[\s\r\n0-9]/g, '').toUpperCase();
    if (!/^[ACGTN]{9,}$/.test(cleanRef)) {
      setError('Reference DNA sequence must contain at least 9 valid nucleotides (A, C, G, T, N).');
      return;
    }
    const pos = Number.parseInt(mutationPosition, 10);
    if (!Number.isInteger(pos) || pos < 1 || pos > cleanRef.length) {
      setError(`Mutation position must be between 1 and ${cleanRef.length}.`);
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiFetch<PredictionDetail>('/api/predict/analyze', {
        method: 'POST',
        body: JSON.stringify({
          mutationId: mutationId || undefined,
          geneName,
          referenceSequence: cleanRef,
          mutatedSequence: mutatedSequence.replace(/[\s\r\n0-9]/g, '').toUpperCase(),
          mutationPosition: pos,
          referenceNucleotide,
          alternateNucleotide,
          mutationType,
          annotation: annotation || undefined,
          conservationScore: conservationScore !== '' ? Number(conservationScore) : undefined,
          alleleFrequency: alleleFrequency !== '' ? Number(alleleFrequency) : undefined,
        }),
      });
      onNavigate(`/results/${result.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mutation analysis failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const cleanRefPreview = referenceSequence.replace(/[\s\r\n0-9]/g, '').toUpperCase();
  const cleanMutPreview = mutatedSequence.replace(/[\s\r\n0-9]/g, '').toUpperCase();
  const parsedPos = Number.parseInt(mutationPosition, 10) || 1;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header & Compact Utility Toolbar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-[#232D3F] pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-100">
            Single Variant Analysis Workbench
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Submit reference/mutated DNA sequences manually, import FASTA/VCF files, or load a reference benchmark.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {examples.length > 0 && (
            <select
              aria-label="Load example dataset"
              value={selectedExampleId}
              onChange={(e) => handleSelectExample(e.target.value)}
              className="rounded border border-[#2E3B52] bg-[#121721] px-3 py-1.5 text-xs text-slate-200 focus:border-teal-400 focus:outline-none"
            >
              <option value="">Load example variant...</option>
              {examples.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.input.geneName} — {ex.id} ({ex.input.mutationType})
                </option>
              ))}
            </select>
          )}

          <label className="inline-flex items-center gap-1.5 rounded border border-[#2E3B52] bg-[#121721] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 cursor-pointer whitespace-nowrap shrink-0">
            <FileUp className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
            <span>Import FASTA / VCF</span>
            <input
              type="file"
              accept=".fasta,.fa,.fna,.vcf,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded border border-[#2E3B52] bg-[#121721] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {uploadStatus && (
        <div className="rounded border border-teal-500/40 bg-teal-950/40 px-4 py-2 text-xs text-teal-200">
          {uploadStatus}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form
        onSubmit={handleAnalyze}
        className="grid grid-cols-1 lg:grid-cols-12 border border-[#232D3F] bg-[#121721] divide-y lg:divide-y-0 lg:divide-x divide-[#232D3F] rounded"
      >
        {/* Left Pane: Sequences & Locus Alignment */}
        <div className="lg:col-span-8 p-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="gene-name" className="block text-xs font-medium text-slate-300">
                Gene Symbol *
              </label>
              <input
                id="gene-name"
                type="text"
                required
                value={geneName}
                onChange={(e) => setGeneName(e.target.value)}
                placeholder="e.g. TP53, BRAF, BRCA1"
                className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="mutation-id" className="block text-xs font-medium text-slate-300">
                Mutation ID (Optional)
              </label>
              <input
                id="mutation-id"
                type="text"
                value={mutationId}
                onChange={(e) => setMutationId(e.target.value)}
                placeholder="e.g. rs121913529"
                className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-2 text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="mutation-type" className="block text-xs font-medium text-slate-300">
                Mutation Type *
              </label>
              <select
                id="mutation-type"
                value={mutationType}
                onChange={(e) => setMutationType(e.target.value)}
                className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 focus:border-teal-400 focus:outline-none"
              >
                {MUTATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor="ref-seq" className="block text-xs font-medium text-slate-300">
                Reference DNA Sequence (5&apos; → 3&apos;, A/C/G/T/N) *
              </label>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {cleanRefPreview.length} bp
              </span>
            </div>
            <textarea
              id="ref-seq"
              required
              rows={4}
              value={referenceSequence}
              onChange={(e) => setReferenceSequence(e.target.value)}
              placeholder="Paste reference DNA sequence (minimum 9 bp)"
              className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-2 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="mut-pos" className="block text-xs font-medium text-slate-300">
                Position (1-based) *
              </label>
              <input
                id="mut-pos"
                type="number"
                min={1}
                required
                value={mutationPosition}
                onChange={(e) => setMutationPosition(e.target.value)}
                className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-2 font-mono text-sm tabular-nums text-slate-100 focus:border-teal-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ref-nuc" className="block text-xs font-medium text-slate-300">
                Reference Allele *
              </label>
              <input
                id="ref-nuc"
                type="text"
                required
                value={referenceNucleotide}
                onChange={(e) => setReferenceNucleotide(e.target.value.toUpperCase())}
                placeholder="G"
                className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-2 font-mono text-sm text-slate-100 focus:border-teal-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="alt-nuc" className="block text-xs font-medium text-slate-300">
                Alternate Allele *
              </label>
              <input
                id="alt-nuc"
                type="text"
                required
                value={alternateNucleotide}
                onChange={(e) => setAlternateNucleotide(e.target.value.toUpperCase())}
                placeholder="A or -"
                className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-2 font-mono text-sm text-slate-100 focus:border-teal-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor="mut-seq" className="block text-xs font-medium text-slate-300">
                Mutated DNA Sequence *
              </label>
              <label className="flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoGenerateMutated}
                  onChange={(e) => setAutoGenerateMutated(e.target.checked)}
                  className="accent-teal-400"
                />
                <span>Auto-apply edit from position</span>
              </label>
            </div>
            <textarea
              id="mut-seq"
              required
              rows={4}
              value={mutatedSequence}
              onChange={(e) => {
                setAutoGenerateMutated(false);
                setMutatedSequence(e.target.value);
              }}
              placeholder="Mutated sequence (automatically generated or manually entered)"
              className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-2 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
            />
          </div>

          {cleanRefPreview.length >= 9 && cleanMutPreview.length >= 9 && (
            <SequenceDiffViewer
              referenceSequence={cleanRefPreview}
              mutatedSequence={cleanMutPreview}
              mutationPosition={parsedPos}
            />
          )}
        </div>

        {/* Right Pane: Annotations, Priors & Execution */}
        <div className="lg:col-span-4 p-6 flex flex-col justify-between space-y-6 bg-[#151C28]">
          <div className="space-y-4">
            <h2 className="font-display text-sm font-semibold text-slate-100 border-b border-[#232D3F] pb-2">
              Genomic Annotations & Functional Priors
            </h2>

            <div className="space-y-1">
              <label htmlFor="genomic-ann" className="block text-xs font-medium text-slate-300">
                Genomic Annotations (Optional)
              </label>
              <textarea
                id="genomic-ann"
                rows={3}
                value={annotation}
                onChange={(e) => setAnnotation(e.target.value)}
                placeholder="e.g. DNA-binding domain, Kinase loop, Splice donor"
                className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="conservation" className="block text-xs font-medium text-slate-300">
                Conservation Score (0.0 – 1.0, optional)
              </label>
              <input
                id="conservation"
                type="number"
                step="0.01"
                min="0"
                max="1"
                value={conservationScore}
                onChange={(e) => setConservationScore(e.target.value)}
                placeholder="e.g. 0.92"
                className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-2 font-mono text-sm tabular-nums text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="allele-freq" className="block text-xs font-medium text-slate-300">
                Population Allele Frequency (0.0 – 1.0, optional)
              </label>
              <input
                id="allele-freq"
                type="number"
                step="0.0001"
                min="0"
                max="1"
                value={alleleFrequency}
                onChange={(e) => setAlleleFrequency(e.target.value)}
                placeholder="e.g. 0.0001"
                className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] px-3 py-2 font-mono text-sm tabular-nums text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            </div>

            <div className="border-t border-[#232D3F] pt-4 text-[11px] text-slate-400 space-y-1.5">
              <p className="font-medium text-slate-200">Validation Specification</p>
              <p>• Minimum 9 IUPAC nucleotides (A, C, G, T, N).</p>
              <p>• Position must lie within reference bounds.</p>
              <p>• FASTA/VCF uploads capped at 1 MB.</p>
            </div>
          </div>

          <div className="border-t border-[#232D3F] pt-5 space-y-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded bg-teal-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-teal-400 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Running Transformer + GNN...' : 'Analyze Mutation'}</span>
            </button>
            {!isAuthenticated && (
              <p className="text-center text-[11px] text-amber-300">
                Sign in required to save and view analysis dossiers.
              </p>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
