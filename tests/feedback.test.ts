import { describe, expect, it } from 'vitest';
import { classifyResponse } from '../src/feedback/classify';
import { FeedbackService, nextMonthStart, periodKey } from '../src/feedback/service';
import type { FeedbackDraft, KeyValueStore } from '../src/feedback/service';

function memStore(): KeyValueStore {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) };
}

const draft = (n = 0): FeedbackDraft => ({ category: 'Bug Reports', subject: `Subject ${n}`, description: `A sufficiently long description ${n}`, email: '', platform: 'Web', version: '0.1.0', includeDevice: false });

function setup(responses: Array<{ status: number; body: unknown } | 'network'>) {
  let clock = Date.UTC(2026, 11, 20, 10, 0, 0); // 20 Dec 2026
  const calls: unknown[] = [];
  const fetchImpl = (async (_url: string, init: RequestInit) => {
    calls.push(Object.fromEntries(new URLSearchParams(String(init.body))));
    const r = responses.shift();
    if (!r || r === 'network') throw new TypeError('Failed to fetch');
    return { status: r.status, headers: { get: () => null }, json: async () => r.body } as unknown as Response;
  }) as unknown as typeof fetch;
  const svc = new FeedbackService({ endpoint: 'https://api.web3forms.com/submit', accessKey: 'test-key-1234567890', appName: 'X', store: memStore(), fetchImpl, now: () => clock });
  return { svc, calls, advance: (ms: number) => { clock += ms; }, set: (t: number) => { clock = t; }, get clock() { return clock; } };
}

const guards = (t: number) => ({ honeypot: '', startedAt: t - 10_000 });

describe('classifyResponse', () => {
  it('distinguishes quota from other failures', () => {
    expect(classifyResponse(200, { success: true })).toEqual({ kind: 'success' });
    expect(classifyResponse(200, { success: false, message: 'You have reached your monthly submission limit.' }).kind).toBe('quota');
    expect(classifyResponse(400, { error: { code: 'submission_rejected', message: 'You have reached your monthly submission limit.' } }).kind).toBe('quota');
    expect(classifyResponse(429, { success: false, message: 'Too many requests. Try again in 60 seconds' }).kind).toBe('rate-limit');
    expect(classifyResponse(429, { success: false, message: 'Rate limit: 30 submissions per hour' }).kind).toBe('rate-limit');
    expect(classifyResponse(400, { success: false, message: 'Invalid Access Key' }).kind).toBe('invalid-key');
    expect(classifyResponse(500, null).kind).toBe('server');
    expect(classifyResponse(200, { success: false, message: 'Spam detected' }).kind).toBe('spam');
    expect(classifyResponse(200, {}).kind).toBe('unknown');
  });
});

