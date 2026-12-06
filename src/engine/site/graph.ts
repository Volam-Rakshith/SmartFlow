// Website flowchart operations. In the flowchart, every page is a box and every button is an arrow:
// an arrow to another page opens that page; an arrow to an action box opens a link, starts an email,
// calls, shows a message, switches dark mode or scrolls to the top. These helpers change the SitePlan
// (the single source of truth that code is generated from) the way the flowchart editor needs.
import type { BtnAction, SiteButton, SitePage, SitePlan, SectionType } from './model';
import { defaultStyle, newButton, newSection, sid } from './model';
import { attachButtons, ctxFor, defaultSections, makeSection, suggestButtons } from './suggest';

export const PAGE_W = 230;

export const allButtons = (p: SitePage) => p.sections.flatMap((s) => s.buttons);

/** Estimated on-screen height of a page box (matches SiteMapNodes): header, sections, buttons, footer. */
export function pageHeight(p: SitePage): number {
  const content = Math.max(1, p.sections.filter((s) => s.type !== 'buttons').length);
  const buttons = allButtons(p).length;
  return 40 + content * 18 + 16 + (buttons ? buttons * 28 + 16 : 0) + 32;
}
const overlaps = (pages: SitePage[], x: number, y: number, h: number, skip?: string) =>
  pages.some((p) => p.id !== skip && typeof p.x === 'number' && typeof p.y === 'number' && x < p.x + PAGE_W + 30 && p.x < x + PAGE_W + 30 && y < p.y + pageHeight(p) + 40 && p.y < y + h + 40);

/** Ready-made page names: picking one gives the page sensible sections without typing. */
export const PAGE_PRESETS = ['Home', 'About', 'Services', 'Menu', 'Products', 'Projects', 'Gallery', 'Pricing', 'FAQ', 'Contact', 'Blog', 'Book now', 'Login', 'Dashboard', 'Tasks', 'Settings'];

export interface Starter { id: string; title: string; description: string; kind: SitePlan['kind']; name: string; pages: string[]; idea: string }

export const STARTERS: Starter[] = [
  { id: 'business', title: 'Business', description: 'Home, Services, Gallery, Contact', kind: 'website', name: 'My Business', pages: ['Home', 'Services', 'Gallery', 'Contact'], idea: 'business website with services and contact form' },
  { id: 'restaurant', title: 'Restaurant / café', description: 'Home, Menu, Book now, Contact', kind: 'website', name: 'My Café', pages: ['Home', 'Menu', 'Book now', 'Contact'], idea: 'restaurant website with menu and table booking' },
  { id: 'portfolio', title: 'Portfolio', description: 'Home, Projects, About, Contact', kind: 'website', name: 'My Portfolio', pages: ['Home', 'Projects', 'About', 'Contact'], idea: 'personal portfolio website' },
  { id: 'shop', title: 'Shop', description: 'Home, Products, Pricing, FAQ, Contact', kind: 'website', name: 'My Shop', pages: ['Home', 'Products', 'Pricing', 'FAQ', 'Contact'], idea: 'online shop website with products' },
  { id: 'tasks', title: 'To-do app', description: 'Dashboard, Tasks, Settings', kind: 'app', name: 'My Tasks', pages: ['Dashboard', 'Tasks', 'Settings'], idea: 'app to manage my tasks' },
  { id: 'blank', title: 'Blank', description: 'Just a Home page — build the rest', kind: 'website', name: 'My Website', pages: ['Home'], idea: 'website' },
];

/** Builds a plan from a starter: pages with sections, Home buttons linking to the main pages, laid out. */
export function planFromStarter(st: Starter, name = st.name): SitePlan {
  const ctx = ctxFor(`${st.idea} ${name}`, name);
  const pages: SitePage[] = st.pages.map((n) => ({ id: sid('p'), name: n, sections: defaultSections(n, ctx) }));
  const withButtons = pages.map((p) => attachButtons(p, suggestButtons(p, pages)));
  return layoutPlan({ version: 1, kind: st.kind, name: name.slice(0, 80) || st.name, tagline: '', style: defaultStyle(st.kind), pages: withButtons, idea: st.idea });
}


export function findButton(plan: SitePlan, buttonId: string): { page: SitePage; button: SiteButton } | undefined {
  for (const page of plan.pages) for (const s of page.sections) for (const b of s.buttons) if (b.id === buttonId) return { page, button: b };
  return undefined;
}

const mapButtons = (plan: SitePlan, fn: (b: SiteButton) => SiteButton | null): SitePlan => ({
  ...plan,
  pages: plan.pages.map((p) => ({ ...p, sections: p.sections.map((s) => ({ ...s, buttons: s.buttons.map(fn).filter((b): b is SiteButton => !!b) })) })),
});

