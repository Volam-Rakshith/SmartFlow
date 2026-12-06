// Site Builder: page-by-page interview → visual editor with live preview → real working code.
import { useState } from 'react';
import { Code2, LayoutTemplate, Palette, PlayCircle, RotateCcw } from 'lucide-react';
import { useApp } from '../store/app';
import { navigate, useRoute } from '../lib/router';
import type { SitePlan } from '../engine/site/model';
import { analyse } from '../engine/requirements';
import { validateSitePlan } from '../engine/site/generate';
import { pageSlugs } from '../engine/site/model';
import { generateForCurrent } from '../lib/actions';
import { SiteInterview } from '../components/site/SiteInterview';
import { SiteEditor, StyleEditor } from '../components/site/SiteEditor';
import { SitePreview } from '../components/site/SitePreview';
import { Button, Callout, Card, Modal, PageHeader, Select, Tabs } from '../components/ui';
import { track } from '../evolve/stats';
import type { StackId } from '../engine/stacks';

export default function SiteBuilder() {
  const route = useRoute();
  const current = useApp((s) => s.current);
  const createProject = useApp((s) => s.createProject);
  const updateProject = useApp((s) => s.updateProject);
  const toast = useApp((s) => s.toast);
  const forceNew = route.query.get('new') === '1';
  const idea = route.query.get('idea') ?? '';
  const plan = !forceNew ? current?.site : undefined;

  const [pageIdx, setPageIdx] = useState(0);
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const [styleOpen, setStyleOpen] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);

  const finish = async (p: SitePlan, sourceIdea: string) => {
    const a = analyse(sourceIdea);
    const stack: StackId = a.preferred === 'react' || a.preferred === 'react-ts' ? 'react' : 'html';
    await createProject({ name: p.name, description: sourceIdea.slice(0, 500), stack, requirements: { appType: 'static-site', features: [], entities: [], summary: sourceIdea.slice(0, 500) }, site: p });
    const r = generateForCurrent();
    track('feature', `site.interview.${p.kind}`);
    if (!r.ok) setIssues(r.kind === 'invalid' ? r.messages : [r.message]);
    navigate('/site', true);
  };

  if (!plan) {
    return (
      <div>
        <PageHeader title="Website & app builder" subtitle="Answer a few questions page by page — or skip them. You get a real, working site: every button does what you said, forms validate and save, lists add, edit, delete and search." />
        {current?.site && forceNew && <Callout className="mb-3" tone="info" action={<Button size="sm" onClick={() => navigate('/site')}>Back to {current.name}</Button>}>Starting a new plan. Your current project stays as it is.</Callout>}
        <SiteInterview key={idea + String(forceNew)} initialIdea={idea} onFinish={(p, i) => void finish(p, i)} />
      </div>
    );
  }

  const setPlan = (p: SitePlan) => updateProject({ site: p });
  const slugs = pageSlugs(plan);
  const page = plan.pages[Math.min(pageIdx, plan.pages.length - 1)];
  const stale = !current!.generatedAt || current!.updatedAt - current!.generatedAt > 1500;

  const generate = (force = false) => {
    const errs = validateSitePlan(plan).filter((i) => i.severity === 'error').map((i) => i.message);
    if (errs.length) { setIssues(errs); return; }
    if (current!.filesEdited && !force) { setConfirmRegen(true); return; }
    const r = generateForCurrent();
    if (!r.ok) { setIssues(r.kind === 'invalid' ? r.messages : [r.message]); return; }
    setIssues([]);
    track('feature', 'site.generate');
    toast({ kind: 'success', text: `Generated ${Object.keys(r.result.files).length} files.` });
  };

  return (
    <div>
      <PageHeader
        title={plan.name || 'Untitled site'}
        subtitle={`${plan.kind === 'app' ? 'App' : 'Website'} · ${plan.pages.length} ${plan.pages.length === 1 ? 'page' : 'pages'}${stale ? ' · code not generated for the latest changes' : ' · code up to date'}`}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <Select aria-label="Code type" className="w-auto" value={current!.stack === 'react' || current!.stack === 'react-ts' ? 'react' : 'html'} onChange={(e) => updateProject({ stack: e.target.value as StackId })}>
              <option value="html">HTML / CSS / JS</option>
              <option value="react">React (Vite)</option>
            </Select>
            <Button icon={<Palette className="h-4 w-4" />} onClick={() => setStyleOpen(true)}>Look & name</Button>
            <Button variant="primary" icon={<Code2 className="h-4 w-4" />} onClick={() => generate()}>{stale ? 'Generate code' : 'Regenerate'}</Button>
          </div>
        }
      />
      {issues.length > 0 && (
        <Callout className="mb-3" tone="error" title="Fix these before generating">
          <ul className="list-disc pl-5">{issues.map((m) => <li key={m}>{m}</li>)}</ul>
        </Callout>
      )}
      {!stale && current!.generatedAt && (
        <div className="mb-3 flex flex-wrap gap-2">
          <Button size="sm" icon={<PlayCircle className="h-4 w-4" />} onClick={() => navigate('/preview')}>Test the generated project</Button>
          <Button size="sm" icon={<Code2 className="h-4 w-4" />} onClick={() => navigate('/code')}>View the code</Button>
          <Button size="sm" onClick={() => navigate('/export')}>Download ZIP</Button>
        </div>
      )}
      <Tabs className="mb-3 lg:hidden" value={tab} onChange={setTab} items={[{ id: 'edit', label: 'Edit', icon: <LayoutTemplate className="h-3.5 w-3.5" /> }, { id: 'preview', label: 'Preview', icon: <PlayCircle className="h-3.5 w-3.5" /> }]} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className={tab === 'edit' ? 'min-w-0' : 'hidden min-w-0 lg:block'}>
          <SiteEditor plan={plan} onChange={setPlan} pageIdx={pageIdx} setPageIdx={setPageIdx} idea={current!.description} />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" icon={<RotateCcw className="h-4 w-4" />} onClick={() => navigate('/site?new=1')}>Plan a new site</Button>
          </div>
        </div>
        <Card className={`${tab === 'preview' ? '' : 'hidden lg:flex'} h-[72vh] overflow-hidden lg:sticky lg:top-2`}>
          <SitePreview plan={plan} pageSlug={page ? slugs.get(page.id) : undefined} className="h-full w-full" />
        </Card>
      </div>
      <Modal open={styleOpen} onClose={() => setStyleOpen(false)} title="Look & name" footer={<Button variant="primary" onClick={() => setStyleOpen(false)}>Done</Button>}>
        <StyleEditor plan={plan} onChange={setPlan} />
      </Modal>
      <Modal open={confirmRegen} onClose={() => setConfirmRegen(false)} title="Replace your edited files?" footer={<><Button onClick={() => setConfirmRegen(false)}>Cancel</Button><Button variant="danger" onClick={() => { setConfirmRegen(false); generate(true); }}>Replace</Button></>}>
        <p className="text-sm">You edited the generated files in the Code Editor. Generating again replaces them with code from the site plan.</p>
      </Modal>
    </div>
  );
}
