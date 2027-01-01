import { dist, type XY } from './geo.ts';
export interface Place { lat?:number; lng?:number; id: string; name: string; kind: string; xy: XY; approx: boolean; trigger: number; note: string; facts: string[]; sources: [string, string][]; views?: { xy: XY; checked: boolean }[]; }
/** The agreed rule: close is enough. Rough positions and weak GPS widen it. */
export const reach = (p: Place, acc: number) => p.trigger + (p.approx ? 80 : 0) + Math.min(acc, 40);
export const inReach = (p: Place, at: XY, acc: number) => dist(p.xy, at) <= reach(p, acc);
/** Where a route should finish: the nearest safe viewing point if there are any. */
export const goal = (p: Place, from: XY): XY => p.views?.map(v => v.xy).sort((a, b) => dist(a, from) - dist(b, from))[0] ?? p.xy;

