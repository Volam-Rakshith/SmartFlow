// Node.js command-line project templates (TypeScript source; JS derived by stripping types).
import type { Files, ScaffoldContext } from './shared';
import { json } from './shared';

const IO_TS = `// Console input/output helpers built on Node's readline module.
// Lines are buffered, so the program also works with piped input (e.g. \`node src/index.js < answers.txt\`).
import * as readline from 'node:readline';

const rl = readline.createInterface({ input: process.stdin, terminal: false });
const queue: string[] = [];
const waiting: Array<(line: string | null) => void> = [];
let closed = false;

rl.on('line', (line: string) => {
  const next = waiting.shift();
  if (next) next(line);
  else queue.push(line);
});
rl.on('close', () => {
  closed = true;
  while (waiting.length) waiting.shift()!(null);
});

/** Prints a prompt and resolves with the next line typed by the user. */
export function ask(question: string): Promise<string> {
  process.stdout.write(question);
  if (queue.length) return Promise.resolve(queue.shift()!);
  if (closed) return Promise.reject(new Error('Input ended'));
  return new Promise((resolve, reject) => {
    waiting.push((line) => (line === null ? reject(new Error('Input ended')) : resolve(line)));
  });
}

export function close(): void {
  rl.close();
}
`;

const STORAGE_TS = `// Simple JSON-file storage (data.json next to where you run the program).
import * as fs from 'node:fs';

export type Value = string | number | boolean;
export type Row = { id: number; [field: string]: Value };
type Data = Record<string, Row[]>;

const FILE = 'data.json';

export function load(): Data {
  try {
    if (!fs.existsSync(FILE)) return {};
    const value = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return value && typeof value === 'object' ? value : {};
  } catch (err) {
    console.error('Could not read ' + FILE + ':', err instanceof Error ? err.message : err);
    return {};
  }
}

export function save(data: Data): void {
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
}
`;

function indexTs(ctx: ScaffoldContext, withWorkflow: boolean) {
  const ents = ctx.entities.map((e) => ({ key: e.key, name: e.name, plural: e.plural, fields: e.fields }));
  if (!ents.length && !withWorkflow) {
    return `// ${ctx.title}\n// Starter program — add your logic here.\n\nfunction main(): void {\n  console.log(${JSON.stringify(ctx.title)});\n  console.log('TODO: implement the program logic.');\n}\n\nmain();\n`;
  }
  if (!ents.length) {
    return `// ${ctx.title} — runs the workflow generated from the flowchart.
import { ask, close } from './io';
import { runWorkflow } from './workflow';

async function main(): Promise<void> {
  try {
    await runWorkflow({ input: (prompt: string) => ask(prompt + ': '), print: (text: string) => console.log(text) });
  } catch (err) {
    console.error('Error:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    close();
  }
}

main();
`;
  }
  return `// ${ctx.title} — command-line application.
import { ask, close } from './io';
import { load, save } from './storage';
import type { Row, Value } from './storage';
${withWorkflow ? "import { runWorkflow } from './workflow';\n" : ''}
interface Field { name: string; label: string; type: string; required?: boolean }
interface Entity { key: string; name: string; plural: string; fields: Field[] }

const entities: Entity[] = ${json(ents)};

async function manage(entity: Entity): Promise<void> {
  for (;;) {
    console.log('\\n== ' + entity.plural + ' ==');
    console.log('1) List   2) Add   3) Delete   0) Back');
    const choice = (await ask('> ')).trim();
    const data = load();
    const rows: Row[] = data[entity.key] ?? [];
    if (choice === '0') return;
    if (choice === '1') {
      if (!rows.length) console.log('(none yet)');
      for (const r of rows) console.log('#' + r.id + '  ' + entity.fields.map((f) => f.label + ': ' + String(r[f.name] ?? '')).join(' | '));
    } else if (choice === '2') {
      const row: Row = { id: rows.reduce((m, r) => Math.max(m, r.id), 0) + 1 };
      for (const f of entity.fields) {
        let value: Value = '';
        for (;;) {
          const text = (await ask(f.label + (f.type === 'boolean' ? ' (y/n)' : '') + ': ')).trim();
          if (f.required && !text && f.type !== 'boolean') { console.log(f.label + ' is required.'); continue; }
          if (f.type === 'number' && text && Number.isNaN(Number(text))) { console.log('Please enter a number.'); continue; }
          value = f.type === 'number' && text ? Number(text) : f.type === 'boolean' ? /^y(es)?$/i.test(text) : text;
          break;
        }
        row[f.name] = value;
      }
      data[entity.key] = [...rows, row];
      save(data);
      console.log('Saved.');
    } else if (choice === '3') {
      const id = Number((await ask('ID to delete: ')).trim());
      data[entity.key] = rows.filter((r) => r.id !== id);
      save(data);
      console.log(rows.length === data[entity.key].length ? 'Not found.' : 'Deleted.');
    } else console.log('Unknown option.');
  }
}

async function main(): Promise<void> {
  console.log(${JSON.stringify(ctx.title)});
  try {
    for (;;) {
      console.log('\\nMain menu');
      entities.forEach((e, i) => console.log(String(i + 1) + ') ' + e.plural));
${withWorkflow ? "      console.log('w) Run workflow');\n" : ''}      console.log('0) Exit');
      const choice = (await ask('> ')).trim().toLowerCase();
      if (choice === '0' || choice === 'q') break;
${withWorkflow ? "      if (choice === 'w') { await runWorkflow({ input: (p: string) => ask(p + ': '), print: (t: string) => console.log(t) }); continue; }\n" : ''}      const entity = entities[Number(choice) - 1];
      if (entity) await manage(entity);
      else console.log('Unknown option.');
    }
  } catch (err) {
    console.error('Error:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    close();
  }
}

main();
`;
}

export function nodeFiles(ctx: ScaffoldContext, ts: boolean, strip: (code: string, file: string) => string): Files {
  const withWorkflow = Boolean(ctx.workflowJs);
  const files: Files = {};
  const ext = ts ? 'ts' : 'js';
  const put = (path: string, code: string) => {
    let out = ts ? code : strip(code, path);
    // ESM in Node needs explicit .js extensions for relative imports
    out = out.replace(/from '(\.\/[\w/]+)'/g, (_m, p: string) => `from '${p}.js'`);
    files[ts ? path : path.replace(/\.ts$/, '.js')] = out;
  };
  files['package.json'] = json({
    name: ctx.slug, private: true, version: '0.1.0', type: 'module',
    scripts: ts ? { build: 'tsc', start: 'node dist/index.js', dev: 'tsc && node dist/index.js' } : { start: 'node src/index.js' },
    engines: { node: '>=18' },
    ...(ts ? { devDependencies: { typescript: '^5.6.3', '@types/node': '^20.17.0' } } : {}),
  }) + '\n';
  if (ts) files['tsconfig.json'] = json({ compilerOptions: { target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext', outDir: 'dist', rootDir: 'src', strict: true, skipLibCheck: true, types: ['node'] }, include: ['src'] }) + '\n';
  put('src/index.ts', indexTs(ctx, withWorkflow));
  if (ctx.entities.length || withWorkflow) put('src/io.ts', IO_TS);
  if (ctx.entities.length) put('src/storage.ts', STORAGE_TS);
  if (withWorkflow) files[`src/workflow.${ext}`] = ts ? ctx.workflowTs! : ctx.workflowJs!;
  return files;
}
