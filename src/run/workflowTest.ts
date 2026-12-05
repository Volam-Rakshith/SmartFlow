// Runs the project's workflow (flowchart logic) with scripted inputs, for quick test cases.
// Uses the same sandboxed console runner as full programs.
import { buildProgram } from '../engine/codegen/program';
import { emitJsModule } from '../engine/codegen/emit';
import type { Workflow } from '../engine/ir';
import { runJsProgram } from './console';

export interface WorkflowTestCase { id: string; name: string; inputs: string; expect: string }
export interface WorkflowTestResult { id: string; pass: boolean; output: string; error?: string }

export function runWorkflowTest(wf: Workflow, tc: WorkflowTestCase, timeoutMs: number): Promise<WorkflowTestResult> {
  const program = buildProgram(wf);
  const module = emitJsModule(program, 'workflow', { ts: false });
  const inputs = tc.inputs.split('\n');
  if (inputs.length && inputs[inputs.length - 1] === '') inputs.pop();
  const main = `import { runWorkflow } from './workflow.js';
const inputs = ${JSON.stringify(inputs)};
runWorkflow({
  input: async (prompt) => { if (!inputs.length) throw new Error('The workflow asked for more input than the test case provides' + (prompt ? ' (prompt: ' + prompt + ')' : '') + '.'); return inputs.shift(); },
  print: (text) => console.log(String(text)),
}).then(() => process.exit(0), (err) => { console.error(err instanceof Error ? err.message : String(err)); process.exit(1); });`;
  return new Promise((resolve) => {
    let out = '';
    let err = '';
    const h = runJsProgram({
      files: { 'workflow.js': module, 'main.js': main },
      entry: 'main.js',
      timeoutMs,
      onEvent: (e) => {
        if (e.type === 'stdout') out += e.text;
        if (e.type === 'stderr') err += e.text;
      },
    });
    h.done.then((code) => {
      const expected = tc.expect.split('\n').map((s) => s.trim()).filter(Boolean);
      const normalised = out.toLowerCase();
      const pass = code === 0 && expected.every((e) => normalised.includes(e.toLowerCase()));
      resolve({ id: tc.id, pass, output: out.trimEnd(), error: err.trim() || (code !== 0 ? `Exit code ${code}` : undefined) });
    });
  });
}
