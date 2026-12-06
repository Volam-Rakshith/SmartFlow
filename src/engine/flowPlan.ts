// Decides how a free-text description becomes a flowchart:
//  • step-by-step logic   → parsed by FlowForge as written
//  • a short app idea     → a built-in recipe when one fits ("make a calculator")
//  • any other idea       → no flowchart (instead of a single "TODO" box holding the idea sentence)
import type { Workflow } from './ir';
import { parseCall, parseStatement } from './expr';
import { textToWorkflow } from './nlToFlow';
import type { NLFlowResult } from './nlToFlow';
import { matchRecipe } from './recipes';
import type { Recipe } from './recipes';

export type FlowPlan =
  | { kind: 'steps'; result: NLFlowResult; droppedIdea: boolean }
  | { kind: 'recipe'; recipe: Recipe; result: NLFlowResult }
  | { kind: 'idea' };

const APP_NOUN = /\b(?:program|programme|app|application|web\s*app|website|web\s*site|webpage|web\s+page|site|page|script|tool|game|calculator|converter|checker|generator|tracker|system|software|portal|dashboard|bot|platform|project|clone|ui|interface)s?\b/i;
const IDEA_START = /^(?:(?:please|pls|can\s+you|could\s+you|help\s+me)\s+)*(?:make|create|build|develop|design|write|code|generate|implement|program|give\s+me|i\s+(?:want|need|would\s+like)(?:\s+to\s+(?:make|create|build|develop|write))?|i'd\s+like(?:\s+to\s+(?:make|create|build))?|let'?s\s+(?:make|build|create))\b(?!\s+sure\b)/i;
const IDEA_DESCRIBE = /^(?:(?:a|an|my|the)\s+)?(?:simple\s+|basic\s+|small\s+|beginner\s+)?(?:[\w-]+\s+){0,4}(?:program|app|application|website|site|script|tool|game|calculator|converter|checker|generator|tracker|system)\b/i;
const CONTEXT_SENTENCE = /^(?:it|this|the\s+(?:app|program|website|site|page|tool|game))\s+(?:should|must|will|can|needs?\s+to|has\s+to|would)\b/i;

/** True for sentences that describe *what to build* rather than a step of logic. */
export function isIdeaSentence(sentence: string): boolean {
  const s = sentence.trim().replace(/[.!?]+$/, '');
  if (!s) return false;
  if (CONTEXT_SENTENCE.test(s)) return true;
  if (IDEA_START.test(s) && (APP_NOUN.test(s) || s.split(/\s+/).length <= 6)) return true;
  return IDEA_DESCRIBE.test(s) && APP_NOUN.test(s) && !/^(?:read|ask|print|display|show|set|if|while|for|repeat)\b/i.test(s);
}

/** Splits text into sentences while keeping line structure (one entry per sentence, with its line). */
function sentencesOf(text: string): string[] {
  return text.replace(/\r/g, '').split('\n').flatMap((l) => l.trim().split(/(?<=[.!?])\s+/)).map((s) => s.trim()).filter(Boolean);
}

/** True when a description is only an idea (no executable step anywhere). */
export function isIdeaOnly(text: string): boolean {
  const s = sentencesOf(text);
  return s.length > 0 && s.every(isIdeaSentence);
}

/** Removes leading idea sentences ("Make a calculator. It should …") so only real steps are parsed. */
export function stripIdeaSentences(text: string): { text: string; dropped: boolean } {
  const lines = text.replace(/\r/g, '').split('\n');
  let dropped = false;
  const out: string[] = [];
  for (const line of lines) {
    const indent = /^[\t ]*/.exec(line)![0];
    const body = line.trim();
    if (!body) { out.push(line); continue; }
    const kept = body.split(/(?<=[.!?])\s+/).filter((sent) => {
      // strip numbering like "1." before testing
      const plain = sent.replace(/^(?:step\s*)?\d+\s*[.):-]\s*/i, '');
      if (isIdeaSentence(plain)) { dropped = true; return false; }
      return true;
    });
    if (kept.length) out.push(indent + kept.join(' '));
  }
  return { text: out.join('\n').trim(), dropped };
}

/** Number of nodes that produce real code (not TODO comments). */
export function logicNodeCount(wf: Workflow): number {
  let n = 0;
  for (const node of wf.nodes) {
    switch (node.kind) {
      case 'input': case 'output': case 'decision': case 'condition': case 'loop': case 'validation':
        n++; break;
      case 'process': {
        const lines = (node.code || node.label).split('\n').map((l) => l.trim()).filter(Boolean);
        if (lines.length && lines.every((l) => parseStatement(l))) n++;
        break;
      }
      case 'function': case 'subprocess':
        if (parseCall(node.code || node.label)) n++;
        break;
      default: break;
    }
  }
  return n;
}

/** Plans the flowchart for a description. Never returns a flowchart made only of TODO boxes. */
export function planFlow(text: string): FlowPlan {
  const { text: rest, dropped } = stripIdeaSentences(text);
  const parsed = rest ? textToWorkflow(rest) : null;
  if (parsed && logicNodeCount(parsed.workflow) > 0) {
    // A short idea plus a stray step ("Make a BMI calculator. Show the result.") still prefers the recipe.
    // So does a one-line idea that the parser only half understood ("check whether a year is a leap year").
    const recipe = matchRecipe(text);
    const weak = parsed.warnings.length > 0 || !parsed.workflow.nodes.some((n) => n.kind === 'input');
    if (recipe && ((dropped && parsed.steps <= 2) || (parsed.steps <= 1 && weak))) return fromRecipe(recipe);
    return { kind: 'steps', result: parsed, droppedIdea: dropped };
  }
  const recipe = matchRecipe(text);
  if (recipe) return fromRecipe(recipe);
  return { kind: 'idea' };
}

function fromRecipe(recipe: Recipe): FlowPlan {
  return { kind: 'recipe', recipe, result: textToWorkflow(recipe.steps) };
}
