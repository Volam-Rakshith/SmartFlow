// Idea-vs-steps planning and the built-in recipes: every recipe must build a valid flowchart that
// generates warning-free code and actually runs (JavaScript module executed with scripted input).
import { describe, expect, it } from 'vitest';
import { planFlow, isIdeaSentence } from '../src/engine/flowPlan';
import { RECIPES } from '../src/engine/recipes';
import { analyse, buildRequirements } from '../src/engine/requirements';
import { generateProject } from '../src/engine/codegen';
import { textToWorkflow } from '../src/engine/nlToFlow';
import { parseCondition, emitNeutral } from '../src/engine/expr';

const CASES: Record<string, { input: string[]; expect: string }> = {
  bmi: { input: ['70', '1.75'], expect: 'Category: Normal weight' },
  interest: { input: ['1000', '5', '2'], expect: 'Total amount: 1100' },
  temperature: { input: ['C', '100'], expect: '100 °C = 212 °F' },
  grade: { input: ['80', '90', '70'], expect: 'Grade: B' },
  guess: { input: Array.from({ length: 100 }, (_, i) => String(i + 1)), expect: 'Correct! You found it in' },
  factorial: { input: ['5'], expect: 'Factorial of 5 is 120' },
  fibonacci: { input: ['7'], expect: '8' },
  prime: { input: ['97'], expect: '97 is a prime number.' },
  leap: { input: ['1900'], expect: '1900 is not a leap year.' },
  'even-odd': { input: ['7'], expect: '7 is odd.' },
  table: { input: ['3'], expect: '3 x 10 = 30' },
  largest: { input: ['4', '9', '2'], expect: 'The largest number is 9' },
  area: { input: ['rectangle', '3', '4'], expect: 'Area of the rectangle: 12' },
  vote: { input: ['18'], expect: 'You are eligible to vote.' },
  'sum-n': { input: ['10'], expect: 'Sum of 1 to 10 is 55' },
  'add-two': { input: ['2', '3'], expect: 'Sum: 5' },
  calculator: { input: ['6', '/', '0'], expect: 'Cannot calculate' },
  hello: { input: ['Asha'], expect: 'Nice to meet you, Asha!' },
};

async function runJs(code: string, inputs: string[]) {
  const out: string[] = [];
  let k = 0;
  const fn = new Function('io', code.replace(/^export /gm, '') + '\nreturn runWorkflow(io);') as (io: unknown) => Promise<void>;
  await fn({ input: async () => inputs[k++] ?? '', print: (s: string) => out.push(String(s)) });
  return out.join('\n');
}

describe('recipes', () => {
  for (const r of RECIPES) {
    it(`${r.id}: valid flowchart, no warnings, runs`, async () => {
      const wf = textToWorkflow(r.steps);
      expect(wf.warnings).toEqual([]);
      const g = generateProject({ title: r.title, requirements: buildRequirements(analyse(r.title), { stack: 'javascript' }), workflow: wf.workflow });
      expect(g.warnings).toEqual([]);
      const c = CASES[r.id];
      expect(c, `test case for ${r.id}`).toBeTruthy();
      expect(await runJs(g.files['src/workflow.js'], c.input)).toContain(c.expect);
    });
  }
});

describe('planFlow', () => {
  const kind = (t: string) => { const p = planFlow(t); return p.kind === 'recipe' ? `recipe:${p.recipe.id}` : p.kind; };
  it('treats app ideas without a recipe as ideas (no TODO-only flowchart)', () => {
    for (const t of ['make a portfolio website', 'build a to-do list app', 'create a login page', 'build a weather app', 'Make a game']) expect(kind(t), t).toBe('idea');
  });
  it('uses recipes for classic program ideas', () => {
    expect(kind('Make a calculator')).toBe('recipe:calculator');
    expect(kind('make a bmi calculator')).toBe('recipe:bmi');
    expect(kind('Make a BMI calculator. Show the result.')).toBe('recipe:bmi');
    expect(kind('a program that checks if a number is even or odd')).toBe('recipe:even-odd');
    expect(kind('write a python program to find the factorial of a number')).toBe('recipe:factorial');
    expect(kind('check whether a year is leap year or not')).toBe('recipe:leap');
    expect(kind('number guessing game')).toBe('recipe:guess');
  });
  it('keeps the user\'s own steps and drops a leading idea sentence', () => {
    expect(kind('Ask the user for their age. If age is 18 or more, print adult, otherwise print minor.')).toBe('steps');
    const p = planFlow('Create a program. Read name. Print "Hello " + name.');
    expect(p.kind).toBe('steps');
    if (p.kind === 'steps') { expect(p.droppedIdea).toBe(true); expect(p.result.workflow.nodes.map((n) => n.kind)).toEqual(['start', 'input', 'output', 'end']); }
  });
  it('does not mistake steps for ideas', () => {
    for (const s of ['Make sure the value is positive', 'Read price and quantity', 'Set total = 0', 'Print "Done"']) expect(isIdeaSentence(s), s).toBe(false);
  });
});

describe('parser fixes', () => {
  it('"18 or more" means >= 18', () => {
    expect(emitNeutral(parseCondition('age is 18 or more').value!)).toBe('age >= 18');
    expect(emitNeutral(parseCondition('score is 40 or less').value!)).toBe('score <= 40');
  });
  it('does not split sentences inside quotes', () => {
    const wf = textToWorkflow('Print "Correct! You win." Then stop.').workflow;
    expect(wf.nodes.filter((n) => n.kind === 'output').map((n) => n.label)).toEqual(['Print "Correct! You win."']);
  });
});
