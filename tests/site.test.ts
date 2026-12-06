import { describe, expect, it } from 'vitest';
import { transform } from 'sucrase';
import { coerceSitePlan, newButton, newSection } from '../src/engine/site/model';
import type { SitePlan } from '../src/engine/site/model';
import { attachButtons, ctxFor, parseButtons, parsePageNames, parseSections, parseStyle, planFromIdea, suggestPages, wantsSiteOrApp } from '../src/engine/site/suggest';
import { generateSite, validateSitePlan, SitePlanInvalidError } from '../src/engine/site/generate';
import { defaultStyle } from '../src/engine/site/model';

const parses = (code: string) => { new Function(code); };
const parseModule = (code: string, file: string) => {
  const out = transform(code, { transforms: ['imports', ...(file.endsWith('x') ? (['jsx'] as const) : [])], jsxRuntime: 'classic', production: true, filePath: file }).code;
  new Function('require', 'exports', 'module', 'React', out);
};

function samplePlan(): SitePlan {
  const p = planFromIdea('A website for my bakery called Sweet Crumbs', 'Sweet Crumbs');
  return p;
}

describe('site suggestions', () => {
  it('suggests pages from the idea', () => {
    expect(suggestPages('a website for my bakery')).toEqual(['Home', 'Menu', 'About', 'Contact']);
    expect(suggestPages('portfolio website for a designer')).toEqual(['Home', 'Projects', 'Skills', 'Contact']);
    expect(suggestPages('a todo app')).toEqual(['Tasks', 'Done', 'Settings']);
  });

  it('parses page names from free text', () => {
    expect(parsePageNames('Home, Menu and Contact page', [])).toEqual(['Home', 'Menu', 'Contact']);
    expect(parsePageNames('1. Home 2. Gallery 3. Book a table', [])).toEqual(['Home', 'Gallery', 'Book a table']);
    expect(parsePageNames('use suggested', ['A', 'B'])).toEqual(['A', 'B']);
    expect(parsePageNames('just one page', ['Home', 'About'])).toEqual(['Home']);
  });

  it('parses sections in the order mentioned', () => {
    const ctx = ctxFor('bakery website', 'Sweet Crumbs');
    const s = parseSections('a big banner, our menu cards, a FAQ and a contact form with name, phone and message', 'Home', ctx);
    expect(s.map((x) => x.type)).toEqual(['hero', 'cards', 'faq', 'form']);
    expect(s[3].fields.map((f) => [f.label, f.type])).toEqual([['Name', 'text'], ['Phone', 'tel'], ['Message', 'textarea']]);
    const list = parseSections('a list of orders with customer, amount and date', 'Orders', ctx);
    expect(list[0].type).toBe('list');
    expect(list[0].itemName).toBe('Order');
    expect(list[0].fields.map((f) => f.type)).toEqual(['text', 'number', 'date']);
  });

  it('keeps unrecognised content as page text instead of inventing sections', () => {
    const s = parseSections('our story since 1998 in Hyderabad', 'About', ctxFor('bakery', 'X'));
    expect(s).toHaveLength(1);
    expect(s[0].type).toBe('text');
  });

  it('parses buttons with real actions', () => {
    const plan = samplePlan();
    const menu = plan.pages.find((p) => p.name === 'Menu')!;
    const b = parseButtons('Order now → Menu page\nEmail us → hello@crumbs.in\nCall → call +91 98765 43210\nInstagram → instagram.com/crumbs\nDark mode → toggle theme\nSurprise → shows "10% off today!"', plan.pages);
    expect(b.map((x) => x.action.type)).toEqual(['page', 'email', 'phone', 'url', 'theme', 'message']);
    expect(b[0].action).toEqual({ type: 'page', pageId: menu.id });
    expect(b[3].action).toEqual({ type: 'url', url: 'https://instagram.com/crumbs' });
    expect(b[5].action).toEqual({ type: 'message', text: '10% off today!' });
    expect(parseButtons('none', plan.pages)).toEqual([]);
  });

  it('parses a style answer', () => {
    const s = parseStyle('dark, green, serif, side menu, sharp corners', defaultStyle('website'));
    expect(s).toMatchObject({ theme: 'dark', accent: '#16a34a', font: 'serif', nav: 'side', corners: 'sharp' });
  });

  it('detects website / app ideas but not scripts', () => {
    expect(wantsSiteOrApp('a website for my bakery')).toBe(true);
    expect(wantsSiteOrApp('an app to manage my tasks')).toBe(true);
    expect(wantsSiteOrApp('a python script that renames files')).toBe(false);
  });
});

