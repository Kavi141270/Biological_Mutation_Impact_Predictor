import React from 'react';

export const AboutPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <header className="border-b border-[#232D3F] pb-6 space-y-2">
        <p className="text-xs font-mono font-medium text-teal-400">Technical Monograph & System Architecture</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-100">
          Methodology & Deep Learning Architecture
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed max-w-3xl">
          An academic bioinformatics framework designed to evaluate nucleotide substitutions, reading-frame
          disruptions, and multi-mutation epistatic interactions with calibrated uncertainty.
        </p>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 border border-[#232D3F] bg-[#121721] divide-y md:divide-y-0 md:divide-x divide-[#232D3F] rounded">
        <div className="p-6 space-y-2">
          <h2 className="font-display text-base font-semibold text-slate-100">1. Problem Statement</h2>
          <p className="text-xs leading-relaxed text-slate-400">
            High-throughput genomic sequencing identifies thousands of novel single-nucleotide variants (SNVs) and
            indels, yet experimental wet-lab characterization remains slow and costly. Furthermore, co-occurring
            mutations frequently interact non-linearly, making simple additive risk scoring inadequate.
          </p>
        </div>

        <div className="p-6 space-y-2">
          <h2 className="font-display text-base font-semibold text-slate-100">2. Research Objectives</h2>
          <p className="text-xs leading-relaxed text-slate-400">
            Classify genetic variants into Likely Benign, Uncertain Functional Impact (VUS), or Potentially Damaging
            tiers; quantify epistemic uncertainty via Monte Carlo dropout; model pairwise mutation coupling using
            Graph Attention Networks; and provide transparent, reproducible explanations.
          </p>
        </div>
      </section>

      <section className="border border-[#232D3F] bg-[#121721] rounded p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-100 border-b border-[#232D3F] pb-2.5">
          3. Hybrid Neural Pipeline
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 text-xs leading-relaxed text-slate-400">
          <div className="space-y-1.5">
            <h3 className="font-semibold text-teal-400">3.1 DNA Transformer Encoder</h3>
            <p>
              Extracts overlapping 3-mer nucleotide tokens around the variant locus, adds sinusoidal positional
              encodings, and applies 4-head scaled dot-product self-attention to capture local sequence motifs and
              embedding shifts (Δz) between reference and mutated strands.
            </p>
          </div>
          <div className="space-y-1.5">
            <h3 className="font-semibold text-teal-400">3.2 Graph Attention Network (GAT)</h3>
            <p>
              Represents mutation loci, flanking CpG/splice neighborhoods, and functional domains as graph nodes.
              Multi-mutation queries construct an N-node interaction graph to detect synergistic compounding or
              cis-compensatory frameshift restoration.
            </p>
          </div>
          <div className="space-y-1.5">
            <h3 className="font-semibold text-teal-400">3.3 Hybrid Fusion & Uncertainty</h3>
            <p>
              Fuses Transformer sequence deltas, GAT embeddings, and codon/biochemical features (BLOSUM-inspired
              physicochemical distance, stop-gain, conservation). Runs 12 MC-dropout stochastic passes to report
              predictive entropy alongside class probabilities.
            </p>
          </div>
        </div>
      </section>

      <section className="border border-[#232D3F] bg-[#121721] rounded p-6 space-y-3 text-xs leading-relaxed text-slate-400">
        <h2 className="font-display text-lg font-semibold text-slate-100 border-b border-[#232D3F] pb-2.5">
          4. Dataset Provenance, Technology Stack & Future Work
        </h2>
        <p>
          <strong className="text-slate-200">Training & Benchmark Data:</strong> Combines canonical GRCh38 exon
          reference templates with ClinVar-inspired variant archetypes (TP53, BRAF, BRCA1, EGFR, KRAS) and
          clearly tagged synthetic educational balancing examples, evaluated under a stratified leak-free split.
        </p>
        <p>
          <strong className="text-slate-200">Technology Stack:</strong> React 19, Vite, Tailwind CSS, Recharts,
          Node.js/Express + TypeScript CPU inference engine, Drizzle ORM, Cloud SQL PostgreSQL, Firebase Auth +
          JWT, PDFKit, plus complete modular PyTorch / FastAPI / SQLAlchemy / BioPython / Docker source packages.
        </p>
        <p>
          <strong className="text-slate-200">Future Enhancements:</strong> Fine-tuning full-scale pretrained DNA
          foundation models (DNABERT-2 / Nucleotide Transformer) on GPU clusters, integrating gnomAD allele
          frequencies and AlphaFold 3D structural contact maps, and incorporating splicing branchpoint predictors.
        </p>
      </section>
    </div>
  );
};
