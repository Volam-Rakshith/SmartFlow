import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { Node, NodeProps } from '@xyflow/react';
import type { NodeKind } from '../../engine/ir';
import { isBranching, KIND_INFO } from '../../engine/ir';
import { NODE_H, NODE_W } from '../../engine/layout';
import { cx } from '../../lib/utils';

export interface FlowNodeData extends Record<string, unknown> {
  kind: NodeKind;
  label: string;
  code?: string;
  issue?: 'error' | 'warning';
}
export type FlowNodeType = Node<FlowNodeData, 'fg'>;

/** Monochrome (black on light, white on dark): node types are told apart by shape and label. */
export const KIND_COLOR: Record<NodeKind, string> = {
  start: 'currentColor', end: 'currentColor', input: 'currentColor', output: 'currentColor', process: 'currentColor', decision: 'currentColor',
  condition: 'currentColor', loop: 'currentColor', validation: 'currentColor', function: 'currentColor', subprocess: 'currentColor', connector: 'currentColor',
};
/** Concrete grey for places that cannot use currentColor (minimap, photo overlays). */
export const NODE_GREY = '#8a8a8a';

function Shape({ kind, color, selected }: { kind: NodeKind; color: string; selected: boolean }) {
  const w = NODE_W, h = NODE_H;
  const sw = selected ? 3 : 2;
  const common = { fill: 'var(--fg-node-bg)', stroke: color, strokeWidth: sw, vectorEffect: 'non-scaling-stroke' as const };
  let el;
  switch (kind) {
    case 'start': case 'end': el = <rect x={1} y={1} width={w - 2} height={h - 2} rx={(h - 2) / 2} {...common} />; break;
    case 'decision': case 'condition': case 'validation': el = <polygon points={`${w / 2},1 ${w - 1},${h / 2} ${w / 2},${h - 1} 1,${h / 2}`} {...common} />; break;
    case 'input': case 'output': el = <polygon points={`18,1 ${w - 1},1 ${w - 18},${h - 1} 1,${h - 1}`} {...common} />; break;
    case 'loop': el = <polygon points={`18,1 ${w - 18},1 ${w - 1},${h / 2} ${w - 18},${h - 1} 18,${h - 1} 1,${h / 2}`} {...common} />; break;
    case 'function': case 'subprocess': el = <g><rect x={1} y={1} width={w - 2} height={h - 2} rx={4} {...common} /><line x1={11} y1={1} x2={11} y2={h - 1} stroke={color} strokeWidth={sw} /><line x1={w - 11} y1={1} x2={w - 11} y2={h - 1} stroke={color} strokeWidth={sw} /></g>; break;
    case 'connector': el = <circle cx={w / 2} cy={h / 2} r={h / 2 - 2} {...common} />; break;
    default: el = <rect x={1} y={1} width={w - 2} height={h - 2} rx={6} {...common} />;
  }
  return <svg width={w} height={h} className="absolute inset-0 overflow-visible" aria-hidden>{el}</svg>;
}

export const FlowNode = memo(function FlowNode({ data, selected }: NodeProps<FlowNodeType>) {
  const color = KIND_COLOR[data.kind];
  const branching = isBranching(data.kind);
  const diamond = ['decision', 'condition', 'validation'].includes(data.kind);
  return (
    <div style={{ width: NODE_W, height: NODE_H }} className={cx('relative text-neutral-900 dark:text-neutral-100', data.issue === 'error' && 'drop-shadow-[0_0_0_2px_rgba(239,68,68,0.9)]')} title={`${KIND_INFO[data.kind].title}${data.code ? ` — ${data.code}` : ''}`}>
      <Shape kind={data.kind} color={data.issue === 'error' ? '#ef4444' : color} selected={!!selected} />
      <div className={cx('absolute inset-0 flex flex-col items-center justify-center text-center', diamond ? 'px-10' : 'px-5')}>
        <span className="text-[9px] font-semibold uppercase tracking-wider" style={{ color }}>{KIND_INFO[data.kind].title}</span>
        <span className="line-clamp-2 text-[12px] leading-tight text-neutral-800 dark:text-neutral-100">{data.label || <em className="text-neutral-400">empty</em>}</span>
      </div>
      {data.issue && <span className={cx('absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white dark:border-neutral-900', data.issue === 'error' ? 'bg-red-500' : 'bg-amber-400')} aria-label={data.issue} />}
      {data.kind !== 'start' && <Handle type="target" position={Position.Top} />}
      {data.kind !== 'end' && !branching && <Handle type="source" position={Position.Bottom} />}
      {branching && (
        <>
          <Handle type="source" id="yes" position={Position.Bottom} style={{ background: 'currentColor' }} />
          <span className="pointer-events-none absolute -bottom-4 left-1/2 ml-2 text-[10px] font-semibold text-neutral-700 dark:text-neutral-300">{data.kind === 'loop' ? 'repeat' : data.kind === 'validation' ? 'valid' : 'yes'}</span>
          <Handle type="source" id="no" position={Position.Right} style={{ background: '#a3a3a3' }} />
          <span className="pointer-events-none absolute -right-1 top-1/2 -mt-5 translate-x-full text-[10px] font-semibold text-neutral-500">{data.kind === 'loop' ? 'done' : data.kind === 'validation' ? 'invalid' : 'no'}</span>
        </>
      )}
    </div>
  );
});
