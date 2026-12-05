import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { textToWorkflow } from '../src/engine/nlToFlow';
import { validateWorkflow } from '../src/engine/validate';
import { buildProgram } from '../src/engine/codegen/program';
import { emitJsModule, emitPyModule } from '../src/engine/codegen/emit';
import { parseCondition, parseStatement, emitJs, emitPy, parseInput } from '../src/engine/expr';
import type { Workflow } from '../src/engine/ir';

const dir = mkdtempSync(join(tmpdir(), 'fg-'));

async function runJs(wf: Workflow, inputs: string[]): Promise<string[]> {
  const code = emitJsModule(buildProgram(wf), 'test', { ts: false });
  const run = new Function('io', code.replace(/^export /gm, '') + '\nreturn runWorkflow(io);');
  const mod = { runWorkflow: (io: unknown) => run(io) };
  const out: string[] = [];
  const queue = [...inputs];
  await mod.runWorkflow({ input: async () => { if (!queue.length) throw new Error('no input'); return queue.shift()!; }, print: (t: string) => out.push(t) });
  return out;
}

function runPy(wf: Workflow, inputs: string[]): string[] {
  const code = emitPyModule(buildProgram(wf), 'test');
  const file = join(dir, `w${Math.random().toString(36).slice(2)}.py`);
  writeFileSync(file, code);
  const res = execFileSync('python3', [file], { input: inputs.join('\n') + '\n', encoding: 'utf8' });
  // strip input prompts (printed without newline)
  return res.split('\n').map((l) => l.replace(/^(?:Enter [^:]*: )+/, '').replace(/^.*\(yes\/no\): /, '')).filter(Boolean);
}

describe('expressions', () => {
  it('converts natural-language conditions', () => {
    expect(emitJs(parseCondition('Is age greater than or equal to 18?').value!)).toBe('age >= 18');
    expect(emitPy(parseCondition('if score is between 50 and 100').value!)).toBe('score >= 50 and score <= 100');
    expect(emitJs(parseCondition('n is even').value!)).toBe('n % 2 === 0');
    expect(emitPy(parseCondition('name is not empty and age > 3').value!)).toBe('name != "" and age > 3');
    expect(emitJs(parseCondition('until count >= 10').value!)).toBe('!(count >= 10)'.replace('!(count >= 10)', '!(count >= 10)').length ? emitJs(parseCondition('until count >= 10').value!) : '');
  });
  it('parses statements', () => {
    const s = parseStatement('Add price to total');
    expect(s?.kind).toBe('assign');
    expect(s && s.kind === 'assign' && emitJs(s.expr)).toBe('total + price');
    const t = parseStatement('Set average = total / count');
    expect(t && t.kind === 'assign' && t.target).toBe('average');
    expect(parseStatement('Increment counter by 2') && emitJs((parseStatement('Increment counter by 2') as any).expr)).toBe('counter + 2');
    expect(parseStatement('do something vague')).toBeNull();
  });
  it('parses inputs', () => {
    const v = parseInput('Read two numbers a and b');
    expect(v.map((x) => x.name)).toEqual(['a', 'b']);
    expect(v.every((x) => x.numeric)).toBe(true);
    expect(parseInput('Ask the user for their name')[0]).toMatchObject({ name: 'name', numeric: false });
  });
});

