// Cross-page project actions (code generation, project creation from analysis, exports).
import JSZip from 'jszip';
import { generateApp } from '../engine/blueprints';
import { generateSite, SitePlanInvalidError } from '../engine/site/generate';
import { useApp } from '../store/app';
import { generateProject, WorkflowInvalidError } from '../engine/codegen';
import type { GenerateResult } from '../engine/codegen';
import type { Project } from './types';
import { workflowToSvg } from '../engine/svgExport';
import { track } from '../evolve/stats';
import { slugify } from '../engine/codegen/shared';
import { errorMessage } from './utils';
import { BRAND } from '../config/branding';

export type GenerateOutcome =
  | { ok: true; result: GenerateResult }
  | { ok: false; kind: 'invalid'; messages: string[] }
  | { ok: false; kind: 'error'; message: string };

/** Generates code for the current project and stores the files. Hand-edited files are replaced,
 * so callers must confirm with the user first when project.filesEdited is true. */
export function generateForCurrent(): GenerateOutcome {
  const { current, updateProject } = useApp.getState();
  if (!current) return { ok: false, kind: 'error', message: 'No project is open.' };
  const t0 = performance.now();
  try {
    const result = current.app
      ? { ...generateApp(current.app, current.stack, current.name), workflowIncluded: false }
      : current.site
      ? { ...generateSite(current.site, current.stack), workflowIncluded: false }
      : generateProject({ title: current.name, summary: current.description, requirements: { ...current.requirements, stack: current.stack, title: current.name }, workflow: current.workflow });
    updateProject({ files: result.files, generatedAt: Date.now(), filesEdited: false });
    track('feature', `codegen.${current.stack}`);
    track('perf', 'codegen', performance.now() - t0);
    return { ok: true, result };
  } catch (e) {
    if (e instanceof WorkflowInvalidError || e instanceof SitePlanInvalidError) {
      track('error', 'codegen.invalid-workflow');
      return { ok: false, kind: 'invalid', messages: e.issues };
    }
    track('error', 'codegen.failed');
    return { ok: false, kind: 'error', message: errorMessage(e) };
  }
}

export async function buildZip(p: Project): Promise<Blob> {
  const zip = new JSZip();
  const root = zip.folder(slugify(p.name) || 'project')!;
  for (const [path, content] of Object.entries(p.files)) root.file(path, content);
  if (!p.files['docs/workflow.json'] && p.workflow.nodes.length) {
    root.file('docs/workflow.json', JSON.stringify(p.workflow, null, 2));
    root.file('docs/workflow.svg', workflowToSvg(p.workflow, p.name));
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

export function projectBackupJson(p: Project): string {
  return JSON.stringify({ format: `${BRAND.storageKey}-project`, version: 1, exportedAt: new Date().toISOString(), project: p }, null, 2);
}

/** Accepts either a bare project object or the backup wrapper. */
export function unwrapProjectJson(raw: unknown): unknown {
  if (raw && typeof raw === 'object' && 'project' in raw && (raw as { format?: string }).format?.endsWith('-project')) return (raw as { project: unknown }).project;
  return raw;
}
