export type StackId = 'html' | 'javascript' | 'typescript' | 'react' | 'react-ts' | 'python' | 'flask' | 'django';

export interface StackInfo {
  id: StackId;
  name: string;
  short: string;
  language: 'JavaScript' | 'TypeScript' | 'Python';
  kind: 'static-web' | 'spa' | 'cli' | 'python-web';
  /** How the platform can run it in the browser. */
  run: 'dom-preview' | 'js-console' | 'python' | 'python-workflow-only';
  description: string;
  deploy: string;
}

export const STACKS: Record<StackId, StackInfo> = {
  html: { id: 'html', name: 'HTML, CSS & JavaScript', short: 'HTML/CSS/JS', language: 'JavaScript', kind: 'static-web', run: 'dom-preview', description: 'Simple static website — no build step.', deploy: 'Any static host (GitHub Pages, Netlify, …). Open index.html through a local web server.' },
  react: { id: 'react', name: 'React (JavaScript, Vite)', short: 'React', language: 'JavaScript', kind: 'spa', run: 'dom-preview', description: 'Interactive single-page web app.', deploy: 'Build with `npm run build` and host the dist/ folder on any static host.' },
  'react-ts': { id: 'react-ts', name: 'React + TypeScript (Vite)', short: 'React + TS', language: 'TypeScript', kind: 'spa', run: 'dom-preview', description: 'Larger interactive web app with type checking.', deploy: 'Build with `npm run build` and host the dist/ folder on any static host.' },
  javascript: { id: 'javascript', name: 'JavaScript (Node.js)', short: 'Node.js', language: 'JavaScript', kind: 'cli', run: 'js-console', description: 'Command-line program / automation in Node.js.', deploy: 'Requires Node.js 18+. Run with `npm start`.' },
  typescript: { id: 'typescript', name: 'TypeScript (Node.js)', short: 'TypeScript', language: 'TypeScript', kind: 'cli', run: 'js-console', description: 'Command-line program in TypeScript.', deploy: 'Requires Node.js 18+. Build with `npm run build`, run with `npm start`.' },
  python: { id: 'python', name: 'Python', short: 'Python', language: 'Python', kind: 'cli', run: 'python', description: 'Scripts, automation and command-line tools.', deploy: 'Requires Python 3.9+. Run with `python main.py`.' },
  flask: { id: 'flask', name: 'Flask (Python web)', short: 'Flask', language: 'Python', kind: 'python-web', run: 'python-workflow-only', description: 'Lightweight Python web application with server-side storage (SQLite).', deploy: 'Needs a Python server (e.g. Render, Railway, PythonAnywhere, a VPS). Cannot run on GitHub Pages.' },
  django: { id: 'django', name: 'Django (Python web)', short: 'Django', language: 'Python', kind: 'python-web', run: 'python-workflow-only', description: 'Full-featured Python web framework with admin and authentication.', deploy: 'Needs a Python server (e.g. Render, Railway, PythonAnywhere, a VPS). Cannot run on GitHub Pages.' },
};

export const STACK_LIST = Object.values(STACKS);
