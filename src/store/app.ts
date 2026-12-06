import { coerceAppChoice } from '../engine/blueprints';
import { create } from 'zustand';
import { coerceSitePlan } from '../engine/site/model';
import type { SitePlan } from '../engine/site/model';
import type { Project, ProjectMeta, Settings } from '../lib/types';
import { DEFAULT_SETTINGS } from '../lib/types';
import { dbAll, dbDelete, dbGet, dbPut, kvGet, kvSet } from '../lib/db';
import { debounce, errorMessage, safePath, uid } from '../lib/utils';
import { emptyWorkflow, coerceWorkflow } from '../engine/ir';
import type { Requirements } from '../engine/requirements';
import { sanitiseEntities } from '../engine/requirements';
import type { StackId } from '../engine/stacks';
import { STACKS } from '../engine/stacks';
import { track } from '../evolve/stats';

export interface Toast { id: string; kind: 'info' | 'success' | 'error' | 'warning'; text: string; action?: { label: string; run: () => void } }

type SaveState = 'saved' | 'saving' | 'unsaved' | 'error';

interface AppState {
  ready: boolean;
  settings: Settings;
  projects: ProjectMeta[];
  current: Project | null;
  saveState: SaveState;
  saveError?: string;
  toasts: Toast[];
  init(): Promise<void>;
  setSettings(patch: Partial<Settings>): void;
  refreshProjects(): Promise<void>;
  openProject(id: string): Promise<boolean>;
  closeProject(): void;
  createProject(input: { name: string; description?: string; stack?: StackId; requirements?: Partial<Requirements>; site?: SitePlan }): Promise<Project>;
  updateProject(patch: Partial<Project> | ((p: Project) => Partial<Project>)): void;
  saveNow(): Promise<boolean>;
  deleteProject(id: string): Promise<void>;
  duplicateProject(id: string): Promise<void>;
  importProjectObject(p: unknown): Promise<Project>;
  toast(t: Omit<Toast, 'id'>, ms?: number): void;
  dismissToast(id: string): void;
}

export function defaultRequirements(name: string, stack: StackId): Requirements {
  return { title: name, summary: '', appType: STACKS[stack].kind === 'cli' ? 'script' : STACKS[stack].kind === 'static-web' ? 'static-site' : STACKS[stack].kind === 'python-web' ? 'python-web' : 'interactive-web', features: [], entities: [], reports: false, integrations: [], stack, stackReason: 'Selected by you.' };
}

const toMeta = (p: Project): ProjectMeta => ({ id: p.id, name: p.name, description: p.description, stack: p.stack, createdAt: p.createdAt, updatedAt: p.updatedAt, fileCount: Object.keys(p.files).length, nodeCount: p.workflow.nodes.length });

/** Validates a project object from storage or an import file (untrusted). */
export function coerceProject(raw: unknown, keepId = true): Project {
  if (!raw || typeof raw !== 'object') throw new Error('Not a project file.');
  const r = raw as Record<string, any>;
  const stack: StackId = (Object.keys(STACKS) as StackId[]).includes(r.stack) ? r.stack : 'html';
  const name = typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 80) : 'Imported project';
  const files: Record<string, string> = {};
  let total = 0;
  if (r.files && typeof r.files === 'object') {
    for (const [k, v] of Object.entries(r.files)) {
      if (typeof v !== 'string' || Object.keys(files).length >= 500) continue;
      const path = safePath(k);
      if (!path) continue; // unsafe (absolute / traversal / invalid characters) → dropped
      total += v.length;
      if (total > 20 * 1024 * 1024) throw new Error('Project is too large (over 20 MB of text).');
      files[path] = v;
    }
  }
  const reqRaw = (r.requirements && typeof r.requirements === 'object' ? r.requirements : {}) as Partial<Requirements>;
  const base = defaultRequirements(name, stack);
  const requirements: Requirements = {
    ...base,
    title: typeof reqRaw.title === 'string' ? reqRaw.title.slice(0, 80) : name,
    summary: typeof reqRaw.summary === 'string' ? reqRaw.summary.slice(0, 4000) : '',
    features: Array.isArray(reqRaw.features) ? reqRaw.features.filter((f) => typeof f === 'string').slice(0, 30).map((f) => f.slice(0, 80)) : [],
    entities: Array.isArray(reqRaw.entities) ? sanitiseEntities(reqRaw.entities) : [],
    reports: !!reqRaw.reports,
    integrations: Array.isArray(reqRaw.integrations) ? reqRaw.integrations.filter((x) => typeof x === 'string').slice(0, 20) : [],
    stack,
    stackReason: typeof reqRaw.stackReason === 'string' ? reqRaw.stackReason.slice(0, 300) : base.stackReason,
    appType: (['static-site', 'interactive-web', 'complex-frontend', 'script', 'python-web'] as const).includes(reqRaw.appType as never) ? reqRaw.appType! : base.appType,
  };
  const now = Date.now();
  return {
    id: keepId && typeof r.id === 'string' && /^[\w-]{4,64}$/.test(r.id) ? r.id : uid('p_'),
    name,
    description: typeof r.description === 'string' ? r.description.slice(0, 2000) : '',
    stack,
    requirements,
    workflow: coerceWorkflow(r.workflow),
    files,
    createdAt: Number.isFinite(r.createdAt) ? r.createdAt : now,
    updatedAt: Number.isFinite(r.updatedAt) ? r.updatedAt : now,
    generatedAt: Number.isFinite(r.generatedAt) ? r.generatedAt : undefined,
    filesEdited: !!r.filesEdited,
    site: coerceSitePlan(r.site),
    app: coerceAppChoice(r.app),
  };
}

