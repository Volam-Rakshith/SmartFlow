// Centralised feedback submission + monthly availability window.
// Shared by Web, Android and Windows builds (same code, same storage key).

import { classifyResponse } from './classify';
import type { FeedbackOutcome } from './classify';

export const CATEGORIES = [
  'Feature Suggestions', 'Bug Reports', 'General Feedback', 'AI Chatbot Issues', 'Code Generation Issues',
  'Flowchart Recognition Issues', 'Performance and Crash Reports', 'Android Application Issues', 'Windows Application Issues', 'General Enquiries',
] as const;
export type Category = (typeof CATEGORIES)[number] | 'Anonymous Usage Statistics';

export interface FeedbackDraft {
  category: Category;
  subject: string;
  description: string;
  email: string;
  platform: string;
  version: string;
  includeDevice: boolean;
}

export interface WindowState {
  /** Calendar period (YYYY-MM, UTC) in which the provider confirmed the monthly limit. */
  closedPeriod?: string;
  closedAt?: number;
  /** After a calendar reset the provider still refused: don't retry before this time. */
  nextCheckAt?: number;
  failedChecks?: number;
  lastSuccessAt?: number;
  attempts?: number[];
  lastHash?: string;
  lastHashAt?: number;
}

export type Availability =
  | { status: 'open'; recheck: boolean }
  | { status: 'closed'; variant: 'just-closed' | 'reopen-soon'; reopensAt: number }
  | { status: 'unconfigured' };

export interface KeyValueStore { get(key: string): string | null; set(key: string, value: string): void; remove(key: string): void }

export interface ServiceDeps {
  endpoint: string;
  accessKey: string;
  appName: string;
  store: KeyValueStore;
  fetchImpl?: typeof fetch;
  now?: () => number;
  timeoutMs?: number;
}

export type SubmitResult =
  | { ok: true }
  | { ok: false; reason: FeedbackOutcome['kind'] | 'closed' | 'duplicate' | 'too-fast' | 'too-many' | 'honeypot' | 'invalid-input' | 'busy' | 'unconfigured'; userMessage: string; retryAfterSec?: number };

const STATE_KEY = 'feedback.window.v1';
const DRAFT_KEY = 'feedback.draft.v1';

export function periodKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** First instant of the next calendar month (UTC). */
export function nextMonthStart(ts: number): number {
  const d = new Date(ts);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, 0, 0, 0, 0);
}

const BACKOFF_H = [6, 12, 24, 48];

const USER_MESSAGES: Record<string, string> = {
  'rate-limit': 'Too many messages are being sent right now. Please try again in a few minutes — your text is saved on this device.',
  'invalid-key': 'Feedback can’t be sent right now. Your text is saved on this device; please try again later.',
  'blocked-network': 'The feedback service doesn’t accept messages from this network (this can happen with some VPNs, proxies or office networks). Your text is saved — please try again from another connection.',
  server: 'The feedback service is having trouble at the moment. Your text is saved; please try again later.',
  unknown: 'Your message could not be sent. Your text is saved on this device; please try again.',
  network: 'You appear to be offline, or the feedback service could not be reached. Your text is saved — please retry when you’re back online.',
  spam: 'The message was flagged by the spam filter. Please rephrase it and try again.',
  validation: 'Please check the form and try again.',
  duplicate: 'You’ve already sent this message. Thank you!',
  'too-fast': 'Please take a moment to write your message before sending.',
  'too-many': 'You’ve sent several messages in a short time. Please wait a few minutes before sending another.',
  honeypot: 'Your message could not be sent.',
  busy: 'Your message is already being sent…',
  'invalid-input': 'Please fill in the required fields.',
  closed: 'New submissions are temporarily unavailable. Please visit us again next month.',
  unconfigured: 'Feedback submission is not configured in this build.',
};

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

export class FeedbackService {
  private deps: Required<Omit<ServiceDeps, 'fetchImpl'>> & { fetchImpl?: typeof fetch };
  private inFlight = false;
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(deps: ServiceDeps) {
    this.deps = { timeoutMs: 15000, now: () => Date.now(), ...deps };
  }

