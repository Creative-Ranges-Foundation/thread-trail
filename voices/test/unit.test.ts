import { Color, Raycaster, Vector3 } from 'three';
import { Avatar, storyteller } from '../src/figures.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { dist, projector, type XY } from '../src/geo.ts';
import { Player } from '../src/player.ts';
import { goal, inReach, type Place } from '../src/places.ts';
import { along, LocalGraph, pointAt } from '../src/route.ts';
import { anchor, archives, collect, people, totals, virtualReach, voices, type Ledger } from '../src/stories.ts';
import { conversation, journal, memorial, receipt } from '../src/journal.ts';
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



test('existing memorials count and stories earn once across modes and reloads', () => {
  const stops=[...places,...people];
  const saved:Ledger={[places[0].id]:'2026-12-31',unknown:'old'};
  assert.equal(collect(saved,places[0]),false);
  assert.deepEqual(totals(stops,saved),{tokens:1,knowledge:50,memorials:1});
  assert.equal(collect(saved,people[0]),true);
  const loaded=JSON.parse(JSON.stringify(saved));
  assert.equal(collect(loaded,people[0]),false);
  assert.deepEqual(totals(stops,loaded),{tokens:2,knowledge:60,memorials:1});
  for (const p of stops) collect(loaded,p);
  assert.deepEqual(totals(stops,loaded),{tokens:14,knowledge:260,memorials:3});
  assert.match(receipt(places[0],stops,loaded,-1),/Woodend complete/);
});

test('virtual auto-walk can reach every story from every other stop',async()=>{
  const stops=[...places,...people];
  for(const from of [[-138,26] as XY,...stops.map(p=>p.xy)]) for(const p of stops) {
    if(virtualReach(p,from)) continue;
    const r=await graph.walk({from,to:goal(p,from)});
    assert.ok(!r.warnings.includes('ends_short_of_destination'),p.id);
    assert.ok(virtualReach(p,pointAt(r.geometry,Math.max(0,r.lengthM-3)).at),p.id);
  }
});

test('all characters have a memorial meeting area, two questions and accurate story labels',()=>{
  for(const [i,p] of people.entries()) {
    assert.equal(voices[i].questions.length,2);
    assert.ok(places.includes(anchor(p,places)));
    const intro=conversation(i,p,0,false);
    assert.match(intro,voices[i].record?/HISTORY GUIDE/:/FICTIONAL STORY/);
    assert.doesNotMatch(intro,/data-a="save"/);
    assert.match(conversation(i,p,1,false),/data-a="save"/);
    assert.doesNotMatch(conversation(i,p,0,true),/data-a="save"/);
  }
  for (const [i,p] of places.entries()) {
    assert.ok(archives[p.id]);
    assert.match(memorial(i,p,false),/50 knowledge/);
  }
});
test('journal cannot read unseen stories at a distance',()=>{
  const stops=[...places,...people];
  for (const gps of [false,true]) {
    const html=journal(stops,{},gps,()=>false);
    assert.doesNotMatch(html,/data-a="(read|visit|save)"/);
    assert.equal(html.match(/data-a="route"/g)?.length,stops.length);
  }
});

test('each live reply replaces the previous line in either order, journal keeps both',()=>{
  people.forEach((p,i)=>{
    const v=voices[i];
    for (const last of [0,1]) {
      const html=conversation(i,p,3,false,last);
      assert.ok(html.includes(v.questions[last][1]));
      assert.ok(!html.includes(v.intro));
      assert.ok(!html.includes(v.questions[1-last][1]));
      assert.equal(html.match(/class="speech"/g)?.length,1);
      assert.match(html,/data-a="save"/);
    }
    const saved=conversation(i,p,0,true);
    assert.ok(saved.includes(v.intro));
    for(const [,a] of v.questions) assert.ok(saved.includes(a));
    assert.doesNotMatch(saved,/class="speech"/);
  });
});

test("each site has one linked guide with a sourced journal record",()=>{
  const stops=[...places,...people];
  for(const [i,site] of places.entries()) {
    const guides=voices.filter(v=>v.record?.site===site.id);
    assert.equal(guides.length,1);
    const v=guides[0], index=stops.findIndex(p=>p.id===v.id);
    assert.equal(anchor(stops[index],places),site);
    assert.ok(virtualReach(site,v.xy));
    assert.ok(memorial(i,site,true,stops).includes(v.name));
    const page=conversation(index,stops[index],0,true);
    assert.ok(page.includes(v.record!.subject));
    assert.ok(v.record!.sources.length);
    assert.match(page,/Historical sources/);
  }
});

test('both explorers have separate visible eye and heel surfaces', () => {
  for (const who of ['a','b'] as const) {
    const avatar = new Avatar(who);
    avatar.root.updateMatrixWorld(true);
    const check = (x:number,y:number,dir:number) => {
      const ray = new Raycaster(new Vector3(x,y,-2*dir),new Vector3(0,0,dir));
      const [front,behind] = ray.intersectObject(avatar.root);
      assert.ok(behind.distance-front.distance > .003, who+' overlapping faces at '+x+','+y);
    };
    for (const side of [-1,1]) {
      check(side*.089*1.32,1.43+.145*1.32,-1); // white
      check(side*.059*1.32,1.43+.13*1.32,-1);  // pupil
      check(side*.062*1.32,1.43+.155*1.32,-1); // glint
      check(side*.11,.045,1);                 // heel
    }
  }
});

