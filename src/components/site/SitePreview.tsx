// Live preview of a site plan: compiles the plan to the real HTML/CSS/JS project and runs it in the
// sandboxed preview frame (same isolation as Preview & Testing).
import { useEffect, useRef, useState } from 'react';
import { Database, Monitor, RotateCcw, Smartphone } from 'lucide-react';
import type { SitePlan } from '../../engine/site/model';
import { htmlSiteFiles } from '../../engine/site/genHtml';
import { buildWebPreview } from '../../run/preview';
import { errorMessage } from '../../lib/utils';
import { Button, Modal } from '../ui';
import { SavedDataView, savedCount, savedGroups } from './SavedData';

export function SitePreview({ plan, pageSlug, className }: { plan: SitePlan; pageSlug?: string; className?: string }) {
  const iframe = useRef<HTMLIFrameElement>(null);
  const html = useRef('');
  const storage = useRef<Record<string, string>>({});
  const [nonce, setNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [phone, setPhone] = useState(true);
  const [reset, setReset] = useState(0);
  const [dataOpen, setDataOpen] = useState(false);
  const [, setStoreVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const files = htmlSiteFiles(plan);
        // Open the page being edited.
        if (pageSlug) files['app.js'] = files['app.js'].replace(/showPage\(currentPage\(\)\);\n$/, `if (!location.hash) history.replaceState(null, '', '#/${pageSlug}');\nshowPage(currentPage());\n`);
        const r = await buildWebPreview(files, 'html', storage.current);
        if (cancelled) return;
        html.current = r.html;
        setError(null);
        setNonce((n) => n + 1);
      } catch (e) {
        if (!cancelled) setError(errorMessage(e));
      }
    }, 350);
    return () => { cancelled = true; clearTimeout(t); };
  }, [plan, pageSlug, reset]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (!iframe.current || e.source !== iframe.current.contentWindow) return;
      const d = e.data;
      if (!d || d.__fg !== 1) return;
      if (d.type === 'host-ready') iframe.current.contentWindow?.postMessage({ type: 'fg-render', html: html.current }, '*');
      else if (d.type === 'storage' && typeof d.key === 'string') {
        if (d.value === null) delete storage.current[d.key]; else storage.current[d.key] = String(d.value).slice(0, 200_000);
        setStoreVersion((v) => v + 1);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const groups = savedGroups(plan, storage.current);
  const hasData = groups.length > 0;
  const saved = savedCount(groups);

  return (
    <div className={`flex min-h-0 flex-col ${className ?? ''}`}>
      <Modal open={dataOpen} onClose={() => setDataOpen(false)} title="Saved in the preview"><SavedDataView groups={groups} /></Modal>
      <div className="flex shrink-0 items-center gap-1 border-b border-neutral-200 px-2 py-1.5 dark:border-neutral-800">
        <span className="px-1 text-[12px] font-semibold">Live preview</span>
        <span className="hidden text-[11px] text-neutral-500 sm:inline">· buttons, forms and lists work here</span>
        <div className="ml-auto flex items-center gap-1">
          {hasData && <Button size="sm" variant="ghost" icon={<Database className="h-4 w-4" />} onClick={() => setDataOpen(true)} aria-label="Saved data" title="See what was saved in the preview">{saved > 0 ? saved : ''}</Button>}
          <Button size="sm" variant="ghost" icon={<RotateCcw className="h-4 w-4" />} onClick={() => { storage.current = {}; setStoreVersion((v) => v + 1); setReset((n) => n + 1); }} title="Reload and clear the preview's saved data" aria-label="Reload preview" />
          <Button size="sm" variant={phone ? 'subtle' : 'ghost'} icon={<Smartphone className="h-4 w-4" />} onClick={() => setPhone(true)} aria-label="Phone width" />
          <Button size="sm" variant={!phone ? 'subtle' : 'ghost'} icon={<Monitor className="h-4 w-4" />} onClick={() => setPhone(false)} aria-label="Full width" />
        </div>
      </div>
      {error && <p className="p-3 text-sm text-red-600">Preview failed: {error}</p>}
      <div className="flex min-h-0 flex-1 justify-center overflow-auto bg-neutral-100 p-2 dark:bg-neutral-950">
        {nonce > 0 && (
          <iframe
            key={nonce}
            ref={iframe}
            title="Site preview"
            src="./preview.html"
            sandbox="allow-scripts allow-forms allow-modals"
            className="h-full min-h-[420px] rounded-md border border-neutral-200 bg-white dark:border-neutral-800"
            style={{ width: phone ? 390 : '100%', maxWidth: '100%' }}
          />
        )}
      </div>
    </div>
  );
}
