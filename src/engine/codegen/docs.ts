import type { ScaffoldContext } from './shared';
import type { StackId } from '../stacks';
import { STACKS } from '../stacks';
import { byIntegrationId, integrationEnv } from '../integrations';

const SETUP: Record<StackId, string> = {
  html: '1. Open a terminal in this folder.\n2. Start any static web server, e.g. `python -m http.server 8000` or `npx serve .`\n3. Visit http://localhost:8000\n\n> Opening `index.html` directly from disk may block ES modules in some browsers — use a local server.',
  react: '1. Install Node.js 18 or newer.\n2. `npm install`\n3. `npm run dev` and open the printed URL.\n4. `npm run build` creates a production build in `dist/`.',
  'react-ts': '1. Install Node.js 18 or newer.\n2. `npm install`\n3. `npm run dev` and open the printed URL.\n4. `npm run build` type-checks and creates a production build in `dist/`.',
  javascript: '1. Install Node.js 18 or newer.\n2. `npm start`',
  typescript: '1. Install Node.js 18 or newer.\n2. `npm install`\n3. `npm run build` then `npm start` (or `npm run dev`).',
  python: '1. Install Python 3.9 or newer.\n2. (Optional) create a virtual environment: `python -m venv .venv` and activate it.\n3. `python main.py`',
  flask: '1. Install Python 3.9 or newer.\n2. `python -m venv .venv` and activate it (`.venv\\Scripts\\activate` on Windows, `source .venv/bin/activate` elsewhere).\n3. `pip install -r requirements.txt`\n4. Copy `.env.example` to `.env` and set `SECRET_KEY`.\n5. `flask --app app run --debug` and open http://127.0.0.1:5000',
  django: '1. Install Python 3.10 or newer.\n2. `python -m venv .venv` and activate it.\n3. `pip install -r requirements.txt`\n4. Copy `.env.example` to `.env` and set `DJANGO_SECRET_KEY`.\n5. `python manage.py makemigrations core`\n6. `python manage.py migrate`\n7. `python manage.py createsuperuser` (for /admin)\n8. `python manage.py runserver` and open http://127.0.0.1:8000',
};

export function readmeFor(ctx: ScaffoldContext, info: { includeWorkflow: boolean; mode?: string; warnings: string[] }): string {
  const s = STACKS[ctx.req.stack];
  const lines: string[] = [];
  lines.push(`# ${ctx.title}`, '');
  if (ctx.summary) lines.push(ctx.summary, '');
  lines.push(`**Stack:** ${s.name}  `, `**Why:** ${ctx.req.stackReason}`, '');
  if (ctx.req.features.length) lines.push('## Features', '', ...ctx.req.features.map((f) => `- ${f}`), '');
  if (ctx.entities.length) {
    lines.push('## Data model', '');
    for (const e of ctx.entities) lines.push(`- **${e.name}**: ${e.fields.map((f) => `${f.label} (${f.type}${f.required ? ', required' : ''})`).join(', ')}`);
    lines.push('');
  }
  lines.push('## Setup', '', SETUP[ctx.req.stack], '');
  lines.push('## Deployment', '', s.deploy, '');
  if (s.kind === 'python-web') lines.push('> This is a server-side application. It cannot run on GitHub Pages or other static hosts.', '');
  if (info.includeWorkflow) {
    const wfFile = s.language === 'Python' ? 'workflow.py' : s.language === 'TypeScript' ? 'workflow.ts' : 'workflow.js';
    lines.push('## Workflow', '', `The flowchart was translated into \`${wfFile}\`${info.mode === 'state-machine' ? ' as a state machine (the flowchart contains jumps that plain if/while blocks cannot express)' : ''}. A picture of the flowchart is in \`docs/workflow.svg\`; \`docs/workflow.json\` can be re-imported into the platform.`, '');
    if (s.kind === 'python-web') lines.push('Run it from a terminal with `python workflow.py` (it uses `input()`/`print()`).', '');
  }
  if (ctx.req.integrations.length) {
    lines.push('## External services', '', 'This project references third-party services that need your own accounts/credentials. See **INTEGRATIONS.md** for step-by-step setup, costs and where to put each value.', '');
    for (const id of ctx.req.integrations) { const i = byIntegrationId(id); if (i) lines.push(`- ${i.category}: ${i.name}${i.backendRequired ? ' — requires a backend for private keys' : ''}`); }
    lines.push('');
  }
  lines.push('## Known limitations', '');
  lines.push('- This code was generated automatically. Review it, test it and adapt it before real-world use.');
  if (s.kind === 'spa' || s.kind === 'static-web') {
    lines.push('- Data is stored in the browser (localStorage): it is per-device, not shared between users, and is lost if browser data is cleared.');
    lines.push('- There is no real authentication. Client-side checks cannot protect data; use an authentication provider or a backend for that.');
  }
  if (ctx.req.stack === 'flask') lines.push('- Forms have no CSRF protection by default; add Flask-WTF (or similar) before deploying publicly.', '- `DEBUG` must be off in production and `SECRET_KEY` must be a long random value.');
  if (ctx.req.stack === 'django') lines.push('- Set `DJANGO_DEBUG=0`, a strong `DJANGO_SECRET_KEY` and `DJANGO_ALLOWED_HOSTS` in production; run `collectstatic`.');
  if (s.kind === 'cli') lines.push('- Data is saved to `data.json` in the folder you run the program from.');
  for (const w of info.warnings) lines.push(`- ${w}`);
  lines.push('');
  return lines.join('\n');
}