  private get now() { return this.deps.now(); }

  readState(): WindowState {
    try {
      const raw = this.deps.store.get(STATE_KEY);
      const v = raw ? JSON.parse(raw) : {};
      return v && typeof v === 'object' ? v : {};
    } catch {
      return {};
    }
  }

  private writeState(s: WindowState) {
    try { this.deps.store.set(STATE_KEY, JSON.stringify(s)); } catch { /* storage unavailable: state lives for the session only */ }
    this.emit();
  }

  get configured() { return this.deps.accessKey.length > 10 && /^https:\/\//.test(this.deps.endpoint); }

  availability(justClosed = false): Availability {
    if (!this.configured) return { status: 'unconfigured' };
    const s = this.readState();
    if (!s.closedPeriod) return { status: 'open', recheck: false };
    const now = this.now;
    if (s.closedPeriod === periodKey(now) && !s.nextCheckAt) {
      return { status: 'closed', variant: justClosed ? 'just-closed' : 'reopen-soon', reopensAt: nextMonthStart(s.closedAt ?? now) };
    }
    if (s.nextCheckAt && now < s.nextCheckAt) return { status: 'closed', variant: 'reopen-soon', reopensAt: s.nextCheckAt };
    // A new calendar month started: show the form again. The next real submission confirms whether
    // the provider has actually reset; if not, we close again with a back-off.
    return { status: 'open', recheck: true };
  }

  /** Milliseconds until the availability could change (for UI timers), or null. */
  msUntilChange(): number | null {
    const a = this.availability();
    if (a.status !== 'closed') return null;
    return Math.max(0, a.reopensAt - this.now);
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    this.reschedule();
    return () => { this.listeners.delete(fn); if (!this.listeners.size && this.timer) clearTimeout(this.timer); };
  }

  private emit() { this.listeners.forEach((l) => l()); this.reschedule(); }

  /** Re-evaluates availability at the exact reset moment so an open app updates without refresh. */
  reschedule() {
    if (this.timer) clearTimeout(this.timer);
    const ms = this.msUntilChange();
    if (ms === null || !this.listeners.size) return;
    const wait = Math.min(ms + 1000, 2 ** 31 - 1); // setTimeout max ≈ 24.8 days; re-arms itself
    this.timer = setTimeout(() => { this.listeners.forEach((l) => l()); this.reschedule(); }, wait);
  }

  // ---------- drafts ----------
  loadDraft(): Partial<FeedbackDraft> | null {
    try { const raw = this.deps.store.get(DRAFT_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
  }
  saveDraft(d: Partial<FeedbackDraft>) {
    try { this.deps.store.set(DRAFT_KEY, JSON.stringify(d)); } catch { /* ignore */ }
  }
  clearDraft() { try { this.deps.store.remove(DRAFT_KEY); } catch { /* ignore */ } }

  // ---------- submit ----------
  async submit(d: FeedbackDraft, guards: { honeypot: string; startedAt: number; deviceInfo?: string }): Promise<SubmitResult> {
    const fail = (reason: Exclude<SubmitResult, { ok: true }>['reason'], retryAfterSec?: number): SubmitResult => ({ ok: false, reason, userMessage: USER_MESSAGES[reason] ?? USER_MESSAGES.unknown, retryAfterSec });
    if (!this.configured) return fail('unconfigured');
    if (this.inFlight) return fail('busy');
    const avail = this.availability();
    if (avail.status === 'closed') return fail('closed');
    if (guards.honeypot) return fail('honeypot');
    if (this.now - guards.startedAt < 3000) return fail('too-fast');
    const subject = d.subject.trim().slice(0, 150);
    const description = d.description.trim().slice(0, 5000);
    const email = d.email.trim().slice(0, 200);
    if (!subject || description.length < 10 || (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) return fail('invalid-input');
    const state = this.readState();
    const contentHash = hash(`${d.category}|${subject}|${description}`);
    if (state.lastHash === contentHash && state.lastHashAt && this.now - state.lastHashAt < 24 * 3600_000) return fail('duplicate');
    const recent = (state.attempts ?? []).filter((t) => this.now - t < 10 * 60_000);
    if (recent.length >= 3) return fail('too-many');

    this.inFlight = true;
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), this.deps.timeoutMs);
    let outcome: FeedbackOutcome;
    let retryAfter: string | null = null;
    try {
      const payload: Record<string, unknown> = {
        access_key: this.deps.accessKey,
        subject: `[${d.category}] ${subject}`,
        from_name: `${this.deps.appName} feedback`,
        category: d.category,
        message: description,
        platform: d.platform.slice(0, 40),
        app_version: d.version.slice(0, 40),
      };
      if (email) payload.email = email;
      if (d.includeDevice && guards.deviceInfo) payload.device_info = guards.deviceInfo.slice(0, 300);
      // Form-encoded body + Accept are CORS "simple request" headers: no preflight round-trip that a
      // proxy or the provider could reject. (Our honeypot is checked client-side before sending.)
      const form = new URLSearchParams();
      for (const [k, v] of Object.entries(payload)) form.append(k, String(v));
      const res = await (this.deps.fetchImpl ?? fetch)(this.deps.endpoint, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: form,
        signal: ctrl.signal,
      });
      retryAfter = res.headers?.get?.('Retry-After') ?? null;
      let body: unknown = null;
      try { body = await res.json(); } catch { body = null; }
      outcome = classifyResponse(res.status, body, retryAfter);
    } catch {
      outcome = { kind: 'network' };
    } finally {
      clearTimeout(timeout);
      this.inFlight = false;
    }
    const latest = this.readState();
    latest.attempts = [...recent, this.now];
    if (outcome.kind === 'success') {
      latest.closedPeriod = undefined; latest.closedAt = undefined; latest.nextCheckAt = undefined; latest.failedChecks = 0;
      latest.lastSuccessAt = this.now; latest.lastHash = contentHash; latest.lastHashAt = this.now;
      this.writeState(latest);
      this.clearDraft();
      return { ok: true };
    }
    if (outcome.kind === 'quota') {
      const reopenedCheck = !!latest.closedPeriod && (latest.closedPeriod !== periodKey(this.now) || !!latest.nextCheckAt);
      if (reopenedCheck) {
        // Calendar month changed but the provider still refuses: keep closed, retry later with back-off.
        const n = (latest.failedChecks ?? 0) + 1;
        latest.failedChecks = n;
        latest.nextCheckAt = this.now + BACKOFF_H[Math.min(n - 1, BACKOFF_H.length - 1)] * 3600_000;
      } else {
        latest.closedPeriod = periodKey(this.now);
        latest.closedAt = this.now;
        latest.nextCheckAt = undefined;
        latest.failedChecks = 0;
      }
      this.writeState(latest);
      return fail('closed');
    }
    this.writeState(latest);
    if (typeof console !== 'undefined') console.warn('[feedback] submission failed:', outcome.kind);
    return fail(outcome.kind as Exclude<SubmitResult, { ok: true }>['reason'], outcome.kind === 'rate-limit' ? outcome.retryAfterSec : undefined);
  }
}

/** localStorage-backed store with an in-memory fallback. */
export function browserStore(prefix: string): KeyValueStore {
  const mem = new Map<string, string>();
  const ls = (() => { try { const t = '__t'; localStorage.setItem(t, t); localStorage.removeItem(t); return localStorage; } catch { return null; } })();
  return {
    get: (k) => (ls ? ls.getItem(prefix + k) : mem.get(k) ?? null),
    set: (k, v) => (ls ? ls.setItem(prefix + k, v) : mem.set(k, v)),
    remove: (k) => (ls ? ls.removeItem(prefix + k) : mem.delete(k)),
  };
}
