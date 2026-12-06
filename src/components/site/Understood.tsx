// "Here's what I understood": the kind of site, its name, the pages (as a mini flowchart) and the
// facts picked up from the description — updated live while typing, with a follow-up question.
import { useDeferredValue, useMemo } from 'react';
import { understand } from '../../engine/site/understand';
import { Textarea } from '../ui';

export function MiniMap({ pages }: { pages: string[] }) {
  // Tiny flowchart preview: first page on top, the others below with arrows.
  const [first, ...rest] = pages;
  return (
    <div className="flex flex-col items-center gap-1" aria-hidden>
      <span className="rounded-md border border-neutral-900 bg-neutral-900 px-2 py-0.5 text-[10px] font-semibold text-white dark:border-white dark:bg-white dark:text-black">{first}</span>
      {rest.length > 0 && <span className="h-2 w-px bg-neutral-400" />}
      <div className="flex flex-wrap justify-center gap-1">
        {rest.map((p) => <span key={p} className="rounded-md border border-neutral-300 bg-white px-1.5 py-0.5 text-[10px] dark:border-neutral-700 dark:bg-neutral-900">{p}</span>)}
      </div>
    </div>
  );
}

/** Live "here's what I understood" panel: kind, name, pages (as a mini flowchart), facts and a follow-up. */
export function Understood({ text, extra, setExtra }: { text: string; extra: string; setExtra: (v: string) => void }) {
  const deferred = useDeferredValue(text);
  const u = useMemo(() => understand(deferred), [deferred]);
  if (!u) return null;
  return (
    <div className="anim-fade-up mt-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-[12px] dark:border-neutral-800 dark:bg-neutral-950" aria-live="polite">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold uppercase tracking-wide text-neutral-500">Understood</span>
        <span className="text-sm font-semibold">{u.label}</span>
        <span className="text-neutral-500">· “{u.name}”</span>
      </div>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="shrink-0"><MiniMap pages={u.pages} /></div>
        {u.facts.length > 0 && (
          <ul className="min-w-0 flex-1 space-y-0.5 text-neutral-700 dark:text-neutral-300">
            {u.facts.slice(0, 10).map((f) => <li key={f} className="truncate">✓ {f}</li>)}
          </ul>
        )}
      </div>
      {(u.ask || extra) && (
        <label className="mt-3 block">
          <span className="font-medium">{u.ask?.question ?? 'More details (optional)'}</span>
          <Textarea rows={3} className="mt-1" value={extra} onChange={(e) => setExtra(e.target.value.slice(0, 4000))} placeholder={u.ask?.placeholder ?? 'Anything else to include…'} />
        </label>
      )}
    </div>
  );
}

