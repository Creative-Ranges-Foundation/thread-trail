// Walking routes. The rest of the game only sees RoutingProvider, so a MapQuest adapter can be added without touching it.
import { bearing, dist, project, turn, type XY } from './geo.ts';
export type Warning = 'no_footpath_data' | 'busy_road' | 'steps' | 'unpaved' | 'unmarked_crossing' | 'ends_short_of_destination';
export interface Step { text: string; at: XY; lengthM: number; turn: 'straight' | 'left' | 'right' | 'arrive'; }
export interface WalkRoute { geometry: XY[]; lengthM: number; seconds: number; steps: Step[]; warnings: Warning[]; provider: string; }
export interface RoutingProvider {
  readonly id: string;
  readonly policy: { sendsLocation: boolean; mayCache: boolean; attribution: string[] };
  walk(req: { from: XY; to: XY }): Promise<WalkRoute>;
}
type RawEdge = [a: number, b: number, cost: number, flags: number, name: string, mid: number[], side: number, off: number];
export interface WalkData { nodes: number[]; edges: RawEdge[]; }
interface Edge { a: number; b: number; cost: number; flags: number; name: string; line: XY[]; len: number; side: number; off: number; }

const pairs = (v: number[]): XY[] => { const o: XY[] = []; for (let i = 0; i < v.length; i += 2) o.push([v[i] / 100, v[i + 1] / 100]); return o; };
const length = (l: XY[]) => l.reduce((s, p, i) => i ? s + dist(l[i - 1], p) : 0, 0);
function cut(line: XY[], from: number, to: number): XY[] {           // part of a line between two distances
  if (from > to) return cut(line, to, from).reverse();
  const out: XY[] = []; let d = 0;
  const at = (i: number, k: number): XY => { const L = dist(line[i], line[i + 1]) || 1; return [line[i][0] + (line[i + 1][0] - line[i][0]) * k / L, line[i][1] + (line[i + 1][1] - line[i][1]) * k / L]; };
  for (let i = 0; i + 1 < line.length; i++) {
    const L = dist(line[i], line[i + 1]), e = d + L;
    if (e >= from && d <= to) { if (!out.length) out.push(at(i, Math.max(0, from - d))); out.push(e <= to ? line[i + 1] : at(i, to - d)); }
    d = e;
  }
  return out;
}
/** Where segments ab and cd cross, if they do. */
function meet(a: XY, b: XY, c: XY, d: XY): XY | null {
  const side = (a: XY, b: XY, p: XY) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), u = side(a, b, c), v = side(a, b, d);
  if (u * v >= 0 || side(c, d, a) * side(c, d, b) >= 0) return null; const t = u / (u - v); return [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t];
}
/** Move a line sideways; positive is left of travel. */
function shift(l: XY[], by: number): XY[] {
  return l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], L = dist(a, b) || 1; return [p[0] - (b[1] - a[1]) / L * by, p[1] + (b[0] - a[0]) / L * by]; });
}
export class LocalGraph implements RoutingProvider {
  readonly id = 'local-graph';
  readonly policy = { sendsLocation: false, mayCache: true, attribution: ['© OpenStreetMap contributors'] };
  private nodes: XY[]; private edges: Edge[]; private adj: number[][]; private crossings: XY[];
  constructor(d: WalkData, crossings: number[] = []) {
    this.crossings = pairs(crossings);
    this.nodes = pairs(d.nodes); this.adj = this.nodes.map(() => []);
    this.edges = d.edges.map(([a, b, cost, flags, name, mid, side, off], i) => {
      this.adj[a].push(i); this.adj[b].push(i);
      const line = [this.nodes[a], ...pairs(mid), this.nodes[b]]; return { a, b, cost, flags, name, line, len: length(line), side, off: off / 10 };
    });
  }
  private snap(p: XY) {
    let best = { e: 0, along: 0, d: Infinity };
    this.edges.forEach((e, i) => { let s = 0; for (let k = 0; k + 1 < e.line.length; k++) { const q = project(p, e.line[k], e.line[k + 1]), L = dist(e.line[k], e.line[k + 1]); if (q.d < best.d) best = { e: i, along: s + q.t * L, d: q.d }; s += L; } });
    return best;
  }
  /** Take out little spurs, and join each end directly when that crosses no road, so a route never overshoots and doubles back. */
  private tidy(g: XY[]) {
    for (let i = g.length - 2; i > 0; i--) if (dist(g[i - 1], g[i + 1]) < 1.5) g.splice(i, 1);
    const open = (a: XY, b: XY) => dist(a, b) < 30 && !this.edges.some(e => e.line.some((p, k) => k > 0 && meet(e.line[k - 1], p, a, b)));
    const first = g.findIndex(p => open(p, g[g.length - 1])); if (first >= 0 && first < g.length - 2) g.splice(first + 1, g.length - first - 2);
    let last = g.length - 1; while (last > 1 && !open(g[0], g[last])) last--; if (last > 1) g.splice(1, last - 1);
  }
  /** Does the line cross a busy road more than 15 m from any recorded crossing? */
  private crossesBusy(l: XY[]) {
    for (const e of this.edges) if (e.flags & 1) for (let k = 1; k < e.line.length; k++) for (let i = 1; i < l.length; i++) {
      const p = meet(e.line[k - 1], e.line[k], l[i - 1], l[i]); if (p && !this.crossings.some(q => dist(p, q) < 15)) return true;
    }
    return false;
  }
  async walk({ from, to }: { from: XY; to: XY }): Promise<WalkRoute> {
    const s = this.snap(from), t = this.snap(to), S = this.edges[s.e], T = this.edges[t.e];
    type Leg = { e: Edge; from: number; to: number }; let legs: Leg[] = [];
    if (s.e === t.e) legs = [{ e: S, from: s.along, to: t.along }];
    else {
      const best = new Map<number, number>(), via = new Map<number, number>(), open = new Set<number>();
      const f = S.cost / (S.len || 1), g = T.cost / (T.len || 1);
      best.set(S.a, s.along * f); best.set(S.b, Math.min(best.get(S.b) ?? Infinity, (S.len - s.along) * f)); open.add(S.a).add(S.b);
      const done = new Set<number>(); let end = -1, endCost = Infinity;
      while (open.size) {
        let u = -1, c = Infinity; for (const n of open) if (best.get(n)! < c) { c = best.get(n)!; u = n; }
        if (c >= endCost) break; open.delete(u); done.add(u);
        for (const [n, extra] of [[T.a, t.along * g], [T.b, (T.len - t.along) * g]]) if (n === u && c + extra < endCost) { endCost = c + extra; end = u; }
        for (const i of this.adj[u]) { const e = this.edges[i], v = e.a === u ? e.b : e.a; if (!done.has(v) && c + e.cost < (best.get(v) ?? Infinity)) { best.set(v, c + e.cost); via.set(v, i); open.add(v); } }
      }
      if (end < 0) return { geometry: [from, to], lengthM: dist(from, to), seconds: dist(from, to) / 1.2, steps: [{ text: 'Head towards the marker', at: from, lengthM: dist(from, to), turn: 'straight' }], warnings: ['no_footpath_data', 'ends_short_of_destination'], provider: this.id };
      let u = end; const back: Leg[] = [];
      while (via.has(u)) { const e = this.edges[via.get(u)!]; back.push(e.b === u ? { e, from: 0, to: e.len } : { e, from: e.len, to: 0 }); u = e.b === u ? e.a : e.b; }
      legs = [{ e: S, from: s.along, to: u === S.a ? 0 : S.len }, ...back.reverse(), { e: T, from: end === T.a ? 0 : T.len, to: t.along }];
    }
    legs = legs.filter(l => Math.abs(l.to - l.from) > .05);
    const geometry: XY[] = [from], steps: Step[] = []; let side = 1, flags = 0, before: number | null = null, name = '';
    for (const l of legs) {
      const part = cut(l.e.line, l.from, l.to), L = Math.abs(l.to - l.from); if (part.length < 2) continue;
      if (L > 5) flags |= l.e.flags;
      const b0 = bearing(part[0], part[1]), d = before == null ? 0 : turn(before, b0), way = d > .6 ? 'right' : d < -.6 ? 'left' : 'straight';
      // Unnamed scraps of junction and same-named pieces do not get their own instruction.
      if (!steps.length || (L > 12 && l.e.name !== name)) { name = l.e.name; steps.push({ text: `${steps.length ? way === 'straight' ? 'Keep on to' : `Turn ${way} onto` : 'Go along'} ${name || 'the path'}`, at: part[0], lengthM: L, turn: steps.length ? way : 'straight' }); }
      else steps[steps.length - 1].lengthM += L;
      before = bearing(part[part.length - 2], part[part.length - 1]);
      // Draw beside the road, not down the lane. Keep to one side unless the data rules it out.
      const back = l.to < l.from ? -1 : 1; if (l.e.side) side = l.e.side * back;
      if (L < 9 && l.e.off) continue;
      for (const p of l.e.off ? shift(part, l.e.off * side) : part) if (dist(p, geometry[geometry.length - 1]) > .2) geometry.push(p);
    }
    geometry.push(to); this.tidy(geometry);
    for (let i = steps.length - 1; i > 0; i--) if (along(geometry, steps[i].at).off > 8) steps.splice(i, 1);
    steps.push({ text: 'You’re here', at: to, lengthM: 0, turn: 'arrive' });
    const lengthM = length(geometry), warnings: Warning[] = [];
    if (flags & 2) warnings.push('no_footpath_data'); if (flags & 1) warnings.push('busy_road'); if (flags & 4) warnings.push('steps'); if (this.crossesBusy(geometry)) warnings.push('unmarked_crossing');
    return { geometry, lengthM, seconds: lengthM / 1.2, steps, warnings, provider: this.id };
  }
}
/** Where the player is along a route. */
export function along(line: XY[], p: XY) {
  let s = 0, best = { d: Infinity, s: 0 };
  for (let i = 0; i + 1 < line.length; i++) { const q = project(p, line[i], line[i + 1]), L = dist(line[i], line[i + 1]); if (q.d < best.d) best = { d: q.d, s: s + q.t * L }; s += L; }
  return { off: best.d, done: best.s, left: s - best.s };
}
export function pointAt(line: XY[], d: number): { at: XY; dir: number } {
  for (let i = 0; i + 1 < line.length; i++) { const L = dist(line[i], line[i + 1]); if (d <= L || i + 2 === line.length) { const k = L ? Math.min(1, d / L) : 0; return { at: [line[i][0] + (line[i + 1][0] - line[i][0]) * k, line[i][1] + (line[i + 1][1] - line[i][1]) * k], dir: bearing(line[i], line[i + 1]) }; } d -= L; }
  return { at: line[0], dir: 0 };
}
