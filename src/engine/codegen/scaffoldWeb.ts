// React (TS/JS) and plain HTML/CSS/JS project templates.
import type { Files, ScaffoldContext } from './shared';
import { esc, json } from './shared';
import { integrationEnv } from '../integrations';

export const APP_CSS = `:root {
  --bg: #f7f7f8; --panel: #ffffff; --text: #18181b; --muted: #6b7280; --border: #e4e4e7;
  --accent: #4f46e5; --accent-text: #ffffff; --danger: #dc2626; --radius: 10px;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--text); background: var(--bg);
}
@media (prefers-color-scheme: dark) {
  :root { --bg: #111113; --panel: #1b1b1f; --text: #f4f4f5; --muted: #a1a1aa; --border: #2e2e33; --accent: #818cf8; --accent-text: #111113; }
}
* { box-sizing: border-box; }
body { margin: 0; }
.app { min-height: 100vh; display: flex; flex-direction: column; }
.topbar { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; padding: 12px 20px; background: var(--panel); border-bottom: 1px solid var(--border); }
.topbar h1 { font-size: 18px; margin: 0; }
nav { display: flex; flex-wrap: wrap; gap: 6px; }
nav button { border: 1px solid transparent; background: transparent; color: var(--text); padding: 6px 12px; border-radius: 8px; cursor: pointer; font: inherit; }
nav button[aria-current="page"] { background: var(--accent); color: var(--accent-text); }
main { flex: 1; width: 100%; max-width: 1040px; margin: 0 auto; padding: 20px; }
.card { background: var(--panel); border: 1px solid var(--border); border-radius: var(--radius); padding: 16px; margin-bottom: 16px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
h2 { font-size: 18px; margin: 0 0 12px; }
.muted { color: var(--muted); font-size: 14px; }
form.entity-form { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; align-items: end; }
label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--muted); }
label.check { flex-direction: row; align-items: center; gap: 8px; color: var(--text); }
input, select, textarea { font: inherit; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--text); min-width: 0; }
button.primary, button.secondary, button.danger { font: inherit; padding: 8px 14px; border-radius: 8px; cursor: pointer; border: 1px solid var(--border); }
button.primary { background: var(--accent); color: var(--accent-text); border-color: var(--accent); }
button.secondary { background: transparent; color: var(--text); }
button.danger { background: transparent; color: var(--danger); border-color: var(--danger); }
.actions { display: flex; gap: 6px; flex-wrap: wrap; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 14px; }
th, td { text-align: left; padding: 8px; border-bottom: 1px solid var(--border); white-space: nowrap; }
.error { color: var(--danger); font-size: 14px; margin: 8px 0 0; }
.console { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; background: var(--bg); border: 1px solid var(--border); border-radius: 8px; padding: 12px; min-height: 120px; max-height: 360px; overflow: auto; white-space: pre-wrap; }
.console .in { color: var(--muted); } .console .err { color: var(--danger); } .console .info { color: var(--muted); font-style: italic; }
footer { padding: 12px 20px; text-align: center; }
@media (max-width: 600px) { main { padding: 12px; } .topbar { padding: 10px 12px; } }
`;

function schemaTs(ctx: ScaffoldContext) {
  const ents = ctx.entities.map((e) => ({ key: e.key, name: e.name, plural: e.plural, fields: e.fields }));
  return `// Data model for the generated app. Edit fields here; the screens adapt automatically.
export type FieldType = 'text' | 'number' | 'date' | 'email' | 'boolean';
export interface Field { name: string; label: string; type: FieldType; required?: boolean }
export interface Entity { key: string; name: string; plural: string; fields: Field[] }

export const APP_TITLE = ${JSON.stringify(ctx.title)};
export const FEATURES: string[] = ${JSON.stringify(ctx.req.features)};
export const entities: Entity[] = ${json(ents)};
`;
}

const STORAGE_TS = (slug: string) => `// Browser storage helpers (localStorage). Data stays on this device/browser only.
export type Value = string | number | boolean;
export type Row = { id: string; [field: string]: Value };

const PREFIX = ${JSON.stringify(slug + ':')};

export function loadRows(key: string): Row[] {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    const value = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function saveRows(key: string, rows: Row[]): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(rows));
    return true;
  } catch {
    return false;
  }
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
`;

