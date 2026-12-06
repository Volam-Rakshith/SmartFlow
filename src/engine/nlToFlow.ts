// FlowForge: deterministic natural-language → workflow conversion.
// Handles sequences, if/otherwise, "if yes/if no" follow-ups, while/until loops, "repeat N times",
// "for each", validation with retry, numbered "go back to step N" jumps and indented blocks.
// It is rule-based (predictable); the AI assistant can optionally rewrite a description into
// numbered steps first, which this parser then converts.

import type { NodeKind, Workflow, WFEdge, WFNode } from './ir';
import { emitNeutral, parseCondition, parseStatement, parseValueExpr, toIdent } from './expr';
import { autoLayout } from './layout';

type Step =
  | { t: 'simple'; text: string; kind: NodeKind; num?: number }
  | { t: 'if'; cond: string; then: Step[]; else: Step[]; num?: number; decisionKind: NodeKind }
  | { t: 'while'; cond: string; body: Step[]; num?: number }
  | { t: 'until'; cond: string; body: Step[]; num?: number }
  | { t: 'times'; count: string; body: Step[]; num?: number; varName?: string; from?: string; to?: string }
  | { t: 'foreach'; item: string; list: string; body: Step[]; num?: number }
  | { t: 'validate'; cond: string; invalid: Step[]; retry: boolean; num?: number }
  | { t: 'jump'; toStep?: number; toInput?: boolean; num?: number };

interface Line { indent: number; text: string; num?: number }

export interface NLFlowResult { workflow: Workflow; warnings: string[]; steps: number }

