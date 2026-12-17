import React from 'react';

interface SequenceDiffViewerProps {
  referenceSequence: string;
  mutatedSequence: string;
  mutationPosition: number;
  windowRadius?: number;
}

export const SequenceDiffViewer: React.FC<SequenceDiffViewerProps> = ({
  referenceSequence,
  mutatedSequence,
  mutationPosition,
  windowRadius = 21,
}) => {
  const pos0 = Math.max(0, Math.min(referenceSequence.length - 1, mutationPosition - 1));
  const start = Math.max(0, pos0 - windowRadius);
  const end = Math.min(Math.max(referenceSequence.length, mutatedSequence.length), pos0 + windowRadius + 1);

  const refSlice = referenceSequence.slice(start, end).split('');
  const mutSlice = mutatedSequence.slice(start, end).split('');
  const maxLen = Math.max(refSlice.length, mutSlice.length);

  return (
    <div className="rounded border border-[#232D3F] bg-[#0B0E14] p-3.5 overflow-x-auto">
      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2.5 border-b border-[#232D3F] pb-2">
        <span>Sequence Track · Window {start + 1}..{start + maxLen} bp</span>
        <span className="font-mono tabular-nums font-medium text-teal-400">Locus: {mutationPosition}</span>
      </div>

      <div className="inline-block min-w-full font-mono text-[11px] tabular-nums">
        <div className="flex items-center gap-0.5 mb-1">
          <span className="w-10 shrink-0 text-slate-500">POS</span>
          {Array.from({ length: maxLen }, (_, idx) => {
            const coord = start + idx + 1;
            const isTarget = coord === mutationPosition;
            return (
              <span
                key={idx}
                className={`w-5 text-center text-[10px] ${
                  isTarget ? 'text-teal-400 font-bold' : coord % 10 === 0 ? 'text-slate-500' : 'text-transparent'
                }`}
              >
                {isTarget ? '▼' : coord % 10 === 0 ? coord : '·'}
              </span>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5 mb-1">
          <span className="w-10 shrink-0 text-slate-300 font-medium">REF</span>
          {Array.from({ length: maxLen }, (_, idx) => {
            const base = refSlice[idx] ?? '-';
            const mutBase = mutSlice[idx] ?? '-';
            const changed = base !== mutBase || start + idx + 1 === mutationPosition;
            return (
              <span
                key={idx}
                className={`w-5 h-6 flex items-center justify-center rounded-[2px] ${
                  changed
                    ? 'bg-amber-950/70 text-amber-300 border border-amber-500/70 font-semibold'
                    : 'bg-[#171E2B] border border-[#232D3F] text-slate-300'
                }`}
              >
                {base}
              </span>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5">
          <span className="w-10 shrink-0 text-teal-400 font-medium">MUT</span>
          {Array.from({ length: maxLen }, (_, idx) => {
            const base = refSlice[idx] ?? '-';
            const mutBase = mutSlice[idx] ?? '-';
            const changed = base !== mutBase || start + idx + 1 === mutationPosition;
            return (
              <span
                key={idx}
                className={`w-5 h-6 flex items-center justify-center rounded-[2px] ${
                  changed
                    ? 'bg-teal-950/70 text-teal-300 border border-teal-400/70 font-semibold'
                    : 'bg-[#171E2B] border border-[#232D3F] text-slate-400'
                }`}
              >
                {mutBase}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
};
