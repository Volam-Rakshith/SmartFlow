import { describe, expect, it } from 'vitest';
import {
  STARTERS, actionButton, addButton, addPage, addSection, allButtons, deletePage, findButton, hasLayout, layoutPlan, linkPages,
  movePage, planFromStarter, removeButton, setHomePage, updateButton, fillLayout, pageHeight, PAGE_W,
} from '../src/engine/site/graph';
import { newButton } from '../src/engine/site/model';
import { coerceSitePlan } from '../src/engine/site/model';
import { generateSite, validateSitePlan as allIssues } from '../src/engine/site/generate';
const validateSitePlan = (p: Parameters<typeof allIssues>[0]) => allIssues(p).filter((i) => i.severity === 'error');
import { planFromIdea } from '../src/engine/site/suggest';

const targets = (plan: ReturnType<typeof planFromStarter>, pageId: string) =>
  allButtons(plan.pages.find((p) => p.id === pageId)!).flatMap((b) => (b.action.type === 'page' ? [b.action.pageId] : []));

describe('site flowchart editing (graph.ts)', () => {
  it('every starter is valid, laid out and generates in all code types', () => {
    for (const st of STARTERS) {
      const plan = planFromStarter(st);
      expect(hasLayout(plan)).toBe(true);
      expect(plan.pages.map((p) => p.name)).toEqual(st.pages);
      expect(validateSitePlan(plan)).toEqual([]);
      for (const stack of ['html', 'react', 'react-ts'] as const) expect(Object.keys(generateSite(plan, stack).files).length).toBeGreaterThan(2);
    }
  });

  it('dragging an arrow between pages adds a button that opens the page; re-dragging re-targets it', () => {
    let plan = planFromStarter(STARTERS.find((s) => s.id === 'blank')!);
    const home = plan.pages[0].id;
    const r = addPage(plan, 'Contact');
    plan = r.plan;
    plan = linkPages(plan, home, r.pageId);
    expect(targets(plan, home)).toContain(r.pageId);
    const btn = allButtons(plan.pages[0]).find((b) => b.action.type === 'page' && b.action.pageId === r.pageId)!;
    expect(btn.label).toMatch(/contact/i);
    const r2 = addPage(plan, 'About');
    plan = linkPages(r2.plan, home, r2.pageId, btn.id);
    expect(findButton(plan, btn.id)!.button.action).toEqual({ type: 'page', pageId: r2.pageId });
  });

  it('dropping on empty space creates a linked page with a unique name that does not overlap', () => {
    const base = planFromStarter(STARTERS.find((s) => s.id === 'business')!);
    const from = base.pages[0];
    const r = addPage(base, 'Contact', { x: from.x!, y: from.y! }, from.id);
    const page = r.plan.pages.find((p) => p.id === r.pageId)!;
    expect(page.name).not.toBe('Contact');
    expect(page.name).toMatch(/^Contact/);
    expect(targets(r.plan, from.id)).toContain(r.pageId);
    for (const other of r.plan.pages) if (other.id !== page.id) expect(Math.abs(other.x! - page.x!) + Math.abs(other.y! - page.y!)).toBeGreaterThan(0);
    expect(validateSitePlan(r.plan)).toEqual([]);
  });

  it('deleting a page removes the buttons that opened it and always keeps one page', () => {
    const plan = planFromStarter(STARTERS.find((s) => s.id === 'restaurant')!);
    const victim = plan.pages[1];
    const after = deletePage(plan, victim.id);
    expect(after.pages.some((p) => p.id === victim.id)).toBe(false);
    for (const p of after.pages) expect(targets(after, p.id)).not.toContain(victim.id);
    expect(validateSitePlan(after)).toEqual([]);
    let one = after;
    while (one.pages.length > 1) one = deletePage(one, one.pages[one.pages.length - 1].id);
    expect(deletePage(one, one.pages[0].id).pages).toHaveLength(1);
  });

  it('action buttons, edits and removal', () => {
    let plan = planFromStarter(STARTERS.find((s) => s.id === 'portfolio')!);
    const page = plan.pages[0].id;
    const b = actionButton(plan, 'email');
    expect(b.action.type).toBe('email');
    plan = addButton(plan, page, b);
    expect(findButton(plan, b.id)).toBeTruthy();
    plan = updateButton(plan, b.id, { label: 'Write to me' });
    expect(findButton(plan, b.id)!.button.label).toBe('Write to me');
    expect(validateSitePlan(plan)).toEqual([]);
    plan = removeButton(plan, b.id);
    expect(findButton(plan, b.id)).toBeUndefined();
  });

  it('start arrow sets the first page; sections and positions survive save/load', () => {
    let plan = planFromStarter(STARTERS.find((s) => s.id === 'shop')!);
    const last = plan.pages[plan.pages.length - 1];
    plan = setHomePage(plan, last.id);
    expect(plan.pages[0].id).toBe(last.id);
    plan = addSection(plan, last.id, 'faq');
    expect(plan.pages[0].sections.some((s) => s.type === 'faq')).toBe(true);
    plan = movePage(plan, last.id, 123.4, -55.6);
    const reloaded = coerceSitePlan(JSON.parse(JSON.stringify(plan)))!;
    expect(reloaded.pages[0]).toMatchObject({ x: 123, y: -56 });
    expect(reloaded.pages[0].sections.some((s) => s.type === 'faq')).toBe(true);
  });

  it('tidy layout puts reachable pages in rows below the first page', () => {
    const plan = layoutPlan(planFromIdea('A website for my bakery with a menu, gallery and contact page', 'Crumbs'));
    expect(hasLayout(plan)).toBe(true);
    const home = plan.pages[0];
    for (const p of plan.pages.slice(1)) expect(p.y!).toBeGreaterThan(home.y!);
    const spots = new Set(plan.pages.map((p) => `${p.x},${p.y}`));
    expect(spots.size).toBe(plan.pages.length);
  });

  it('tidy layout never overlaps boxes, even very tall pages', () => {
    let plan = planFromStarter(STARTERS.find((s) => s.id === 'shop')!);
    for (let i = 0; i < 7; i++) plan = addButton(plan, plan.pages[0].id, newButton(`Extra ${i}`, { type: 'top' }));
    for (const t of ['faq', 'pricing', 'gallery', 'stats'] as const) plan = addSection(plan, plan.pages[0].id, t);
    plan = layoutPlan(plan);
    const box = (p: (typeof plan.pages)[number]) => ({ x1: p.x!, x2: p.x! + PAGE_W, y1: p.y!, y2: p.y! + pageHeight(p) });
    for (const a of plan.pages) for (const b of plan.pages) {
      if (a.id === b.id) continue;
      const A = box(a), B = box(b);
      expect(A.x1 < B.x2 && B.x1 < A.x2 && A.y1 < B.y2 && B.y1 < A.y2).toBe(false);
    }
  });

  it('pages added from the page list get a spot without moving the arranged pages', () => {
    let plan = planFromStarter(STARTERS.find((s) => s.id === 'business')!);
    plan = movePage(plan, plan.pages[1].id, 900, 40);
    const before = plan.pages.map((p) => [p.id, p.x, p.y]);
    plan = { ...plan, pages: [...plan.pages, { id: 'p_new', name: 'Blog', sections: [] }] };
    const filled = fillLayout(plan);
    expect(hasLayout(filled)).toBe(true);
    expect(filled.pages.slice(0, -1).map((p) => [p.id, p.x, p.y])).toEqual(before);
    const added = filled.pages[filled.pages.length - 1];
    for (const p of filled.pages.slice(0, -1)) expect(added.y!).toBeGreaterThan(p.y! + pageHeight(p));
  });
});
