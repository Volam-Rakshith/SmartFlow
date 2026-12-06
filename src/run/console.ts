// Console program runners. User code NEVER runs in the main application context:
// it runs in a Worker created from a data: URL, which gives it an opaque origin (no access to this
// app's IndexedDB, localStorage, cookies or DOM). Infinite loops are stopped by a watchdog: JS
// workers send a heartbeat whenever their event loop is free, so a blocked worker is terminated
// after the configured timeout; Python runs are limited to the timeout per run.

import { bundle } from './bundle';

export type RunEvent =
  | { type: 'stdout'; text: string }
  | { type: 'stderr'; text: string }
  | { type: 'status'; text: string }
  | { type: 'waiting' }
  | { type: 'busy' }
  | { type: 'heartbeat' }
  | { type: 'files'; files: Record<string, string> }
  | { type: 'exit'; code: number; reason?: 'timeout' | 'stopped' | 'error' | 'done' | 'needs-input' };

export interface RunHandle {
  sendInput(line: string): void;
  stop(): void;
  readonly done: Promise<number>;
}

const PYODIDE_VERSION = '0.26.4';
export const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

function dataWorker(code: string): Worker {
  const url = 'data:text/javascript;charset=utf-8,' + encodeURIComponent(code);
  return new Worker(url);
}

function watchdog(worker: Worker, timeoutMs: number, onTimeout: (ms: number) => void, initialMs?: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let first = initialMs;
  return {
    busy() {
      if (timer) clearTimeout(timer);
      const ms = first ?? timeoutMs;
      first = undefined;
      timer = setTimeout(() => { worker.terminate(); onTimeout(ms); }, ms);
    },
    idle() { if (timer) clearTimeout(timer); timer = undefined; },
    clear() { if (timer) clearTimeout(timer); },
  };
}

// ---------------- JavaScript / TypeScript (Node-style CLI) ----------------

