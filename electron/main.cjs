// SketchFlow desktop shell (Electron). Loads the same web build as GitHub Pages/Android.
// Security: contextIsolation + sandbox, no nodeIntegration, strict CSP, a private app:// scheme,
// blocked navigation/new windows, deny-by-default permissions and validated IPC.
'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, protocol, session, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');

const APP_DIR = path.join(__dirname, 'app'); // copy of ../dist (see package.json "prepare-app")
const ORIGIN = 'app://sketchflow';
const MAX_SAVE = 300 * 1024 * 1024;
const MAX_OPEN = 200 * 1024 * 1024;

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval' blob: https://cdn.jsdelivr.net",
  "worker-src 'self' blob: data:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob: https://api.web3forms.com https://huggingface.co https://*.huggingface.co https://*.hf.co https://cdn-lfs.huggingface.co https://raw.githubusercontent.com https://cdn.jsdelivr.net https://tessdata.projectnaptha.com",
  "frame-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

// Single instance: focus the existing window instead of opening a second copy.
if (!app.requestSingleInstanceLock()) app.quit();

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm', '.txt': 'text/plain', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp' };

async function serve(request) {
  const url = new URL(request.url);
  if (url.host !== 'sketchflow') return new Response('Not found', { status: 404 });
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(APP_DIR, rel));
  if (!file.startsWith(APP_DIR + path.sep)) return new Response('Forbidden', { status: 403 });
  try {
    const data = await fs.readFile(file);
    const headers = { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'x-content-type-options': 'nosniff' };
    // preview.html declares its own (stricter, opaque-origin) policy for user code.
    if (path.basename(file) !== 'preview.html' && file.endsWith('.html')) headers['content-security-policy'] = CSP;
    // Media elements ask for byte ranges (needed for the looping loading video).
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
    if (range && (range[1] || range[2])) {
      const size = data.length;
      let start = range[1] ? Number(range[1]) : size - Number(range[2]);
      let end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      if (start < 0) start = 0;
      if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
      return new Response(data.subarray(start, end + 1), { status: 206, headers: { ...headers, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(end - start + 1) } });
    }
    headers['accept-ranges'] = 'bytes';
    return new Response(data, { headers });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

/** IPC calls are only honoured from our own top-level page, never from previews or other frames. */
function trusted(event) {
  const frame = event.senderFrame;
  return !!frame && frame === event.sender.mainFrame && typeof frame.url === 'string' && frame.url.startsWith(ORIGIN + '/');
}

function sanitizeFilters(filters) {
  if (!Array.isArray(filters)) return undefined;
  return filters.slice(0, 5).map((f) => ({
    name: String(f && f.name || 'Files').slice(0, 40),
    extensions: Array.isArray(f && f.extensions) ? f.extensions.slice(0, 10).map((e) => String(e).replace(/[^\w*]/g, '').slice(0, 10)).filter(Boolean) : ['*'],
  }));
}

function registerIpc() {
  ipcMain.handle('fg:saveFile', async (event, name, data, filters) => {
    if (!trusted(event)) return { ok: false, error: 'untrusted sender' };
    if (typeof name !== 'string' || !(data instanceof Uint8Array) || data.byteLength > MAX_SAVE) return { ok: false, error: 'invalid request' };
    const safe = path.basename(name).replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120) || 'download';
    const win = BrowserWindow.fromWebContents(event.sender);
    const res = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('downloads'), safe), filters: sanitizeFilters(filters) });
    if (res.canceled || !res.filePath) return { ok: false, error: 'cancelled' };
    try { await fs.writeFile(res.filePath, data); return { ok: true, path: res.filePath }; } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });

  ipcMain.handle('fg:openFile', async (event, filters) => {
    if (!trusted(event)) return { ok: false, error: 'untrusted sender' };
    const win = BrowserWindow.fromWebContents(event.sender);
    const res = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: sanitizeFilters(filters) });
    if (res.canceled || !res.filePaths[0]) return { ok: false, error: 'cancelled' };
    try {
      const st = await fs.stat(res.filePaths[0]);
      if (st.size > MAX_OPEN) return { ok: false, error: 'file too large' };
      return { ok: true, name: path.basename(res.filePaths[0]), data: new Uint8Array(await fs.readFile(res.filePaths[0])) };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });

  ipcMain.handle('fg:openExternal', async (event, url) => {
    if (!trusted(event) || typeof url !== 'string') return false;
    let u;
    try { u = new URL(url); } catch { return false; }
    if (u.protocol !== 'https:') return false;
    await shell.openExternal(u.toString());
    return true;
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 900, minHeight: 600,
    title: 'SketchFlow',
    backgroundColor: '#fafafa',
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  });
  win.once('ready-to-show', () => win.show());

  // No in-app navigation away from the app, no popups. https links open in the system browser.
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN + '/')) e.preventDefault(); });
  win.webContents.on('will-attach-webview', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('render-process-gone', (_e, details) => {
    if (details.reason === 'clean-exit') return;
    const choice = dialog.showMessageBoxSync(win, { type: 'error', message: 'SketchFlow stopped unexpectedly.', detail: `Reason: ${details.reason}. Your projects are saved automatically.`, buttons: ['Reload', 'Quit'] });
    if (choice === 0) win.reload(); else app.quit();
  });

  void win.loadURL(`${ORIGIN}/index.html`);
  return win;
}

app.whenReady().then(() => {
  protocol.handle('app', serve);
  // Deny every permission request (camera, notifications, geolocation, …) except clipboard writes.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'clipboard-sanitized-write'));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'clipboard-sanitized-write');
  registerIpc();
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  const win = createWindow();
  app.on('second-instance', () => { if (win.isMinimized()) win.restore(); win.focus(); });
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
