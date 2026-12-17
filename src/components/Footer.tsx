import React from 'react';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="border-t border-[#232D3F] bg-[#121721] mt-auto">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-2xl space-y-2">
            <p className="font-display text-xs font-semibold uppercase tracking-wider text-slate-200">
              Biological Mutation Impact Predictor
            </p>
            <p className="text-xs leading-relaxed text-slate-400">
              Academic deep learning platform integrating a 3-mer DNA Transformer encoder with a Graph Attention
              Network for variant functional impact analysis and pairwise interaction modeling.
            </p>
            <p className="text-[11px] leading-relaxed text-amber-300 pt-1">
              Notice: Educational research prototype using an experimental CPU baseline model. Not clinically
              validated; outputs must not be used for medical diagnosis or clinical risk assessment.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-400 shrink-0">
            <button type="button" onClick={() => onNavigate('/')} className="hover:text-teal-400 transition-colors cursor-pointer">
              Overview
            </button>
            <button type="button" onClick={() => onNavigate('/analyze')} className="hover:text-teal-400 transition-colors cursor-pointer">
              Single Analysis
            </button>
            <button type="button" onClick={() => onNavigate('/multi-mutation')} className="hover:text-teal-400 transition-colors cursor-pointer">
              Multi-Mutation
            </button>
            <button type="button" onClick={() => onNavigate('/about')} className="hover:text-teal-400 transition-colors cursor-pointer">
              Methodology
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
