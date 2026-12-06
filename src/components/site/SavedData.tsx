// Shows what visitors saved while testing the site in the in-app preview: form submissions and list
// items. The preview is sandboxed, so its localStorage writes are mirrored to the host (preview.ts) —
// this reads that mirror. Nothing is sent anywhere.
import type { SitePlan } from '../../engine/site/model';
import { keyOf, runtimeConfig } from '../../engine/site/genHtml';

type Row = Record<string, unknown>;
export interface SavedGroup { key: string; kind: 'form' | 'list'; title: string; page: string; columns: Array<{ name: string; label: string }>; rows: Row[] }

const siteKeyOf = (plan: SitePlan) => plan.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export function savedGroups(plan: SitePlan, storage: Record<string, string>): SavedGroup[] {
  const cfg = runtimeConfig(plan);
  const siteKey = siteKeyOf(plan);
  const out: SavedGroup[] = [];
  for (const p of plan.pages) for (const s of p.sections) {
    if (s.type !== 'form' && s.type !== 'list') continue;
    const k = keyOf(s);
    const raw = storage[`${siteKey}:${s.type}-${k}`];
    let rows: Row[] = [];
    try { const v: unknown = raw ? JSON.parse(raw) : []; if (Array.isArray(v)) rows = v.filter((r): r is Row => !!r && typeof r === 'object'); } catch { /* ignore broken data */ }
    const fields = (s.type === 'form' ? cfg.forms[k] : cfg.lists[k])?.fields ?? [];
    const columns = fields.map((f) => ({ name: f.name, label: f.label }));
    if (s.type === 'form') columns.push({ name: 'submittedAt', label: 'Sent' });
    out.push({ key: `${s.type}-${k}`, kind: s.type, title: s.heading || (s.type === 'form' ? 'Form' : `${s.itemName || 'Item'} list`), page: p.name, columns, rows });
  }
  return out;
}

export const savedCount = (groups: SavedGroup[]) => groups.reduce((n, g) => n + g.rows.length, 0);

const cell = (v: unknown, name: string) => {
  if (v === true) return 'Yes';
  if (v === false) return 'No';
  if (name === 'submittedAt' && typeof v === 'string') { const d = new Date(v); return Number.isNaN(d.getTime()) ? v : d.toLocaleString(); }
  return v === undefined || v === null ? '' : String(v);
};

export function SavedDataView({ groups }: { groups: SavedGroup[] }) {
  if (!groups.length) return <p className="text-sm text-neutral-500">This site has no forms or lists, so there is nothing to save.</p>;
  return (
    <div className="space-y-4">
      <p className="text-[12px] text-neutral-500">What you entered while testing in the preview. On the real site, each visitor’s entries stay in their own browser — connect a form service or database to collect them.</p>
      {groups.map((g) => (
        <section key={g.key} className="space-y-1.5">
          <h3 className="text-sm font-semibold">{g.title} <span className="font-normal text-neutral-500">· {g.page} page · {g.rows.length} {g.kind === 'form' ? 'submission' : 'item'}{g.rows.length === 1 ? '' : 's'}</span></h3>
          {g.rows.length === 0 ? (
            <p className="text-[12px] text-neutral-500">Nothing yet — {g.kind === 'form' ? 'submit the form' : 'add an item'} in the preview.</p>
          ) : (
            <div className="thin-scroll overflow-x-auto rounded-lg border border-neutral-200 dark:border-neutral-800">
              <table className="w-full text-left text-[12px]">
                <thead className="bg-neutral-50 dark:bg-neutral-900"><tr>{g.columns.map((c) => <th key={c.name} className="whitespace-nowrap px-2 py-1.5 font-semibold">{c.label}</th>)}</tr></thead>
                <tbody>
                  {g.rows.map((r, i) => (
                    <tr key={i} className="border-t border-neutral-100 dark:border-neutral-800">
                      {g.columns.map((c) => <td key={c.name} className="max-w-[220px] truncate px-2 py-1.5">{cell(r[c.name], c.name)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
