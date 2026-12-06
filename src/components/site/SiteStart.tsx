// Start a website or app as a flowchart: pick a starter (no typing), or draft one from a sentence.
import { useState } from 'react';
import { ArrowRight, MessageSquareText, Sparkles } from 'lucide-react';
import type { SitePlan } from '../../engine/site/model';
import { STARTERS, layoutPlan, planFromStarter } from '../../engine/site/graph';
import { planFromIdea } from '../../engine/site/suggest';
import { Button, Input } from '../ui';

function MiniMap({ pages }: { pages: string[] }) {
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

export function SiteStart({ initialIdea, onCreate, onInterview }: { initialIdea: string; onCreate: (plan: SitePlan, idea: string) => void; onInterview: () => void }) {
  const [name, setName] = useState('');
  const [idea, setIdea] = useState(initialIdea);
  return (
    <div className="space-y-5">
      {initialIdea && (
        <div className="anim-fade-up rounded-xl border border-neutral-900 bg-white p-4 dark:border-white dark:bg-neutral-900">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-neutral-500">From your chat</p>
          <p className="mt-1 line-clamp-3 text-sm">{initialIdea}</p>
          <Button className="mt-3" variant="primary" icon={<Sparkles className="h-4 w-4" />} onClick={() => onCreate(layoutPlan(planFromIdea(initialIdea, name.trim() || undefined)), initialIdea)}>Draw the flowchart for this</Button>
        </div>
      )}
      <div>
        <h2 className="text-sm font-semibold">1. Pick a starting flowchart</h2>
        <p className="text-[12px] text-neutral-500">You can add, remove and connect pages afterwards — no typing needed.</p>
        <label className="mt-2 block max-w-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Name (optional)</span>
          <Input value={name} onChange={(e) => setName(e.target.value.slice(0, 80))} placeholder="e.g. Sweet Crumbs Bakery" />
        </label>
        <div className="stagger mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {STARTERS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onCreate(planFromStarter(s, name.trim() || s.name), name.trim() ? `${s.idea} called ${name.trim()}` : s.idea)}
              className="sf-card group flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 text-left dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{s.title}</span>
                <span className="text-[10px] uppercase tracking-wide text-neutral-500">{s.kind}</span>
              </div>
              <MiniMap pages={s.pages} />
              <span className="flex items-center gap-1 text-[12px] text-neutral-500 group-hover:text-neutral-900 dark:group-hover:text-white">Start with this <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /></span>
            </button>
          ))}
        </div>
      </div>
      {!initialIdea && (
        <div>
          <h2 className="text-sm font-semibold">2. Or describe it in one line</h2>
          <form className="mt-2 flex max-w-xl gap-1.5" onSubmit={(e) => { e.preventDefault(); if (idea.trim()) onCreate(layoutPlan(planFromIdea(idea.trim(), name.trim() || undefined)), idea.trim()); }}>
            <Input aria-label="Describe your site" value={idea} onChange={(e) => setIdea(e.target.value.slice(0, 600))} placeholder="A website for my bakery with a menu and contact form" className="min-w-0 flex-1" />
            <Button type="submit" variant="primary" icon={<Sparkles className="h-4 w-4" />} disabled={!idea.trim()}>Draw it</Button>
          </form>
        </div>
      )}
      <button type="button" onClick={onInterview} className="inline-flex items-center gap-1.5 text-[12px] text-neutral-500 underline-offset-2 hover:text-neutral-900 hover:underline dark:hover:text-white">
        <MessageSquareText className="h-3.5 w-3.5" /> Prefer answering questions page by page? Use the guided interview
      </button>
    </div>
  );
}