const NODE_SHIMS = `
var __fs = {};
var __post = function(m){ postMessage(m); };
var __inputQueue = [], __lineHandlers = [], __closeHandlers = [], __closed = false, __pendingAsk = [];
var __waiting = function(){ __post({type:'waiting'}); };
onmessage = function(e){
  var d = e.data || {};
  if (d.type === 'stdin') {
    __post({type:'busy'});
    var line = String(d.line);
    if (__pendingAsk.length) { __pendingAsk.shift()(line); return; }
    if (__lineHandlers.length) { __lineHandlers.forEach(function(h){ h(line); }); return; }
    __inputQueue.push(line);
  } else if (d.type === 'eof') {
    __closed = true; __closeHandlers.forEach(function(h){ h(); });
  }
};
var __fmt = function(a){ try { if (a instanceof Error) return a.stack || a.message; if (typeof a === 'object' && a !== null) return JSON.stringify(a, null, 2); return String(a); } catch (e) { return String(a); } };
console.log = console.info = console.debug = function(){ __post({type:'stdout', text: [].slice.call(arguments).map(__fmt).join(' ') + '\\n'}); };
console.error = console.warn = function(){ __post({type:'stderr', text: [].slice.call(arguments).map(__fmt).join(' ') + '\\n'}); };
var __exit = function(code){ __post({type:'files', files: __fs}); __post({type:'exit', code: code || 0, reason: 'done'}); close(); throw { __fgExit: true }; };
var process = {
  argv: ['node', 'index.js'], env: {}, platform: 'browser', exitCode: 0,
  stdout: { write: function(s){ __post({type:'stdout', text: String(s)}); return true; }, isTTY: false },
  stderr: { write: function(s){ __post({type:'stderr', text: String(s)}); return true; } },
  stdin: { isTTY: false, on: function(){}, setEncoding: function(){}, resume: function(){}, pause: function(){} },
  exit: function(c){ __exit(c); }, on: function(){}, cwd: function(){ return '/'; }, nextTick: function(f){ Promise.resolve().then(f); },
};
self.process = process;
var __readline = {
  createInterface: function(){
    var rl = {
      on: function(ev, h){
        if (ev === 'line') { __lineHandlers.push(h); var q = __inputQueue.splice(0); q.forEach(function(l){ h(l); }); __waiting(); }
        if (ev === 'close') __closeHandlers.push(h);
        return rl;
      },
      question: function(q, cb){ process.stdout.write(q); if (__inputQueue.length) { cb(__inputQueue.shift()); return; } __pendingAsk.push(cb); __waiting(); },
      close: function(){ if (!__closed) { __closed = true; __closeHandlers.forEach(function(h){ h(); }); setTimeout(function(){ if (!__pendingAsk.length) { __post({type:'files', files: __fs}); __post({type:'exit', code: process.exitCode || 0, reason: 'done'}); } }, 30); } },
      setPrompt: function(){}, prompt: function(){ __waiting(); }, write: function(s){ process.stdout.write(s); },
      [Symbol.asyncIterator]: function(){ return { next: function(){ return new Promise(function(res){ if (__inputQueue.length) return res({value: __inputQueue.shift(), done: false}); __pendingAsk.push(function(l){ res({value: l, done: false}); }); __waiting(); }); } }; },
    };
    return rl;
  }
};
var __readlinePromises = { createInterface: function(){ var rl = __readline.createInterface(); return { question: function(q){ return new Promise(function(r){ rl.question(q, r); }); }, close: rl.close, on: rl.on }; } };
var __fsMod = {
  existsSync: function(p){ return Object.prototype.hasOwnProperty.call(__fs, String(p)); },
  readFileSync: function(p){ p = String(p); if (!Object.prototype.hasOwnProperty.call(__fs, p)) { var e = new Error("ENOENT: no such file or directory, open '" + p + "'"); e.code = 'ENOENT'; throw e; } return __fs[p]; },
  writeFileSync: function(p, d){ __fs[String(p)] = String(d); __post({type:'files', files: __fs}); },
  appendFileSync: function(p, d){ __fs[String(p)] = (__fs[String(p)] || '') + String(d); __post({type:'files', files: __fs}); },
  unlinkSync: function(p){ delete __fs[String(p)]; },
  mkdirSync: function(){},
};
__fsMod.promises = { readFile: function(p){ return Promise.resolve().then(function(){ return __fsMod.readFileSync(p); }); }, writeFile: function(p, d){ return Promise.resolve().then(function(){ __fsMod.writeFileSync(p, d); }); } };
var __path = { join: function(){ return [].slice.call(arguments).join('/').replace(/\\/+/g, '/'); }, resolve: function(){ return [].slice.call(arguments).join('/'); }, basename: function(p){ return String(p).split('/').pop(); }, dirname: function(p){ var a = String(p).split('/'); a.pop(); return a.join('/') || '.'; }, extname: function(p){ var m = /\\.[^./]+$/.exec(String(p)); return m ? m[0] : ''; } };
self.addEventListener('unhandledrejection', function(e){ if (e.reason && e.reason.__fgExit) return; __post({type:'stderr', text: 'Unhandled error: ' + __fmt(e.reason) + '\\n'}); __post({type:'exit', code: 1, reason: 'error'}); });
self.addEventListener('error', function(e){ __post({type:'stderr', text: (e.message || 'Error') + '\\n'}); });
`;

const NODE_EXTERNALS: Record<string, string> = {
  'node:readline': '__readline', readline: '__readline',
  'node:readline/promises': '__readlinePromises', 'readline/promises': '__readlinePromises',
  'node:fs': '__fsMod', fs: '__fsMod', 'node:fs/promises': '__fsMod.promises', 'fs/promises': '__fsMod.promises',
  'node:path': '__path', path: '__path', 'node:process': 'process', process: 'process',
};

export function runJsProgram(opts: { files: Record<string, string>; entry: string; timeoutMs: number; seedFiles?: Record<string, string>; onEvent: (e: RunEvent) => void }): RunHandle {
  const code = bundle(opts.files, opts.entry, { externals: NODE_EXTERNALS, css: 'ignore' });
  const program = `${NODE_SHIMS}
__fs = ${JSON.stringify(opts.seedFiles ?? {})};
setInterval(function(){ __post({type:'heartbeat'}); }, 250);
__post({type:'busy'});
try { ${code}
  // Programs that never ask for input finish when the event loop drains; give async work a moment.
  setTimeout(function check(){ if (!__lineHandlers.length && !__pendingAsk.length) { __post({type:'files', files: __fs}); __post({type:'exit', code: process.exitCode || 0, reason: 'done'}); } }, 50);
} catch (e) { if (!(e && e.__fgExit)) { __post({type:'stderr', text: __fmt(e) + '\\n'}); __post({type:'exit', code: 1, reason: 'error'}); } }
`;
  return startWorker(program, opts.timeoutMs, opts.onEvent, (w, line) => w.postMessage({ type: 'stdin', line }));
}

