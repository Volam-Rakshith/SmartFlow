// Loading feedback: a typing ticker with tool-related words, a branded loading screen, and an
// optional mini-game ("Bug Squash") for long waits such as AI model downloads or Python start-up.
import { useEffect, useRef, useState } from 'react';
import { Bug, Gamepad2, X } from 'lucide-react';
import { BRAND } from '../config/branding';
import { cx } from '../lib/utils';

export const LOADING_WORDS = [
  'Sketching flowcharts', 'Connecting nodes', 'Planning pages', 'Wiring buttons', 'Checking decisions',
  'Laying out screens', 'Validating steps', 'Generating code', 'Packing files', 'Polishing the UI',
];

const reduceMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Types each word letter by letter, pauses, deletes it and moves on. */
export function TypingTicker({ words = LOADING_WORDS, className }: { words?: string[]; className?: string }) {
  const [text, setText] = useState('');
  const state = useRef({ word: 0, len: 0, deleting: false });
  useEffect(() => {
    if (reduceMotion()) { setText(words[0] ?? ''); return; }
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const s = state.current;
      const w = words[s.word % words.length] ?? '';
      if (!s.deleting) {
        s.len++;
        if (s.len >= w.length) { s.deleting = true; setText(w); timer = setTimeout(tick, 1100); return; }
      } else {
        s.len--;
        if (s.len <= 0) { s.deleting = false; s.word++; }
      }
      setText(w.slice(0, s.len));
      timer = setTimeout(tick, s.deleting ? 28 : 55);
    };
    timer = setTimeout(tick, 200);
    return () => clearTimeout(timer);
  }, [words]);
  return (
    <span className={cx('font-mono text-[13px]', className)} aria-hidden>
      {text}<span className="typing-dot ml-0.5">▍</span>
    </span>
  );
}

/** Full-area loading state used while a page's code downloads. */
export function LoadingScreen({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 text-neutral-500">
      <img src={BRAND.logoLarge} alt="" className="h-14 w-14 animate-pulse rounded-xl" />
      <TypingTicker />
    </div>
  );
}

/** Optional mini-game: squash the bugs before they escape. Purely local; best score kept in localStorage. */
export function BugSquash({ onClose }: { onClose?: () => void }) {
  const CELLS = 9;
  const ROUND = 30;
  const [bug, setBug] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState(0);
  const [left, setLeft] = useState(ROUND);
  const [running, setRunning] = useState(false);
  const [best, setBest] = useState(() => { try { return Number(localStorage.getItem('sf-bugsquash-best') || 0); } catch { return 0; } });
  const speed = Math.max(450, 900 - score * 15);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(t);
  }, [running]);
  useEffect(() => {
    if (running && left <= 0) {
      setRunning(false); setBug(null);
      if (score > best) { setBest(score); try { localStorage.setItem('sf-bugsquash-best', String(score)); } catch { /* storage unavailable */ } }
    }
  }, [left, running, score, best]);
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => {
      if (bug !== null) setMissed((m) => m + 1);
      let next = Math.floor(Math.random() * CELLS);
      if (next === bug) next = (next + 1) % CELLS;
      setBug(next);
    }, speed);
    return () => clearTimeout(t);
  }, [bug, running, speed]);

  const start = () => { setScore(0); setMissed(0); setLeft(ROUND); setBug(Math.floor(Math.random() * CELLS)); setRunning(true); };
  const hit = (i: number) => { if (!running || i !== bug) return; setScore((s) => s + 1); setBug(null); };

  return (
    <div className="rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
      <div className="mb-2 flex items-center gap-2 text-[13px]">
        <Gamepad2 className="h-4 w-4" />
        <span className="font-semibold">Bug Squash</span>
        <span className="text-neutral-500">· tap the bugs</span>
        {onClose && <button onClick={onClose} className="ml-auto rounded p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800" aria-label="Close game"><X className="h-3.5 w-3.5" /></button>}
      </div>
      <div className="mb-2 flex justify-between font-mono text-[12px] text-neutral-500">
        <span>Score {score}</span><span>Missed {missed}</span><span>{running ? `${left}s` : `Best ${best}`}</span>
      </div>
      <div className="mx-auto grid max-w-[240px] grid-cols-3 gap-2">
        {Array.from({ length: CELLS }, (_, i) => (
          <button key={i} onClick={() => hit(i)} aria-label={i === bug ? 'Bug — tap it' : 'Empty cell'}
            className={cx('flex aspect-square items-center justify-center rounded-lg border transition-colors', i === bug ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-black' : 'border-neutral-200 dark:border-neutral-800')}>
            {i === bug && <Bug className="h-6 w-6" />}
          </button>
        ))}
      </div>
      {!running && (
        <button onClick={start} className="mt-3 w-full rounded-lg bg-accent-600 py-1.5 text-[13px] font-medium text-on-accent hover:bg-accent-700">
          {left <= 0 ? `Score ${score} — play again` : 'Start (30 s)'}
        </button>
      )}
    </div>
  );
}

/** Ticker + an opt-in game button, for long waits. */
export function WaitCompanion({ className }: { className?: string }) {
  const [play, setPlay] = useState(false);
  return (
    <div className={cx('space-y-2', className)}>
      <div className="flex items-center gap-2 text-neutral-500">
        <TypingTicker />
        {!play && <button onClick={() => setPlay(true)} className="ml-auto inline-flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-0.5 text-[12px] hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"><Gamepad2 className="h-3.5 w-3.5" />Play while you wait</button>}
      </div>
      {play && <BugSquash onClose={() => setPlay(false)} />}
    </div>
  );
}