const ENTITY_PAGE_TSX = `import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Entity } from '../schema';
import { loadRows, newId, saveRows } from '../storage';
import type { Row, Value } from '../storage';

type Draft = Record<string, string | boolean>;

const emptyDraft = (entity: Entity): Draft =>
  Object.fromEntries(entity.fields.map((f) => [f.name, f.type === 'boolean' ? false : '']));

function display(value: Value | undefined, type: string): string {
  if (type === 'boolean') return value ? 'Yes' : 'No';
  return value === undefined || value === '' ? '—' : String(value);
}

export default function EntityPage({ entity }: { entity: Entity }) {
  const [rows, setRows] = useState<Row[]>(() => loadRows(entity.key));
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(entity));
  const [editing, setEditing] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setRows(loadRows(entity.key));
    setDraft(emptyDraft(entity));
    setEditing(null);
    setQuery('');
    setError('');
  }, [entity]);

  const persist = (next: Row[]) => {
    setRows(next);
    if (!saveRows(entity.key, next)) setError('Could not save to browser storage (it may be full or disabled).');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    for (const f of entity.fields) {
      const v = draft[f.name];
      const text = String(v ?? '').trim();
      if (f.required && f.type !== 'boolean' && text === '') return setError(f.label + ' is required.');
      if (f.type === 'number' && text !== '' && Number.isNaN(Number(text))) return setError(f.label + ' must be a number.');
      if (f.type === 'email' && text !== '' && !/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(text)) return setError(f.label + ' must be a valid email address.');
    }
    const values: Record<string, Value> = {};
    for (const f of entity.fields) {
      const v = draft[f.name];
      values[f.name] = f.type === 'number' && v !== '' ? Number(v) : typeof v === 'string' ? v.trim() : v;
    }
    if (editing) persist(rows.map((r) => (r.id === editing ? { ...r, ...values } : r)));
    else persist([...rows, { ...values, id: newId() }]);
    setDraft(emptyDraft(entity));
    setEditing(null);
    setError('');
  };

  const startEdit = (row: Row) => {
    setEditing(row.id);
    setDraft(Object.fromEntries(entity.fields.map((f) => [f.name, f.type === 'boolean' ? Boolean(row[f.name]) : String(row[f.name] ?? '')])));
  };

  const remove = (row: Row) => {
    if (pendingDelete !== row.id) return setPendingDelete(row.id);
    persist(rows.filter((r) => r.id !== row.id));
    setPendingDelete(null);
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => entity.fields.some((f) => String(r[f.name] ?? '').toLowerCase().includes(q)));
  }, [rows, query, entity]);

  return (
    <section>
      <div className="card">
        <h2>{editing ? 'Edit ' + entity.name.toLowerCase() : 'Add ' + entity.name.toLowerCase()}</h2>
        <form className="entity-form" onSubmit={submit} noValidate>
          {entity.fields.map((f) =>
            f.type === 'boolean' ? (
              <label key={f.name} className="check">
                <input type="checkbox" checked={Boolean(draft[f.name])} onChange={(e) => setDraft({ ...draft, [f.name]: e.target.checked })} />
                {f.label}
              </label>
            ) : (
              <label key={f.name}>
                {f.label}{f.required ? ' *' : ''}
                <input
                  type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : 'text'}
                  value={String(draft[f.name] ?? '')}
                  onChange={(e) => setDraft({ ...draft, [f.name]: e.target.value })}
                />
              </label>
            ),
          )}
          <div className="actions">
            <button className="primary" type="submit">{editing ? 'Save changes' : 'Add'}</button>
            {editing && (
              <button className="secondary" type="button" onClick={() => { setEditing(null); setDraft(emptyDraft(entity)); }}>
                Cancel
              </button>
            )}
          </div>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
      </div>

      <div className="card">
        <div className="actions" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>{entity.plural} ({rows.length})</h2>
          <input aria-label="Search" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {visible.length === 0 ? (
          <p className="muted">{rows.length ? 'No matches.' : 'Nothing here yet — add the first ' + entity.name.toLowerCase() + ' above.'}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {entity.fields.map((f) => <th key={f.name}>{f.label}</th>)}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id}>
                    {entity.fields.map((f) => <td key={f.name}>{display(row[f.name], f.type)}</td>)}
                    <td className="actions">
                      <button className="secondary" onClick={() => startEdit(row)}>Edit</button>
                      <button className="danger" onClick={() => remove(row)}>{pendingDelete === row.id ? 'Confirm delete' : 'Delete'}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
`;