test('eye colours occupy a single face through a full idle turn', () => {
  for (const who of ['a','b'] as const) {
    const avatar = new Avatar(who);
    for (let i=0;i<32;i++) {
      avatar.update(1/60,0,i*Math.PI/8);
      avatar.root.updateMatrixWorld(true);
      const head = avatar['head'];
      for (const s of [-1,1]) for (const [x,y,colour] of [
        [.089,.145,0xffffff], [.059,.13,0x5b3418], [.062,.155,0xfffbee]
      ]) {
        const point = head.localToWorld(new Vector3(s*x,y,.17));
        const origin = new Vector3(-1,1.7,3);
        const ray = new Raycaster(origin,point.clone().sub(origin).normalize());
        const [hit,next] = ray.intersectObject(avatar.root);
        assert.ok(hit.point.distanceTo(point)<1e-5);
        assert.ok(next.distance-hit.distance>.04);
        const attr = (hit.object as import('three').Mesh).geometry.getAttribute('color');
        assert.equal(new Color().fromBufferAttribute(attr,hit.face!.a).getHex(),colour);
      }
    }
  }
});

test('each textured storyteller stays in one draw with a clear eye surface', () => {
  for (const voice of voices) {
    const model = storyteller(voice);
    assert.equal(model.children.length,1);
    for (const side of [-1,1]) {
      const ray = new Raycaster(new Vector3(side*.089*1.28,1.44+.145*1.28,2),new Vector3(0,0,-1));
      const [hit,next] = ray.intersectObject(model);
      const rgb = (hit.object as import('three').Mesh).geometry.getAttribute('color');
      assert.equal(new Color().fromBufferAttribute(rgb,hit.face!.a).getHex(),0xffffff,voice.name);
      assert.ok(next.distance-hit.distance>.03,voice.name);
    }
  }
});

import { Performer, speechPose } from '../src/dialogue.ts';
test('dialogue reacts to punctuation and keeps guide delivery restrained',()=>{
  assert.equal(speechPose('Home.',5,false).mouth,0);
  assert.equal(speechPose('A birthday?',8,false).warm,true);
  assert.equal(speechPose('A birthday?',8,true).warm,false);
  assert.equal(speechPose('A birthday?',8,false).question,true);
  assert.ok(speechPose('test',41,true).gesture<speechPose('test',41,false).gesture);
});
test('all conversation models blink independently, gesture and return to rest',()=>{
  const actors=[...voices.map(v=>new Performer(storyteller(v,true),true)),
    new Performer(new Avatar('a',true).root,false),new Performer(new Avatar('b',true).root,false)];
  for(const [i,actor] of actors.entries()){
    const guide=!!voices[i]?.record;
    const mesh=actor.model.getObjectByName('features')!.children[0] as import('three').Mesh;
    const rgb=()=>mesh.geometry.attributes.color.array.slice();
    const p={mouth:0,gesture:1,warm:false,question:false};
    actor.pose(0,p,0,guide);
    const neutral=rgb();
    actor.pose(i<voices.length?2.25:4.1,p,0,guide);
    assert.notDeepEqual(rgb(),neutral);
    actor.pose(1,{...p,mouth:2},1,guide);
    if(i<voices.length){
      assert.notDeepEqual(rgb(),neutral);
      assert.ok(actor.model.getObjectByName('leftElbow')!.rotation.x<-.5);
    } else assert.deepEqual(rgb(),neutral);
    actor.pose(1,p,0,guide);
    assert.deepEqual(rgb(),neutral);
  }
});

test('every collected person can replay both questions without another reward',()=>{
  people.forEach((p,i)=>{
    assert.match(conversation(i,p,0,true),/data-a="talk"/);
    for(const last of [0,1]){
      const reply=conversation(i,p,1<<last,false,last,true);
      assert.ok(reply.includes(voices[i].questions[last][1]));
      assert.match(reply,/data-a="finish"/);
      assert.match(reply,new RegExp('data-a="ask'+(1-last)+'"'));
      assert.doesNotMatch(reply,/data-a="save"|\+10 knowledge/);
    }
  });
});

import { localStart, references } from '../src/woodend.ts';
test('virtual starts use positions inside mapped Woodend and reject unreliable fixes',()=>{
  for(const p of places){
    assert.ok(localStart(p.xy,15,m.tiles));
    assert.match(references(p),/Street View/);
    assert.ok(references(p).includes(p.lat+','+p.lng));
  }
  assert.equal(localStart([0,0],250,m.tiles),false);
  assert.equal(localStart([2000,100],10,m.tiles),false);
});

import { Splashes, waterAt } from '../src/splash.ts';
test('water follows the rendered triangles, with dry bridges and banks',()=>{
  const pond=[0,0,0,10,0,0,0,0,-10], wet=new Set([0]);
  assert.equal(waterAt(pond,wet,[2,3]),true);
  assert.equal(waterAt(pond,wet,[9,9]),false);
  assert.equal(waterAt([...pond,0,0,0,6,0,0,0,0,-6],wet,[2,3]),false);
});
test('moving feet alternate on water and ripples fade after stopping',()=>{
  const s=new Splashes(),steps:number[]=[];
  const tick=(t:number,speed:number,enabled=true)=>s.update(t,[0,0],0,speed,5,enabled,p=>{steps.push(p[0]);return true;});
  tick(1,0);assert.equal(s.root.visible,false);
  tick(2,14);tick(2.3,14);
  assert.equal(s.root.visible,true);
  assert.ok(steps[0]*steps[1]<0);
  tick(3,0);assert.equal(s.root.visible,false);
  tick(4,14,false);assert.equal(s.root.visible,false);
});
