// Builds a self-contained HTML document for previewing generated web projects inside a sandboxed
// iframe (sandbox="allow-scripts allow-forms allow-modals", no same-origin → no access to this app,
// its storage, cookies or IndexedDB).

import { bundle, BundleError, normalise, resolvePath } from './bundle';
import type { StackId } from '../engine/stacks';

let vendorCache: { react: string; reactDom: string } | null = null;

async function vendor() {
  if (vendorCache) return vendorCache;
  const base = import.meta.env.BASE_URL || './';
  const get = async (f: string) => {
    const r = await fetch(`${base}vendor/${f}`);
    if (!r.ok) throw new Error(`Could not load ${f} (${r.status}).`);
    return r.text();
  };
  const [react, reactDom] = await Promise.all([get('react.production.min.js'), get('react-dom.production.min.js')]);
  vendorCache = { react, reactDom };
  return vendorCache;
}

/** Runs first inside the iframe: console capture, error reporting, storage shim, heartbeat. */
const PRELUDE = `
(function(){
  var post=function(m){try{parent.postMessage(Object.assign({__fg:1},m),'*');}catch(e){}};
  var fmt=function(a){try{if(a instanceof Error)return a.stack||a.message;if(typeof a==='object')return JSON.stringify(a,null,1);return String(a);}catch(e){return String(a);}};
  ['log','info','warn','error','debug'].forEach(function(l){var o=console[l];console[l]=function(){var args=[].slice.call(arguments);post({type:'console',level:l,text:args.map(fmt).join(' ')});try{o.apply(console,args);}catch(e){}};});
  window.addEventListener('error',function(e){post({type:'console',level:'error',text:(e.message||'Error')+(e.filename?' ('+e.lineno+':'+e.colno+')':'')});});
  window.addEventListener('unhandledrejection',function(e){post({type:'console',level:'error',text:'Unhandled promise rejection: '+fmt(e.reason)});});
  function mem(){var d={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null;},setItem:function(k,v){d[k]=String(v);},removeItem:function(k){delete d[k];},clear:function(){d={};},key:function(i){return Object.keys(d)[i]||null;},get length(){return Object.keys(d).length;}};}
  var seed=window.__FG_STORAGE__||{};
  ['localStorage','sessionStorage'].forEach(function(n){var ok=false;try{ok=!!window[n];}catch(e){}if(!ok){var s=mem();if(n==='localStorage'){Object.keys(seed).forEach(function(k){s.setItem(k,seed[k]);});var set=s.setItem,rem=s.removeItem;s.setItem=function(k,v){set(k,v);post({type:'storage',key:k,value:String(v)});};s.removeItem=function(k){rem(k);post({type:'storage',key:k,value:null});};}try{Object.defineProperty(window,n,{value:s,configurable:true});}catch(e){}}});
  setInterval(function(){post({type:'heartbeat'});},500);
  post({type:'ready'});
  document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a)return;var h=a.getAttribute('href')||'';if(/^https?:/i.test(h)){e.preventDefault();post({type:'console',level:'info',text:'External link blocked in preview: '+h});}});
})();`;

const esc = (s: string) => s.replace(/<\/script/gi, '<\\/script');

export interface PreviewBuild { html: string; warnings: string[] }

function inlineHtml(files: Record<string, string>, htmlPath: string, entryBundle: (src: string) => string, warnings: string[]): string {
  let html = files[htmlPath];
  // stylesheets
  html = html.replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi, (tag) => {
    const href = /href=["']([^"']+)["']/i.exec(tag)?.[1];
    if (!href || /^(https?:)?\/\//i.test(href)) return tag;
    const p = resolvePath(files, htmlPath, href);
    if (!p) { warnings.push(`Stylesheet not found: ${href}`); return ''; }
    return `<style data-file="${p}">${files[p].replace(/<\/style/gi, '<\\/style')}</style>`;
  });
  // scripts
  html = html.replace(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tag, a: string, src: string, b: string) => {
    if (/^(https?:)?\/\//i.test(src)) { warnings.push(`External script kept (needs network): ${src}`); return tag; }
    const p = resolvePath(files, htmlPath, src);
    if (!p) { warnings.push(`Script not found: ${src}`); return ''; }
    const isModule = /type=["']module["']/i.test(a + b);
    if (isModule) return `<script>${esc(entryBundle(p))}</script>`;
    return `<script>${esc(files[p])}</script>`;
  });
  return html;
}

function injectHead(html: string, head: string) {
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + head);
  return head + html;
}

export async function buildWebPreview(files: Record<string, string>, stack: StackId, storageSeed: Record<string, string> = {}): Promise<PreviewBuild> {
  const warnings: string[] = [];
  const htmlPath = Object.keys(files).find((f) => normalise(f) === 'index.html') ?? Object.keys(files).find((f) => f.endsWith('.html'));
  if (!htmlPath) throw new BundleError('No index.html found in the project.');
  const env: Record<string, string> = {};
  const envFile = files['.env'] ?? '';
  for (const line of envFile.split('\n')) {
    const m = /^\s*(VITE_[A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  const isReact = stack === 'react' || stack === 'react-ts';
  const externals: Record<string, string> = isReact
    ? {
        react: 'window.React',
        'react/jsx-runtime': '{jsx:function(t,p,k){return window.React.createElement(t,k===undefined?p:Object.assign({},p,{key:k}));},jsxs:function(t,p,k){return window.React.createElement(t,k===undefined?p:Object.assign({},p,{key:k}));},Fragment:window.React.Fragment}',
        'react-dom': 'window.ReactDOM',
        'react-dom/client': '{createRoot:window.ReactDOM.createRoot,hydrateRoot:window.ReactDOM.hydrateRoot}',
      }
    : {};
  const entryBundle = (p: string) => bundle(files, p, { externals, env, css: 'inject' });
  let html = inlineHtml(files, htmlPath, entryBundle, warnings);
  let head = `<script>window.__FG_STORAGE__=${esc(JSON.stringify(storageSeed))};</script><script>${esc(PRELUDE)}</script>`;
  if (isReact) {
    const v = await vendor();
    head += `<script>${esc(v.react)}</script><script>${esc(v.reactDom)}</script>`;
    warnings.push('Preview uses React 18 (bundled offline copy). Your exported project installs the versions in package.json.');
  }
  html = injectHead(html, head);
  return { html, warnings };
}