const REPORTS_TSX = `import { entities } from '../schema';
import { loadRows } from '../storage';

function stats(values: number[]) {
  if (!values.length) return null;
  const sum = values.reduce((a, b) => a + b, 0);
  return { avg: sum / values.length, min: Math.min(...values), max: Math.max(...values), sum };
}

export default function Reports() {
  return (
    <section>
      <div className="card">
        <h2>Reports</h2>
        <p className="muted">Summary of the data stored in this browser.</p>
      </div>
      <div className="grid">
        {entities.map((entity) => {
          const rows = loadRows(entity.key);
          return (
            <div className="card" key={entity.key}>
              <h2>{entity.plural}</h2>
              <p><strong>{rows.length}</strong> record{rows.length === 1 ? '' : 's'}</p>
              {entity.fields.filter((f) => f.type === 'number').map((f) => {
                const s = stats(rows.map((r) => Number(r[f.name])).filter((n) => !Number.isNaN(n)));
                return s ? (
                  <p className="muted" key={f.name}>
                    {f.label}: avg {s.avg.toFixed(2)} · min {s.min} · max {s.max}
                  </p>
                ) : null;
              })}
              {entity.fields.filter((f) => f.type === 'boolean').map((f) => {
                const yes = rows.filter((r) => Boolean(r[f.name])).length;
                return rows.length ? (
                  <p className="muted" key={f.name}>{f.label}: {Math.round((yes / rows.length) * 100)}% yes</p>
                ) : null;
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}
`;

const RUNNER_TSX = `import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { runWorkflow } from '../workflow';

type Line = { kind: 'out' | 'in' | 'err' | 'info'; text: string };

/** Interactive console that runs the workflow generated from your flowchart. */
export default function WorkflowRunner() {
  const [lines, setLines] = useState<Line[]>([]);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [running, setRunning] = useState(false);
  const resolver = useRef<((v: string) => void) | null>(null);
  const add = (line: Line) => setLines((prev) => [...prev, line]);

  const start = async () => {
    setLines([]);
    setRunning(true);
    try {
      await runWorkflow({
        input: (p: string) => new Promise<string>((resolve) => { setPrompt(p); resolver.current = resolve; }),
        print: (text: string) => add({ kind: 'out', text }),
      });
      add({ kind: 'info', text: 'Workflow finished.' });
    } catch (e) {
      add({ kind: 'err', text: e instanceof Error ? e.message : String(e) });
    } finally {
      setRunning(false);
      setPrompt(null);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const resolve = resolver.current;
    if (!resolve) return;
    add({ kind: 'in', text: (prompt ?? '') + ': ' + value });
    resolver.current = null;
    setPrompt(null);
    setValue('');
    resolve(value);
  };

  return (
    <section className="card">
      <h2>Workflow</h2>
      <p className="muted">Runs the logic generated from your flowchart.</p>
      <div className="console" aria-live="polite">
        {lines.length === 0 && <span className="info">Press “Run workflow” to start.</span>}
        {lines.map((l, i) => <div key={i} className={l.kind}>{l.text}</div>)}
      </div>
      {prompt !== null && (
        <form onSubmit={submit} className="actions" style={{ marginTop: 12 }}>
          <label style={{ flex: 1 }}>
            {prompt}
            <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
          </label>
          <button className="primary" type="submit">Send</button>
        </form>
      )}
      <div className="actions" style={{ marginTop: 12 }}>
        <button className="primary" onClick={start} disabled={running}>{running ? 'Running…' : 'Run workflow'}</button>
      </div>
    </section>
  );
}
`;