describe('site generator', () => {
  it('generates a working multi-page HTML site', () => {
    const plan = samplePlan();
    const home = plan.pages[0];
    plan.pages[0] = attachButtons(home, [newButton('Say hi', { type: 'message', text: 'Hello <there>' })]);
    const { files } = generateSite(plan, 'html');
    expect(Object.keys(files).sort()).toEqual(['.gitignore', 'README.md', 'app.js', 'docs/site-plan.json', 'index.html', 'styles.css']);
    const html = files['index.html'];
    for (const p of plan.pages) expect(html).toContain(`data-page="${p.name.toLowerCase()}"`);
    expect(html).toContain('href="#/menu"');
    expect(html).toContain('data-text="Hello &lt;there&gt;"');
    expect(html).toContain('data-form=');
    expect(html).not.toMatch(/TODO|lorem/i);
    parses(files['app.js']);
    expect(files['app.js']).toContain('const PAGES = ["home","menu","about","contact"]');
    expect(files['README.md']).toContain('Button **Say hi** shows “Hello <there>”');
  });

  it('generates a managed list with CRUD for app pages', () => {
    const plan = planFromIdea('an app to track my expenses');
    const { files } = generateSite(plan, 'html');
    expect(files['index.html']).toContain('data-list=');
    expect(files['app.js']).toMatch(/"Amount"/);
    expect(files['index.html']).toContain('class="nav-bottom"');
  });

  it('generates a React project whose files all parse', () => {
    const plan = samplePlan();
    plan.style.nav = 'side';
    plan.pages[3].sections.push(newSection('list', { heading: 'Orders', itemName: 'Order', fields: [{ label: 'Customer', type: 'text', required: true }] }));
    const { files } = generateSite(plan, 'react');
    expect(files['src/App.jsx']).toContain("import Menu from './pages/Menu'");
    expect(files['package.json']).toContain('"vite"');
    for (const [f, code] of Object.entries(files)) if (/\.(jsx?|tsx?)$/.test(f) && !f.endsWith('vite.config.js')) parseModule(code, f);
  });

  it('blocks generation for broken buttons and empty forms', () => {
    const plan = samplePlan();
    plan.pages[0].sections[0].buttons.push(newButton('Mail', { type: 'email', to: 'not-an-email' }));
    plan.pages[0].sections.push(newSection('form', { fields: [] }));
    const issues = validateSitePlan(plan).filter((i) => i.severity === 'error');
    expect(issues).toHaveLength(2);
    expect(() => generateSite(plan, 'html')).toThrow(SitePlanInvalidError);
  });

  it('coerces untrusted plans and drops links to missing pages', () => {
    const raw = JSON.parse(JSON.stringify(samplePlan()));
    raw.pages[0].sections[0].buttons = [{ label: 'x', action: { type: 'page', pageId: 'nope' } }];
    raw.style.accent = 'red; background:url(x)';
    raw.pages[1].sections[0].type = 'script';
    const p = coerceSitePlan(raw)!;
    expect(p.pages[0].sections[0].buttons[0].action).toEqual({ type: 'top' });
    expect(p.style.accent).toBe('#111111');
    expect(p.pages[1].sections[0].type).toBe('text');
    expect(coerceSitePlan({ pages: [] })).toBeUndefined();
  });
});

describe('site plan as a flowchart and TypeScript output', () => {
  it('turns every page and button into a valid flowchart', async () => {
    const { siteToWorkflow, isSiteFlow } = await import('../src/engine/site/siteFlow');
    const { validateWorkflow } = await import('../src/engine/validate');
    for (const idea of ['A website for my bakery called Sweet Crumbs', 'An app to track my expenses', 'landing page for my app']) {
      const plan = planFromIdea(idea);
      const wf = siteToWorkflow(plan);
      const v = validateWorkflow(wf);
      expect(v.issues.filter((i) => i.severity === 'error')).toEqual([]);
      expect(isSiteFlow(wf)).toBe(true);
      for (const p of plan.pages) expect(wf.nodes.some((n) => n.label.startsWith(`${p.name} page`))).toBe(true);
      for (const b of plan.pages.flatMap((p) => p.sections.flatMap((s) => s.buttons))) expect(wf.nodes.some((n) => n.label === `Taps “${b.label}”?`)).toBe(true);
    }
    const plan = samplePlan();
    plan.pages[0].sections.push(newSection('form', { heading: 'Order', fields: [{ label: 'Email', type: 'email', required: true }] }));
    const wf = siteToWorkflow(plan);
    expect(wf.nodes.some((n) => n.kind === 'validation' && /email valid/.test(n.label))).toBe(true);
    expect(isSiteFlow({ version: 1, nodes: [...wf.nodes, { id: 'n1', kind: 'process', label: 'mine', x: 0, y: 0 }], edges: wf.edges })).toBe(false);
  });

  it('generates a typed React + TypeScript project', () => {
    const plan = samplePlan();
    plan.pages[1].sections.push(newSection('list', { heading: 'Orders', itemName: 'Order', fields: [{ label: 'Customer', type: 'text', required: true }, { label: 'Paid', type: 'checkbox', required: false }] }));
    const { files, warnings } = generateSite(plan, 'react-ts');
    expect(warnings.join(' ')).not.toMatch(/JavaScript \(JSX\)/);
    expect(Object.keys(files).some((f) => f.endsWith('.jsx'))).toBe(false);
    expect(files['tsconfig.json']).toContain('"strict": true');
    expect(files['package.json']).toContain('"typescript"');
    expect(files['index.html']).toContain('/src/main.tsx');
    expect(files['src/components/Sections.tsx']).toContain('interface FieldsProps');
    for (const [f, code] of Object.entries(files)) if (/\.tsx?$/.test(f) && !f.endsWith('.d.ts')) {
      const out = transform(code, { transforms: ['typescript', 'imports', ...(f.endsWith('x') ? (['jsx'] as const) : [])], jsxRuntime: 'classic', production: true, filePath: f }).code;
      new Function('require', 'exports', 'module', 'React', out);
    }
    // The JavaScript variant has no type syntax left.
    const js = generateSite(plan, 'react').files;
    expect(js['src/components/Sections.jsx']).not.toMatch(/interface |: FieldDef|<Values>/);
  });
});
