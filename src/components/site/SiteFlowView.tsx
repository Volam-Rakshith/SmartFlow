// Flowchart of a site plan (what a visitor can do on each page), shown before code is generated.
import { useMemo, useState } from 'react';
import { Minus, Plus, Workflow } from 'lucide-react';
import type { SitePlan } from '../../engine/site/model';
import { siteToWorkflow } from '../../engine/site/siteFlow';
import { workflowToSvg } from '../../engine/svgExport';
import { Button } from '../ui';

export function SiteFlowView({ plan, onOpenEditor, className }: { plan: SitePlan; onOpenEditor?: () => void; className?: string }) {
  const [zoom, setZoom] = useState(1);
  const { src, width, count } = useMemo(() => {
    const wf = siteToWorkflow(plan);
    const svg = workflowToSvg(wf, `${plan.name} — visitor flow`);
    const w = Number(/width="(\d+(?:\.\d+)?)"/.exec(svg)?.[1] ?? 800);
    return { src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, width: w, count: wf.nodes.length };
  }, [plan]);
  return (
    <div className={`flex min-h-0 flex-col ${className ?? ''}`}>
      <div className="flex shrink-0 items-center gap-1 border-b border-neutral-200 px-2 py-1.5 dark:border-neutral-800">
        <span className="px-1 text-[12px] font-semibold">Flowchart</span>
        <span className="hidden text-[11px] text-neutral-500 sm:inline">· {count} steps: pages, every button and where it leads, forms and lists</span>
        <div className="ml-auto flex items-center gap-1">
          <Button size="sm" variant="ghost" icon={<Minus className="h-4 w-4" />} aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.3, +(z - 0.2).toFixed(1)))} />
          <span className="w-10 text-center text-[11px] tabular-nums">{Math.round(zoom * 100)}%</span>
          <Button size="sm" variant="ghost" icon={<Plus className="h-4 w-4" />} aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(2, +(z + 0.2).toFixed(1)))} />
          {onOpenEditor && <Button size="sm" icon={<Workflow className="h-4 w-4" />} onClick={onOpenEditor}>Open in editor</Button>}
        </div>
      </div>
      <div className="thin-scroll min-h-0 flex-1 overflow-auto bg-white p-2">
        <img src={src} alt={`Flowchart of ${plan.name}`} style={{ width: width * zoom * 0.6, maxWidth: 'none' }} className="mx-auto block" />
      </div>
    </div>
  );
}