function startWorker(program: string, timeoutMs: number, onEvent: (e: RunEvent) => void, send: (w: Worker, line: string) => void, init?: (w: Worker) => void, initialTimeoutMs?: number): RunHandle {
  let finished = false;
  let resolveDone!: (code: number) => void;
  const done = new Promise<number>((r) => (resolveDone = r));
  const worker = dataWorker(program);
  const finish = (code: number, reason: NonNullable<Extract<RunEvent, { type: 'exit' }>['reason']>) => {
    if (finished) return;
    finished = true;
    dog.clear();
    worker.terminate();
    onEvent({ type: 'exit', code, reason });
    resolveDone(code);
  };
  const dog = watchdog(worker, timeoutMs, (ms) => {
    onEvent({ type: 'stderr', text: ms === initialTimeoutMs ? '\nStopped: the runtime did not start in time. Check your internet connection and try again.\n' : `\nStopped: the program ran for more than ${Math.round(ms / 1000)} s without waiting for input (possible infinite loop). You can change the limit in Settings.\n` });
    finish(124, 'timeout');
  }, initialTimeoutMs);
  dog.busy();
  worker.onmessage = (e: MessageEvent<RunEvent>) => {
    const m = e.data;
    if (!m || typeof m !== 'object' || finished) return;
    if (m.type === 'heartbeat') { dog.busy(); return; }
    if (m.type === 'waiting') dog.idle();
    else if (m.type === 'busy') dog.busy();
    if (m.type === 'exit') { finish(m.code, m.reason ?? 'done'); return; }
    onEvent(m);
  };
  worker.onerror = (e) => {
    e.preventDefault();
    onEvent({ type: 'stderr', text: `${e.message || 'Worker error'}\n` });
    finish(1, 'error');
  };
  init?.(worker);
  return {
    sendInput: (line) => { if (!finished) { dog.busy(); send(worker, line); } },
    stop: () => { if (!finished) { onEvent({ type: 'stderr', text: '\nStopped by user.\n' }); finish(130, 'stopped'); } },
    done,
  };
}

// ---------------- Python (Pyodide) ----------------
// Pyodide's input() is synchronous; true interactive stdin would need SharedArrayBuffer, which
// requires cross-origin isolation headers that GitHub Pages cannot send. Instead the runner uses
// *replay*: the program runs with the input lines given so far; when it asks for more, it stops and
// the console waits. After you type a line, the program is re-run from the start with all inputs and
// only new output is shown. Programs must therefore be deterministic between runs (generated ones are).