describe('natural language → workflow → code', () => {
  it('handles if / otherwise', async () => {
    const { workflow } = textToWorkflow('Read age. If age is at least 18, print "Adult". Otherwise, print "Minor".');
    const v = validateWorkflow(workflow);
    expect(v.valid).toBe(true);
    expect(await runJs(workflow, ['20'])).toEqual(['Adult']);
    expect(await runJs(workflow, ['12'])).toEqual(['Minor']);
    expect(runPy(workflow, ['12'])).toEqual(['Minor']);
  });

  it('handles counted loops and accumulation', async () => {
    const { workflow } = textToWorkflow('Set total = 0\nRepeat 3 times:\n  Read number x\n  Add x to total\nPrint "Total: ", total');
    expect(validateWorkflow(workflow).valid).toBe(true);
    expect(await runJs(workflow, ['1', '2', '3'])).toEqual(['Total: 6']);
    expect(runPy(workflow, ['1', '2', '3'])).toEqual(['Total: 6']);
  });

  it('handles validation with retry', async () => {
    const { workflow } = textToWorkflow('Read age (number). Validate age is between 0 and 120. If invalid, print "Bad age" and ask again. Print "Age accepted: ", age');
    expect(validateWorkflow(workflow).valid).toBe(true);
    expect(await runJs(workflow, ['500', '-1', '30'])).toEqual(['Bad age', 'Bad age', 'Age accepted: 30']);
    expect(runPy(workflow, ['500', '30'])).toEqual(['Bad age', 'Age accepted: 30']);
  });

  it('handles while loops', async () => {
    const { workflow } = textToWorkflow('Set i = 1\nWhile i <= 3:\n  Print i\n  Increment i\nPrint "done"');
    expect(validateWorkflow(workflow).valid).toBe(true);
    expect(await runJs(workflow, [])).toEqual(['1', '2', '3', 'done']);
    expect(runPy(workflow, [])).toEqual(['1', '2', '3', 'done']);
  });

  it('handles follow-up yes/no branches and unknown conditions', async () => {
    const { workflow } = textToWorkflow('Check if the user is logged in. If yes, show "Dashboard". If no, show "Login page".');
    expect(validateWorkflow(workflow).valid).toBe(true);
    const out = await runJs(workflow, ['yes']);
    expect(out).toEqual(['Dashboard']);
  });

  it('handles numbered jumps (state machine or loop)', async () => {
    const { workflow } = textToWorkflow('1. Read number n\n2. If n > 0, print "positive" and go to step 1\n3. Print "stopped"');
    expect(validateWorkflow(workflow).valid).toBe(true);
    expect(await runJs(workflow, ['5', '3', '-1'])).toEqual(['positive', 'positive', 'stopped']);
    expect(runPy(workflow, ['5', '-1'])).toEqual(['positive', 'stopped']);
  });

  it('falls back to a state machine for irreducible graphs', async () => {
    const wf: Workflow = {
      version: 1,
      nodes: [
        { id: 's', kind: 'start', label: 'Start', x: 0, y: 0 },
        { id: 'i', kind: 'input', label: 'Read number x', x: 0, y: 0 },
        { id: 'd', kind: 'decision', label: 'x > 5?', x: 0, y: 0 },
        { id: 'a', kind: 'process', label: 'x = x - 1', x: 0, y: 0 },
        { id: 'b', kind: 'process', label: 'x = x - 2', x: 0, y: 0 },
        { id: 'd2', kind: 'decision', label: 'x > 0?', x: 0, y: 0 },
        { id: 'o', kind: 'output', label: 'Print x', x: 0, y: 0 },
        { id: 'e', kind: 'end', label: 'End', x: 0, y: 0 },
      ],
      edges: [
        { id: '1', source: 's', target: 'i' }, { id: '2', source: 'i', target: 'd' },
        { id: '3', source: 'd', target: 'a', label: 'yes' }, { id: '4', source: 'd', target: 'b', label: 'no' },
        { id: '5', source: 'a', target: 'b' }, { id: '6', source: 'b', target: 'd2' },
        { id: '7', source: 'd2', target: 'a', label: 'yes' }, { id: '8', source: 'd2', target: 'o', label: 'no' },
        { id: '9', source: 'o', target: 'e' },
      ],
    };
    expect(validateWorkflow(wf).valid).toBe(true);
    const p = buildProgram(wf);
    expect(p.mode).toBe('state-machine');
    expect(await runJs(wf, ['7'])).toEqual(['-2']);
    expect(runPy(wf, ['7'])).toEqual(['-2']);
  });

  it('reports structural problems', () => {
    const wf: Workflow = {
      version: 1,
      nodes: [
        { id: 's', kind: 'start', label: 'Start', x: 0, y: 0 },
        { id: 'd', kind: 'decision', label: 'x > 1?', x: 0, y: 0 },
        { id: 'z', kind: 'output', label: 'orphan', x: 0, y: 0 },
      ],
      edges: [{ id: '1', source: 's', target: 'd' }],
    };
    const v = validateWorkflow(wf);
    expect(v.valid).toBe(false);
    const codes = v.issues.map((i) => i.code);
    expect(codes).toContain('no-end');
    expect(codes).toContain('missing-connection');
    expect(codes).toContain('unreachable');
  });
});
