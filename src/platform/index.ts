// Platform adapters: the only place with web / Android (Capacitor) / Windows (Electron) differences.
import { Capacitor } from '@capacitor/core';

export type PlatformName = 'web' | 'android' | 'windows' | 'desktop';

export const isElectron = () => typeof window !== 'undefined' && !!window.desktop;
export const isNativeApp = () => Capacitor.isNativePlatform();

export function platformName(): PlatformName {
  if (isElectron()) return window.desktop!.platform === 'win32' ? 'windows' : 'desktop';
  if (isNativeApp() && Capacitor.getPlatform() === 'android') return 'android';
  return 'web';
}

export function platformLabel(): string {
  return { web: 'Web', android: 'Android app', windows: 'Windows app', desktop: 'Desktop app' }[platformName()];
}

function toBytes(data: Blob | Uint8Array | string): Promise<Uint8Array> {
  if (typeof data === 'string') return Promise.resolve(new TextEncoder().encode(data));
  if (data instanceof Uint8Array) return Promise.resolve(data);
  return data.arrayBuffer().then((b) => new Uint8Array(b));
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

export interface SaveResult { ok: boolean; message: string }

/** Saves/downloads a file using the best mechanism of the current platform. */
export async function saveFile(name: string, data: Blob | Uint8Array | string, mime = 'application/octet-stream'): Promise<SaveResult> {
  const safeName = name.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120) || 'download';
  try {
    if (isElectron()) {
      const ext = safeName.split('.').pop() ?? '*';
      const r = await window.desktop!.saveFile(safeName, await toBytes(data), [{ name: ext.toUpperCase(), extensions: [ext] }]);
      if (r.ok) return { ok: true, message: `Saved to ${r.path}` };
      return { ok: false, message: r.error === 'cancelled' ? 'Save cancelled.' : `Could not save: ${r.error ?? 'unknown error'}` };
    }
    if (platformName() === 'android') {
      const { Filesystem, Directory } = await import('@capacitor/filesystem');
      const bytes = await toBytes(data);
      const res = await Filesystem.writeFile({ path: safeName, data: bytesToBase64(bytes), directory: Directory.Documents, recursive: true });
      try {
        const { Share } = await import('@capacitor/share');
        if ((await Share.canShare()).value) await Share.share({ title: safeName, files: [res.uri] });
      } catch { /* sharing is optional (user may dismiss) */ }
      return { ok: true, message: `Saved to Documents/${safeName}` };
    }
    const blob = data instanceof Blob ? data : new Blob([typeof data === 'string' ? data : new Uint8Array(data)], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    return { ok: true, message: `Downloaded ${safeName}` };
  } catch (e) {
    return { ok: false, message: `Could not save the file: ${e instanceof Error ? e.message : String(e)}` };
  }
}

/** Opens a file picker. Works in browsers, Electron and the Capacitor WebView. */
export function pickFile(accept: string, maxBytes = 25 * 1024 * 1024): Promise<File | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    input.onchange = () => {
      const f = input.files?.[0] ?? null;
      input.remove();
      if (f && f.size > maxBytes) reject(new Error(`File is too large (max ${Math.round(maxBytes / 1024 / 1024)} MB).`));
      else resolve(f);
    };
    input.addEventListener('cancel', () => { input.remove(); resolve(null); });
    document.body.appendChild(input);
    input.click();
  });
}

export function openExternal(url: string) {
  if (!/^https:\/\//i.test(url)) return;
  if (isElectron()) void window.desktop!.openExternal(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}

/** Android hardware back button. Returns an unsubscribe function. */
export function onAndroidBack(handler: () => void): () => void {
  if (platformName() !== 'android') return () => {};
  let remove: (() => void) | undefined;
  let cancelled = false;
  import('@capacitor/app').then(({ App }) => {
    App.addListener('backButton', handler).then((h) => { if (cancelled) h.remove(); else remove = () => h.remove(); });
  }).catch(() => {});
  return () => { cancelled = true; remove?.(); };
}

export async function exitApp() {
  if (platformName() !== 'android') return;
  const { App } = await import('@capacitor/app');
  await App.exitApp();
}
