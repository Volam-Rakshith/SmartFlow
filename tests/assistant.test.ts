import { describe, expect, it } from 'vitest';
import { stripCode, systemPrompt } from '../src/ai/assistant';
import { analyse } from '../src/engine/requirements';
import { titleFor } from '../src/lib/chats';
import type { ChatMessage } from '../src/lib/types';

describe('assistant guide role', () => {
  it('removes fenced code from model replies', () => {
    const out = stripCode('Here is the plan.\n```python\nprint("hi")\n```\nThen make a flowchart.');
    expect(out).not.toContain('print(');
    expect(out).toContain('Here is the plan.');
    expect(out).toContain('Then make a flowchart.');
    expect(out).toMatch(/Code left out/);
  });

  it('removes unfenced runs of code lines but keeps numbered steps', () => {
    const reply = '1. Ask for the price\n2. Ask for the quantity\n3. Show the total\n\nfunction total(a, b) {\n  const t = a * b;\n  return t;\n}';
    const out = stripCode(reply);
    expect(out).toContain('1. Ask for the price');
    expect(out).toContain('3. Show the total');
    expect(out).not.toContain('function total');
  });

  it('collapses repeated notes and handles unterminated fences', () => {
    const out = stripCode('A\n```js\nx()\n```\n```js\ny()\n```\nB\n```html\n<div>');
    expect(out.match(/Code left out/g)).toHaveLength(2);
    expect(out).not.toContain('<div>');
  });

  it('tells the model never to write code and to point to flowcharts / page planning', () => {
    const p = systemPrompt(analyse('a website for my bakery'));
    expect(p).toMatch(/never write code/i);
    expect(p).toMatch(/Make a flowchart/);
    expect(p).toMatch(/Plan pages/);
    expect(systemPrompt(analyse('a python script that renames files'))).not.toMatch(/Plan pages/);
  });

  it('titles chats from the first user message', () => {
    const m = (role: 'user' | 'assistant', content: string): ChatMessage => ({ id: content, role, content, at: 0 });
    expect(titleFor([])).toBe('New chat');
    expect(titleFor([m('assistant', 'hi'), m('user', 'A website   for my bakery')])).toBe('A website for my bakery');
    expect(titleFor([m('user', 'x'.repeat(100))]).length).toBeLessThanOrEqual(60);
  });
});

describe('chat steps → flowchart', () => {
  it('splits comma-separated actions into separate steps', async () => {
    const { planFlow } = await import('../src/engine/flowPlan');
    const p = planFlow('Ask for the price and quantity, calculate total = price * quantity, then show the total');
    expect(p.kind).toBe('steps');
    if (p.kind !== 'steps') return;
    const kinds = p.result.workflow.nodes.map((n) => n.kind);
    expect(kinds).toContain('process');
    expect(kinds.filter((k) => k === 'output').length).toBe(1);
  });
});
