// Creates a Website & App Builder project from a plan (used by the builder start screen, the
// Assistant and New Project) and opens it as a flowchart.
import type { SitePlan } from '../engine/site/model';
import type { StackId } from '../engine/stacks';
import { analyse } from '../engine/requirements';
import { hasLayout, layoutPlan } from '../engine/site/graph';
import { siteToWorkflow } from '../engine/site/siteFlow';
import { useApp } from '../store/app';
import { track } from '../evolve/stats';
import { navigate } from './router';

export async function createSiteProject(p: SitePlan, sourceIdea: string, opts: { open?: boolean } = {}): Promise<void> {
  const a = analyse(sourceIdea);
  const stack: StackId = a.preferred === 'react-ts' ? 'react-ts' : a.preferred === 'react' ? 'react' : 'html';
  const plan = hasLayout(p) ? p : layoutPlan(p);
  const { createProject, updateProject } = useApp.getState();
  const summary = sourceIdea.slice(0, 2000);
  await createProject({ name: plan.name, description: summary, stack, requirements: { appType: 'static-site', features: [], entities: [], summary }, site: { ...plan, idea: plan.idea ?? sourceIdea.slice(0, 8000) } });
  // The site is built and checked as a flowchart first; code is generated when the user presses Generate.
  updateProject({ workflow: siteToWorkflow(plan) });
  track('feature', `site.start.${plan.kind}`);
  if (opts.open !== false) navigate('/site', true);
}