function appTsx(ctx: ScaffoldContext, withWorkflow: boolean) {
  const hasEntities = ctx.entities.length > 0;
  return `import { useState } from 'react';
import { APP_TITLE, FEATURES, entities } from './schema';
${hasEntities ? "import EntityPage from './components/EntityPage';\nimport { loadRows } from './storage';\n" : ''}${ctx.req.reports && hasEntities ? "import Reports from './components/Reports';\n" : ''}${withWorkflow ? "import WorkflowRunner from './components/WorkflowRunner';\n" : ''}
type View = string;

export default function App() {
  const [view, setView] = useState<View>('home');
  const current = entities.find((e) => e.key === view);
  const tabs: Array<{ id: string; label: string }> = [
    { id: 'home', label: 'Home' },
    ...entities.map((e) => ({ id: e.key, label: e.plural })),
${ctx.req.reports && hasEntities ? "    { id: 'reports', label: 'Reports' },\n" : ''}${withWorkflow ? "    { id: 'workflow', label: 'Workflow' },\n" : ''}  ];

  return (
    <div className="app">
      <header className="topbar">
        <h1>{APP_TITLE}</h1>
        <nav aria-label="Main">
          {tabs.map((t) => (
            <button key={t.id} aria-current={view === t.id ? 'page' : undefined} onClick={() => setView(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {view === 'home' && (
          <section>
            <div className="card">
              <h2>Welcome</h2>
              <p className="muted">${esc(ctx.summary || 'Generated starter application. Review and extend the code to fit your needs.').replace(/[{}]/g, '')}</p>
              {FEATURES.length > 0 && (
                <ul>
                  {FEATURES.map((f) => <li key={f}>{f}</li>)}
                </ul>
              )}
            </div>
${hasEntities ? `            <div className="grid">
              {entities.map((e) => (
                <button key={e.key} className="card" style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit' }} onClick={() => setView(e.key)}>
                  <strong>{e.plural}</strong>
                  <p className="muted">{loadRows(e.key).length} saved</p>
                </button>
              ))}
            </div>
` : ''}          </section>
        )}
${hasEntities ? '        {current && <EntityPage entity={current} />}\n' : '        {current && null}\n'}${ctx.req.reports && hasEntities ? "        {view === 'reports' && <Reports />}\n" : ''}${withWorkflow ? "        {view === 'workflow' && <WorkflowRunner />}\n" : ''}      </main>
      <footer className="muted">Data is stored in this browser only (localStorage). Clearing browser data removes it.</footer>
    </div>
  );
}
`;
}

function configTs(ctx: ScaffoldContext) {
  const env = integrationEnv(ctx.req.integrations);
  if (!env.length) return null;
  const pub = env.filter((e) => e.public);
  const priv = env.filter((e) => !e.public);
  return `// Third-party configuration. Values come from .env (see .env.example and INTEGRATIONS.md).
// Only PUBLIC identifiers belong in a browser app. Everything here is visible to users.
export const config = {
${pub.map((e) => `  ${e.name}: import.meta.env.VITE_${e.name} ?? '', // ${e.description}`).join('\n')}
};
${priv.length ? `
// The following credentials are PRIVATE and must never be placed in browser code:
${priv.map((e) => `//   ${e.name} — ${e.description}`).join('\n')}
// Use them only on a server you control (see INTEGRATIONS.md → "Backend required").
` : ''}
export function isConfigured(name: keyof typeof config): boolean {
  return Boolean(config[name]);
}
`;
}

