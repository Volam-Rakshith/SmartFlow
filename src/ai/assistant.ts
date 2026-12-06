// Project assistant: combines the deterministic requirement analyser (always available, clearly
// labelled as built-in) with an optional local language model for conversational answers.
// The structured requirements that drive code generation always come from the analyser, so the
// generated project is predictable even when a small model makes mistakes.

import type { ChatCompletionMessageParam } from '@mlc-ai/web-llm';
import { analyse, listJoin } from '../engine/requirements';
import type { Analysis } from '../engine/requirements';
import { STACKS, STACK_LIST } from '../engine/stacks';
import { byIntegrationId } from '../engine/integrations';
import type { ChatCard, ChatMessage } from '../lib/types';
import { BRAND } from '../config/branding';
import { wantsSiteOrApp } from '../engine/site/suggest';
import { APP_GUIDE, helpReply, matchHelp } from './guide';
import type { HelpLink } from './guide';
import type { Workflow } from '../engine/ir';

/** The user's idea: everything they wrote except questions about how to use the app. */
export function userText(messages: ChatMessage[]): string {
  return messages.filter((m) => m.role === 'user' && !matchHelp(m.content)).map((m) => m.content).join('\n');
}

/** Context about the open project, so app-help answers can be specific. */
export interface GuideContext { workflow?: Workflow; projectName?: string }

/** Built-in answer when the latest message is a question about using the app. */
export function helpForLast(messages: ChatMessage[], ctx: GuideContext = {}): { content: string; links: HelpLink[] } | undefined {
  const last = [...messages].reverse().find((m) => m.role === 'user');
  const topic = last ? matchHelp(last.content) : undefined;
  return topic ? helpReply(topic, ctx) : undefined;
}

export function cardFromAnalysis(a: Analysis): ChatCard {
  const features = a.wantsAll || !a.mentionedFeatures.length ? a.suggestedFeatures : a.mentionedFeatures;
  return {
    type: 'requirements',
    title: a.title,
    stack: a.recommended.stack,
    reason: a.recommended.reason,
    features,
    entities: a.customEntities,
    integrations: a.integrations,
    sourceText: a.text,
  };
}

/** Deterministic reply used when no model is loaded (labelled "Built-in assistant" in the UI). */
export function rulesReply(messages: ChatMessage[], ctx: GuideContext = {}): { content: string; card?: ChatCard; analysis: Analysis; links?: HelpLink[] } {
  const text = userText(messages);
  const a = analyse(text);
  const help = helpForLast(messages, ctx);
  if (help) return { content: help.content, links: help.links, analysis: a };
  if (!text.trim()) return { content: 'Tell me what you would like to build, or ask me how to use any part of the app.', analysis: a };
  const lines: string[] = [];
  if (a.domain) lines.push(`This sounds like a **${a.domain.title}** application.`);
  else if (a.customEntities.length) lines.push(`I understood that the app should manage: ${a.customEntities.join(', ')}.`);
  if (a.unsupported) lines.push(`⚠ ${a.unsupported.tech} isn't supported for code generation. ${a.unsupported.note}`);
  if (a.questions.length) {
    lines.push('', 'A few questions so I can plan it properly:');
    a.questions.forEach((q, i) => lines.push(`${i + 1}. ${q}`));
    if (!a.preferred) lines.push(`${a.questions.length + 1}. Do you have a preferred technology? Otherwise I'll recommend one.`);
    return { content: lines.join('\n'), analysis: a };
  }
  lines.push('', `**Recommended technology:** ${STACKS[a.recommended.stack].name}. ${a.recommended.reason}`);
  const card = cardFromAnalysis(a);
  if (card.features.length) lines.push(`**Features:** ${card.features.join(', ')}.`);
  if (a.integrations.length) lines.push(`**Possible services:** ${a.integrations.map((id) => byIntegrationId(id)?.name ?? id).join(', ')} — see the Integration notes after generating (no keys are created for you).`);
  if (wantsSiteOrApp(text, a)) lines.push('', 'Because this is a website or app, the best next step is **Build it as a flowchart**: your pages become boxes and every button becomes an arrow to where it leads. Drag arrows to connect pages, tap a page to add a form, list or gallery — no code typing — and you get a real working site with a live preview.');
  else lines.push('', 'Review the plan below, or press **Make a flowchart** to turn the steps into an editable flowchart. Code is generated from the flowchart.');
  return { content: lines.join('\n'), card, analysis: a };
}

