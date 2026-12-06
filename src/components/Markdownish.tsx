import type { ReactNode } from 'react';

// Minimal, safe formatter for chat text: **bold**, `code`, ``` blocks, bullet/numbered lists.
// Builds React elements only (no innerHTML), so model output cannot inject markup.

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('**')) out.push(<strong key={`${keyBase}-${i++}`}>{tok.slice(2, -2)}</strong>);
    else out.push(<code key={`${keyBase}-${i++}`} className="rounded bg-neutral-100 px-1 font-mono text-[12px] dark:bg-neutral-800">{tok.slice(1, -1)}</code>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdownish({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const parts = text.split(/```[a-zA-Z]*\n?/);
  parts.forEach((part, pi) => {
    if (pi % 2 === 1) {
      blocks.push(<pre key={`c${pi}`} className="my-2 overflow-x-auto rounded-lg bg-neutral-100 p-2.5 font-mono text-[12px] leading-relaxed dark:bg-neutral-950">{part.replace(/\n$/, '')}</pre>);
      return;
    }
    const lines = part.split('\n');
    let list: { ordered: boolean; items: string[] } | null = null;
    const flush = (k: string) => {
      if (!list) return;
      const items = list.items.map((it, i) => <li key={i}>{inline(it, `${k}-${i}`)}</li>);
      blocks.push(list.ordered ? <ol key={k} className="my-1 list-decimal space-y-0.5 pl-5">{items}</ol> : <ul key={k} className="my-1 list-disc space-y-0.5 pl-5">{items}</ul>);
      list = null;
    };
    lines.forEach((line, li) => {
      const k = `${pi}-${li}`;
      const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
      const ul = /^\s*[-*•]\s+(.*)$/.exec(line);
      if (ol || ul) {
        const ordered = !!ol;
        if (list && list.ordered !== ordered) flush(`l${k}`);
        if (!list) list = { ordered, items: [] };
        list.items.push((ol ?? ul)![1]);
        return;
      }
      flush(`l${k}`);
      if (!line.trim()) { blocks.push(<div key={k} className="h-2" />); return; }
      blocks.push(<p key={k} className="leading-relaxed">{inline(line, k)}</p>);
    });
    flush(`l${pi}-end`);
  });
  return <div className="space-y-0.5 break-words">{blocks}</div>;
}
