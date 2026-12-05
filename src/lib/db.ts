// Minimal promise wrapper around IndexedDB with an in-memory fallback.
// If IndexedDB is unavailable (private mode, disabled storage, quota errors) the app keeps working
// for the session and tells the user that data will not persist.

import { BRAND } from '../config/branding';

export type StoreName = 'projects' | 'conversations' | 'kv';
const STORES: StoreName[] = ['projects', 'conversations', 'kv'];
const KEYPATH: Record<StoreName, string> = { projects: 'id', conversations: 'id', kv: 'key' };

let dbPromise: Promise<IDBDatabase | null> | null = null;
const memory = new Map<StoreName, Map<string, unknown>>(STORES.map((s) => [s, new Map()]));
export let storageMode: 'indexeddb' | 'memory' = 'indexeddb';
const listeners = new Set<(mode: 'indexeddb' | 'memory', reason?: string) => void>();
export const onStorageModeChange = (fn: (mode: 'indexeddb' | 'memory', reason?: string) => void) => { listeners.add(fn); return () => listeners.delete(fn); };

function fallback(reason: string) {
  if (storageMode === 'memory') return;
  storageMode = 'memory';
  console.warn('[storage] falling back to memory:', reason);
  listeners.forEach((l) => l('memory', reason));
}

function open(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') { fallback('IndexedDB is not available in this browser.'); resolve(null); return; }
    let req: IDBOpenDBRequest;
    try { req = indexedDB.open(`${BRAND.storageKey}-db`, 1); } catch (e) { fallback(String(e)); resolve(null); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: KEYPATH[s] });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => { fallback(req.error?.message ?? 'Could not open the database.'); resolve(null); };
    req.onblocked = () => { fallback('The database is blocked by another tab.'); resolve(null); };
  });
  return dbPromise;
}

function tx<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        if (!db) { reject(new Error('memory')); return; }
        try {
          const t = db.transaction(store, mode);
          const r = fn(t.objectStore(store));
          t.oncomplete = () => resolve(r.result);
          t.onerror = () => reject(t.error ?? r.error);
          t.onabort = () => reject(t.error ?? new Error('Transaction aborted'));
        } catch (e) { reject(e); }
      }),
  );
}

const isMemoryErr = (e: unknown) => e instanceof Error && e.message === 'memory';

export async function dbGet<T>(store: StoreName, key: string): Promise<T | undefined> {
  try { return await tx<T>(store, 'readonly', (s) => s.get(key) as IDBRequest<T>); }
  catch (e) { if (!isMemoryErr(e)) throw e; return memory.get(store)!.get(key) as T | undefined; }
}

export async function dbAll<T>(store: StoreName): Promise<T[]> {
  try { return await tx<T[]>(store, 'readonly', (s) => s.getAll() as IDBRequest<T[]>); }
  catch (e) { if (!isMemoryErr(e)) throw e; return [...memory.get(store)!.values()] as T[]; }
}

export async function dbPut<T extends object>(store: StoreName, value: T): Promise<void> {
  try { await tx(store, 'readwrite', (s) => s.put(value)); }
  catch (e) {
    if (!isMemoryErr(e)) {
      if (e instanceof DOMException && e.name === 'QuotaExceededError') throw new Error('Browser storage is full. Export a backup and delete old projects to free space.');
      throw e;
    }
    memory.get(store)!.set((value as Record<string, string>)[KEYPATH[store]], structuredClone(value));
  }
}

export async function dbDelete(store: StoreName, key: string): Promise<void> {
  try { await tx(store, 'readwrite', (s) => s.delete(key)); }
  catch (e) { if (!isMemoryErr(e)) throw e; memory.get(store)!.delete(key); }
}

export async function dbClear(store: StoreName): Promise<void> {
  try { await tx(store, 'readwrite', (s) => s.clear()); }
  catch (e) { if (!isMemoryErr(e)) throw e; memory.get(store)!.clear(); }
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  const row = await dbGet<{ key: string; value: T }>('kv', key);
  return row?.value;
}
export async function kvSet<T>(key: string, value: T): Promise<void> {
  await dbPut('kv', { key, value });
}

export async function storageEstimate(): Promise<{ usage: number; quota: number; persisted: boolean } | null> {
  try {
    if (!navigator.storage?.estimate) return null;
    const e = await navigator.storage.estimate();
    const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    return { usage: e.usage ?? 0, quota: e.quota ?? 0, persisted };
  } catch {
    return null;
  }
}

export async function requestPersistence(): Promise<boolean> {
  try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
}
