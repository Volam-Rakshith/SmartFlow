// Deterministic SVG rendering of a workflow (used for image export and generated docs).
import type { Workflow, WFNode } from './ir';
import { normaliseBranch } from './ir';
import { NODE_H, NODE_W } from './layout';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const COLORS: Record<string, string> = {
  start: '#10b981', end: '#ef4444', input: '#0ea5e9', output: '#0ea5e9', process: '#6366f1', decision: '#f59e0b',
  condition: '#f59e0b', loop: '#8b5cf6', validation: '#14b8a6', function: '#64748b', subprocess: '#64748b', connector: '#71717a',
};

function wrap(text: string, max = 26): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > 3) { lines.length = 3; lines[2] = lines[2].slice(0, max - 1) + '…'; }
  return lines;
}

function shape(n: WFNode): string {
  const { x, y } = n; const w = NODE_W; const h = NODE_H; const c = COLORS[n.kind] ?? '#6366f1';
  const style = `fill="#ffffff" stroke="${c}" stroke-width="2"`;
  switch (n.kind) {
    case 'start': case 'end': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" ${style}/>`;
    case 'decision': case 'condition': case 'validation':
      return `<polygon points="${x + w / 2},${y - 8} ${x + w + 6},${y + h / 2} ${x + w / 2},${y + h + 8} ${x - 6},${y + h / 2}" ${style}/>`;
    case 'input': case 'output': return `<polygon points="${x + 16},${y} ${x + w},${y} ${x + w - 16},${y + h} ${x},${y + h}" ${style}/>`;
    case 'loop': return `<polygon points="${x + 16},${y} ${x + w - 16},${y} ${x + w},${y + h / 2} ${x + w - 16},${y + h} ${x + 16},${y + h} ${x},${y + h / 2}" ${style}/>`;
    case 'function': case 'subprocess': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" ${style}/><line x1="${x + 10}" y1="${y}" x2="${x + 10}" y2="${y + h}" stroke="${c}" stroke-width="2"/><line x1="${x + w - 10}" y1="${y}" x2="${x + w - 10}" y2="${y + h}" stroke="${c}" stroke-width="2"/>`;
    case 'connector': return `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${h / 2 - 6}" ${style}/>`;
    default: return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" ${style}/>`;
  }
}

export function workflowToSvg(wf: Workflow, title?: string): string {
  if (!wf.nodes.length) return '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><text x="10" y="35" font-family="sans-serif">Empty workflow</text></svg>';
  const minX = Math.min(...wf.nodes.map((n) => n.x)) - 60;
  const minY = Math.min(...wf.nodes.map((n) => n.y)) - (title ? 70 : 40);
  const maxX = Math.max(...wf.nodes.map((n) => n.x + NODE_W)) + 80;
  const maxY = Math.max(...wf.nodes.map((n) => n.y + NODE_H)) + 40;
  const byId = new Map(wf.nodes.map((n) => [n.id, n]));
  const edges = wf.edges.map((e) => {
    const s = byId.get(e.source); const t = byId.get(e.target);
    if (!s || !t) return '';
    const sx = s.x + NODE_W / 2; const sy = s.y + NODE_H; const tx = t.x + NODE_W / 2; const ty = t.y;
    let d: string;
    if (t.y <= s.y) {
      const rx = Math.max(s.x, t.x) + NODE_W + 30;
      d = `M ${s.x + NODE_W} ${s.y + NODE_H / 2} L ${rx} ${s.y + NODE_H / 2} L ${rx} ${t.y + NODE_H / 2} L ${t.x + NODE_W} ${t.y + NODE_H / 2}`;
    } else {
      const my = (sy + ty) / 2;
      d = `M ${sx} ${sy} L ${sx} ${my} L ${tx} ${my} L ${tx} ${ty}`;
    }
    const b = normaliseBranch(e.label);
    const label = b ? (b === 'yes' ? 'Yes' : 'No') : e.label ?? '';
    const lx = t.y <= s.y ? Math.max(s.x, t.x) + NODE_W + 34 : (sx + tx) / 2 + 6;
    const ly = t.y <= s.y ? (s.y + t.y) / 2 + NODE_H / 2 : (sy + ty) / 2 - 4;
    return `<path d="${d}" fill="none" stroke="#71717a" stroke-width="1.5" marker-end="url(#arrow)"/>${label ? `<text x="${lx}" y="${ly}" font-size="12" fill="#52525b">${esc(label)}</text>` : ''}`;
  });
  const nodes = wf.nodes.map((n) => {
    const lines = wrap(n.label || n.kind);
    const cy = n.y + NODE_H / 2 - ((lines.length - 1) * 14) / 2 + 4;
    return `<g>${shape(n)}${lines.map((l, i) => `<text x="${n.x + NODE_W / 2}" y="${cy + i * 14}" font-size="12" text-anchor="middle" fill="#18181b">${esc(l)}</text>`).join('')}</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}" width="${maxX - minX}" height="${maxY - minY}" font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif">
<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#71717a"/></marker></defs>
<rect x="${minX}" y="${minY}" width="${maxX - minX}" height="${maxY - minY}" fill="#fafafa"/>
${title ? `<text x="${minX + 20}" y="${minY + 32}" font-size="16" font-weight="600" fill="#18181b">${esc(title)}</text>` : ''}
${edges.join('\n')}
${nodes.join('\n')}
</svg>`;
}
