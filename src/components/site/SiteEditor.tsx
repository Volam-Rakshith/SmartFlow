// Visual editor for a site plan: pages, sections, items, form fields and buttons with their actions.
import { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react';
import type { BtnAction, FieldType, Section, SectionType, SiteButton, SitePage, SitePlan, SiteStyle } from '../../engine/site/model';
import { ACCENTS, SECTION_INFO, newButton, newSection, sid } from '../../engine/site/model';
import { ctxFor, defaultSections } from '../../engine/site/suggest';
import { Button, Input, Select, Textarea, Toggle } from '../ui';
import { cx } from '../../lib/utils';

const ITEM_LABELS: Partial<Record<SectionType, [string, string, string]>> = {
  cards: ['Title', 'Description', 'Tag or price'],
  gallery: ['Caption', '', 'Image URL (optional)'],
  faq: ['Question', 'Answer', ''],
  pricing: ['Plan', 'Features (one per line)', 'Price'],
  stats: ['Number', 'Label', ''],
  contact: ['Label (Email, Phone, Address…)', 'Value', ''],
};
const FIELD_TYPES: Array<[FieldType, string]> = [['text', 'Text'], ['email', 'Email'], ['number', 'Number'], ['date', 'Date'], ['tel', 'Phone'], ['textarea', 'Long text'], ['password', 'Password'], ['checkbox', 'Yes / no']];
const ACTIONS: Array<[BtnAction['type'], string]> = [['page', 'Open a page'], ['url', 'Open a link'], ['email', 'Send an email'], ['phone', 'Call a number'], ['message', 'Show a message'], ['theme', 'Switch dark mode'], ['top', 'Scroll to top']];

function blankAction(type: BtnAction['type'], pages: SitePage[]): BtnAction {
  switch (type) {
    case 'page': return { type, pageId: pages[0]?.id ?? '' };
    case 'url': return { type, url: 'https://' };
    case 'email': return { type, to: '' };
    case 'phone': return { type, number: '' };
    case 'message': return { type, text: 'Thanks!' };
    default: return { type } as BtnAction;
  }
}

const label = 'text-[11px] font-semibold uppercase tracking-wide text-neutral-500';

function ButtonsEditor({ buttons, pages, onChange }: { buttons: SiteButton[]; pages: SitePage[]; onChange: (b: SiteButton[]) => void }) {
  const set = (i: number, patch: Partial<SiteButton>) => onChange(buttons.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  return (
    <div className="space-y-2">
      <p className={label}>Buttons</p>
      {buttons.length === 0 && <p className="text-[12px] text-neutral-500">No buttons.</p>}
      {buttons.map((b, i) => {
        const a = b.action;
        return (
          <div key={b.id} className="grid grid-cols-1 gap-1.5 rounded-lg border border-neutral-200 p-2 dark:border-neutral-800 sm:grid-cols-[1fr_1fr_auto]">
            <Input aria-label="Button label" value={b.label} onChange={(e) => set(i, { label: e.target.value })} placeholder="Label" />
            <Select aria-label="What the button does" value={a.type} onChange={(e) => set(i, { action: blankAction(e.target.value as BtnAction['type'], pages) })}>
              {ACTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
            <div className="flex gap-1">
              <Select aria-label="Style" value={b.variant} onChange={(e) => set(i, { variant: e.target.value as SiteButton['variant'] })} className="w-auto">
                <option value="primary">Filled</option><option value="secondary">Outline</option>
              </Select>
              <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => onChange(buttons.filter((_, j) => j !== i))} aria-label={`Delete button ${b.label}`} />
            </div>
            {a.type === 'page' && (
              <Select aria-label="Page to open" className="sm:col-span-3" value={a.pageId} onChange={(e) => set(i, { action: { type: 'page', pageId: e.target.value } })}>
                {pages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            )}
            {a.type === 'url' && <Input aria-label="Link" className="sm:col-span-3" value={a.url} onChange={(e) => set(i, { action: { type: 'url', url: e.target.value } })} placeholder="https://…" />}
            {a.type === 'email' && <Input aria-label="Email address" type="email" className="sm:col-span-3" value={a.to} onChange={(e) => set(i, { action: { type: 'email', to: e.target.value } })} placeholder="you@example.com" />}
            {a.type === 'phone' && <Input aria-label="Phone number" type="tel" className="sm:col-span-3" value={a.number} onChange={(e) => set(i, { action: { type: 'phone', number: e.target.value } })} placeholder="+91 …" />}
            {a.type === 'message' && <Input aria-label="Message" className="sm:col-span-3" value={a.text} onChange={(e) => set(i, { action: { type: 'message', text: e.target.value } })} placeholder="Message to show" />}
          </div>
        );
      })}
      {buttons.length < 8 && <Button size="sm" variant="ghost" icon={<Plus className="h-4 w-4" />} onClick={() => onChange([...buttons, newButton('New button', blankAction(pages.length > 1 ? 'page' : 'message', pages), buttons.length ? 'secondary' : 'primary')])}>Add button</Button>}
    </div>
  );
}

function SectionBody({ s, pages, onChange }: { s: Section; pages: SitePage[]; onChange: (patch: Partial<Section>) => void }) {
  const labels = ITEM_LABELS[s.type];
  const hasHeading = s.type !== 'buttons' || true;
  const hasText = ['hero', 'text', 'cards', 'form', 'list'].includes(s.type);
  const hasButtons = !['form', 'list', 'stats', 'gallery', 'faq'].includes(s.type);
  return (
    <div className="space-y-3">
      {hasHeading && <label className="block"><span className={label}>{s.type === 'hero' ? 'Big heading' : 'Heading'}</span><Input value={s.heading} onChange={(e) => onChange({ heading: e.target.value })} /></label>}
      {hasText && <label className="block"><span className={label}>{s.type === 'hero' ? 'Short text' : s.type === 'text' ? 'Paragraphs (blank line between)' : 'Intro text (optional)'}</span><Textarea rows={s.type === 'text' ? 4 : 2} value={s.text} onChange={(e) => onChange({ text: e.target.value })} /></label>}
      {labels && (
        <div className="space-y-2">
          <p className={label}>Items</p>
          {s.items.map((it, i) => (
            <div key={i} className="grid grid-cols-1 gap-1.5 rounded-lg border border-neutral-200 p-2 dark:border-neutral-800 sm:grid-cols-[1fr_1fr_auto]">
              <Input aria-label={labels[0]} placeholder={labels[0]} value={it.title} onChange={(e) => onChange({ items: s.items.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
              {labels[2] ? <Input aria-label={labels[2]} placeholder={labels[2]} value={it.extra} onChange={(e) => onChange({ items: s.items.map((x, j) => (j === i ? { ...x, extra: e.target.value } : x)) })} /> : <span className="hidden sm:block" />}
              <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => onChange({ items: s.items.filter((_, j) => j !== i) })} aria-label="Delete item" />
              {labels[1] && <Textarea aria-label={labels[1]} placeholder={labels[1]} rows={s.type === 'pricing' ? 3 : 2} className="sm:col-span-3" value={it.text} onChange={(e) => onChange({ items: s.items.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} />}
            </div>
          ))}
          {s.items.length < 50 && <Button size="sm" variant="ghost" icon={<Plus className="h-4 w-4" />} onClick={() => onChange({ items: [...s.items, { title: '', text: '', extra: '' }] })}>Add item</Button>}
        </div>
      )}
      {(s.type === 'form' || s.type === 'list') && (
        <div className="space-y-2">
          {s.type === 'list' && <label className="block"><span className={label}>One item is called</span><Input value={s.itemName} onChange={(e) => onChange({ itemName: e.target.value })} placeholder="Task, Order, Student…" /></label>}
          <p className={label}>{s.type === 'list' ? 'Fields of each item' : 'Form fields'}</p>
          {s.fields.map((f, i) => (
            <div key={i} className="flex flex-wrap items-center gap-1.5">
              <Input aria-label="Field label" className="min-w-0 flex-1" value={f.label} onChange={(e) => onChange({ fields: s.fields.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
              <Select aria-label="Field type" className="w-auto" value={f.type} onChange={(e) => onChange({ fields: s.fields.map((x, j) => (j === i ? { ...x, type: e.target.value as FieldType } : x)) })}>
                {FIELD_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
              <label className="flex items-center gap-1 text-[12px]"><input type="checkbox" checked={f.required} onChange={(e) => onChange({ fields: s.fields.map((x, j) => (j === i ? { ...x, required: e.target.checked } : x)) })} /> Required</label>
              <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => onChange({ fields: s.fields.filter((_, j) => j !== i) })} aria-label={`Delete field ${f.label}`} />
            </div>
          ))}
          {s.fields.length < 20 && <Button size="sm" variant="ghost" icon={<Plus className="h-4 w-4" />} onClick={() => onChange({ fields: [...s.fields, { label: 'New field', type: 'text', required: false }] })}>Add field</Button>}
          {s.type === 'form' && (
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block"><span className={label}>Submit button</span><Input value={s.submitLabel} onChange={(e) => onChange({ submitLabel: e.target.value })} placeholder="Send" /></label>
              <label className="block"><span className={label}>Message after sending</span><Input value={s.successMessage} onChange={(e) => onChange({ successMessage: e.target.value })} placeholder="Thank you!" /></label>
            </div>
          )}
        </div>
      )}
      {hasButtons && <ButtonsEditor buttons={s.buttons} pages={pages} onChange={(buttons) => onChange({ buttons })} />}
    </div>
  );
}

export function StyleEditor({ plan, onChange }: { plan: SitePlan; onChange: (p: SitePlan) => void }) {
  const st = plan.style;
  const set = (patch: Partial<SiteStyle>) => onChange({ ...plan, style: { ...st, ...patch } });
  const seg = <T extends string>(value: T, opts: Array<[T, string]>, on: (v: T) => void, name: string) => (
    <div role="radiogroup" aria-label={name} className="inline-flex rounded-lg border border-neutral-200 p-0.5 dark:border-neutral-800">
      {opts.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => on(v)} className={cx('rounded-md px-2.5 py-1 text-[12px] font-medium', value === v ? 'bg-accent-600 text-on-accent' : 'text-neutral-600 dark:text-neutral-300')}>{l}</button>)}
    </div>
  );
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block"><span className={label}>Name</span><Input value={plan.name} onChange={(e) => onChange({ ...plan, name: e.target.value.slice(0, 80) })} /></label>
        <label className="block"><span className={label}>Tagline (optional)</span><Input value={plan.tagline} onChange={(e) => onChange({ ...plan, tagline: e.target.value.slice(0, 200) })} /></label>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div><p className={label}>Theme</p>{seg(st.theme, [['light', 'Light'], ['dark', 'Dark']], (v) => set({ theme: v }), 'Theme')}</div>
        <div><p className={label}>Menu</p>{seg(st.nav, [['top', 'Top'], ['bottom', 'Bottom'], ['side', 'Side']], (v) => set({ nav: v }), 'Menu position')}</div>
        <div><p className={label}>Font</p>{seg(st.font, [['sans', 'Modern'], ['serif', 'Classic'], ['mono', 'Mono']], (v) => set({ font: v }), 'Font')}</div>
        <div><p className={label}>Corners</p>{seg(st.corners, [['rounded', 'Rounded'], ['sharp', 'Sharp']], (v) => set({ corners: v }), 'Corners')}</div>
      </div>
      <div>
        <p className={label}>Accent colour</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {ACCENTS.map((a) => <button key={a.value} type="button" title={a.name} aria-label={a.name} aria-pressed={st.accent === a.value} onClick={() => set({ accent: a.value })} className={cx('h-7 w-7 rounded-full border-2', st.accent === a.value ? 'border-neutral-900 dark:border-white' : 'border-transparent')} style={{ background: a.value }} />)}
          <input type="color" aria-label="Custom colour" value={st.accent} onChange={(e) => set({ accent: e.target.value })} className="h-7 w-9 cursor-pointer rounded border border-neutral-300 bg-transparent" />
        </div>
      </div>
      <Toggle checked={st.themeToggle} onChange={(v) => set({ themeToggle: v })} label="Light / dark switch for visitors" />
    </div>
  );
}

export function SiteEditor({ plan, onChange, pageIdx, setPageIdx, idea }: { plan: SitePlan; onChange: (p: SitePlan) => void; pageIdx: number; setPageIdx: (i: number) => void; idea: string }) {
  const [open, setOpen] = useState<string | null>(plan.pages[pageIdx]?.sections[0]?.id ?? null);
  const [addType, setAddType] = useState<SectionType>('text');
  const [newPage, setNewPage] = useState('');
  const page = plan.pages[Math.min(pageIdx, plan.pages.length - 1)];
  const setPages = (pages: SitePage[]) => onChange({ ...plan, pages });
  const setPage = (p: SitePage) => setPages(plan.pages.map((x) => (x.id === p.id ? p : x)));
  const setSection = (id: string, patch: Partial<Section>) => setPage({ ...page, sections: page.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  const move = <T,>(arr: T[], i: number, d: number) => { const a = [...arr]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a; };

  const addPage = () => {
    const name = newPage.trim().slice(0, 40);
    if (!name) return;
    const p: SitePage = { id: sid('p'), name, sections: defaultSections(name, ctxFor(idea, plan.name)) };
    setPages([...plan.pages, p]);
    setPageIdx(plan.pages.length);
    setNewPage('');
  };
  const deletePage = () => {
    if (plan.pages.length <= 1 || !confirm(`Delete the “${page.name}” page? Buttons that open it will scroll to the top instead.`)) return;
    const pages = plan.pages.filter((p) => p.id !== page.id).map((p) => ({ ...p, sections: p.sections.map((s) => ({ ...s, buttons: s.buttons.map((b) => (b.action.type === 'page' && b.action.pageId === page.id ? { ...b, action: { type: 'top' } as BtnAction } : b)) })) }));
    setPages(pages);
    setPageIdx(Math.max(0, pageIdx - 1));
  };

  if (!page) return null;
  return (
    <div className="space-y-3">
      <div>
        <p className={label}>Pages</p>
        <div className="mt-1 flex flex-wrap gap-1.5" role="tablist" aria-label="Pages">
          {plan.pages.map((p, i) => (
            <button key={p.id} role="tab" aria-selected={p.id === page.id} type="button" onClick={() => { setPageIdx(i); setOpen(p.sections[0]?.id ?? null); }} className={cx('rounded-full border px-3 py-1 text-[13px] font-medium', p.id === page.id ? 'border-accent-600 bg-accent-600 text-on-accent' : 'border-neutral-300 dark:border-neutral-700')}>
              {p.name}
            </button>
          ))}
        </div>
        <form className="mt-2 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); addPage(); }}>
          <Input aria-label="New page name" value={newPage} onChange={(e) => setNewPage(e.target.value)} placeholder="New page name…" className="min-w-0 flex-1" />
          <Button type="submit" size="sm" icon={<Plus className="h-4 w-4" />} disabled={!newPage.trim() || plan.pages.length >= 20}>Add page</Button>
        </form>
      </div>

      <div className="rounded-xl border border-neutral-200 p-3 dark:border-neutral-800">
        <div className="flex flex-wrap items-center gap-1.5">
          <Input aria-label="Page name" value={page.name} onChange={(e) => setPage({ ...page, name: e.target.value.slice(0, 40) })} className="min-w-0 flex-1 font-semibold" />
          <Button size="sm" variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} aria-label="Move page left" disabled={pageIdx === 0} onClick={() => { setPages(move(plan.pages, pageIdx, -1)); setPageIdx(pageIdx - 1); }} />
          <Button size="sm" variant="ghost" icon={<ArrowRight className="h-4 w-4" />} aria-label="Move page right" disabled={pageIdx >= plan.pages.length - 1} onClick={() => { setPages(move(plan.pages, pageIdx, 1)); setPageIdx(pageIdx + 1); }} />
          <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} aria-label="Delete page" disabled={plan.pages.length <= 1} onClick={deletePage} />
        </div>
        <div className="mt-3 space-y-2">
          {page.sections.length === 0 && <p className="text-sm text-neutral-500">This page is empty. Add a section below.</p>}
          {page.sections.map((s, i) => (
            <div key={s.id} className="rounded-lg border border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-1 px-2 py-1.5">
                <button type="button" className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm" onClick={() => setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id}>
                  {open === s.id ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                  <span className="font-semibold">{SECTION_INFO[s.type].title}</span>
                  <span className="truncate text-neutral-500">{s.heading}</span>
                </button>
                <Button size="sm" variant="ghost" icon={<ArrowUp className="h-4 w-4" />} aria-label="Move section up" disabled={i === 0} onClick={() => setPage({ ...page, sections: move(page.sections, i, -1) })} />
                <Button size="sm" variant="ghost" icon={<ArrowDown className="h-4 w-4" />} aria-label="Move section down" disabled={i === page.sections.length - 1} onClick={() => setPage({ ...page, sections: move(page.sections, i, 1) })} />
                <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} aria-label="Delete section" onClick={() => setPage({ ...page, sections: page.sections.filter((x) => x.id !== s.id) })} />
              </div>
              {open === s.id && <div className="border-t border-neutral-200 p-3 dark:border-neutral-800"><SectionBody s={s} pages={plan.pages} onChange={(patch) => setSection(s.id, patch)} /></div>}
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Select aria-label="Section type" value={addType} onChange={(e) => setAddType(e.target.value as SectionType)} className="w-auto">
            {(Object.keys(SECTION_INFO) as SectionType[]).map((t) => <option key={t} value={t}>{SECTION_INFO[t].title} — {SECTION_INFO[t].hint}</option>)}
          </Select>
          <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => {
            const ctx = ctxFor(idea, plan.name);
            const made = addType === 'list' || addType === 'form' || addType === 'buttons' ? null : defaultSections(page.name, ctx).find((x) => x.type === addType);
            const s = made ?? (addType === 'list'
              ? newSection('list', { heading: page.name, itemName: 'Item', fields: [{ label: 'Name', type: 'text', required: true }, { label: 'Details', type: 'textarea', required: false }] })
              : addType === 'form'
                ? newSection('form', { heading: 'Send us a message', fields: [{ label: 'Name', type: 'text', required: true }, { label: 'Email', type: 'email', required: true }, { label: 'Message', type: 'textarea', required: true }], submitLabel: 'Send', successMessage: 'Thank you! Your message has been saved.' })
                : addType === 'buttons' ? newSection('buttons', { buttons: [newButton('Button', { type: 'top' })] }) : templateFor(addType, page.name));
            setPage({ ...page, sections: [...page.sections, s] });
            setOpen(s.id);
          }}>Add section</Button>
        </div>
      </div>
    </div>
  );
}

function templateFor(type: SectionType, pageName: string): Section {
  switch (type) {
    case 'hero': return newSection('hero', { heading: pageName, text: 'A short sentence about this page.' });
    case 'cards': return newSection('cards', { heading: 'Highlights', items: [{ title: 'First', text: 'Describe it.', extra: '' }, { title: 'Second', text: 'Describe it.', extra: '' }, { title: 'Third', text: 'Describe it.', extra: '' }] });
    case 'gallery': return newSection('gallery', { heading: 'Gallery', items: [1, 2, 3, 4].map((i) => ({ title: `Photo ${i}`, text: '', extra: '' })) });
    case 'faq': return newSection('faq', { heading: 'Questions', items: [{ title: 'A common question?', text: 'The answer.', extra: '' }] });
    case 'pricing': return newSection('pricing', { heading: 'Pricing', items: [{ title: 'Basic', text: 'Feature one\nFeature two', extra: '₹499' }, { title: 'Pro', text: 'Everything in Basic\nMore', extra: '₹999' }] });
    case 'stats': return newSection('stats', { items: [{ title: '100+', text: 'Customers', extra: '' }, { title: '5', text: 'Years', extra: '' }] });
    case 'contact': return newSection('contact', { heading: 'Contact details', items: [{ title: 'Email', text: 'hello@example.com', extra: '' }, { title: 'Phone', text: '+91 90000 00000', extra: '' }] });
    default: return newSection('text', { heading: pageName, text: 'Write something here.' });
  }
}
