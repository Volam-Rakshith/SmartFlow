import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CheckCircle2, Send, MessageSquareHeart, Mail } from 'lucide-react';
import { feedback, CATEGORIES, CLOSED_MESSAGES } from '../feedback';
import type { Category, FeedbackDraft } from '../feedback';
import { Button, Callout, Card, Field, Input, PageHeader, Select, Textarea, Toggle } from '../components/ui';
import { platformLabel } from '../platform';
import { BRAND } from '../config/branding';
import { track } from '../evolve/stats';

function deviceInfo(): string {
  const nav = navigator as Navigator & { deviceMemory?: number; userAgentData?: { platform?: string; mobile?: boolean } };
  const parts = [
    `Platform: ${platformLabel()}`,
    `OS: ${nav.userAgentData?.platform || (/(Windows|Android|Mac OS X|Linux|iPhone|iPad)/.exec(nav.userAgent)?.[1] ?? 'unknown')}`,
    `Browser: ${(/(Edg|Chrome|Firefox|Safari)\/[\d.]+/.exec(nav.userAgent)?.[0]) ?? 'unknown'}`,
    `Screen: ${window.screen.width}x${window.screen.height}`,
    `Memory: ${nav.deviceMemory ? `~${nav.deviceMemory} GB` : 'unknown'}`,
    `CPU threads: ${nav.hardwareConcurrency || 'unknown'}`,
    `WebGPU: ${'gpu' in navigator ? 'yes' : 'no'}`,
  ];
  return parts.join('; ');
}

function useAvailability(justClosed: boolean) {
  const subscribe = (cb: () => void) => feedback.subscribe(cb);
  // Serialize so React can compare snapshots by value.
  const snap = useSyncExternalStore(subscribe, () => JSON.stringify(feedback.availability(justClosed)));
  // Re-check when the app returns to the foreground (e.g. Android resume or a sleeping laptop).
  const [, force] = useState(0);
  useEffect(() => {
    const on = () => { if (document.visibilityState === 'visible') { feedback.reschedule(); force((x) => x + 1); } };
    document.addEventListener('visibilitychange', on);
    window.addEventListener('focus', on);
    return () => { document.removeEventListener('visibilitychange', on); window.removeEventListener('focus', on); };
  }, []);
  return JSON.parse(snap) as ReturnType<typeof feedback.availability>;
}

const EMPTY: FeedbackDraft = { category: 'General Feedback', subject: '', description: '', email: '', platform: platformLabel(), version: BRAND.version, includeDevice: false };