export function systemPrompt(a: Analysis, help?: { reference: string }): string {
  const stacks = STACK_LIST.map((s) => `${s.name}`).join(', ');
  const site = wantsSiteOrApp(a.text, a);
  const rules = [
    'STRICT RULE: never write code — no code blocks, no snippets, no HTML, CSS, JavaScript, Python or any other programming language, not even short examples.',
    'Never claim you created files, ran code or contacted services. Never invent API keys, prices or buttons that are not in the guide.',
  ];
  if (help) {
    return [
      `You are the friendly guide and tutor inside ${BRAND.name}. The user is asking how to use the app. Answer with short numbered steps using the exact button and page names from the guide below. Be encouraging and clear for beginners. Under 170 words.`,
      ...rules,
      '',
      APP_GUIDE,
      '',
      'Reference answer for this question (stay consistent with it; you may shorten or adapt it to what the user asked):',
      help.reference.slice(0, 1800),
    ].join('\n');
  }
  return [
    `You are the planning guide and app tutor inside ${BRAND.name}. ${BRAND.name} turns plans into flowcharts and then generates the code itself.`,
    'Your job: guide the user and help them plan. Explain ideas in plain words, break the work into clear steps, and suggest pages, buttons, data and checks.',
    'STRICT RULE: never write code — no code blocks, no snippets, no HTML, CSS, JavaScript, Python or any other programming language, not even short examples. If the user asks for code, say that you plan and make flowcharts, and that the code is generated from the flowchart or the site plan.',
    'When the process is clear, write it as a short numbered list of steps (one action per line: ask for…, calculate…, if…, otherwise…, show…), and tell the user to press “Make a flowchart” to turn the steps into an editable flowchart.',
    site ? 'This is a website or app: help them decide the pages, what goes on each page, every button and what it does, and the look. Tell them to press “Build it as a flowchart” to open the builder, where pages are boxes and buttons are arrows.' : '',
    `Supported technologies for the generated code: ${stacks}.`,
    'Be concise (under 140 words), friendly and practical. Ask at most two short questions at a time.',
    'Never claim you created files, ran code or contacted services. Never invent API keys or prices.',
    'If the user asks how to use the app, answer from the guide below with short steps and exact button names.',
    '',
    APP_GUIDE,
    '',
    'Facts from the built-in analyser (trust these for the technology recommendation):',
    `- Detected app type: ${a.appType}${a.domain ? `, domain: ${a.domain.title}` : ''}.`,
    `- Recommended technology: ${STACKS[a.recommended.stack].name} — ${a.recommended.reason}`,
    a.suggestedFeatures.length ? `- Typical features: ${listJoin(a.suggestedFeatures)}.` : '',
    a.unsupported ? `- The user mentioned ${a.unsupported.tech}, which is NOT supported. ${a.unsupported.note}` : '',
    a.questions.length ? `- Still unclear: ${a.questions.join(' ')}` : '- Enough information is available; a plan card is shown below your reply, so tell the user to review it.',
  ].filter(Boolean).join('\n');
}

const CODE_NOTE = `_(Code left out — I plan and make flowcharts; ${BRAND.name} generates the code from your flowchart or site plan.)_`;

/** Removes code from a model reply (fenced blocks, and long runs of code-looking lines). */
export function stripCode(text: string): string {
  let out = text.replace(/```[\s\S]*?(```|$)/g, `\n${CODE_NOTE}\n`);
  const lines = out.split('\n');
  const codey = (l: string) => /^\s*(<\/?[a-z][\w-]*[\s>]|def |class |import |from \S+ import|function |const |let |var |return |print\(|console\.|if \(|for \(|while \(|#include|public |\}|\{$|[\w.]+\s*=\s*[^=].*;\s*$)/.test(l);
  const kept: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    let j = i;
    while (j < lines.length && codey(lines[j])) j++;
    if (j - i >= 3) { kept.push(CODE_NOTE); i = j - 1; continue; }
    kept.push(lines[i]);
  }
  // Collapse repeated notes (blank lines between them included).
  out = kept.filter((l, k) => !(l.trim() === CODE_NOTE && kept.slice(0, k).reverse().find((x) => x.trim()) === CODE_NOTE)).join('\n');
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

export function toModelMessages(messages: ChatMessage[], a: Analysis, maxChars = 5000, ctx: GuideContext = {}): ChatCompletionMessageParam[] {
  const help = helpForLast(messages, ctx);
  const history: ChatCompletionMessageParam[] = [];
  let used = 0;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.error) continue;
    const content = m.content.slice(0, 1500);
    used += content.length;
    if (used > maxChars) break;
    history.unshift({ role: m.role, content });
  }
  return [{ role: 'system', content: systemPrompt(a, help ? { reference: help.content } : undefined) }, ...history];
}

/** Prompt asking the model to rewrite an idea as numbered steps the flowchart parser understands. */
export function stepsPrompt(idea: string): ChatCompletionMessageParam[] {
  return [
    {
      role: 'system',
      content: [
        'Rewrite the user\'s process as a short numbered list of simple steps for a flowchart.',
        'Rules: one action per line; start with "Start" and finish with "End".',
        'Use these phrasings: "Read <variable>" for input, "Display <text or variable>" for output,',
        '"Set <variable> to <expression>" for calculations, "If <condition>" followed by indented steps and "Otherwise" for branches,',
        '"While <condition>" with indented steps for loops, "Validate <condition>" for checks.',
        'Use simple variable names and comparisons like "age >= 18". Output ONLY the list, no explanation.',
      ].join(' '),
    },
    { role: 'user', content: 'Ask for two numbers and show the bigger one.' },
    { role: 'assistant', content: '1. Start\n2. Read a\n3. Read b\n4. If a > b\n   Display a\n5. Otherwise\n   Display b\n6. End' },
    { role: 'user', content: idea.slice(0, 2000) },
  ];
}

/** Cleans model output down to the step lines. */
export function extractSteps(text: string): string {
  const lines = text.replace(/```[a-z]*\n?/gi, '').split('\n').filter((l) => l.trim() && !/^(here|sure|this|the following)\b/i.test(l.trim()));
  return lines.join('\n').trim();
}
