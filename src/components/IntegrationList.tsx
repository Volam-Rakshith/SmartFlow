import { ExternalLink, KeyRound, Server } from 'lucide-react';
import { byIntegrationId } from '../engine/integrations';
import { openExternal } from '../platform';
import { Badge } from './ui';

/** Integration Assistant: explains each detected service with official links and setup steps. */
export function IntegrationList({ ids, stackKind }: { ids: string[]; stackKind: string }) {
  const items = ids.map(byIntegrationId).filter((x): x is NonNullable<typeof x> => !!x);
  if (!items.length) return <p className="text-[13px] text-neutral-500">No third-party services were identified for this project.</p>;
  return (
    <div className="space-y-3">
      {items.map((it) => (
        <div key={it.id} className="rounded-lg border border-neutral-200 p-3 text-[13px] dark:border-neutral-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{it.name}</span>
            <Badge>{it.category}</Badge>
            {it.keyKind === 'none' && <Badge tone="success">No key needed</Badge>}
            {(it.keyKind === 'private' || it.keyKind === 'mixed') && <Badge tone="warning"><KeyRound className="h-3 w-3" />Secret key</Badge>}
            {it.backendRequired && <Badge tone={stackKind === 'python-web' || stackKind === 'cli' ? 'neutral' : 'danger'}><Server className="h-3 w-3" />Backend required</Badge>}
          </div>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">{it.why}</p>
          {it.backendRequired && (stackKind === 'spa' || stackKind === 'static-web') && <p className="mt-1 text-red-700 dark:text-red-400">Secret keys must never be placed in browser code. This service needs a small server or serverless function.</p>}
          <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-neutral-600 dark:text-neutral-400">{it.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          {it.env.length > 0 && <div className="mt-2 font-mono text-[11px] text-neutral-500">{it.env.map((e) => e.name).join(' · ')}</div>}
          <p className="mt-2 text-[12px] text-neutral-500">{it.pricingNote}</p>
          <div className="mt-2 flex flex-wrap gap-3 text-[12px] font-medium text-accent-600 dark:text-accent-400">
            <button className="inline-flex items-center gap-1 hover:underline" onClick={() => openExternal(it.signupUrl)}>Sign up <ExternalLink className="h-3 w-3" /></button>
            <button className="inline-flex items-center gap-1 hover:underline" onClick={() => openExternal(it.docsUrl)}>Documentation <ExternalLink className="h-3 w-3" /></button>
            <button className="inline-flex items-center gap-1 hover:underline" onClick={() => openExternal(it.pricingUrl)}>Pricing <ExternalLink className="h-3 w-3" /></button>
          </div>
        </div>
      ))}
      <p className="text-[12px] text-neutral-500">Placeholders are in <code>.env.example</code>. Copy it to <code>.env</code> and fill in your own values. No keys are created or stored by this app.</p>
    </div>
  );
}
