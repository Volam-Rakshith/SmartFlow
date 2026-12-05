// GENESIS EVOLVE — optional, privacy-focused usage statistics.
// Records ONLY counters with fixed, predefined names (feature ids, error categories, timing buckets,
// compatibility flags). It never records prompts, project content, code, file names, images,
// conversations, personal data or credentials. Nothing is sent automatically: the user can review
// the exact report and send it manually from Settings.

import { kvGet, kvSet } from '../lib/db';

export type StatKind = 'feature' | 'error' | 'perf' | 'compat';

export interface EvolveData {
  since: number;
  counters: Record<string, number>;
  compat: Record<string, string | boolean>;
  lastSentAt?: number;
}

const ALLOWED_NAME = /^[a-z0-9.\-_]{1,48}$/;
let consent = false;
let data: EvolveData | null = null;
let writeTimer: ReturnType<typeof setTimeout> | undefined;

export async function initEvolve(hasConsent: boolean) {
  consent = hasConsent;
  if (!consent) return;
  data = (await kvGet<EvolveData>('evolve')) ?? { since: Date.now(), counters: {}, compat: {} };
}

export async function setEvolveConsent(value: boolean) {
  consent = value;
  if (!value) { data = null; await kvSet('evolve', null); return; }
  await initEvolve(true);
}

function schedule() {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => { if (data) kvSet('evolve', data).catch(() => {}); }, 2000);
}

/** Increments a counter. `name` must be a fixed identifier, never user content. */
export function track(kind: StatKind, name: string, value?: number) {
  if (!consent || !data || !ALLOWED_NAME.test(name)) return;
  if (kind === 'perf' && typeof value === 'number') {
    const bucket = value < 100 ? 'lt100ms' : value < 1000 ? 'lt1s' : value < 5000 ? 'lt5s' : value < 30000 ? 'lt30s' : 'gte30s';
    name = `${name}.${bucket}`;
  }
  const key = `${kind}:${name}`;
  data.counters[key] = Math.min((data.counters[key] ?? 0) + 1, 1_000_000);
  schedule();
}

export function setCompat(name: string, value: string | boolean) {
  if (!consent || !data || !ALLOWED_NAME.test(name)) return;
  data.compat[name] = typeof value === 'string' ? value.slice(0, 40) : value;
  schedule();
}

export function getEvolveData(): EvolveData | null {
  return data ? structuredClone(data) : null;
}

export async function markSent() {
  if (!data) return;
  data.lastSentAt = Date.now();
  data.counters = {};
  data.since = Date.now();
  await kvSet('evolve', data);
}

export function buildReport(appVersion: string, platform: string): string {
  const d = data;
  if (!d) return '';
  return JSON.stringify({ type: 'anonymous-usage-statistics', appVersion, platform, periodStart: new Date(d.since).toISOString().slice(0, 10), counters: d.counters, compat: d.compat }, null, 2);
}
