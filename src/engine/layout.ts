import type { Workflow, WFNode } from './ir';
import { normaliseBranch } from './ir';

export const NODE_W = 200;
export const NODE_H = 64;
const GAP_X = 50;
const GAP_Y = 70;

/**
 * Layered (Sugiyama-style, simplified) top-to-bottom layout.
 * Back edges are ignored for layering so loops do not stretch the drawing.
 */
export function autoLayout(wf: Workflow): Workflow {
  if (!wf.nodes.length) return wf;
  const ids = wf.nodes.map((n) => n.id);
  const out = new Map<string, string[]>(ids.map((id) => [id, []]));
  const sortedEdges = [...wf.edges].sort((a, b) => rank(a.label) - rank(b.label));
  for (const e of sortedEdges) out.get(e.source)?.push(e.target);

  const start = wf.nodes.find((n) => n.kind === 'start');
  const roots = [start?.id, ...ids].filter(Boolean) as string[];
  const state = new Map<string, 0 | 1 | 2>();
  const back = new Set<string>();
  const order: string[] = [];
  const visit = (root: string) => {
    const stack: Array<[string, number]> = [[root, 0]];
    state.set(root, 1);
    order.push(root);
    while (stack.length) {
      const top = stack[stack.length - 1];
      const [n, i] = top;
      const succ = out.get(n)!;
      if (i < succ.length) {
        top[1]++;
        const s = succ[i];
        const st = state.get(s) ?? 0;
        if (st === 1) back.add(`${n}->${s}`);
        else if (st === 0) { state.set(s, 1); order.push(s); stack.push([s, 0]); }
      } else { state.set(n, 2); stack.pop(); }
    }
  };
  for (const r of roots) if (!state.get(r)) visit(r);

  // longest-path layering on the DAG (Kahn order)
  const indeg = new Map<string, number>(ids.map((id) => [id, 0]));
  for (const e of wf.edges) if (!back.has(`${e.source}->${e.target}`) && e.source !== e.target) indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
  const layer = new Map<string, number>(ids.map((id) => [id, 0]));
  const queue = order.filter((id) => indeg.get(id) === 0);
  const seen = new Set<string>();
  while (queue.length) {
    const n = queue.shift()!;
    seen.add(n);
    for (const s of out.get(n)!) {
      if (back.has(`${n}->${s}`) || s === n) continue;
      layer.set(s, Math.max(layer.get(s)!, layer.get(n)! + 1));
      indeg.set(s, indeg.get(s)! - 1);
      if (indeg.get(s) === 0) queue.push(s);
    }
  }
  // End nodes go to the bottom of their branch, never above their predecessors (already ensured).
  const layers: string[][] = [];
  for (const id of order) {
    const l = layer.get(id)!;
    (layers[l] ||= []).push(id);
  }
  // barycenter ordering sweeps
  const pos = new Map<string, number>();
  layers.forEach((ls) => ls.forEach((id, i) => pos.set(id, i)));
  const preds = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const e of sortedEdges) if (!back.has(`${e.source}->${e.target}`)) preds.get(e.target)?.push(e.source);
  for (let sweep = 0; sweep < 3; sweep++) {
    for (let l = 1; l < layers.length; l++) {
      const ls = layers[l];
      if (!ls) continue;
      const bc = new Map<string, number>();
      for (const id of ls) {
        const ps = preds.get(id)!.filter((p) => layer.get(p)! < l);
        bc.set(id, ps.length ? ps.reduce((a, p) => a + pos.get(p)! + branchBias(wf, p, id), 0) / ps.length : pos.get(id)!);
      }
      ls.sort((a, b) => bc.get(a)! - bc.get(b)!);
      ls.forEach((id, i) => pos.set(id, i));
    }
  }
  const byId = new Map<string, WFNode>(wf.nodes.map((n) => [n.id, n]));
  const widest = Math.max(...layers.filter(Boolean).map((l) => l.length));
  const totalW = widest * (NODE_W + GAP_X);
  const nodes = wf.nodes.map((n) => ({ ...n }));
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  layers.forEach((ls, l) => {
    if (!ls) return;
    const w = ls.length * (NODE_W + GAP_X);
    const x0 = (totalW - w) / 2;
    ls.forEach((id, i) => {
      const n = nodeById.get(id)!;
      const tall = byId.get(id)!.kind === 'decision' || byId.get(id)!.kind === 'validation' || byId.get(id)!.kind === 'condition';
      n.x = Math.round(x0 + i * (NODE_W + GAP_X));
      n.y = Math.round(l * (NODE_H + GAP_Y) + (tall ? -8 : 0));
    });
  });
  return { ...wf, nodes };
}

function rank(label?: string) {
  const b = normaliseBranch(label);
  return b === 'yes' ? 0 : b === 'no' ? 1 : 0.5;
}

function branchBias(wf: Workflow, from: string, to: string) {
  const e = wf.edges.find((x) => x.source === from && x.target === to);
  const b = normaliseBranch(e?.label);
  return b === 'yes' ? -0.3 : b === 'no' ? 0.3 : 0;
}
