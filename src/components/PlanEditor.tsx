import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Rocket, Sparkles } from 'lucide-react';
import { analyse, buildRequirements } from '../engine/requirements';
import { STACKS, STACK_LIST } from '../engine/stacks';
import type { StackId } from '../engine/stacks';
import { byIntegrationId } from '../engine/integrations';
import { textToWorkflow } from '../engine/nlToFlow';
import { useApp } from '../store/app';
import { generateForCurrent } from '../lib/actions';
import { navigate } from '../lib/router';
import { isModelReady, chatComplete } from '../ai/engine';
import { stepsPrompt, extractSteps } from '../ai/assistant';
import { hasMeaningfulWorkflow } from '../engine/codegen';
import { Badge, Button, Callout, Field, Input, Select, Toggle } from './ui';
import { cx, errorMessage } from '../lib/utils';

/** Editable project plan derived from a description: name, technology, features, flowchart option. */
export function PlanEditor({ sourceText, initialTitle, initialStack, initialFeatures, compact }: { sourceText: string; initialTitle?: string; initialStack?: StackId; initialFeatures?: string[]; compact?: boolean }) {
  const analysis = useMemo(() => analyse(sourceText), [sourceText]);
  const [title, setTitle] = useState(initialTitle ?? analysis.title);
  const [stack, setStack] = useState<StackId>(initialStack ?? analysis.recommended.stack);
  const defaultFeatures = initialFeatures ?? (analysis.wantsAll || !analysis.mentionedFeatures.length ? analysis.suggestedFeatures : analysis.mentionedFeatures);
  const [features, setFeatures] = useState<string[]>(defaultFeatures);
  const [withFlow, setWithFlow] = useState(analysis.appType === 'script' || !analysis.domain);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const createProject = useApp((s) => s.createProject);
  const updateProject = useApp((s) => s.updateProject);
  const toast = useApp((s) => s.toast);
  const recommended = analysis.recommended.stack;
  const allFeatures = analysis.suggestedFeatures;
  const req = useMemo(() => buildRequirements(analysis, { features, stack, title, summary: sourceText.slice(0, 500) }), [analysis, features, stack, title, sourceText]);

  const create = async () => {
    setError(null);
    try {
      setBusy('Creating project…');
      await createProject({ name: title, description: sourceText.slice(0, 500), stack, requirements: req });
      let flowNote = '';
      if (withFlow) {
        let text = sourceText;
        if (isModelReady()) {
          setBusy('Asking the AI model to outline the process…');
          try {
            const steps = extractSteps(await chatComplete(stepsPrompt(sourceText), { temperature: 0.2, maxTokens: 400 }));
            if (steps.split('\n').length >= 3) text = steps;
          } catch { /* fall back to the rule-based parser on the original text */ }
        }
        setBusy('Building flowchart…');
        const flow = textToWorkflow(text);
        if (hasMeaningfulWorkflow(flow.workflow)) {
          updateProject({ workflow: flow.workflow });
          if (flow.warnings.length) flowNote = ' Some steps in the flowchart need your review.';
        }
      }
      setBusy('Generating code…');
      const res = generateForCurrent();
      if (res.ok) {
        toast({ kind: 'success', text: `Project created with ${Object.keys(res.result.files).length} files.${flowNote}` });
        navigate('/code');
      } else if (res.kind === 'invalid') {
        toast({ kind: 'warning', text: 'Project created. The flowchart needs a few fixes before code can be generated.' }, 7000);
        navigate('/flow');
      } else {
        setError(res.message);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const toggleFeature = (f: string) => setFeatures((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));
  const stackInfo = STACKS[stack];
  const mismatch = stackInfo.kind === 'cli' && analysis.appType !== 'script' ? 'This technology produces a command-line program, not a website.' : stackInfo.kind === 'python-web' ? 'Flask/Django apps need a Python server to run; they cannot be hosted on GitHub Pages. The in-app preview can only run the workflow logic.' : null;

  return (
    <div className={cx('space-y-4', compact && 'text-[13px]')}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Project name">{(id) => <Input id={id} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />}</Field>
        <Field label="Technology" hint={stack === recommended ? 'Recommended for this project' : `Recommended: ${STACKS[recommended].name}`}>
          {(id) => (
            <Select id={id} value={stack} onChange={(e) => setStack(e.target.value as StackId)}>
              {STACK_LIST.map((s) => <option key={s.id} value={s.id}>{s.name}{s.id === recommended ? ' (recommended)' : ''}</option>)}
            </Select>
          )}
        </Field>
      </div>
      <p className="text-[13px] text-zinc-600 dark:text-zinc-400"><Sparkles className="mr-1 inline h-3.5 w-3.5" />{stack === recommended ? analysis.recommended.reason : req.stackReason}</p>
      {analysis.unsupported && <Callout tone="warning" title={`${analysis.unsupported.tech} is not supported`}>{analysis.unsupported.note}</Callout>}
      {mismatch && <Callout tone="info">{mismatch}</Callout>}

      {allFeatures.length > 0 && (
        <div>
          <div className="mb-1.5 text-[13px] font-medium">Features</div>
          <div className="flex flex-wrap gap-2">
            {allFeatures.map((f) => (
              <button key={f} onClick={() => toggleFeature(f)} aria-pressed={features.includes(f)} className={cx('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px]', features.includes(f) ? 'border-accent-500 bg-accent-50 text-accent-700 dark:bg-accent-700/20 dark:text-accent-300' : 'border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400')}>
                {features.includes(f) && <Check className="h-3.5 w-3.5" />}{f}
              </button>
            ))}
          </div>
        </div>
      )}
      {req.entities.length > 0 && (
        <div>
          <div className="mb-1.5 text-[13px] font-medium">Data the app will manage</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {req.entities.map((e) => (
              <div key={e.name} className="rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800">
                <div className="text-[13px] font-semibold">{e.plural}</div>
                <div className="text-[12px] text-zinc-500">{e.fields.map((f) => f.label + (f.type !== 'text' ? ` (${f.type})` : '')).join(', ')}</div>
              </div>
            ))}
          </div>
        </div>
      )}
      {req.integrations.length > 0 && (
        <div className="text-[13px]">
          <span className="font-medium">Third-party services to consider: </span>
          {req.integrations.map((id) => <Badge key={id} tone="neutral" className="mr-1">{byIntegrationId(id)?.name ?? id}</Badge>)}
          <div className="mt-1 text-[12px] text-zinc-500">Setup steps and placeholders are written to INTEGRATIONS.md and .env.example. You create the accounts and keys yourself.</div>
        </div>
      )}
      <Toggle checked={withFlow} onChange={setWithFlow} label="Create a flowchart of the main process" description={isModelReady() ? 'The local AI model outlines the steps, then the flowchart builder converts them.' : 'Built from your description by the rule-based flowchart builder. You can edit it afterwards.'} />
      {error && <Callout tone="error" title="Could not create the project">{error}</Callout>}
      {!req.entities.length && !withFlow && <Callout tone="warning"><AlertTriangle className="mr-1 inline h-3.5 w-3.5" />Without data or a flowchart the generated project will only contain a basic skeleton.</Callout>}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" icon={<Rocket className="h-4 w-4" />} loading={!!busy} onClick={() => void create()}>Create project & generate code</Button>
        {busy && <span className="text-[13px] text-zinc-500">{busy}</span>}
      </div>
    </div>
  );
}
