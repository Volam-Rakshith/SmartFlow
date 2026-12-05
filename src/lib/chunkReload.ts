// Handles "stale build" errors. After a new version is deployed (e.g. to GitHub Pages), a tab that
// is still running the previous build asks for code chunks whose hashed file names no longer exist.
// We save pending work, then reload once while bypassing the cached index.html, so the user gets
// the new version instead of an error. A guard prevents reload loops if the problem is real
// (e.g. offline), in which case the error UI explains what to do.

const GUARD_KEY = 'fg.chunkReloadAt';
const PARAM = '_v';
let beforeReload: (() => Promise<unknown> | unknown) | null = null;

export function setBeforeReload(fn: () => Promise<unknown> | unknown) { beforeReload = fn; }

export function isChunkLoadError(e: unknown): boolean {
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e ?? '');
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|ChunkLoadError|Loading (?:CSS )?chunk \S+ failed/i.test(msg);
}

let reloading = false;
export const isReloading = () => reloading;

/** Synchronously decides whether an automatic reload is allowed (not one in the last 20 s) and claims it. */
function claimReload(force: boolean): boolean {
  if (reloading) return true;
  let last = 0;
  try { last = Number(sessionStorage.getItem(GUARD_KEY)) || 0; } catch { /* storage blocked */ }
  if (!force && Date.now() - last < 20_000) return false;
  try { sessionStorage.setItem(GUARD_KEY, String(Date.now())); } catch { /* ignore */ }
  reloading = true;
  return true;
}

async function doReload() {
  try { await Promise.race([beforeReload?.(), new Promise((r) => setTimeout(r, 1500))]); } catch { /* best effort */ }
  const url = new URL(window.location.href);
  url.searchParams.set(PARAM, Date.now().toString(36));
  window.location.replace(url.toString());
}

/** Reloads with a cache-busting query (keeps the #/route). Returns false if we reloaded very recently. */
export function reloadForUpdate(force = false): boolean {
  if (!claimReload(force)) return false;
  void doReload();
  return true;
}

/** Removes the cache-busting parameter from the address bar after the reload. */
export function cleanReloadParam() {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(PARAM)) return;
    url.searchParams.delete(PARAM);
    window.history.replaceState(window.history.state, '', url.toString());
  } catch { /* ignore */ }
}

const never = <T,>() => new Promise<T>(() => {});

/** React.lazy loader that retries once, then reloads to fetch the new build. */
export function lazyWithReload<T extends { default: unknown }>(load: () => Promise<T>): () => Promise<T> {
  const attempt = async (): Promise<T> => {
    const mod = await load();
    if (mod && (mod as { default?: unknown }).default !== undefined) return mod;
    // Vite resolves with undefined when its preload error was handled (we are reloading).
    if (reloading) return never<T>();
    throw new Error('Failed to fetch dynamically imported module (empty module)');
  };
  return async () => {
    try {
      return await attempt();
    } catch (e) {
      if (!isChunkLoadError(e)) throw e;
      if (reloading) return never<T>();
      await new Promise((r) => setTimeout(r, 400));
      try {
        return await attempt();
      } catch (e2) {
        if (isChunkLoadError(e2) && reloadForUpdate()) return never<T>(); // page is reloading
        throw e2;
      }
    }
  };
}

/** Vite fires this when loading a chunk or one of its dependencies fails. */
export function installPreloadErrorHandler() {
  window.addEventListener('vite:preloadError', (event) => {
    // Only swallow the error if we are really reloading; otherwise let it reach the error screen.
    if (claimReload(false)) {
      event.preventDefault();
      void doReload();
    }
  });
}