export function reactFiles(ctx: ScaffoldContext, ts: boolean, strip: (code: string, file: string) => string): Files {
  const withWorkflow = Boolean(ctx.workflowJs);
  const ext = ts ? 'tsx' : 'jsx';
  const mod = ts ? 'ts' : 'js';
  const files: Files = {};
  const put = (path: string, tsCode: string) => {
    files[ts ? path : path.replace(/\.tsx$/, '.jsx').replace(/\.ts$/, '.js')] = ts ? tsCode : strip(tsCode, path);
  };
  files['package.json'] = json({
    name: ctx.slug, private: true, version: '0.1.0', type: 'module',
    scripts: { dev: 'vite', build: ts ? 'tsc && vite build' : 'vite build', preview: 'vite preview' },
    dependencies: { react: '^18.3.1', 'react-dom': '^18.3.1' },
    devDependencies: { '@vitejs/plugin-react': '^4.3.4', vite: '^5.4.11', ...(ts ? { typescript: '^5.6.3', '@types/react': '^18.3.12', '@types/react-dom': '^18.3.1' } : {}) },
  }) + '\n';
  files[`vite.config.${mod}`] = `import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\n\n// base: './' makes the build work from any sub-path (e.g. GitHub Pages).\nexport default defineConfig({\n  base: './',\n  plugins: [react()],\n});\n`;
  if (ts) {
    files['tsconfig.json'] = json({ compilerOptions: { target: 'ES2020', lib: ['ES2020', 'DOM', 'DOM.Iterable'], module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', strict: true, noEmit: true, skipLibCheck: true, isolatedModules: true, types: ['vite/client'] }, include: ['src'] }) + '\n';
  }
  files['index.html'] = `<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>${esc(ctx.title)}</title>\n  </head>\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/src/main.${ext}"></script>\n  </body>\n</html>\n`;
  put('src/main.tsx', `import React from 'react';\nimport { createRoot } from 'react-dom/client';\nimport App from './App';\nimport './styles.css';\n\nconst root = document.getElementById('root');\nif (!root) throw new Error('Missing #root element');\ncreateRoot(root).render(\n  <React.StrictMode>\n    <App />\n  </React.StrictMode>,\n);\n`);
  put('src/App.tsx', appTsx(ctx, withWorkflow));
  put('src/schema.ts', schemaTs(ctx));
  files['src/styles.css'] = APP_CSS;
  if (ctx.entities.length) {
    put('src/storage.ts', STORAGE_TS(ctx.slug));
    put('src/components/EntityPage.tsx', ENTITY_PAGE_TSX);
    if (ctx.req.reports) put('src/components/Reports.tsx', REPORTS_TSX);
  }
  if (withWorkflow) {
    files[`src/workflow.${mod}`] = ts ? ctx.workflowTs! : ctx.workflowJs!;
    put('src/components/WorkflowRunner.tsx', RUNNER_TSX);
  }
  const cfg = configTs(ctx);
  if (cfg) put('src/config.ts', cfg);
  return files;
}

// ------------------------------ plain HTML/CSS/JS ------------------------------

export function htmlFiles(ctx: ScaffoldContext): Files {
  const withWorkflow = Boolean(ctx.workflowJs);
  const files: Files = {};
  const ents = ctx.entities.map((e) => ({ key: e.key, name: e.name, plural: e.plural, fields: e.fields }));
  files['index.html'] = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(ctx.title)}</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <div class="app">
      <header class="topbar">
        <h1>${esc(ctx.title)}</h1>
        <nav id="nav" aria-label="Main"></nav>
      </header>
      <main id="view"></main>
      <footer class="muted">Data is stored in this browser only (localStorage).</footer>
    </div>
    <script type="module" src="app.js"></script>
  </body>
</html>
`;
  files['styles.css'] = APP_CSS;
  files['app.js'] = `// ${ctx.title} — plain JavaScript app (no build step).
${withWorkflow ? "import { runWorkflow } from './workflow.js';\n" : ''}
const APP_TITLE = ${JSON.stringify(ctx.title)};
const SUMMARY = ${JSON.stringify(ctx.summary || 'Generated starter application. Review and extend the code to fit your needs.')};
const FEATURES = ${JSON.stringify(ctx.req.features)};
const SHOW_REPORTS = ${ctx.req.reports && ctx.entities.length > 0};
const SHOW_WORKFLOW = ${withWorkflow};
const PREFIX = ${JSON.stringify(ctx.slug + ':')};
const entities = ${json(ents)};

// ---------- storage ----------
function loadRows(key) {
  try {
    const value = JSON.parse(localStorage.getItem(PREFIX + key) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}
function saveRows(key, rows) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(rows));
    return true;
  } catch {
    return false;
  }
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- tiny DOM helper (uses textContent, so user data is never parsed as HTML) ----------
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'className') node.className = v;
    else if (v !== false && v !== undefined && v !== null) node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return node;
}

let view = 'home';
const viewEl = document.getElementById('view');
const navEl = document.getElementById('nav');

function render() {
  const tabs = [{ id: 'home', label: 'Home' }, ...entities.map((e) => ({ id: e.key, label: e.plural }))];
  if (SHOW_REPORTS) tabs.push({ id: 'reports', label: 'Reports' });
  if (SHOW_WORKFLOW) tabs.push({ id: 'workflow', label: 'Workflow' });
  navEl.replaceChildren(...tabs.map((t) => el('button', { 'aria-current': view === t.id ? 'page' : false, onClick: () => { view = t.id; render(); } }, t.label)));
  const entity = entities.find((e) => e.key === view);
  if (view === 'home') viewEl.replaceChildren(home());
  else if (entity) viewEl.replaceChildren(entityPage(entity));
  else if (view === 'reports') viewEl.replaceChildren(reports());
  else if (view === 'workflow') viewEl.replaceChildren(workflowPage());
}

function home() {
  return el('section', {},
    el('div', { className: 'card' }, el('h2', {}, 'Welcome'), el('p', { className: 'muted' }, SUMMARY),
      FEATURES.length ? el('ul', {}, FEATURES.map((f) => el('li', {}, f))) : null),
    entities.length ? el('div', { className: 'grid' }, entities.map((e) =>
      el('button', { className: 'card', style: 'text-align:left;cursor:pointer;font:inherit;color:inherit', onClick: () => { view = e.key; render(); } },
        el('strong', {}, e.plural), el('p', { className: 'muted' }, loadRows(e.key).length + ' saved')))) : null);
}

function entityPage(entity) {
  let rows = loadRows(entity.key);
  let editing = null;
  let pendingDelete = null;
  let query = '';
  const section = el('section');
  const draft = {};
  const reset = () => entity.fields.forEach((f) => { draft[f.name] = f.type === 'boolean' ? false : ''; });
  reset();

  function draw() {
    const errorEl = el('p', { className: 'error', role: 'alert' });
    const inputs = entity.fields.map((f) => {
      if (f.type === 'boolean') {
        const box = el('input', { type: 'checkbox' });
        box.checked = Boolean(draft[f.name]);
        box.addEventListener('change', () => { draft[f.name] = box.checked; });
        return el('label', { className: 'check' }, box, f.label);
      }
      const input = el('input', { type: f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : 'text' });
      input.value = String(draft[f.name] ?? '');
      input.addEventListener('input', () => { draft[f.name] = input.value; });
      return el('label', {}, f.label + (f.required ? ' *' : ''), input);
    });
    const form = el('form', { className: 'entity-form', novalidate: true },
      inputs,
      el('div', { className: 'actions' },
        el('button', { className: 'primary', type: 'submit' }, editing ? 'Save changes' : 'Add'),
        editing ? el('button', { className: 'secondary', type: 'button', onClick: () => { editing = null; reset(); draw(); } }, 'Cancel') : null));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      for (const f of entity.fields) {
        const text = String(draft[f.name] ?? '').trim();
        if (f.required && f.type !== 'boolean' && !text) { errorEl.textContent = f.label + ' is required.'; return; }
        if (f.type === 'number' && text && Number.isNaN(Number(text))) { errorEl.textContent = f.label + ' must be a number.'; return; }
        if (f.type === 'email' && text && !/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(text)) { errorEl.textContent = f.label + ' must be a valid email address.'; return; }
      }
      const values = {};
      for (const f of entity.fields) values[f.name] = f.type === 'number' && draft[f.name] !== '' ? Number(draft[f.name]) : draft[f.name];
      rows = editing ? rows.map((r) => (r.id === editing ? { ...r, ...values } : r)) : [...rows, { ...values, id: newId() }];
      if (!saveRows(entity.key, rows)) errorEl.textContent = 'Could not save to browser storage.';
      editing = null;
      reset();
      draw();
    });
    const search = el('input', { placeholder: 'Search…', 'aria-label': 'Search' });
    search.value = query;
    search.addEventListener('input', () => { query = search.value; drawTable(); });
    const tableHost = el('div');
    function drawTable() {
      const q = query.trim().toLowerCase();
      const visible = q ? rows.filter((r) => entity.fields.some((f) => String(r[f.name] ?? '').toLowerCase().includes(q))) : rows;
      if (!visible.length) { tableHost.replaceChildren(el('p', { className: 'muted' }, rows.length ? 'No matches.' : 'Nothing here yet.')); return; }
      tableHost.replaceChildren(el('div', { className: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, entity.fields.map((f) => el('th', {}, f.label)), el('th', {}, 'Actions'))),
        el('tbody', {}, visible.map((row) => el('tr', {},
          entity.fields.map((f) => el('td', {}, f.type === 'boolean' ? (row[f.name] ? 'Yes' : 'No') : row[f.name] === '' || row[f.name] === undefined ? '—' : String(row[f.name]))),
          el('td', { className: 'actions' },
            el('button', { className: 'secondary', onClick: () => { editing = row.id; entity.fields.forEach((f) => { draft[f.name] = f.type === 'boolean' ? Boolean(row[f.name]) : String(row[f.name] ?? ''); }); draw(); } }, 'Edit'),
            el('button', { className: 'danger', onClick: () => {
              if (pendingDelete !== row.id) { pendingDelete = row.id; drawTable(); return; }
              rows = rows.filter((r) => r.id !== row.id); saveRows(entity.key, rows); pendingDelete = null; draw();
            } }, pendingDelete === row.id ? 'Confirm delete' : 'Delete'))))))));
    }
    drawTable();
    section.replaceChildren(
      el('div', { className: 'card' }, el('h2', {}, (editing ? 'Edit ' : 'Add ') + entity.name.toLowerCase()), form, errorEl),
      el('div', { className: 'card' }, el('div', { className: 'actions', style: 'justify-content:space-between;margin-bottom:12px' }, el('h2', { style: 'margin:0' }, entity.plural + ' (' + rows.length + ')'), search), tableHost));
  }
  draw();
  return section;
}

