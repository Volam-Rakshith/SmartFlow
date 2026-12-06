import { useEffect, useRef } from 'react';
import { basicSetup } from 'codemirror';
import { EditorState, Compartment } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { oneDark } from '@codemirror/theme-one-dark';
import { openSearchPanel } from '@codemirror/search';
import { languageOf } from '../lib/utils';

function langFor(path: string): Extension {
  switch (languageOf(path)) {
    case 'javascript': return javascript();
    case 'jsx': return javascript({ jsx: true });
    case 'typescript': return javascript({ typescript: true });
    case 'tsx': return javascript({ typescript: true, jsx: true });
    case 'python': return python();
    case 'html': return html();
    case 'css': return css();
    case 'json': return json();
    case 'markdown': return markdown();
    default: return [];
  }
}

const lightTheme = EditorView.theme({ '&': { backgroundColor: '#ffffff' }, '.cm-gutters': { backgroundColor: '#fafafa', borderRight: '1px solid #e5e5e5' } });

/** Keeps one EditorState per file so undo history survives tab switches. */
const stateCache = new Map<string, EditorState>();
export function clearEditorCache(prefix = '') {
  for (const k of [...stateCache.keys()]) if (k.startsWith(prefix)) stateCache.delete(k);
}

export interface CodeMirrorHandle { openSearch(): void; goto(line: number): void }

export function CodeMirror({ cacheKey, path, value, onChange, dark, readOnly, handleRef }: { cacheKey: string; path: string; value: string; onChange: (v: string) => void; dark: boolean; readOnly?: boolean; handleRef?: React.MutableRefObject<CodeMirrorHandle | null> }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const themeComp = useRef(new Compartment());
  const roComp = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!host.current) return;
    let state = stateCache.get(cacheKey);
    if (!state || state.doc.toString() !== value) {
      state = EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          keymap.of([indentWithTab]),
          langFor(path),
          EditorView.lineWrapping,
          themeComp.current.of(dark ? oneDark : lightTheme),
          roComp.current.of(EditorState.readOnly.of(!!readOnly)),
          EditorView.updateListener.of((u) => { if (u.docChanged) onChangeRef.current(u.state.doc.toString()); }),
          EditorView.contentAttributes.of({ 'aria-label': `Code editor: ${path}` }),
        ],
      });
    }
    const v = new EditorView({ state, parent: host.current });
    view.current = v;
    if (handleRef) handleRef.current = {
      openSearch: () => { v.focus(); openSearchPanel(v); },
      goto: (line: number) => {
        const l = v.state.doc.line(Math.max(1, Math.min(line, v.state.doc.lines)));
        v.dispatch({ selection: { anchor: l.from }, scrollIntoView: true });
        v.focus();
      },
    };
    return () => {
      stateCache.set(cacheKey, v.state);
      v.destroy();
      view.current = null;
    };
    // Recreate only when switching files; value changes from typing flow through the editor itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]);

  // external value changes (e.g. regeneration) → replace document
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => { view.current?.dispatch({ effects: themeComp.current.reconfigure(dark ? oneDark : lightTheme) }); }, [dark]);
  useEffect(() => { view.current?.dispatch({ effects: roComp.current.reconfigure(EditorState.readOnly.of(!!readOnly)) }); }, [readOnly]);

  return <div ref={host} className="h-full min-h-0 overflow-hidden" />;
}
