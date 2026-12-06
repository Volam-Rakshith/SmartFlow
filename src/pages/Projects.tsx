import { useMemo, useState } from 'react';
import { Copy, FileUp, FolderOpen, MoreHorizontal, Pencil, Plus, Search, Trash2, Download } from 'lucide-react';
import { useApp } from '../store/app';
import { navigate, useRoute } from '../lib/router';
import { Badge, Button, Card, Callout, EmptyState, Input, Modal, PageHeader, Select } from '../components/ui';
import { STACKS } from '../engine/stacks';
import { errorMessage, timeAgo } from '../lib/utils';
import { pickFile, saveFile } from '../platform';
import { dbGet } from '../lib/db';
import type { Project } from '../lib/types';
import { projectBackupJson, unwrapProjectJson } from '../lib/actions';
import { slugify } from '../engine/codegen/shared';

export default function Projects() {
  const route = useRoute();
  const next = route.query.get('next');
  const projects = useApp((s) => s.projects);
  const current = useApp((s) => s.current);
  const openProject = useApp((s) => s.openProject);
  const deleteProject = useApp((s) => s.deleteProject);
  const duplicateProject = useApp((s) => s.duplicateProject);
  const importProjectObject = useApp((s) => s.importProjectObject);
  const updateProject = useApp((s) => s.updateProject);
  const toast = useApp((s) => s.toast);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'updated' | 'name' | 'created'>('updated');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [rename, setRename] = useState<{ id: string; name: string; description: string } | null>(null);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const l = projects.filter((p) => !t || p.name.toLowerCase().includes(t) || p.description.toLowerCase().includes(t) || STACKS[p.stack].name.toLowerCase().includes(t));
    return [...l].sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'created' ? b.createdAt - a.createdAt : b.updatedAt - a.updatedAt));
  }, [projects, q, sort]);

  const open = async (id: string) => {
    if (await openProject(id)) navigate(next && next.startsWith('/') ? next : '/code');
  };

  const doImport = async () => {
    try {
      const f = await pickFile('.json,application/json', 25 * 1024 * 1024);
      if (!f) return;
      const p = await importProjectObject(unwrapProjectJson(JSON.parse(await f.text())));
      toast({ kind: 'success', text: `Imported “${p.name}”.` });
    } catch (e) {
      toast({ kind: 'error', text: `Import failed: ${errorMessage(e)}` }, 7000);
    }
  };

  const exportOne = async (id: string) => {
    const p = await dbGet<Project>('projects', id);
    if (!p) return;
    const r = await saveFile(`${slugify(p.name) || 'project'}.sketchflow.json`, projectBackupJson(p), 'application/json');
    toast({ kind: r.ok ? 'success' : 'error', text: r.message });
  };

  const saveRename = async () => {
    if (!rename) return;
    if (current?.id !== rename.id) await openProject(rename.id);
    updateProject({ name: rename.name.trim().slice(0, 80) || 'Untitled project', description: rename.description.slice(0, 2000) });
    setRename(null);
  };

  return (
    <div>
      <PageHeader
        title="My projects"
        subtitle={`${projects.length} project${projects.length === 1 ? '' : 's'} stored on this device`}
        actions={<>
          <Button icon={<FileUp className="h-4 w-4" />} onClick={() => void doImport()}>Import</Button>
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => navigate('/new')}>New project</Button>
        </>}
      />
      {next && <Callout tone="info" className="mb-4">Open or create a project to continue to {next.replace('/', '').replace(/^\w/, (c) => c.toUpperCase())}.</Callout>}
      {projects.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-neutral-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" className="pl-8" aria-label="Search projects" />
          </div>
          <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="w-auto" aria-label="Sort">
            <option value="updated">Last edited</option>
            <option value="created">Newest</option>
            <option value="name">Name</option>
          </Select>
        </div>
      )}
      {projects.length === 0 ? (
        <Card><EmptyState icon={<FolderOpen className="h-5 w-5" />} title="No projects yet" action={<><Button variant="primary" onClick={() => navigate('/assistant')}>Describe an idea</Button><Button onClick={() => void doImport()}>Import a project</Button></>}>Create a project with the assistant or import a project file (.json) exported from {''}this app.</EmptyState></Card>
      ) : list.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-500">No projects match “{q}”.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <Card key={p.id} className="relative flex flex-col p-4">
              <div className="flex items-start gap-2">
                <button onClick={() => void open(p.id)} className="min-w-0 flex-1 text-left">
                  <div className="truncate text-sm font-semibold">{p.name}</div>
                  <div className="mt-0.5 line-clamp-2 text-[12px] text-neutral-500">{p.description || 'No description'}</div>
                </button>
                <Button variant="ghost" size="icon" aria-label="Project actions" onClick={() => setMenu(menu === p.id ? null : p.id)}><MoreHorizontal className="h-4 w-4" /></Button>
              </div>
              {menu === p.id && (
                <div className="absolute right-3 top-12 z-10 w-44 rounded-lg border border-neutral-200 bg-white p-1 shadow-lg dark:border-neutral-700 dark:bg-neutral-900" onMouseLeave={() => setMenu(null)}>
                  {[
                    { label: 'Rename / describe', icon: <Pencil className="h-3.5 w-3.5" />, run: () => setRename({ id: p.id, name: p.name, description: p.description }) },
                    { label: 'Duplicate', icon: <Copy className="h-3.5 w-3.5" />, run: () => void duplicateProject(p.id).then(() => toast({ kind: 'success', text: 'Project duplicated.' })) },
                    { label: 'Export project file', icon: <Download className="h-3.5 w-3.5" />, run: () => void exportOne(p.id) },
                    { label: 'Delete', icon: <Trash2 className="h-3.5 w-3.5" />, run: () => setConfirmDelete(p.id), danger: true },
                  ].map((a) => (
                    <button key={a.label} onClick={() => { setMenu(null); a.run(); }} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-neutral-100 dark:hover:bg-neutral-800 ${a.danger ? 'text-red-600' : ''}`}>{a.icon}{a.label}</button>
                  ))}
                </div>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-neutral-500">
                <Badge>{STACKS[p.stack].short}</Badge>
                {current?.id === p.id && <Badge tone="accent">Open</Badge>}
                <span>{p.fileCount} files</span>
                <span>· {timeAgo(p.updatedAt)}</span>
              </div>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => void open(p.id)}>Open</Button>
                <Button size="sm" variant="ghost" onClick={() => void openProject(p.id).then((ok) => ok && navigate('/flow'))}>Flowchart</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Delete project?" footer={<>
        <Button onClick={() => setConfirmDelete(null)}>Cancel</Button>
        <Button variant="danger" onClick={() => { const id = confirmDelete!; setConfirmDelete(null); void deleteProject(id).then(() => toast({ kind: 'info', text: 'Project deleted.' })); }}>Delete permanently</Button>
      </>}>
        <p className="text-sm">“{projects.find((p) => p.id === confirmDelete)?.name}” and its files will be removed from this device. This cannot be undone — export it first if you might need it.</p>
      </Modal>
      <Modal open={!!rename} onClose={() => setRename(null)} title="Project details" footer={<><Button onClick={() => setRename(null)}>Cancel</Button><Button variant="primary" onClick={() => void saveRename()}>Save</Button></>}>
        {rename && (
          <div className="space-y-3">
            <Input value={rename.name} onChange={(e) => setRename({ ...rename, name: e.target.value })} maxLength={80} aria-label="Name" />
            <textarea className="w-full rounded-lg border border-neutral-200 bg-white p-2 text-sm dark:border-neutral-700 dark:bg-neutral-950" rows={4} value={rename.description} onChange={(e) => setRename({ ...rename, description: e.target.value })} aria-label="Description" />
          </div>
        )}
      </Modal>
    </div>
  );
}