export default function Feedback() {
  const [justClosed, setJustClosed] = useState(false);
  const availability = useAvailability(justClosed);
  const [draft, setDraft] = useState<FeedbackDraft>(() => ({ ...EMPTY, ...(feedback.loadDraft() ?? {}), platform: platformLabel() }));
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof FeedbackDraft, string>>>({});
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [sent, setSent] = useState(false);
  const startedAt = useRef(Date.now());
  const hadDraft = !!(draft.subject || draft.description);

  // Preserve the draft locally while typing (also while the window is closed).
  useEffect(() => {
    const t = setTimeout(() => feedback.saveDraft(draft), 400);
    return () => clearTimeout(t);
  }, [draft]);

  const set = <K extends keyof FeedbackDraft>(k: K, v: FeedbackDraft[K]) => { setDraft((d) => ({ ...d, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); setResult(null); };

  const validate = () => {
    const e: typeof errors = {};
    if (!draft.subject.trim()) e.subject = 'Please add a short subject.';
    if (draft.description.trim().length < 10) e.description = 'Please describe it in at least 10 characters.';
    if (draft.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(draft.email.trim())) e.email = 'This email address does not look valid.';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async () => {
    if (sending || !validate()) return;
    setSending(true);
    setResult(null);
    const r = await feedback.submit(draft, { honeypot, startedAt: startedAt.current, deviceInfo: draft.includeDevice ? deviceInfo() : undefined });
    setSending(false);
    if (r.ok) {
      setSent(true);
      setDraft({ ...EMPTY, platform: platformLabel() });
      startedAt.current = Date.now();
      track('feature', 'feedback.sent');
    } else if (r.reason === 'closed') {
      setJustClosed(true);
    } else {
      setResult({ ok: false, message: r.userMessage });
      if (r.reason !== 'duplicate') track('error', `feedback.${r.reason}`);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Feedback & Support" subtitle="Suggest features, report problems or ask a question. We read every message." />

      {availability.status === 'unconfigured' && (
        <Callout tone="info" title="Feedback sending is not set up in this build" className="mb-4">
          The developer has not configured a feedback access key yet (VITE_WEB3FORMS_ACCESS_KEY). Your text below is kept on this device.
        </Callout>
      )}

      {availability.status === 'closed' ? (
        <Card className="p-6 text-center sm:p-10">
          <div className="mx-auto mb-4 inline-flex rounded-full bg-accent-50 p-3 text-accent-600 dark:bg-accent-700/20 dark:text-accent-300"><MessageSquareHeart className="h-6 w-6" /></div>
          <h2 className="text-lg font-semibold">{CLOSED_MESSAGES[availability.variant].title}</h2>
          <div className="mx-auto mt-3 max-w-md space-y-3 text-[14px] leading-relaxed text-neutral-600 dark:text-neutral-400">
            {CLOSED_MESSAGES[availability.variant].paragraphs.map((p) => <p key={p}>{p}</p>)}
          </div>
          {hadDraft && <p className="mx-auto mt-5 max-w-md rounded-lg bg-neutral-50 px-3 py-2 text-[12px] text-neutral-500 dark:bg-neutral-800">Your message was not sent. It is saved on this device and will be here when the form is available again.</p>}
        </Card>
      ) : sent ? (
        <Card className="p-6 text-center sm:p-10">
          <CheckCircle2 className="mx-auto mb-3 h-8 w-8 text-neutral-900 dark:text-neutral-100" />
          <h2 className="text-lg font-semibold">Thank you — your message was sent.</h2>
          <p className="mt-2 text-[14px] text-neutral-600 dark:text-neutral-400">We received it successfully. If you included an email address, we may reply there.</p>
          <Button className="mt-5" onClick={() => setSent(false)}>Send another message</Button>
        </Card>
      ) : (
        <Card className="p-4 sm:p-6">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category" required>{(id) => (
                <Select id={id} value={draft.category} onChange={(e) => set('category', e.target.value as Category)}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              )}</Field>
              <Field label="Platform">{(id) => (
                <Select id={id} value={draft.platform} onChange={(e) => set('platform', e.target.value)}>
                  {['Web', 'Android app', 'Windows app', 'Desktop app'].map((p) => <option key={p} value={p}>{p}</option>)}
                </Select>
              )}</Field>
            </div>
            <Field label="Subject" required error={errors.subject}>{(id) => <Input id={id} value={draft.subject} maxLength={150} onChange={(e) => set('subject', e.target.value)} aria-invalid={!!errors.subject} />}</Field>
            <Field label="Description" required error={errors.description} hint={`${draft.description.length}/5000`}>{(id) => (
              <Textarea id={id} rows={6} value={draft.description} maxLength={5000} onChange={(e) => set('description', e.target.value)} aria-invalid={!!errors.description}
                placeholder={draft.category === 'Bug Reports' || draft.category.endsWith('Issues') || draft.category.startsWith('Performance') ? 'What did you do, what happened, and what did you expect?' : 'Tell us more…'} />
            )}</Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Email (optional)" error={errors.email} hint="Only if you would like a reply.">{(id) => <Input id={id} type="email" inputMode="email" autoComplete="email" value={draft.email} maxLength={200} onChange={(e) => set('email', e.target.value)} />}</Field>
              <Field label="App version (optional)">{(id) => <Input id={id} value={draft.version} maxLength={40} onChange={(e) => set('version', e.target.value)} />}</Field>
            </div>
            <div className="rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
              <Toggle checked={draft.includeDevice} onChange={(v) => set('includeDevice', v)} label="Include technical device information" description="Helps us reproduce problems. Nothing else is collected." />
              {draft.includeDevice && <p className="mt-2 break-words rounded bg-neutral-50 p-2 font-mono text-[11px] text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400">Will be sent: {deviceInfo()}</p>}
            </div>
            {/* Honeypot: hidden from people, often filled in by bots */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>Leave this field empty<input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} /></label>
            </div>
            {availability.status === 'open' && availability.recheck && <p className="text-[12px] text-neutral-500">The feedback form is available again.</p>}
            {result && !result.ok && <Callout tone="error" action={<Button size="sm" onClick={() => void submit()} loading={sending}>Try again</Button>}>{result.message}</Callout>}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="primary" icon={<Send className="h-4 w-4" />} loading={sending} disabled={availability.status === 'unconfigured'}>{sending ? 'Sending…' : 'Send message'}</Button>
              <span className="text-[12px] text-neutral-500"><Mail className="mr-1 inline h-3 w-3" />Sent via Web3Forms. Attachments are not supported — describe screenshots in words.</span>
            </div>
            <p className="text-[12px] text-neutral-500">Only the fields above are sent. Your projects, code and AI conversations are never included.</p>
          </form>
        </Card>
      )}
    </div>
  );
}
