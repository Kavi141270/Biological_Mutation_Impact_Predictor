import React, { useState } from 'react';

export interface GraphNodeItem {
  id: string;
  label: string;
  position: number;
  mutationType: string;
  individualClass: string;
  individualRiskScore: number;
  gnnNodeImportance: number;
}

export interface GraphEdgeItem {
  source: string;
  target: string;
  mutationPair: string;
  interactionScore: number;
  interactionResult: string;
  evidenceType: string;
  mechanism?: string;
}

interface MutationGraphSvgProps {
  nodes: GraphNodeItem[];
  edges: GraphEdgeItem[];
}

export const MutationGraphSvg: React.FC<MutationGraphSvgProps> = ({ nodes, edges }) => {
  const [selectedEdgeIdx, setSelectedEdgeIdx] = useState<number | null>(edges.length > 0 ? 0 : null);

  const width = 620;
  const height = 330;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.34;

  const coords = new Map<string, { x: number; y: number }>();
  nodes.forEach((node, idx) => {
    const angle = (2 * Math.PI * idx) / Math.max(1, nodes.length) - Math.PI / 2;
    coords.set(node.id, {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  });

  const getNodeColor = (cls: string) => {
    if (cls.startsWith('High')) return '#FB7185';
    if (cls.startsWith('Low')) return '#34D399';
    return '#FBBF24';
  };

  return (
    <div className="border border-[#232D3F] bg-[#121721] rounded">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#232D3F] px-4 py-2.5 text-xs text-slate-400">
        <span>
          GAT Interaction Graph · <span className="font-mono tabular-nums text-slate-100 font-medium">{nodes.length}</span> nodes,{' '}
          <span className="font-mono tabular-nums text-slate-100 font-medium">{edges.length}</span> edges
        </span>
        <div className="flex items-center gap-5 text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-4 border-t-2 border-teal-400" />
            Experimentally Documented
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-4 border-t-2 border-dashed border-amber-400" />
            Model-Predicted (GAT)
          </span>
        </div>
      </div>

      <div className="bg-[#0B0E14] p-3">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-72 select-none" role="img" aria-label="Mutation interaction graph">
          <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#232D3F" strokeDasharray="3 5" />
          <circle cx={cx} cy={cy} r={radius * 0.52} fill="none" stroke="#171E2B" />

          {edges.map((edge, idx) => {
            const p1 = coords.get(edge.source);
            const p2 = coords.get(edge.target);
            if (!p1 || !p2) return null;
            const isDoc = edge.evidenceType === 'Experimentally Documented';
            const isSelected = selectedEdgeIdx === idx;
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;

            return (
              <g
                key={`${edge.source}-${edge.target}-${idx}`}
                onClick={() => setSelectedEdgeIdx(idx)}
                className="cursor-pointer"
              >
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={isDoc ? '#2DD4BF' : '#F59E0B'}
                  strokeWidth={isSelected ? 3 : 1.5 + edge.interactionScore * 1.5}
                  strokeDasharray={isDoc ? undefined : '5 4'}
                  strokeOpacity={isSelected ? 1 : 0.78}
                />
                <rect
                  x={midX - 21}
                  y={midY - 9}
                  width={42}
                  height={18}
                  rx={2}
                  fill="#121721"
                  stroke={isSelected ? '#2DD4BF' : '#2E3B52'}
                />
                <text
                  x={midX}
                  y={midY + 3.5}
                  textAnchor="middle"
                  fill="#F1F5F9"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {(edge.interactionScore * 100).toFixed(0)}%
                </text>
              </g>
            );
          })}

          {nodes.map((node) => {
            const pos = coords.get(node.id);
            if (!pos) return null;
            const color = getNodeColor(node.individualClass);
            return (
              <g key={node.id}>
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={21}
                  fill="#121721"
                  stroke={color}
                  strokeWidth={2.2}
                />
                <text
                  x={pos.x}
                  y={pos.y + 4}
                  textAnchor="middle"
                  fill="#F1F5F9"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {node.id}
                </text>
                <text
                  x={pos.x}
                  y={pos.y + 36}
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {node.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {selectedEdgeIdx !== null && edges[selectedEdgeIdx] && (
        <div className="border-t border-[#232D3F] px-4 py-3 text-xs space-y-1 bg-[#121721]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono font-semibold text-teal-400">
              {edges[selectedEdgeIdx].mutationPair}
            </span>
            <span className="text-slate-400">
              {edges[selectedEdgeIdx].evidenceType} · Coupling {(edges[selectedEdgeIdx].interactionScore * 100).toFixed(1)}%
            </span>
          </div>
          <p className="text-slate-100 font-medium">{edges[selectedEdgeIdx].interactionResult}</p>
          {edges[selectedEdgeIdx].mechanism && (
            <p className="text-slate-400 leading-relaxed">{edges[selectedEdgeIdx].mechanism}</p>
          )}
        </div>
      )}
    </div>
  );
};
