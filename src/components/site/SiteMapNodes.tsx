// Node visuals for the website flowchart: a Start pill, page boxes (sections + one connection dot per
// button) and small action boxes for buttons that don't open a page (link, email, call, message…).
import { useEffect } from 'react';
import { Handle, Position, useUpdateNodeInternals } from '@xyflow/react';
import type { Node, NodeProps } from '@xyflow/react';
import {
  AppWindow, ArrowUp, ExternalLink, FileText, Globe, Home, LayoutList, ListChecks, Mail, MessageSquare, Moon, Phone, Plus,
  Image as ImageIcon, HelpCircle, BadgeDollarSign, BarChart3, Contact, MousePointerClick, Type, Grid2x2, Sparkles, History } from 'lucide-react';
import type { SiteButton, SitePage, SectionType } from '../../engine/site/model';
import { SECTION_INFO } from '../../engine/site/model';
import { PAGE_W } from '../../engine/site/graph';
import { cx } from '../../lib/utils';

export const SECTION_ICON: Record<SectionType, typeof Type> = {
  hero: AppWindow, text: Type, cards: Grid2x2, list: ListChecks, form: LayoutList, gallery: ImageIcon, contact: Contact,
  faq: HelpCircle, pricing: BadgeDollarSign, stats: BarChart3, buttons: MousePointerClick, skills: Sparkles, timeline: History,
};

export const ACTION_ICON = { url: ExternalLink, email: Mail, phone: Phone, message: MessageSquare, theme: Moon, top: ArrowUp, page: FileText };

export type PageNodeData = { page: SitePage; home: boolean; onAdd?: (pageId: string) => void };
export type ActionNodeData = { button: SiteButton; text: string };
export type StartNodeData = { name: string; menu?: boolean };
export type PageNodeType = Node<PageNodeData, 'page'>;
export type ActionNodeType = Node<ActionNodeData, 'action'>;
export type StartNodeType = Node<StartNodeData, 'start'>;

export function actionText(b: SiteButton): string {
  const a = b.action;
  switch (a.type) {
    case 'url': return a.url.replace(/^https?:\/\//, '') || 'a link';
    case 'email': return a.to || 'email';
    case 'phone': return a.number || 'phone';
    case 'message': return `“${a.text}”`;
    case 'theme': return 'Light / dark mode';
    case 'top': return 'Scroll to top';
    default: return '';
  }
}

export function StartNode({ data }: NodeProps<StartNodeType>) {
  return (
    <div className="relative flex items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-[12px] font-semibold text-white shadow-md dark:bg-white dark:text-black" title="Drag from the dot to a page to make it the first page">
      <Globe className="h-3.5 w-3.5" /> Visitor opens {data.name}
      <Handle type="source" position={Position.Bottom} id="start" />
      {data.menu && <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap text-[10px] font-normal text-neutral-500">Every page is also in the site menu</span>}
    </div>
  );
}

export function PageNode({ id, data, selected }: NodeProps<PageNodeType>) {
  const { page, home } = data;
  const buttons = page.sections.flatMap((s) => s.buttons);
  const update = useUpdateNodeInternals();
  const sig = buttons.map((b) => b.id).join(',');
  useEffect(() => { update(id); }, [id, sig, update]);
  return (
    <div
      className={cx('sf-node rounded-xl border bg-white text-left shadow-sm transition-[box-shadow,border-color] duration-200 dark:bg-neutral-900',
        selected ? 'border-neutral-900 shadow-lg ring-4 ring-neutral-900/10 dark:border-white dark:ring-white/15' : 'border-neutral-300 hover:shadow-md dark:border-neutral-700')}
      style={{ width: PAGE_W }}
    >
      <Handle type="target" position={Position.Top} />
      <div className="flex items-center gap-1.5 rounded-t-xl border-b border-neutral-200 bg-neutral-50 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-800/60">
        {home ? <Home className="h-3.5 w-3.5 shrink-0" /> : <FileText className="h-3.5 w-3.5 shrink-0 text-neutral-500" />}
        <span className="truncate text-[13px] font-semibold">{page.name || 'Page'}</span>
        {home && <span className="ml-auto rounded bg-neutral-900 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white dark:bg-white dark:text-black">First</span>}
      </div>
      <div className="space-y-0.5 px-3 py-2">
        {page.sections.filter((s) => s.type !== 'buttons').map((s) => {
          const Icon = SECTION_ICON[s.type];
          return (
            <div key={s.id} className="flex items-center gap-1.5 text-[11px] text-neutral-600 dark:text-neutral-400">
              <Icon className="h-3 w-3 shrink-0" />
              <span className="truncate">{s.type === 'list' ? `${s.itemName || 'Item'} list` : s.heading && s.type !== 'hero' ? s.heading : SECTION_INFO[s.type].title}</span>
            </div>
          );
        })}
        {page.sections.length === 0 && <p className="text-[11px] italic text-neutral-400">Empty page</p>}
      </div>
      {buttons.length > 0 && (
        <div className="space-y-1 border-t border-neutral-200 px-3 py-2 dark:border-neutral-800">
          {buttons.map((b) => {
            const Icon = ACTION_ICON[b.action.type];
            return (
              <div key={b.id} className="relative flex items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2 py-1 text-[11px] font-medium dark:border-neutral-700 dark:bg-neutral-900">
                <MousePointerClick className="h-3 w-3 shrink-0 text-neutral-500" />
                <span className="truncate">{b.label}</span>
                <Icon className="ml-auto h-3 w-3 shrink-0 text-neutral-400" />
                <Handle type="source" position={Position.Right} id={b.id} className="!-right-[17px]" />
              </div>
            );
          })}
        </div>
      )}
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); data.onAdd?.(id); }}
        className="nodrag relative flex w-full items-center justify-center gap-1 rounded-b-xl border-t border-dashed border-neutral-300 py-1.5 text-[11px] text-neutral-500 transition-colors hover:bg-neutral-50 hover:text-neutral-900 dark:border-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-white"
        title="Add a button, or drag from the dot below to another page"
      >
        <Plus className="h-3 w-3" /> Button
        <Handle type="source" position={Position.Bottom} id="new" className="sf-new-handle" />
      </button>
    </div>
  );
}

export function ActionNode({ data, selected }: NodeProps<ActionNodeType>) {
  const Icon = ACTION_ICON[data.button.action.type];
  return (
    <div className={cx('sf-node flex max-w-[190px] items-center gap-1.5 rounded-full border border-dashed bg-white px-3 py-1.5 text-[11px] shadow-sm transition-shadow dark:bg-neutral-900',
      selected ? 'border-neutral-900 shadow-md dark:border-white' : 'border-neutral-400 dark:border-neutral-600')}>
      <Handle type="target" position={Position.Left} />
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{data.text}</span>
    </div>
  );
}

export const siteNodeTypes = { page: PageNode, action: ActionNode, start: StartNode };