describe('FeedbackService monthly window', () => {
  it('only shows success when the provider confirms', async () => {
    const t = setup([{ status: 200, body: { success: true } }]);
    expect((await t.svc.submit(draft(), guards(t.clock))).ok).toBe(true);
    expect(t.calls).toHaveLength(1);
  });

  it('does not lock on network errors, invalid keys or rate limits', async () => {
    const t = setup(['network', { status: 400, body: { message: 'Invalid access key' } }, { status: 429, body: { message: 'Too many requests' } }]);
    const r1 = await t.svc.submit(draft(1), guards(t.clock));
    const r2 = await t.svc.submit(draft(2), guards(t.clock));
    const r3 = await t.svc.submit(draft(3), guards(t.clock));
    expect([r1, r2, r3].map((r) => (r.ok ? 'ok' : r.reason))).toEqual(['network', 'invalid-key', 'rate-limit']);
    expect(t.svc.availability().status).toBe('open');
  });

  it('treats the provider\'s server-IP refusal as a network block, never as the monthly limit', async () => {
    // Exact response observed from api.web3forms.com when called from a data-centre IP (Dec 2026).
    const refusal = { status: 403, body: { success: false, message: 'This method is not allowed. Use our API in client side or contact support with server IP address (Pro plan is required)' } };
    const t = setup([refusal]);
    const r = await t.svc.submit(draft(9), guards(t.clock));
    expect(r.ok ? 'ok' : r.reason).toBe('blocked-network');
    expect(t.svc.availability().status).toBe('open');
    expect((t.calls[0] as Record<string, string>).access_key).toBeTruthy();
  });

  it('closes for the month on a confirmed quota response, sends nothing more, and reopens next month', async () => {
    const t = setup([
      { status: 200, body: { success: false, message: 'You have reached your monthly submission limit.' } },
      { status: 200, body: { success: true } },
    ]);
    const r = await t.svc.submit(draft(1), guards(t.clock));
    expect(r.ok).toBe(false);
    const a = t.svc.availability(true);
    expect(a.status).toBe('closed');
    if (a.status === 'closed') {
      expect(a.variant).toBe('just-closed');
      expect(a.reopensAt).toBe(nextMonthStart(t.clock));
    }
    // further submissions are refused locally, without network requests
    t.advance(60 * 60_000);
    const blocked = await t.svc.submit(draft(2), guards(t.clock));
    expect(!blocked.ok && blocked.reason).toBe('closed');
    expect(t.calls).toHaveLength(1);
    // the open app learns about the change exactly at the reset
    expect(t.svc.msUntilChange()).toBe(nextMonthStart(Date.UTC(2026, 11, 20)) - t.clock);
    // new month → form open again (recheck), and a successful submission clears the state
    t.set(Date.UTC(2027, 0, 1, 0, 0, 5));
    expect(periodKey(t.clock)).toBe('2027-01');
    expect(t.svc.availability()).toEqual({ status: 'open', recheck: true });
    expect((await t.svc.submit(draft(3), guards(t.clock))).ok).toBe(true);
    expect(t.svc.availability()).toEqual({ status: 'open', recheck: false });
  });

  it('keeps the form closed with back-off if the provider still refuses after the calendar reset', async () => {
    const quota = { status: 200, body: { success: false, message: 'Monthly submission limit reached' } };
    const t = setup([quota, quota]);
    await t.svc.submit(draft(1), guards(t.clock));
    t.set(Date.UTC(2027, 0, 1, 1, 0, 0));
    expect(t.svc.availability().status).toBe('open');
    const r = await t.svc.submit(draft(2), guards(t.clock));
    expect(!r.ok && r.reason).toBe('closed');
    const a = t.svc.availability();
    expect(a.status).toBe('closed');
    if (a.status === 'closed') expect(a.reopensAt).toBe(t.clock + 6 * 3600_000);
    t.advance(6 * 3600_000 + 1);
    expect(t.svc.availability().status).toBe('open');
  });

  it('guards against duplicates, honeypots, bots that submit instantly and floods', async () => {
    const ok = { status: 200, body: { success: true } };
    const t = setup([ok, ok, ok, ok]);
    expect((await t.svc.submit(draft(1), guards(t.clock))).ok).toBe(true);
    const dup = await t.svc.submit(draft(1), guards(t.clock));
    expect(!dup.ok && dup.reason).toBe('duplicate');
    const hp = await t.svc.submit(draft(2), { honeypot: 'x', startedAt: t.clock - 10_000 });
    expect(!hp.ok && hp.reason).toBe('honeypot');
    const fast = await t.svc.submit(draft(2), { honeypot: '', startedAt: t.clock - 500 });
    expect(!fast.ok && fast.reason).toBe('too-fast');
    await t.svc.submit(draft(2), guards(t.clock));
    await t.svc.submit(draft(3), guards(t.clock));
    const flood = await t.svc.submit(draft(4), guards(t.clock));
    expect(!flood.ok && flood.reason).toBe('too-many');
    expect(t.calls).toHaveLength(3);
  });
});