const INPUT_RE = /^(?:read|input|enter|get\s+(?:the\s+)?(?:user'?s?\s+)?(?:input|value|number|name)|ask(?:\s+the\s+user)?|accept|take\s+input|prompt|scan|receive\s+input|collect)\b/i;
const OUTPUT_RE = /^(?:print|display|show|output|write(?!\s+(?:a|an|me|my|the\s+(?:code|program))\b)|say|alert|log|tell|announce|report|return\s+(?:the\s+)?(?:result|message))\b/i;
const END_RE = /^(?:end|stop|finish|exit|terminate|halt|quit|done)(?:\s+(?:the\s+)?(?:program|process|workflow|algorithm))?\.?$/i;
const START_RE = /^(?:start|begin)(?:\s+(?:the\s+)?(?:program|process|workflow|algorithm))?\.?$/i;
const DECISION_RE = /^(?:(?:check|test|see|determine|decide)\s+(?:if|whether)\b|is\b|are\b|does\b|do\b|has\b|have\b|can\b|did\b)/i;
const VALIDATE_RE = /^(?:validate|verify|ensure|confirm|make\s+sure)\b/i;
const CALL_RE = /^(?:call|invoke|use\s+(?:the\s+)?function)\b|\bfunction\b/i;
const SUBPROCESS_RE = /^(?:run|perform|execute|start)\s+(?:the\s+)?.+\s+(?:process|procedure|subprocess|routine|workflow)$|\bsub-?process\b/i;
const YES_FOLLOW = /^if\s+(?:yes|so|true|valid|it\s+is|they\s+are|correct|successful)\b[,:]?\s*/i;
const NO_FOLLOW = /^(?:if\s+(?:no|not|false|invalid|it\s+is\s+not|they\s+are\s+not|incorrect|unsuccessful)\b|otherwise\b|else\b)[,:]?\s*/i;
const RETRY_RE = /\b(?:ask\s+again|try\s+again|re-?enter|re-?prompt|go\s+back(?!\s+to\s+step)|retry|start\s+over)\b/i;
const JUMP_RE = /\b(?:go\s+(?:back\s+)?to|return\s+to|repeat\s+from|jump\s+to|continue\s+from)\s+step\s+(\d+)\b/i;

function classify(text: string): NodeKind {
  const t = text.trim();
  if (START_RE.test(t)) return 'start';
  if (END_RE.test(t)) return 'end';
  if (INPUT_RE.test(t)) return 'input';
  if (OUTPUT_RE.test(t)) return 'output';
  if (VALIDATE_RE.test(t)) return 'validation';
  if (/\?$/.test(t) || DECISION_RE.test(t)) return 'decision';
  if (SUBPROCESS_RE.test(t)) return 'subprocess';
  if (CALL_RE.test(t)) return 'function';
  return 'process';
}

function toLines(text: string): Line[] {
  const lines: Line[] = [];
  for (const rawLine of text.replace(/\r/g, '').split('\n')) {
    if (!rawLine.trim()) continue;
    const indentMatch = /^[\t ]*/.exec(rawLine)![0];
    const indent = indentMatch.replace(/\t/g, '    ').length;
    let body = rawLine.trim();
    let num: number | undefined;
    const numbered = /^(?:step\s*)?(\d+)\s*[.):-]\s*/i.exec(body);
    if (numbered) { num = Number(numbered[1]); body = body.slice(numbered[0].length); }
    else body = body.replace(/^[-*•]\s+/, '');
    // split into sentences
    const sentences = splitSentences(body);
    sentences.forEach((s, i) => {
      for (const piece of splitThen(s)) lines.push({ indent, text: piece, num: i === 0 ? num : undefined });
    });
  }
  return lines;
}

/** Splits a line into sentences at ". X" / "! X" / "? X" / ";" — never inside quoted text. */
function splitSentences(body: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quote: string | null = null;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    cur += ch;
    if (quote) { if (ch === quote || (quote === '“' && ch === '”')) quote = null; continue; }
    if (ch === '"' || ch === '“' || (ch === "'" && !/\w/.test(body[i - 1] ?? ''))) { quote = ch; continue; }
    if (ch === ';' || (/[.!?]/.test(ch) && /\s/.test(body[i + 1] ?? '') && /[A-Z"'“]/.test(body.slice(i + 1).trimStart()[0] ?? ''))) {
      out.push(ch === ';' ? cur.slice(0, -1) : cur);
      cur = '';
    }
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

/** Splits "A, then B" / "First A, next B, finally C" into separate steps (not inside if/while sentences). */
function splitThen(s: string): string[] {
  const stripped = s.replace(/^(?:first(?:ly)?|next|then|after\s+that|afterwards|finally|lastly|and\s+then)[,]?\s+/i, '');
  if (/^(?:if|while|until|repeat|for|as\s+long\s+as|otherwise|else|validate|verify|ensure|check)\b/i.test(stripped)) return [stripped];
  return stripped
    .split(/,?\s+(?:and\s+)?then\s+|,\s*(?:next|after\s+that|afterwards|finally|lastly)[,]?\s+|,\s+(?:and\s+)?(?=(?:print|display|show|set|read|ask|calculate|compute|store|save|update|subtract|multiply|divide|increment|decrement)\b)/i)
    .map((x) => x.trim().replace(/^(?:and\s+)/i, '').replace(/[.]+$/, ''))
    .filter(Boolean);
}

/** Splits an inline clause list "print adult and allow voting" into steps (conservative). */
function clauseSteps(text: string): Step[] {
  const parts = text
    .split(/,?\s+(?:and\s+)?then\s+|,\s+(?:and\s+)?(?=(?:print|display|show|set|add|increment|decrement|read|ask|call|go|return|stop|end|calculate|compute|store|save|send|update|subtract|multiply|divide|append)\b)|\s+and\s+(?=(?:print|display|show|set|add|increment|decrement|read|ask|call|go|return|stop|end|calculate|compute|store|save|send|update|subtract|multiply|divide|append)\b)/i)
    .map((p) => p.trim().replace(/[.]+$/, ''))
    .filter(Boolean);
  return parts.map((p) => sentenceToStep(p));
}

function sentenceToStep(textIn: string, num?: number): Step {
  const text = textIn.trim().replace(/[.]+$/, '');
  const jump = JUMP_RE.exec(text);
  if (jump) return { t: 'jump', toStep: Number(jump[1]), num };
  if (RETRY_RE.test(text) && (!INPUT_RE.test(text) || /^(?:and\s+)?(?:ask(?:\s+(?:the\s+user|them|for\s+it|for\s+input))?\s+again|re-?enter(?:\s+(?:it|the\s+value))?)$/i.test(text))) return { t: 'jump', toInput: true, num };
  return { t: 'simple', text, kind: classify(text), num };
}

const isEndMarker = (s: string) => /^(?:end\s*(?:if|while|loop|for|repeat|each)|endif|endwhile|endfor|next)\b\.?$/i.test(s.trim());

function parseBlock(lines: Line[], start: number, minIndent: number): { steps: Step[]; next: number } {
  const steps: Step[] = [];
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (line.indent < minIndent) break;
    const text = line.text.trim();
    if (isEndMarker(text)) { i++; break; }
    if (/^(?:else|otherwise)\s*:?$/i.test(text) || /^until\b/i.test(text)) break; // handled by caller
    let m: RegExpExecArray | null;
    const last = steps[steps.length - 1];

    // Follow-ups: "If yes, ..." / "If no, ..." / "Otherwise, ..."
    if (last && (last.t === 'if' || (last.t === 'simple' && last.kind === 'decision')) && (YES_FOLLOW.test(text) || NO_FOLLOW.test(text))) {
      const ifStep: Extract<Step, { t: 'if' }> = last.t === 'if' ? last : { t: 'if', cond: last.text, then: [], else: [], num: last.num, decisionKind: 'decision' };
      if (last.t !== 'if') steps[steps.length - 1] = ifStep;
      const yes = YES_FOLLOW.test(text);
      const rest = text.replace(yes ? YES_FOLLOW : NO_FOLLOW, '').trim();
      let body: Step[] = rest ? clauseSteps(rest) : [];
      i++;
      if (!rest || /:$/.test(text)) { const blk = parseBlock(lines, i, line.indent + 1); body = body.concat(blk.steps); i = blk.next; }
      (yes ? ifStep.then : ifStep.else).push(...body);
      continue;
    }

    // Validation: "Validate X[. If invalid, ...]"
    if (VALIDATE_RE.test(text) && !/^validate\s+.*\bif\b/i.test(text)) {
      steps.push({ t: 'validate', cond: text, invalid: [], retry: true, num: line.num });
      i++;
      // optional follow-up "If invalid/not, ..." handled specially
      if (i < lines.length && NO_FOLLOW.test(lines[i].text)) {
        const rest = lines[i].text.replace(NO_FOLLOW, '').trim();
        const v = steps[steps.length - 1] as Extract<Step, { t: 'validate' }>;
        const body = rest ? clauseSteps(rest) : [];
        v.retry = body.some((b) => b.t === 'jump' && b.toInput) || RETRY_RE.test(rest);
        v.invalid = body.filter((b) => !(b.t === 'jump' && b.toInput));
        i++;
      }
      continue;
    }

    // Inline if: "If X, A[, otherwise B]" or "If X then A else B"
    if ((m = /^if\s+(.+?)(?:\s*,\s*then\s+|\s+then\s*[,:]?\s*|\s*[,:]\s+)(.+?)(?:[,;]?\s+(?:otherwise|else)[,:]?\s+(.+))?$/i.exec(text))) {
      const elseFromNext = !m[3] && i + 1 < lines.length && /^(?:otherwise|else)\b[,:]?\s*\S/i.test(lines[i + 1].text) && lines[i + 1].indent === line.indent;
      const step: Step = { t: 'if', cond: m[1], then: clauseSteps(m[2]), else: m[3] ? clauseSteps(m[3]) : [], num: line.num, decisionKind: 'decision' };
      i++;
      if (elseFromNext) {
        step.else = clauseSteps(lines[i].text.replace(/^(?:otherwise|else)\b[,:]?\s*/i, ''));
        i++;
      }
      steps.push(step);
      continue;
    }
    // Block if: "If X:" / "If X then" followed by an indented block, optional else block
    if ((m = /^if\s+(.+?)(?:\s+then)?\s*:?$/i.exec(text))) {
      i++;
      const thenBlk = parseBlock(lines, i, line.indent + 1);
      i = thenBlk.next;
      let elseSteps: Step[] = [];
      if (i < lines.length && lines[i].indent === line.indent && /^(?:else|otherwise)\b/i.test(lines[i].text)) {
        const inlineElse = lines[i].text.replace(/^(?:else|otherwise)\b[,:]?\s*/i, '').trim();
        i++;
        if (inlineElse) elseSteps = clauseSteps(inlineElse);
        const elseBlk = parseBlock(lines, i, line.indent + 1);
        elseSteps = elseSteps.concat(elseBlk.steps);
        i = elseBlk.next;
        if (i < lines.length && isEndMarker(lines[i].text)) i++;
      }
      steps.push({ t: 'if', cond: m[1], then: thenBlk.steps, else: elseSteps, num: line.num, decisionKind: 'decision' });
      continue;
    }
    // Repeat N times
    if ((m = /^(?:repeat|do(?:\s+(?:the\s+following|this))?|loop)\s+(\d+|[a-z_]\w*)\s+times?\s*[,:]?\s*(.*)$/i.exec(text))) {
      i++;
      let body = m[2] ? clauseSteps(m[2]) : [];
      const blk = parseBlock(lines, i, line.indent + 1); body = body.concat(blk.steps); i = blk.next;
      steps.push({ t: 'times', count: m[1], body, num: line.num });
      continue;
    }
    // For i from A to B
    if ((m = /^for\s+([a-z_]\w*)\s+(?:from|=)\s+(\S+)\s+to\s+(\S+?)\s*[,:]?\s*(?:\s(.*))?$/i.exec(text))) {
      i++;
      let body = m[4] ? clauseSteps(m[4].replace(/^(?:do\s+)/i, '')) : [];
      const blk = parseBlock(lines, i, line.indent + 1); body = body.concat(blk.steps); i = blk.next;
      steps.push({ t: 'times', count: m[3], body, num: line.num, varName: m[1], from: m[2], to: m[3] });
      continue;
    }
    // For each item in list
    if ((m = /^for\s+(?:each|every)\s+([a-z_][\w ]*?)\s+in\s+([a-z_][\w ]*?)\s*(?:[,:]\s*(.*))?$/i.exec(text))) {
      i++;
      let body = m[3] ? clauseSteps(m[3]) : [];
      const blk = parseBlock(lines, i, line.indent + 1); body = body.concat(blk.steps); i = blk.next;
      steps.push({ t: 'foreach', item: m[1], list: m[2], body, num: line.num });
      continue;
    }
    // Repeat ... until X (inline)
    if ((m = /^repeat\s+(.+?)\s+until\s+(.+)$/i.exec(text))) {
      steps.push({ t: 'until', cond: m[2], body: clauseSteps(m[1]), num: line.num });
      i++;
      continue;
    }
    // Block do/repeat ... until X
    if (/^(?:repeat|do|loop)\s*:?$/i.test(text)) {
      i++;
      const blk = parseBlock(lines, i, line.indent + 1);
      i = blk.next;
      let cond = 'done';
      if (i < lines.length && /^until\b/i.test(lines[i].text)) { cond = lines[i].text.replace(/^until\s+/i, '').replace(/[.]$/, ''); i++; steps.push({ t: 'until', cond, body: blk.steps, num: line.num }); }
      else if (i < lines.length && /^while\b/i.test(lines[i].text)) { cond = lines[i].text.replace(/^while\s+/i, ''); i++; steps.push({ t: 'until', cond: `not (${cond})`, body: blk.steps, num: line.num }); }
      else steps.push({ t: 'while', cond: 'true', body: blk.steps, num: line.num });
      continue;
    }
    // While X: body  /  Repeat while X
    if ((m = /^(?:while|as\s+long\s+as|repeat\s+while|loop\s+while|keep\s+\w+ing\s+while)\s+(.+?)(?:\s*[,:]\s*(.*)|\s+do\s+(.*))?$/i.exec(text))) {
      i++;
      let body = m[2] ? clauseSteps(m[2]) : m[3] ? clauseSteps(m[3]) : [];
      const blk = parseBlock(lines, i, line.indent + 1); body = body.concat(blk.steps); i = blk.next;
      steps.push({ t: 'while', cond: m[1], body, num: line.num });
      continue;
    }
    steps.push(sentenceToStep(text, line.num));
    i++;
  }
  return { steps, next: i };
}

// ---------- graph construction ----------

interface Exit { from: string; label?: string }

class Builder {
  nodes: WFNode[] = [];
  edges: WFEdge[] = [];
  warnings: string[] = [];
  stepNodes = new Map<number, string>();
  pendingJumps: Array<{ from: Exit; toStep: number }> = [];
  inputs: string[] = [];
  counter = 0;
  loopVars = 0;

  node(kind: NodeKind, label: string, code?: string): string {
    const id = `n${++this.counter}`;
    this.nodes.push({ id, kind, label: label.slice(0, 200), code, x: 0, y: 0 });
    return id;
  }
  link(exits: Exit[], target: string) {
    for (const ex of exits) this.edges.push({ id: `e${this.edges.length + 1}_${ex.from}_${target}`, source: ex.from, target, label: ex.label });
  }
  /** Builds a sequence. `entry` exits are linked to the first node. Returns open exits. */
  seq(steps: Step[], entry: Exit[]): Exit[] {
    let exits = entry;
    for (const s of steps) exits = this.step(s, exits);
    return exits;
  }
  private register(num: number | undefined, id: string) {
    if (num !== undefined && !this.stepNodes.has(num)) this.stepNodes.set(num, id);
  }
  step(s: Step, entry: Exit[]): Exit[] {
    switch (s.t) {
      case 'simple': {
        if (s.kind === 'start') { const id = this.node('start', 'Start'); this.link(entry, id); this.register(s.num, id); return [{ from: id }]; }
        if (s.kind === 'end') { const id = this.node('end', 'End'); this.link(entry, id); this.register(s.num, id); return []; }
        if (s.kind === 'decision') {
          return this.step({ t: 'if', cond: s.text, then: [], else: [], num: s.num, decisionKind: 'decision' }, entry);
        }
        if (s.kind === 'validation') return this.step({ t: 'validate', cond: s.text, invalid: [], retry: true, num: s.num }, entry);
        let code: string | undefined;
        if (s.kind === 'process') {
          const st = parseStatement(s.text);
          if (st?.kind === 'assign') code = `${st.target} = ${emitNeutral(st.expr)}`;
          else if (!st) this.warnings.push(`"${s.text}" was added as a process step but is not a recognised calculation; it will appear as a TODO in generated code.`);
        }
        const id = this.node(s.kind, capitalise(s.text), code);
        if (s.kind === 'input') this.inputs.push(id);
        this.link(entry, id);
        this.register(s.num, id);
        return [{ from: id }];
      }
      case 'if': {
        const cond = parseCondition(s.cond);
        const label = questionLabel(s.cond);
        const id = this.node(s.decisionKind, label, cond.value && cond.confident ? emitNeutral(cond.value) : undefined);
        if (!cond.confident) this.warnings.push(`Condition "${s.cond}" could not be converted to an expression; set it in the node's Condition field.`);
        this.link(entry, id);
        this.register(s.num, id);
        const yes = s.then.length ? this.seq(s.then, [{ from: id, label: 'yes' }]) : [{ from: id, label: 'yes' }];
        const no = s.else.length ? this.seq(s.else, [{ from: id, label: 'no' }]) : [{ from: id, label: 'no' }];
        return [...yes, ...no];
      }
      case 'validate': {
        const condText = s.cond.replace(/^(?:validate|verify|ensure|confirm|make\s+sure)\s+(?:that\s+)?/i, '');
        const cond = parseCondition(condText);
        const id = this.node('validation', capitalise(s.cond), cond.value && cond.confident ? emitNeutral(cond.value) : undefined);
        if (!cond.confident) this.warnings.push(`Validation rule "${s.cond}" could not be converted to an expression; set it in the node's Condition field.`);
        this.link(entry, id);
        this.register(s.num, id);
        const retryTarget = this.inputs[this.inputs.length - 1];
        let invalidExits: Exit[] = [{ from: id, label: 'no' }];
        if (s.invalid.length) invalidExits = this.seq(s.invalid, invalidExits);
        else { const msg = this.node('output', 'Print "Invalid input, please try again"'); this.link(invalidExits, msg); invalidExits = [{ from: msg }]; }
        if (s.retry && retryTarget) { this.link(invalidExits, retryTarget); return [{ from: id, label: 'yes' }]; }
        if (s.retry && !retryTarget) this.warnings.push('A validation step asks to retry, but there is no earlier input step to return to.');
        const endId = this.node('end', 'End');
        this.link(invalidExits, endId);
        return [{ from: id, label: 'yes' }];
      }
      case 'while': {
        const cond = parseCondition(s.cond);
        const id = this.node('loop', `While ${s.cond.replace(/[?.]$/, '')}`, cond.value && cond.confident ? emitNeutral(cond.value) : undefined);
        if (!cond.confident) this.warnings.push(`Loop condition "${s.cond}" could not be converted to an expression.`);
        this.link(entry, id);
        this.register(s.num, id);
        if (!s.body.length) this.warnings.push(`The loop "While ${s.cond}" has no steps inside it.`);
        const bodyExits = this.seq(s.body, [{ from: id, label: 'yes' }]);
        this.link(bodyExits, id);
        return [{ from: id, label: 'no' }];
      }
      case 'until': {
        const firstIdx = this.nodes.length;
        const bodyExits = this.seq(s.body, entry);
        const first = this.nodes[firstIdx]?.id;
        if (s.body.length) this.register(s.num, first);
        const cond = parseCondition(s.cond);
        const id = this.node('condition', `Until ${s.cond.replace(/[?.]$/, '')}?`, cond.value && cond.confident ? emitNeutral(cond.value) : undefined);
        if (!cond.confident) this.warnings.push(`Loop condition "${s.cond}" could not be converted to an expression.`);
        this.link(s.body.length ? bodyExits : entry, id);
        if (first) this.edges.push({ id: `e${this.edges.length + 1}_${id}_${first}`, source: id, target: first, label: 'no' });
        else this.warnings.push('A "repeat … until" loop has no steps inside it.');
        return [{ from: id, label: 'yes' }];
      }
      case 'times': {
        const v = s.varName ? toIdent(s.varName) : this.loopVars++ === 0 ? 'i' : `i${this.loopVars}`;
        const countExpr = parseValueExpr(s.count);
        const countText = countExpr ? emitNeutral(countExpr) : s.count;
        const init = this.node('process', `Set ${v} = ${s.from ?? (s.varName ? '1' : '0')}`, `${v} = ${s.from ?? (s.varName ? '1' : '0')}`);
        this.link(entry, init);
        this.register(s.num, init);
        const cmp = s.varName ? `${v} <= ${countText}` : `${v} < ${countText}`;
        const loop = this.node('loop', s.varName ? `For ${v} from ${s.from} to ${s.to}` : `Repeat ${s.count} times`, cmp);
        this.link([{ from: init }], loop);
        const bodyExits = this.seq(s.body, [{ from: loop, label: 'yes' }]);
        const inc = this.node('process', `Increment ${v}`, `${v} = ${v} + 1`);
        this.link(bodyExits, inc);
        this.link([{ from: inc }], loop);
        return [{ from: loop, label: 'no' }];
      }
      case 'foreach': {
        const item = toIdent(s.item);
        const list = toIdent(s.list);
        const idx = this.loopVars++ === 0 ? 'index' : `index${this.loopVars}`;
        const init = this.node('process', `Set ${idx} = 0`, `${idx} = 0`);
        this.link(entry, init);
        this.register(s.num, init);
        const loop = this.node('loop', `For each ${s.item} in ${s.list}`, `${idx} < ${list}.length`);
        this.link([{ from: init }], loop);
        const pick = this.node('process', `Set ${item} = ${list}[${idx}]`, `${item} = ${list}[${idx}]`);
        this.link([{ from: loop, label: 'yes' }], pick);
        const bodyExits = this.seq(s.body, [{ from: pick }]);
        const inc = this.node('process', `Increment ${idx}`, `${idx} = ${idx} + 1`);
        this.link(bodyExits, inc);
        this.link([{ from: inc }], loop);
        return [{ from: loop, label: 'no' }];
      }
      case 'jump': {
        if (s.toInput) {
          const target = this.inputs[this.inputs.length - 1];
          if (target) { this.link(entry, target); return []; }
          this.warnings.push('"Ask again" was used, but there is no earlier input step; ignored.');
          return entry;
        }
        for (const ex of entry) this.pendingJumps.push({ from: ex, toStep: s.toStep! });
        return [];
      }
    }
  }
}

function capitalise(s: string) {
  const t = s.trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function questionLabel(cond: string) {
  let t = cond.trim().replace(/^(?:check|test|see|determine|decide)\s+(?:if|whether)\s+/i, '').replace(/[?.]+$/, '');
  t = capitalise(t);
  return t.endsWith('?') ? t : t + '?';
}

/** Converts a plain-language description into a workflow (with auto layout). */
export function textToWorkflow(text: string): NLFlowResult {
  const lines = toLines(text);
  const { steps } = parseBlock(lines, 0, 0);
  const b = new Builder();
  const hasStart = steps[0]?.t === 'simple' && steps[0].kind === 'start';
  let exits: Exit[] = [];
  if (!hasStart) exits = [{ from: b.node('start', 'Start') }];
  exits = b.seq(steps, exits);
  if (exits.length || !b.nodes.some((n) => n.kind === 'end')) {
    const endId = b.node('end', 'End');
    b.link(exits, endId);
  }
  for (const j of b.pendingJumps) {
    const target = b.stepNodes.get(j.toStep);
    if (target) b.link([j.from], target);
    else {
      b.warnings.push(`"Go to step ${j.toStep}" refers to a step that does not exist; connected to End instead.`);
      const endNode = b.nodes.find((n) => n.kind === 'end')!;
      b.link([j.from], endNode.id);
    }
  }
  if (!steps.length) b.warnings.push('No steps were found in the description.');
  const wf = autoLayout({ version: 1, nodes: b.nodes, edges: b.edges });
  return { workflow: wf, warnings: b.warnings, steps: steps.length };
}