export const updateButton = (plan: SitePlan, id: string, patch: Partial<SiteButton>) => mapButtons(plan, (b) => (b.id === id ? { ...b, ...patch } : b));
export const removeButton = (plan: SitePlan, id: string) => mapButtons(plan, (b) => (b.id === id ? null : b));

/** Adds a button to a page (first banner or button row, else a new button row at the end). */
export function addButton(plan: SitePlan, pageId: string, button: SiteButton): SitePlan {
  return { ...plan, pages: plan.pages.map((p) => {
    if (p.id !== pageId) return p;
    const idx = p.sections.findIndex((s) => (s.type === 'hero' || s.type === 'buttons') && s.buttons.length < 8);
    const sections = [...p.sections];
    if (idx >= 0) sections[idx] = { ...sections[idx], buttons: [...sections[idx].buttons, { ...button, variant: sections[idx].buttons.length ? 'secondary' : 'primary' }] };
    else sections.push(newSection('buttons', { buttons: [{ ...button, variant: 'primary' }] }));
    return { ...p, sections };
  }) };
}

/** Arrow from one page to another = a button that opens it. Re-targets `buttonId` when given. */
export function linkPages(plan: SitePlan, fromId: string, toId: string, buttonId?: string): SitePlan {
  const to = plan.pages.find((p) => p.id === toId);
  if (!to || fromId === toId) return plan;
  if (buttonId && findButton(plan, buttonId)) return updateButton(plan, buttonId, { action: { type: 'page', pageId: toId } });
  const label = /contact/i.test(to.name) ? 'Contact us' : /^home$/i.test(to.name) ? 'Back to home' : /book|login|sign/i.test(to.name) ? to.name : `See ${to.name.toLowerCase()}`;
  return addButton(plan, fromId, newButton(label, { type: 'page', pageId: toId }));
}

const contactValue = (plan: SitePlan, re: RegExp) => {
  for (const p of plan.pages) for (const s of p.sections) if (s.type === 'contact') { const it = s.items.find((i) => re.test(i.title)); if (it?.text) return it.text; }
  return '';
};

export const ACTION_KINDS: Array<{ type: Exclude<BtnAction['type'], 'page'>; title: string }> = [
  { type: 'url', title: 'Open a link' }, { type: 'email', title: 'Send an email' }, { type: 'phone', title: 'Call a number' },
  { type: 'message', title: 'Show a message' }, { type: 'theme', title: 'Dark mode switch' }, { type: 'top', title: 'Back to top' },
];

/** A ready-to-use button for an action, filled from the site's contact details when possible. */
export function actionButton(plan: SitePlan, type: Exclude<BtnAction['type'], 'page'>): SiteButton {
  switch (type) {
    case 'url': return newButton('Visit our page', { type: 'url', url: 'https://example.com' });
    case 'email': { const to = contactValue(plan, /mail/i); return newButton('Email us', { type: 'email', to: /@/.test(to) ? to : 'hello@example.com' }); }
    case 'phone': return newButton('Call us', { type: 'phone', number: contactValue(plan, /phone|call|mobile/i) || '+91 90000 00000' });
    case 'message': return newButton('Say hello', { type: 'message', text: `Thanks for visiting ${plan.name}!` });
    case 'theme': return newButton('Dark mode', { type: 'theme' });
    default: return newButton('Back to top', { type: 'top' });
  }
}

export function addPage(plan: SitePlan, name: string, near?: { x: number; y: number }, linkFrom?: string): { plan: SitePlan; pageId: string } {
  const clean = name.trim().slice(0, 40) || 'New page';
  const ctx = ctxFor(plan.idea ?? `${plan.kind} ${plan.name}`, plan.name);
  const used = new Set(plan.pages.map((p) => p.name.toLowerCase()));
  let finalName = clean; let i = 2;
  while (used.has(finalName.toLowerCase())) finalName = `${clean} ${i++}`;
  const maxX = Math.max(0, ...plan.pages.map((p) => p.x ?? 0));
  const pos = near ? { x: near.x + PAGE_W + 70, y: near.y } : { x: plan.pages.length ? maxX + PAGE_W + 70 : 0, y: 0 };
  const fresh: SitePage = { id: sid('p'), name: finalName, sections: defaultSections(finalName, ctx) };
  // Never land on top of another page box.
  for (let n = 0; n < 60 && overlaps(plan.pages, pos.x, pos.y, pageHeight(fresh) + 60); n++) pos.y += 120;
  const page: SitePage = { ...fresh, ...pos };
  let next: SitePlan = { ...plan, pages: [...plan.pages, page] };
  if (linkFrom) next = linkPages(next, linkFrom, page.id);
  return { plan: next, pageId: page.id };
}