const PY_WORKER = `
var post = function(m){ postMessage(m); };
var pyodideReady = null;
onmessage = async function(e){
  var d = e.data;
  if (d.type !== 'run') return;
  try {
    if (!pyodideReady) {
      post({type:'status', text:'Loading Python runtime (Pyodide, about 10 MB on first use)…'});
      importScripts(d.base + 'pyodide.js');
      pyodideReady = loadPyodide({ indexURL: d.base });
    }
    var py = await pyodideReady;
    post({type:'status', text:''});
    post({type:'busy'});
    var inputs = d.inputs.slice(), needInput = false;
    // Unbuffered byte streams so prompts without a newline are exact. Output produced after input
    // ran out (e.g. a program's own EOFError handler) is dropped: the replay continues from there.
    var mk = function(kind){ var dec = new TextDecoder(); var buf = ''; var timer = 0;
      var flush = function(){ timer = 0; if (buf) { post({type: kind, text: buf}); buf = ''; } };
      return { write: function(bytes){ if (!needInput) { buf += dec.decode(bytes, {stream: true}); if (buf.length > 4096) flush(); else if (!timer) timer = setTimeout(flush, 0); } return bytes.length; }, flush: flush }; };
    var outS = mk('stdout'), errS = mk('stderr');
    py.setStdout({ write: outS.write, isatty: false });
    py.setStderr({ write: errS.write, isatty: false });
    py.setStdin({ stdin: function(){ if (inputs.length) return inputs.shift(); needInput = true; return null; }, autoEOF: true });
    var root = '/home/pyodide/project';
    try { py.FS.mkdirTree(root); } catch (err) {}
    py.runPython("import os, shutil\\nfor n in os.listdir('" + root + "'):\\n    p=os.path.join('" + root + "', n)\\n    shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)");
    Object.keys(d.files).forEach(function(f){
      var full = root + '/' + f; var dir = full.slice(0, full.lastIndexOf('/'));
      try { py.FS.mkdirTree(dir); } catch (err) {}
      py.FS.writeFile(full, d.files[f]);
    });
    py.globals.set('__fg_entry', d.entry);
    py.globals.set('__fg_seed', String(d.seed || ''));
    py.runPython("import os\\nif __fg_seed:\\n    os.environ['SKETCHFLOW_SEED'] = __fg_seed\\nelse:\\n    os.environ.pop('SKETCHFLOW_SEED', None)");
    var code = 0;
    try {
      py.runPython("import os, sys, runpy\\nos.chdir('" + root + "')\\nsys.path.insert(0, '" + root + "')\\nfor m in [k for k in list(sys.modules) if getattr(sys.modules[k], '__file__', '') and str(getattr(sys.modules[k], '__file__', '')).startswith('" + root + "')]:\\n    del sys.modules[m]\\ntry:\\n    runpy.run_path(__fg_entry, run_name='__main__')\\nexcept SystemExit as _e:\\n    if _e.code not in (None, 0):\\n        raise");
    } catch (err) {
      var msg = String(err && err.message || err);
      if (!(needInput && /EOFError/.test(msg))) { post({type:'stderr', text: msg + '\\n'}); code = 1; }
    }
    outS.flush(); errS.flush();
    var out = {};
    var walk = function(dir, rel){ py.FS.readdir(dir).forEach(function(n){ if (n === '.' || n === '..' || n === '__pycache__') return; var p = dir + '/' + n, r = rel ? rel + '/' + n : n; var st = py.FS.stat(p); if (py.FS.isDir(st.mode)) walk(p, r); else if (!d.files[r] && st.size < 1000000) out[r] = py.FS.readFile(p, {encoding:'utf8'}); }); };
    try { walk(root, ''); } catch (err) {}
    post({type:'files', files: out});
    post({type:'exit', code: code, reason: needInput ? 'needs-input' : (code ? 'error' : 'done')});
  } catch (err) {
    post({type:'stderr', text: 'Could not start Python: ' + (err && err.message || err) + '\\nAn internet connection is needed the first time to download the Python runtime.\\n'});
    post({type:'exit', code: 1, reason: 'error'});
  }
};
`;

export interface PyRunResult { code: number; reason: string; stdout: string; stderr: string; files: Record<string, string> }

/** Runs a Python program once with the given stdin lines. A fresh worker is used per run so a
 * timed-out or crashed run cannot affect the next one; the runtime files are cached by the browser. */
export function runPythonOnce(opts: { files: Record<string, string>; entry: string; inputs: string[]; seed?: string; timeoutMs: number; onEvent?: (e: RunEvent) => void }): { stop(): void; result: Promise<PyRunResult> } {
  let stdout = '';
  let stderr = '';
  let files: Record<string, string> = {};
  let reason = 'done';
  const pyFiles: Record<string, string> = {};
  for (const [k, v] of Object.entries(opts.files)) if (/\.(py|txt|json|csv|cfg|ini|md)$/i.test(k) && v.length < 2_000_000) pyFiles[k] = v;
  const handle = startWorker(PY_WORKER, opts.timeoutMs, (e) => {
    if (e.type === 'stdout') stdout += e.text;
    else if (e.type === 'stderr') stderr += e.text;
    else if (e.type === 'files') files = e.files;
    else if (e.type === 'exit') reason = e.reason ?? 'done';
    opts.onEvent?.(e);
  }, () => {}, (w) => w.postMessage({ type: 'run', base: PYODIDE_URL, files: pyFiles, entry: opts.entry, inputs: opts.inputs, seed: opts.seed }), 120_000);
  const result = handle.done.then((code) => ({ code, reason, stdout, stderr, files }));
  return { stop: () => handle.stop(), result };
}
