import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { dist, projector, type XY } from '../src/geo.ts';
import { Player } from '../src/player.ts';
import { goal, inReach, type Place } from '../src/places.ts';
import { along, LocalGraph } from '../src/route.ts';
const read = (f: string) => JSON.parse(readFileSync(new URL(`../world/${f}`, import.meta.url), 'utf8'));
const m = read('manifest.json'), graph = new LocalGraph(read('walk.json'), m.crossings), places: Place[] = m.places;

test('phone and pipeline agree on coordinates within 5 cm', () => {
  const p = projector(m.origin);
  for (const [lng, lat, x, y] of read('coords-check.json')) assert.ok(dist(p(lng, lat), [x, y]) < .05);
});
test('trail routes are connected, a sensible length and carry warnings', async () => {
  let from = goal(places[0], [0, 0]);
  for (const p of places.slice(1)) {
    const to = goal(p, from), r = await graph.walk({ from, to }), straight = dist(from, to);
    assert.ok(r.lengthM >= straight && r.lengthM < straight * 1.6, `${r.lengthM} against ${straight}`); assert.deepEqual(r.geometry.at(-1), to);
    for (let k = 1; k < r.geometry.length; k++) assert.ok(dist(r.geometry[k - 1], r.geometry[k]) < 120, 'gap in route');
    assert.ok(r.warnings.includes('no_footpath_data')); from = to;
  }
});
test('from the RSL the tower is seen without crossing High Street', async () => {
  const t = places[1], from = goal(places[0], [0, 0]), to = goal(t, from), r = await graph.walk({ from, to });
  assert.ok(to[0] < -25); assert.ok(inReach(t, to, 0)); assert.ok(!r.warnings.includes('unmarked_crossing')); assert.ok(along(r.geometry, t.xy).off > 20);
});
test('crossing High Street away from a recorded crossing gives a warning', async () => {
  const r = await graph.walk({ from: [-29, 4], to: [27, 3] }); assert.ok(r.warnings.includes('unmarked_crossing'));
});
test('discovery opens inside its distance only', () => {
  const t = places[1];
  assert.ok(inReach(t, [49, 0], 0)); assert.ok(!inReach(t, [51, 0], 0)); assert.ok(inReach(t, [85, 0], 100)); assert.ok(!inReach(t, [91, 0], 100));
});
const walk = (p: Player, at: (t: number) => XY, secs: number, noise: number, t0 = 0) => {
  let seed = 7; const n = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - .5) * 2 * noise; };
  let moved = 0, last = p.pos;
  for (let t = t0; t < t0 + secs; t++) { const a = at(t); p.fix({ at: [a[0] + n(), a[1] + n()], acc: Math.max(5, noise), t: t + 1 }); for (let i = 0; i < 30; i++) p.follow(1 / 30); moved += dist(last, p.pos); last = [...p.pos]; }
  return moved;
};
test('GPS noise: walks straight, then stands still', () => {
  const p = new Player(); walk(p, t => [0, t * 1.3], 60, 6);
  assert.ok(dist(p.pos, [0, 78]) < 10, `ended ${p.pos}`); assert.ok(Math.abs(p.heading) < .5, `heading ${p.heading}`);
  walk(p, () => [0, 78], 40, 4, 60);
  const wander = walk(p, () => [0, 78], 30, 4, 100); assert.ok(wander < 8, `wandered ${wander}`);
});
test('impossible jumps are ignored', () => {
  const p = new Player(); walk(p, () => [0, 0], 10, 0);
  assert.equal(p.fix({ at: [400, 0], acc: 10, t: 12 }), false);
});