function reports() {
  return el('section', {}, el('div', { className: 'card' }, el('h2', {}, 'Reports'), el('p', { className: 'muted' }, 'Summary of the data stored in this browser.')),
    el('div', { className: 'grid' }, entities.map((entity) => {
      const rows = loadRows(entity.key);
      const lines = [el('p', {}, el('strong', {}, String(rows.length)), ' records')];
      for (const f of entity.fields.filter((x) => x.type === 'number')) {
        const nums = rows.map((r) => Number(r[f.name])).filter((n) => !Number.isNaN(n));
        if (nums.length) lines.push(el('p', { className: 'muted' }, f.label + ': avg ' + (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2) + ' · min ' + Math.min(...nums) + ' · max ' + Math.max(...nums)));
      }
      return el('div', { className: 'card' }, el('h2', {}, entity.plural), lines);
    })));
}

function workflowPage() {
  const consoleEl = el('div', { className: 'console', 'aria-live': 'polite' }, el('span', { className: 'info' }, 'Press “Run workflow” to start.'));
  const promptHost = el('div');
  const runBtn = el('button', { className: 'primary' }, 'Run workflow');
  const line = (cls, text) => { consoleEl.append(el('div', { className: cls }, text)); consoleEl.scrollTop = consoleEl.scrollHeight; };
  runBtn.addEventListener('click', async () => {
    if (!SHOW_WORKFLOW) return;
    consoleEl.replaceChildren();
    runBtn.disabled = true;
    try {
      await runWorkflow({
        input: (prompt) => new Promise((resolve) => {
          const input = el('input', { 'aria-label': prompt });
          const form = el('form', { className: 'actions', style: 'margin-top:12px' }, el('label', { style: 'flex:1' }, prompt, input), el('button', { className: 'primary', type: 'submit' }, 'Send'));
          form.addEventListener('submit', (e) => { e.preventDefault(); line('in', prompt + ': ' + input.value); promptHost.replaceChildren(); resolve(input.value); });
          promptHost.replaceChildren(form);
          input.focus();
        }),
        print: (text) => line('out', text),
      });
      line('info', 'Workflow finished.');
    } catch (e) {
      line('err', e instanceof Error ? e.message : String(e));
    } finally {
      runBtn.disabled = false;
    }
  });
  return el('section', { className: 'card' }, el('h2', {}, 'Workflow'), el('p', { className: 'muted' }, 'Runs the logic generated from your flowchart.'), consoleEl, promptHost, el('div', { className: 'actions', style: 'margin-top:12px' }, runBtn));
}

document.title = APP_TITLE;
render();
`;
  if (withWorkflow) files['workflow.js'] = ctx.workflowJs!;
  const env = integrationEnv(ctx.req.integrations).filter((e) => e.public);
  if (env.length) {
    files['config.js'] = `// Public configuration for third-party services (see INTEGRATIONS.md).\n// Everything in this file is visible to anyone using the site — never put secret keys here.\nexport const config = {\n${env.map((e) => `  ${e.name}: '', // ${e.description}`).join('\n')}\n};\n`;
  }
  return files;
}