export function renamePage(plan: SitePlan, pageId: string, name: string): SitePlan {
  return { ...plan, pages: plan.pages.map((p) => (p.id === pageId ? { ...p, name: name.slice(0, 40) } : p)) };
}

/** Deletes a page; buttons that opened it are removed too. The last page cannot be deleted. */
export function deletePage(plan: SitePlan, pageId: string): SitePlan {
  if (plan.pages.length <= 1) return plan;
  const pages = plan.pages.filter((p) => p.id !== pageId);
  return mapButtons({ ...plan, pages }, (b) => (b.action.type === 'page' && b.action.pageId === pageId ? null : b));
}

/** Makes a page the first page (the one visitors land on). */
export function setHomePage(plan: SitePlan, pageId: string): SitePlan {
  const p = plan.pages.find((x) => x.id === pageId);
  return p ? { ...plan, pages: [p, ...plan.pages.filter((x) => x.id !== pageId)] } : plan;
}

export function addSection(plan: SitePlan, pageId: string, type: SectionType): SitePlan {
  const ctx = ctxFor(plan.idea ?? `${plan.kind} ${plan.name}`, plan.name);
  return { ...plan, pages: plan.pages.map((p) => {
    if (p.id !== pageId) return p;
    const s = type === 'buttons' ? newSection('buttons', { buttons: [] }) : makeSection(type, ctx, p.name);
    // Keep button rows last so new content goes above them.
    const lastBtn = p.sections.length && p.sections[p.sections.length - 1].type === 'buttons' ? p.sections.length - 1 : p.sections.length;
    const sections = [...p.sections];
    sections.splice(type === 'buttons' ? sections.length : lastBtn, 0, s);
    return { ...p, sections };
  }) };
}

export function movePage(plan: SitePlan, pageId: string, x: number, y: number): SitePlan {
  return { ...plan, pages: plan.pages.map((p) => (p.id === pageId ? { ...p, x: Math.round(x), y: Math.round(y) } : p)) };
}

/** Tidy layout: the home page on top, then each level of pages reachable by buttons in a row below. */
export function layoutPlan(plan: SitePlan): SitePlan {
  if (!plan.pages.length) return plan;
  const depth = new Map<string, number>([[plan.pages[0].id, 0]]);
  const queue = [plan.pages[0]];
  while (queue.length) {
    const p = queue.shift()!;
    for (const b of allButtons(p)) if (b.action.type === 'page' && !depth.has(b.action.pageId)) {
      const t = plan.pages.find((x) => x.id === (b.action as { pageId: string }).pageId);
      if (t) { depth.set(t.id, depth.get(p.id)! + 1); queue.push(t); }
    }
  }
  // Pages no button leads to (reachable only from the menu) get their own row at the bottom.
  const extra = Math.max(...depth.values()) + 1;
  for (const p of plan.pages) if (!depth.has(p.id)) depth.set(p.id, extra);
  const rows = new Map<number, SitePage[]>();
  for (const p of plan.pages) { const d = depth.get(p.id)!; rows.set(d, [...(rows.get(d) ?? []), p]); }
  const pos = new Map<string, { x: number; y: number }>();
  // Each row starts below the tallest box of the row above (plus room for the arrows).
  let y = 0;
  for (const d of [...rows.keys()].sort((a, b) => a - b)) {
    const list = rows.get(d)!;
    list.forEach((p, i) => pos.set(p.id, { x: Math.round((i - (list.length - 1) / 2) * (PAGE_W + 60)), y }));
    y += Math.max(...list.map(pageHeight)) + 110;
  }
  return { ...plan, pages: plan.pages.map((p) => ({ ...p, ...pos.get(p.id)! })) };
}

export const hasLayout = (plan: SitePlan) => plan.pages.every((p) => typeof p.x === 'number' && typeof p.y === 'number');

/** Gives positions to pages that have none (e.g. added from the page list) without moving the others.
 *  A plan with no positions at all gets the full tidy layout. */
export function fillLayout(plan: SitePlan): SitePlan {
  if (hasLayout(plan)) return plan;
  if (!plan.pages.some((p) => typeof p.x === 'number' && typeof p.y === 'number')) return layoutPlan(plan);
  const placed = plan.pages.filter((p) => typeof p.x === 'number' && typeof p.y === 'number');
  const bottom = Math.max(...placed.map((p) => p.y! + pageHeight(p))) + 110;
  const left = Math.min(...placed.map((p) => p.x!));
  let x = left;
  const pages = plan.pages.map((p) => {
    if (typeof p.x === 'number' && typeof p.y === 'number') return p;
    const at = { ...p, x, y: bottom };
    x += PAGE_W + 60;
    return at;
  });
  return { ...plan, pages };
}