export function gitignoreFor(stack: StackId): string {
  const common = ['.env', '.env.local', '.DS_Store', '*.log'];
  const js = ['node_modules/', 'dist/'];
  const py = ['__pycache__/', '*.pyc', '.venv/', 'venv/'];
  const extra: Record<StackId, string[]> = {
    html: [], react: js, 'react-ts': js, javascript: [...js, 'data.json'], typescript: [...js, 'data.json'],
    python: [...py, 'data.json'], flask: [...py, 'app.db'], django: [...py, 'db.sqlite3', 'staticfiles/'],
  };
  return [...extra[stack], ...common].join('\n') + '\n';
}

export function envExampleFor(ctx: ScaffoldContext): string | null {
  const env = integrationEnv(ctx.req.integrations);
  if (!env.length) return null;
  const browser = ctx.req.stack === 'react' || ctx.req.stack === 'react-ts';
  const lines = ['# Copy to .env and fill in your own values. Never commit .env.', ''];
  for (const e of env) {
    if (browser && e.public) lines.push(`# ${e.description} (public — bundled into the browser app)`, `VITE_${e.name}=`, '');
    else if (browser && !e.public) lines.push(`# ${e.description}`, `# PRIVATE: do NOT add this to a browser app. Put it on your backend server instead.`, `# ${e.name}=`, '');
    else lines.push(`# ${e.description}${e.public ? '' : ' (PRIVATE)'}`, `${e.name}=`, '');
  }
  return lines.join('\n');
}

export function integrationsDoc(ctx: ScaffoldContext): string {
  const s = STACKS[ctx.req.stack];
  const lines = [`# External integrations — ${ctx.title}`, '', 'These services are optional parts of the app you generated. They are **not** configured: you must create your own accounts and credentials. Nothing here contains real keys.', ''];
  for (const id of ctx.req.integrations) {
    const i = byIntegrationId(id);
    if (!i) continue;
    lines.push(`## ${i.category}: ${i.name}`, '', `**Why:** ${i.why}`, '');
    lines.push(`- Sign up: ${i.signupUrl}`, `- Documentation: ${i.docsUrl}`, `- Pricing: ${i.pricingUrl}`, '');
    lines.push(`**Costs & limits:** ${i.pricingNote}`, '');
    lines.push(`**Key type:** ${i.keyKind === 'none' ? 'No key required.' : i.keyKind === 'public' ? 'Public identifier — safe to ship in client code (restrict it to your domains where possible).' : i.keyKind === 'private' ? 'PRIVATE secret — server only.' : 'Mixed: a public key for the browser plus a PRIVATE secret for the server.'}`, '');
    if (i.backendRequired && (s.kind === 'spa' || s.kind === 'static-web')) lines.push(`> ⚠️ **Backend required.** ${s.name} runs entirely in the browser, so it cannot keep secrets. You need a small server (or serverless function) that holds the private key and talks to ${i.name}. GitHub Pages cannot run such a backend.`, '');
    lines.push('**Steps:**', '', ...i.steps.map((st, n) => `${n + 1}. ${st}`), '');
    if (i.env.length) {
      lines.push('**Configuration** (see `.env.example`):', '');
      for (const e of i.env) lines.push(`- \`${e.name}\` — ${e.description}${e.public ? '' : ' — **private**'}`);
      lines.push('');
    }
  }
  return lines.join('\n');
}
