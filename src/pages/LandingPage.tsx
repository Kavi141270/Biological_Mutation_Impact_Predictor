import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { apiFetch, type ModelStatusResponse } from '../services/api.ts';

interface LandingPageProps {
  onNavigate: (path: string) => void;
  isAuthenticated: boolean;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, isAuthenticated }) => {
  const [modelStatus, setModelStatus] = useState<ModelStatusResponse | null>(null);

  useEffect(() => {
    apiFetch<ModelStatusResponse>('/api/model/status')
      .then(setModelStatus)
      .catch(() => setModelStatus(null));
  }, []);

  const pipelineStages = [
    {
      stage: 'Stage 01',
      module: 'Sequence & Variant Validator',
      representation: 'IUPAC nucleotide check, FASTA/VCF parsing, NCBI codon translation',
      output: 'Reading-frame consequence & physicochemical shift',
    },
    {
      stage: 'Stage 02',
      module: 'DNA Transformer Encoder',
      representation: 'Overlapping 3-mer tokens + sinusoidal positional embeddings (4 heads)',
      output: 'Sequence embedding delta (Δz) & k-mer attention profile',
    },
    {
      stage: 'Stage 03',
      module: 'Graph Attention Network (GAT)',
      representation: 'Mutation locus, CpG/splice neighborhood & pairwise co-occurrence edges',
      output: 'Non-additive interaction weights & domain context vector',
    },
    {
      stage: 'Stage 04',
      module: 'Calibrated Classifier & Attribution',
      representation: 'Hybrid fusion head with 12-pass Monte Carlo dropout',
      output: '3-tier functional impact, predictive entropy & PDF dossier',
    },
  ];

  return (
    <div className="pb-16">
      {/* Research Platform Masthead */}
      <section className="border-b border-[#232D3F] bg-[#0E131C]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
              <p className="font-mono text-xs font-medium tracking-wide text-teal-400">
                Computational Genomics Workbench · DNA Transformer & Graph Attention
              </p>
              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-100 sm:text-[42px] leading-[1.15]">
                Biological Mutation Impact Predictor
              </h1>
              <p className="max-w-2xl text-[15px] leading-relaxed text-slate-300">
                A deep learning genetic variant analysis system built to evaluate single-nucleotide variants,
                indels, and co-occurring multi-mutation interactions. Designed for transparent academic
                benchmarking with calibrated uncertainty and token-level model explanations.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? '/analyze' : '/auth')}
                  className="inline-flex items-center gap-2 rounded bg-teal-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-teal-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Start Mutation Analysis</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/about')}
                  className="inline-flex items-center gap-2 rounded border border-[#2E3B52] bg-[#121721] px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Explore Technology</span>
                </button>
              </div>

              {modelStatus && (
                <div className="pt-4 border-t border-[#232D3F] text-xs text-slate-400 flex flex-wrap gap-x-3 gap-y-1">
                  <span className="font-medium text-slate-200">{modelStatus.modelName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{modelStatus.status}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {modelStatus.datasetInfo.sampleCount} reference benchmark sequences
                  </span>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 flex flex-col border border-[#232D3F] bg-[#070A0F] rounded overflow-hidden">
              <div className="flex-1 min-h-[240px] overflow-hidden">
                <img
                  src="/src/assets/images/dna_helix_hero_1797507251889.jpg"
                  alt="3D structural visualization of a DNA double helix with base-pair highlights"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="border-t border-[#232D3F] bg-[#121721] px-4 py-3 text-xs text-slate-300 flex items-center justify-between gap-4">
                <span>Fig 1. Flanking 3-mer Transformer & GAT locus encoding</span>
                <span className="font-mono text-[11px] font-medium text-teal-400 shrink-0">5&apos; → 3&apos;</span>
              </div>
            </div>
          </div>

          {/* Unified 4-column Specification Ledger */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#232D3F] bg-[#121721] divide-y sm:divide-y-0 sm:divide-x divide-[#232D3F] rounded">
            <div className="p-4">
              <p className="text-[11px] font-medium text-slate-400">Classification Tiers</p>
              <p className="mt-1 font-display text-base font-semibold text-slate-100">3 Functional Classes</p>
              <p className="mt-1 text-xs text-slate-400">Low/Benign · Uncertain VUS · High/Damaging</p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium text-slate-400">Sequence Architecture</p>
              <p className="mt-1 font-display text-base font-semibold text-slate-100">DNA Transformer</p>
              <p className="mt-1 text-xs text-slate-400">4-head attention over 3-mer token windows</p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium text-slate-400">Relational Modeling</p>
              <p className="mt-1 font-display text-base font-semibold text-slate-100">Graph Attention (GAT)</p>
              <p className="mt-1 text-xs text-slate-400">Pairwise non-additive mutation coupling</p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium text-slate-400">Calibration Method</p>
              <p className="mt-1 font-display text-base font-semibold text-slate-100">MC-Dropout Entropy</p>
              <p className="mt-1 text-xs text-slate-400">12 stochastic passes per variant call</p>
            </div>
          </div>
        </div>
      </section>

      {/* Pipeline Specification Table */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-100 sm:text-2xl">
              Prediction Pipeline Specification
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              End-to-end deterministic preprocessing, neural encoding, and database persistence stages.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/analyze')}
            className="text-xs font-semibold text-teal-400 hover:text-teal-300 cursor-pointer self-start sm:self-auto"
          >
            Open Single Variant Workbench →
          </button>
        </div>

        <div className="border border-[#232D3F] bg-[#121721] rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#232D3F] bg-[#171E2B] text-slate-300">
                <tr>
                  <th className="px-4 py-3 font-medium">Stage</th>
                  <th className="px-4 py-3 font-medium">Component</th>
                  <th className="px-4 py-3 font-medium">Input & Representation</th>
                  <th className="px-4 py-3 font-medium">Generated Artifact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232D3F]">
                {pipelineStages.map((row) => (
                  <tr key={row.stage} className="hover:bg-[#171E2B]/60">
                    <td className="px-4 py-3.5 font-mono font-medium text-teal-400 whitespace-nowrap">{row.stage}</td>
                    <td className="px-4 py-3.5 font-semibold text-slate-100 whitespace-nowrap">{row.module}</td>
                    <td className="px-4 py-3.5 text-slate-300">{row.representation}</td>
                    <td className="px-4 py-3.5 text-slate-300">{row.output}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Multi-Mutation Interaction & Dataset Transparency Split */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 border border-[#232D3F] bg-[#121721] rounded overflow-hidden">
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#232D3F] bg-[#070A0F] flex flex-col">
            <div className="flex-1 min-h-[240px]">
              <img
                src="/src/assets/images/gnn_transformer_network_1797507252308.jpg"
                alt="Graph attention lattice modeling multi-mutation coupling across genomic loci"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="border-t border-[#232D3F] bg-[#171E2B] px-4 py-2.5 text-[11px] text-slate-400">
              Fig 2. Pairwise Graph Attention message passing across co-occurring variant nodes
            </div>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-5">
            <div className="space-y-2">
              <h2 className="font-display text-xl font-bold text-slate-100 sm:text-2xl">
                Non-Additive Multi-Mutation & Epistasis Analysis
              </h2>
              <p className="text-sm leading-relaxed text-slate-300">
                Co-occurring mutations frequently compound structural instability or partially rescue reading frames.
                Instead of summing individual risk probabilities, the interaction module builds an explicit variant
                graph and clearly separates experimentally documented pairs from model-predicted GAT couplings.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-[#232D3F] pt-5 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-slate-100">Evidence Provenance Distinction</p>
                <p className="text-slate-400 leading-relaxed">
                  Graph edges explicitly differentiate documented cis/trans co-occurring benchmark variants from
                  de novo GAT-predicted relationships.
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-slate-100">Documented Baseline Scope</p>
                <p className="text-slate-400 leading-relaxed">
                  Trained on curated canonical coding benchmarks plus clearly labeled synthetic balancing samples;
                  every report lists model version and limitations.
                </p>
              </div>
            </div>

            <div className="pt-1 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/multi-mutation')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-400 hover:text-teal-300 cursor-pointer"
              >
                <span>Open Multi-Mutation Analyzer</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/about')}
                className="text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Read Full Methodology & Dataset Notes
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
