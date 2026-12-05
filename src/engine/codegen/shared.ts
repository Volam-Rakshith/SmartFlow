import type { EntityDef, Requirements } from '../requirements';
import { toIdent } from '../expr';

export type Files = Record<string, string>;

export interface ScaffoldContext {
  title: string;
  slug: string;
  summary: string;
  req: Requirements;
  entities: Array<EntityDef & { key: string }>;
  /** Workflow module source, already emitted for the target language (undefined when no workflow). */
  workflowJs?: string;
  workflowTs?: string;
  workflowPy?: string;
}

export function slugify(title: string) {
  return toIdent(title).replace(/_/g, '-').replace(/^-+|-+$/g, '') || 'my-app';
}

export function entityKeys(entities: EntityDef[]) {
  return entities.map((e) => ({ ...e, key: toIdent(e.plural) }));
}

export const json = (v: unknown) => JSON.stringify(v, null, 2);

export function indentBlock(text: string, spaces: number) {
  const pad = ' '.repeat(spaces);
  return text.split('\n').map((l) => (l ? pad + l : l)).join('\n');
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
