import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { coerceProject, useApp } from '../src/store/app';
import { generateProject } from '../src/engine/codegen';
import { emptyWorkflow } from '../src/engine/ir';
import { unwrapProjectJson, projectBackupJson } from '../src/lib/actions';

describe('project import validation', () => {
  it('drops unsafe paths, caps file count and rejects oversized imports', () => {
    const p = coerceProject({ name: 'x', stack: 'python', files: { '../evil.py': 'x', '/abs.py': 'x', 'C:/win.py': 'x', 'a/../b.py': 'x', 'ok/main.py': 'print(1)' } });
    expect(Object.keys(p.files)).toEqual(['ok/main.py']);
    const many: Record<string, string> = {};
    for (let i = 0; i < 600; i++) many[`f${i}.txt`] = '';
    expect(Object.keys(coerceProject({ name: 'x', stack: 'python', files: many }).files).length).toBe(500);
    expect(() => coerceProject({ name: 'x', stack: 'python', files: { 'big.txt': 'x'.repeat(21 * 1024 * 1024) } })).toThrow(/too large/);
    expect(() => coerceProject('nope')).toThrow();
  });
  it('fills defaults and drops unknown stacks', () => {
    const p = coerceProject({ name: '  Demo ', stack: 'cobol', files: { 'a.py': 'print(1)' } });
    expect(p.stack).toBeTypeOf('string');
    expect(p.files['a.py']).toBe('print(1)');
    expect(p.workflow.nodes).toEqual([]);
  });
  it('round-trips the backup wrapper', () => {
    const p = coerceProject({ name: 'Demo', stack: 'html', files: {} });
    const back = coerceProject(unwrapProjectJson(JSON.parse(projectBackupJson(p))));
    expect(back.name).toBe('Demo');
  });
});

describe('store persistence (IndexedDB)', () => {
  it('creates, autosaves, reloads and deletes a project', async () => {
    const s = useApp.getState();
    await s.init();
    const p = await s.createProject({ name: 'Persisted', stack: 'python' });
    const gen = generateProject({ title: p.name, requirements: p.requirements, workflow: emptyWorkflow() });
    useApp.getState().updateProject({ files: gen.files });
    expect(useApp.getState().saveState).toBe('unsaved');
    expect(await useApp.getState().saveNow()).toBe(true);
    useApp.getState().closeProject();
    await useApp.getState().refreshProjects();
    expect(useApp.getState().projects.find((x) => x.id === p.id)?.fileCount).toBe(Object.keys(gen.files).length);
    expect(await useApp.getState().openProject(p.id)).toBe(true);
    expect(useApp.getState().current?.files['main.py']).toContain('def ');
    await useApp.getState().duplicateProject(p.id);
    expect(useApp.getState().projects.filter((x) => x.name.startsWith('Persisted')).length).toBe(2);
    await useApp.getState().deleteProject(p.id);
    expect(useApp.getState().projects.find((x) => x.id === p.id)).toBeUndefined();
  });
});