export const useApp = create<AppState>((set, get) => {
  const persistProject = async (p: Project) => {
    set({ saveState: 'saving' });
    try {
      await dbPut('projects', p);
      set((s) => ({ saveState: s.current?.updatedAt === p.updatedAt ? 'saved' : 'unsaved', saveError: undefined, projects: [toMeta(p), ...s.projects.filter((x) => x.id !== p.id)].sort((a, b) => b.updatedAt - a.updatedAt) }));
      return true;
    } catch (e) {
      set({ saveState: 'error', saveError: errorMessage(e) });
      get().toast({ kind: 'error', text: `Could not save the project: ${errorMessage(e)}` }, 8000);
      track('error', 'storage');
      return false;
    }
  };
  const debouncedSave = debounce((p: Project) => { void persistProject(p); }, 700);
  const persistSettings = debounce((s: Settings) => { kvSet('settings', s).catch(() => {}); }, 300);

  return {
    ready: false,
    settings: DEFAULT_SETTINGS,
    projects: [],
    current: null,
    saveState: 'saved',
    toasts: [],

    async init() {
      try {
        const saved = await kvGet<Partial<Settings>>('settings');
        if (saved) set({ settings: { ...DEFAULT_SETTINGS, ...saved } });
        await get().refreshProjects();
        const lastId = await kvGet<string>('lastProject');
        if (lastId) await get().openProject(lastId);
      } catch (e) {
        get().toast({ kind: 'error', text: `Storage problem: ${errorMessage(e)}` });
      } finally {
        set({ ready: true });
      }
    },

    setSettings(patch) {
      const next = { ...get().settings, ...patch };
      set({ settings: next });
      persistSettings(next);
    },

    async refreshProjects() {
      const all = await dbAll<Project>('projects');
      const metas: ProjectMeta[] = [];
      for (const raw of all) {
        try { metas.push(toMeta(coerceProject(raw))); } catch { /* skip corrupt entries */ }
      }
      set({ projects: metas.sort((a, b) => b.updatedAt - a.updatedAt) });
    },

    async openProject(id) {
      if (get().current?.id === id) return true;
      debouncedSave.cancel();
      const cur = get().current;
      if (cur && get().saveState === 'unsaved') await persistProject(cur);
      const raw = await dbGet<Project>('projects', id);
      if (!raw) return false;
      try {
        const p = coerceProject(raw);
        set({ current: p, saveState: 'saved' });
        kvSet('lastProject', id).catch(() => {});
        return true;
      } catch (e) {
        get().toast({ kind: 'error', text: `This project could not be opened: ${errorMessage(e)}` });
        return false;
      }
    },

    closeProject() {
      const cur = get().current;
      if (cur && get().saveState === 'unsaved') debouncedSave.flush(cur);
      set({ current: null });
      kvSet('lastProject', '').catch(() => {});
    },

    async createProject({ name, description = '', stack = 'html', requirements, site }) {
      const now = Date.now();
      const p: Project = {
        id: uid('p_'),
        name: name.trim().slice(0, 80) || 'Untitled project',
        description,
        stack,
        requirements: { ...defaultRequirements(name, stack), ...requirements, stack },
        workflow: emptyWorkflow(),
        files: {},
        createdAt: now,
        updatedAt: now,
        ...(site ? { site } : {}),
      };
      const cur = get().current;
      if (cur && get().saveState === 'unsaved') { debouncedSave.cancel(); await persistProject(cur); }
      set({ current: p });
      await persistProject(p);
      kvSet('lastProject', p.id).catch(() => {});
      track('feature', 'project.create');
      return p;
    },

    updateProject(patch) {
      const cur = get().current;
      if (!cur) return;
      const delta = typeof patch === 'function' ? patch(cur) : patch;
      const next: Project = { ...cur, ...delta, updatedAt: Date.now() };
      if (delta.stack && delta.stack !== cur.stack) next.requirements = { ...next.requirements, stack: delta.stack };
      set({ current: next, saveState: 'unsaved' });
      debouncedSave(next);
    },

    async saveNow() {
      const cur = get().current;
      if (!cur) return true;
      debouncedSave.cancel();
      return persistProject(cur);
    },

    async deleteProject(id) {
      await dbDelete('projects', id);
      await dbDelete('conversations', id);
      if (get().current?.id === id) { debouncedSave.cancel(); set({ current: null }); }
      set((s) => ({ projects: s.projects.filter((p) => p.id !== id) }));
    },

    async duplicateProject(id) {
      const raw = await dbGet<Project>('projects', id);
      if (!raw) return;
      const p = coerceProject(raw, false);
      p.name = `${p.name} (copy)`.slice(0, 80);
      p.createdAt = p.updatedAt = Date.now();
      await dbPut('projects', p);
      await get().refreshProjects();
    },

    async importProjectObject(obj) {
      const p = coerceProject(obj, false);
      p.updatedAt = Date.now();
      await dbPut('projects', p);
      await get().refreshProjects();
      track('feature', 'project.import');
      return p;
    },

    toast(t, ms = 4500) {
      const id = uid('t');
      set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }));
      if (ms > 0) setTimeout(() => get().dismissToast(id), ms);
    },
    dismissToast(id) {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },
  };
});

// Flush pending saves when the page is hidden/closed.
if (typeof window !== 'undefined') {
  const flush = () => {
    const s = useApp.getState();
    if (s.current && s.saveState === 'unsaved') void s.saveNow();
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
}
