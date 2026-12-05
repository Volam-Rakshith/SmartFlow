import { useEffect, useRef, useState } from 'react';
import { Bot, ChevronDown, ChevronUp, Info, Send, Square, Trash2, User } from 'lucide-react';
import { useAi, chatComplete, isModelReady } from '../ai/engine';
import { rulesReply, toModelMessages, userText } from '../ai/assistant';
import { analyse } from '../engine/requirements';
import { cardFromAnalysis } from '../ai/assistant';
import { AiModelPanel } from '../components/AiModelPanel';
import { PlanEditor } from '../components/PlanEditor';
import { Markdownish } from '../components/Markdownish';
import { Button, Card, Textarea } from '../components/ui';
import { dbGet, dbPut } from '../lib/db';
import type { ChatMessage, Conversation } from '../lib/types';
import { cx, uid, errorMessage } from '../lib/utils';
import { modelById } from '../ai/models';
import { track } from '../evolve/stats';

const CONV_ID = 'assistant';
const EXAMPLES = [
  'Create a student management system with attendance, marks and reports.',
  'A Python program that asks for exam marks, calculates the average and says pass or fail.',
  'A simple website for my bakery with a menu and contact form.',
  'Track my monthly expenses and income with a summary.',
];

export default function Assistant() {
  const ai = useAi();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showModel, setShowModel] = useState(!isModelReady());
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    void dbGet<Conversation>('conversations', CONV_ID).then((c) => { if (c?.messages) setMessages(c.messages.slice(-100)); loaded.current = true; }).catch(() => { loaded.current = true; });
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => { void dbPut<Conversation>('conversations', { id: CONV_ID, messages: messages.slice(-100), updatedAt: Date.now() }).catch(() => {}); }, 400);
    return () => clearTimeout(t);
  }, [messages]);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [messages]);
  useEffect(() => { if (ai.status === 'ready') setShowModel(false); }, [ai.status]);

  const send = async (textIn?: string) => {
    const text = (textIn ?? input).trim();
    if (!text || busy) return;
    setInput('');
    const userMsg: ChatMessage = { id: uid('m'), role: 'user', content: text.slice(0, 4000), at: Date.now() };
    const history = [...messages, userMsg];
    setMessages(history);
    setBusy(true);
    try {
      if (isModelReady()) {
        track('feature', 'assistant.ai');
        const analysis = analyse(userText(history));
        const id = uid('m');
        const model = modelById(ai.modelId ?? '')?.name ?? ai.modelId ?? 'local model';
        setMessages((m) => [...m, { id, role: 'assistant', content: '', at: Date.now(), source: 'ai', model }]);
        const ctrl = new AbortController();
        abortRef.current = ctrl;
        try {
          const full = await chatComplete(toModelMessages(history, analysis), { signal: ctrl.signal, onToken: (t) => setMessages((m) => m.map((x) => (x.id === id ? { ...x, content: t } : x))) });
          const card = analysis.enoughInfo ? cardFromAnalysis(analysis) : undefined;
          setMessages((m) => m.map((x) => (x.id === id ? { ...x, content: full.trim() || '(The model returned an empty response.)', card } : x)));
        } catch (e) {
          setMessages((m) => m.map((x) => (x.id === id ? { ...x, content: `The AI model failed: ${errorMessage(e)}`, error: true } : x)));
        } finally {
          abortRef.current = null;
        }
      } else {
        track('feature', 'assistant.rules');
        const r = rulesReply(history);
        setMessages((m) => [...m, { id: uid('m'), role: 'assistant', content: r.content, at: Date.now(), source: 'rules', card: r.card }]);
      }
    } finally {
      setBusy(false);
    }
  };

  const clear = () => { abortRef.current?.abort(); setMessages([]); };
  const lastCardId = [...messages].reverse().find((m) => m.card)?.id;

  return (
    <div className="flex h-[calc(100dvh-12rem)] min-h-[480px] flex-col gap-3 md:h-[calc(100dvh-7.5rem)]">
      <Card className="shrink-0">
        <button onClick={() => setShowModel((v) => !v)} className="flex w-full items-center gap-2 px-4 py-3 text-left">
          <Bot className="h-4 w-4 text-zinc-500" />
          <span className="text-sm font-semibold">AI model</span>
          <span className="truncate text-[13px] text-zinc-500">
            {ai.status === 'ready' || ai.status === 'generating' ? `${modelById(ai.modelId ?? '')?.name ?? ai.modelId} loaded` : ai.status === 'loading' ? `Loading… ${ai.progress !== null ? Math.round(ai.progress * 100) + '%' : ''}` : 'Not loaded — using the built-in assistant'}
          </span>
          <span className="ml-auto">{showModel ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
        </button>
        {showModel && <div className="border-t border-zinc-100 p-4 dark:border-zinc-800"><AiModelPanel /></div>}
      </Card>

      <Card className="flex min-h-0 flex-1 flex-col">
        <div ref={listRef} className="thin-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
          {messages.length === 0 && (
            <div className="mx-auto max-w-xl py-6 text-center">
              <h1 className="text-lg font-semibold">What would you like to build?</h1>
              <p className="mt-1 text-[13px] text-zinc-500">Describe your idea in plain language. I'll ask questions, recommend a technology and create the project.</p>
              <div className="mt-4 grid gap-2 text-left sm:grid-cols-2">
                {EXAMPLES.map((e) => <button key={e} onClick={() => void send(e)} className="rounded-lg border border-zinc-200 px-3 py-2 text-[13px] text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800">{e}</button>)}
              </div>
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className={cx('flex gap-2.5', m.role === 'user' && 'flex-row-reverse')}>
              <div className={cx('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full', m.role === 'user' ? 'bg-accent-600 text-white' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300')}>
                {m.role === 'user' ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
              </div>
              <div className={cx('min-w-0 max-w-[85%] space-y-2', m.role === 'user' && 'items-end')}>
                <div className={cx('rounded-xl px-3 py-2 text-[14px]', m.role === 'user' ? 'bg-accent-600 text-white' : m.error ? 'border border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200' : 'bg-zinc-100 dark:bg-zinc-800')}>
                  {m.content ? <Markdownish text={m.content} /> : <span className="inline-flex gap-1"><span className="typing-dot">●</span><span className="typing-dot [animation-delay:.2s]">●</span><span className="typing-dot [animation-delay:.4s]">●</span></span>}
                </div>
                {m.role === 'assistant' && (
                  <div className="flex items-center gap-1 text-[11px] text-zinc-500">
                    {m.source === 'ai' ? <>AI · {m.model} (local)</> : <><Info className="h-3 w-3" /> Built-in assistant (rule-based, no AI model)</>}
                  </div>
                )}
                {m.card && m.id === lastCardId && (
                  <Card className="p-4">
                    <div className="mb-3 text-sm font-semibold">Project plan</div>
                    <PlanEditor key={m.id} sourceText={m.card.sourceText} initialTitle={m.card.title} initialStack={m.card.stack} initialFeatures={m.card.features} compact />
                  </Card>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-zinc-100 p-3 dark:border-zinc-800">
          <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex items-end gap-2">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
              placeholder="Describe your idea… (Enter to send, Shift+Enter for a new line)"
              className="max-h-40 min-h-[44px]"
              rows={1}
              maxLength={4000}
              aria-label="Message"
            />
            {busy && abortRef.current ? (
              <Button variant="secondary" size="icon" onClick={() => abortRef.current?.abort()} aria-label="Stop generating"><Square className="h-4 w-4" /></Button>
            ) : (
              <Button type="submit" variant="primary" size="icon" disabled={!input.trim() || busy} aria-label="Send"><Send className="h-4 w-4" /></Button>
            )}
            <Button variant="ghost" size="icon" onClick={clear} disabled={!messages.length} aria-label="Clear conversation" title="Clear conversation"><Trash2 className="h-4 w-4" /></Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
