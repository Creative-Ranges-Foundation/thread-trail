import { waterAt } from './splash.ts';
// Streams world tiles and turns them into meshes. Knows nothing about GPS or map providers.
import * as T from 'three';
import { dist, type XY } from './geo.ts';
type Tile = { roads: [number, number, string, number[]][]; areas: [string, number[]][]; buildings: [number[], number, string, string, number, number[] | 0, number[]][]; trees: [number, number, number, number][] };
const C = (h: string) => new T.Color(h);
const WALL = { house: ['#efe6d2', '#d9cbb0', '#df9360', '#9bc9b7', '#e6d3a8', '#d06640'], shop: ['#e9dcc0', '#e47c4c', '#d9b98c', '#f2ead9', '#c04b30', '#cdbfa6'], shed: ['#b9bfb8', '#a8afa6', '#c9c2ae'] }, ROOF = ['#e95427', '#3768a0', '#379474', '#b1b8bc', '#c5412d', '#738baf'];
const col = { road: C('#65738b'), verge: C('#e3c591'), path: C('#f2da9b'), rail: C('#8d7b68'), line: C('#e9edf0'), park: C('#71c947'), pitch: C('#96d864'), cemetery: C('#91bc78'), water: C('#3985eb') };
export const shade = { avatar: { value: new T.Vector3() }, eye: { value: new T.Vector3() }, cut: { value: 1 } };

/** Buildings and trees between the camera and the avatar are dithered away. Walls also get painted windows. */
function solid(windows: boolean) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: windows ? T.DoubleSide : T.FrontSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uAv: shade.avatar, uEye: shade.eye, uCut: shade.cut });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${windows ? 'attribute vec3 face;varying vec3 vFace;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nvW=(modelMatrix*wp).xyz;${windows ? 'vFace=face;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform vec3 uAv,uEye;uniform float uCut;${windows ? 'varying vec3 vFace;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if(uCut>0.){vec3 a=uAv-uEye;float t=clamp(dot(vW-uEye,a)/dot(a,a),0.,1.);float d=distance(vW,uEye+a*t);
          if(t<.97&&d<2.2){vec2 q=floor(mod(gl_FragCoord.xy,2.));if(q.x+q.y>.5||d<1.)discard;}}
        ${windows ? `float k=floor(vFace.z+.5);vec2 u=vFace.xy;
        vec3 cell=floor(vW*2.5);
        float tint=fract(dot(mod(cell,17.),vec3(.37,.63,.27)));
        diffuseColor.rgb*=mix(.79,1.08,tint);
        if(k==1.||k==2.){float w=k==1.?3.4:3.;float x=mod(u.x,w);vec2 lo=k==1.?vec2(1.1,.95):vec2(.3,.55),hi=k==1.?vec2(2.3,2.15):vec2(2.7,2.5);
          vec2 e=vec2(.11);float f=step(lo.x-e.x,x)*step(x,hi.x+e.x)*step(lo.y-e.y,u.y)*step(u.y,hi.y+e.y),g=step(lo.x,x)*step(x,hi.x)*step(lo.y,u.y)*step(u.y,hi.y);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.87,.74),f);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.035,.12,.24),vec3(.23,.57,.91),step(1.55,u.y)),g);}
        if(k>=3.){diffuseColor.rgb*=.93+.07*step(.5,fract(u.x*2.));}` : 'diffuseColor.rgb*=.72+.4*fract(dot(mod(floor(vW*2.5),17.),vec3(.21,.54,.39)));'}`);
  };
  return m;
}
const buildingMat = solid(true), treeMat = solid(false), groundMat = new T.MeshLambertMaterial({ vertexColors: true, depthTest: false, depthWrite: false });

// Fade metre-scale pixel variation at distance to avoid shimmer on the map.
export function pave(material: T.MeshLambertMaterial) {
  material.onBeforeCompile = s => {
    s.vertexShader = 'varying vec2 field;\n' + s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfield=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = 'varying vec2 field;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 tile = mod(floor(field*1.8), 113.);
      float n = fract(dot(tile,vec2(.248,.724)) + .018*tile.x*tile.y);
      diffuseColor.rgb *= 1. + (n-.5)*.21*(1.-smoothstep(35.,85.,length(vViewPosition)));
    `);
  };
}
pave(groundMat);

class Mesher {
  p: number[] = []; c: number[] = []; f: number[] = [];
  tri(a: number[], b: number[], d: number[], k: T.Color, face?: number[][]) { this.p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) this.c.push(k.r, k.g, k.b); this.f.push(...(face ? face.flat() : [0, 0, 0, 0, 0, 0, 0, 0, 0])); }
  quad(a: number[], b: number[], c: number[], d: number[], k: T.Color, face?: number[][]) { this.tri(a, b, c, k, face && [face[0], face[1], face[2]]); this.tri(a, c, d, k, face && [face[0], face[2], face[3]]); }
  geometry(face: boolean) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); if (face) g.setAttribute('face', new T.Float32BufferAttribute(this.f, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
}
const v = (p: XY, y: number) => [p[0], y, -p[1]];
const pts = (a: number[]): XY[] => { const o: XY[] = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] / 100, a[i + 1] / 100]); return o; };
function flat(m: Mesher, ring: XY[], y: number, k: T.Color, face?: (p: XY) => number[]) {
  const c = ring.map(p => new T.Vector2(...p)), rev = T.ShapeUtils.isClockWise(c); if (rev) c.reverse();
  for (const t of T.ShapeUtils.triangulateShape(c, [])) { const q = t.map(i => [c[i].x, c[i].y] as XY); m.tri(v(q[0], y), v(q[1], y), v(q[2], y), k, face && q.map(face)); }
}
function strip(m: Mesher, line: XY[], w: number, k: T.Color) {
  const L: XY[] = [], R: XY[] = [];
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], n = (s: XY, e: XY): XY => { const l = dist(s, e) || 1; return [-(e[1] - s[1]) / l, (e[0] - s[0]) / l]; };
    const n1 = n(a, i ? p : b), n2 = n(i < line.length - 1 ? p : a, b); let x = n1[0] + n2[0], y = n1[1] + n2[1]; const l = Math.hypot(x, y) || 1; x /= l; y /= l;
    const o = w / 2 / Math.max(.5, x * n1[0] + y * n1[1]); L.push([p[0] + x * o, p[1] + y * o]); R.push([p[0] - x * o, p[1] - y * o]);
  });
  for (let i = 0; i + 1 < line.length; i++) m.quad(v(R[i], 0), v(R[i + 1], 0), v(L[i + 1], 0), v(L[i], 0), k);
  for (const e of [line[0], line[line.length - 1]]) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832, b = (i + 1) / 8 * 6.2832, r = w / 2; m.tri(v(e, 0), v([e[0] + Math.cos(a) * r, e[1] + Math.sin(a) * r], 0), v([e[0] + Math.cos(b) * r, e[1] + Math.sin(b) * r], 0), k); }
}
function building(m: Mesher, [raw, h10, roof, style, seed, rect, ver]: Tile['buildings'][0]) {
  const ring = pts(raw), h = h10 / 10, pick = <X,>(a: X[], s = 0) => a[(seed >> s) % a.length];
  const wall = C(pick(WALL[style as 'house'])), top = C(pick(ROOF, 4)), k = style === 'house' ? 1 : style === 'shop' ? 2 : 3, eave = rect ? Math.max(2.6, h * .72) : h;
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], L = dist(a, b), kk = L < 2.6 && k < 3 ? 0 : k; m.quad(v(a, 0), v(b, 0), v(b, eave), v(a, eave), wall, [[0, 0, kk], [L, 0, kk], [L, eave, kk], [0, eave, kk]]); });
  if (rect) {
    let q = pts(rect); if (dist(q[0], q[1]) < dist(q[1], q[2])) q = [q[1], q[2], q[3], q[0]];
    const cx = (q[0][0] + q[2][0]) / 2, cy = (q[0][1] + q[2][1]) / 2, W = dist(q[1], q[2]), L = dist(q[0], q[1]), over = 1 + .7 / W, ov2 = 1 + .7 / L;
    const ux = (q[1][0] - q[0][0]) / L, uy = (q[1][1] - q[0][1]) / L, vx = (q[2][0] - q[1][0]) / W, vy = (q[2][1] - q[1][1]) / W;
    const at = (a: number, b: number): XY => [cx + ux * a + vx * b, cy + uy * a + vy * b], a = L / 2 * ov2, b = W / 2 * over, ridge = eave + Math.min(W * .32, 3.2), in_ = roof === 'hip' ? Math.min(W * .5, L * .46) : 0;
    // Stacked courses follow the original roof axes and hip setback.
    const levels = Math.ceil((ridge-eave)/.65);
    const fascia = top.clone().multiplyScalar(.68);
    for (let j=0; j<levels; j++) {
      const t = j/levels, x = a-in_*t, z = b*(1-t);
      const y = eave+(ridge-eave)*t, y2 = y+(ridge-eave)/levels;
      const corners = [at(-x,-z), at(x,-z), at(x,z), at(-x,z)];
      corners.forEach((q,i) => {
        const next = corners[(i+1)%4];
        m.quad(v(q,y),v(next,y),v(next,y2),v(q,y2),i%2 && !in_ ? wall : fascia);
      });
      flat(m,corners,y2,top, p=>[p[0],p[1],4]);
    }
  } else flat(m, ring, roof === 'parapet' ? h - .7 : h, roof === 'parapet' ? C('#8e9691') : top, p => [p[0], p[1], 4]);
  const awn = C(pick(['#d7372d', '#379474', '#8b949a', '#b98b5a'], 7)), post = C('#f3ead6');
  for (const i of ver) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = dist(a, b), nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L, D = 2.8, o = (p: XY, d: number): XY => [p[0] + nx * d, p[1] + ny * d];
    m.quad(v(o(a, D), 2.8), v(o(b, D), 2.8), v(b, 3.5), v(a, 3.5), awn, [[0, 0, 4], [L, 0, 4], [L, 1, 4], [0, 1, 4]]); m.quad(v(o(a, D), 2.5), v(o(b, D), 2.5), v(o(b, D), 2.8), v(o(a, D), 2.8), post);
    const n = Math.max(1, Math.round(L / 3.6)); for (let j = 0; j <= n; j++) { const p: XY = [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n], q = o(p, D - .1), s = .07; for (const [dx, dy] of [[s, 0], [0, s]]) m.quad(v([q[0] - dx, q[1] - dy], 0), v([q[0] + dx, q[1] + dy], 0), v([q[0] + dx, q[1] + dy], 2.6), v([q[0] - dx, q[1] - dy], 2.6), post); }
  }
}
function treeGeometry(kind: number, detail: number) {
  const m = new Mesher(), add = (g: T.BufferGeometry, k: string, x: number, y: number, z: number, sx = 1, sy = 1) => {
    const n = (g.index ? g.toNonIndexed() : g).getAttribute('position'), c = C(k); for (let i = 0; i < n.count; i += 3) { const q = [0, 1, 2].map(j => [n.getX(i + j) * sx + x, n.getY(i + j) * sy + y, n.getZ(i + j) * sx + z]); const s = c.clone().multiplyScalar(.9 + .13 * ((i * 7) % 5) / 4); m.tri(q[0], q[1], q[2], s); }
  };
  const block = new T.BoxGeometry(1, 1, 1);
  const y = kind ? 5 : 3.1;
  add(block, kind ? '#bea37d' : '#925230', 0, y/2, 0, .55, y);
  add(block, kind ? '#358345' : '#5b8b32', 0, y, 0, 3.6, 2.25);
  add(block, kind ? '#68b642' : '#98d93c', -.4, y+1.6, .3, 2.65, 1.35);
  if (detail) {
    add(block, '#76bd2f', 1.55, y+.6, -.6, 1.75, 1.55);
    add(block, '#bae946', -.5, y+2.55, 0, 1.55, .65);
    add(block, '#4a6f28', -1.45, y-.55, .95, 1.4, 1.55);
  }
  return m.geometry(false);
}
const TREES = [0, 1].map(k => [treeGeometry(k, 1), treeGeometry(k, 0)]);

export class World {
  group = new T.Group(); streets: { name: string; at: XY; dir: number }[] = []; stats = { build: 0, load: 0, tiles: 0, failed: 0 };
  private live = new Map<string, T.Group | 'loading'>(); private names = new Map<string, World['streets']>(); private busy = 0; private wait = new Map<string, number>();
  constructor(private base: string, private tiles: Record<string, [number, number, number, number]>) {}
  static far([a, b, c, d]: number[], p: XY) { return Math.hypot(Math.max(a - p[0], 0, p[0] - c), Math.max(b - p[1], 0, p[1] - d)); }
  onWater(at:XY){
    for(const [key,tile] of this.live){
      if(tile==='loading'||World.far(this.tiles[key],at)>.1) continue;
      const ground=tile.children[0] as T.Mesh;
      const wet:Set<number>=ground.userData.water;
      if(wet.size && waterAt(ground.geometry.attributes.position.array,wet,at)) return true;
    }
    return false;
  }
  get ready() { return !this.busy; }
  update(p: XY, radius: number) {
    const near = Object.entries(this.tiles).map(([k, b]) => [k, World.far(b, p)] as const).sort((a, b) => a[1] - b[1]);
    for (const [k, d] of near) {
      const t = this.live.get(k);
      if (!t && d < radius && this.busy < 2 && (this.wait.get(k) ?? 0) < performance.now()) this.load(k);
      if (t instanceof T.Group) for (const o of t.children) if (o instanceof T.InstancedMesh) o.geometry = TREES[o.userData.kind][d === 0 && radius < 500 ? 0 : 1];
      if (t instanceof T.Group && d > radius + 250) { t.traverse(o => { if (o instanceof T.InstancedMesh) o.dispose(); else if (o instanceof T.Mesh) o.geometry.dispose(); }); this.group.remove(t); this.live.delete(k); this.names.delete(k); this.relabel(); }
    }
    this.stats.tiles = this.live.size;
  }
  private relabel() { this.streets = [...this.names.values()].flat(); }
  private async load(k: string) {
    this.busy++; this.live.set(k, 'loading'); const t0 = performance.now();
    try {
      const r = await fetch(`${this.base}/${k}.json`); if (!r.ok) throw Error(String(r.status)); const d: Tile = await r.json(); this.stats.load += performance.now() - t0;
      await new Promise(f => setTimeout(f)); const t1 = performance.now(), g = await this.build(d); this.stats.build = Math.max(this.stats.build, performance.now() - t1);
      this.group.add(g); this.live.set(k, g);
      this.names.set(k, d.roads.filter(r => r[2] && r[0] < 2).map(r => { const l = pts(r[3]), i = Math.floor((l.length - 1) / 2), a = l[i], b = l[i + 1] ?? a; return { name: r[2], at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as XY, dir: 0, len: dist(l[0], l[l.length - 1]) }; }).filter(s => s.len > 40)); this.relabel();
    } catch { this.live.delete(k); this.stats.failed++; this.wait.set(k, performance.now() + 5000); }
    this.busy--;
  }
  private async build(d: Tile) {
    const out = new T.Group(), g = new Mesher(), b = new Mesher();
    const water=new Set<number>();
    for (const [k,r] of d.areas) {
      const start=g.p.length;
      flat(g,pts(r),0,col[k as 'park']);
      if(k==='water') for(let i=start;i<g.p.length;i+=9) water.add(i);
    }
    const lines = d.roads.map(r => [r[0], r[1] / 10, pts(r[3])] as const);
    for (const [c, w, l] of lines) if (c === 0 || c === 1) strip(g, l, w + (w > 4 ? 5 : 1), col.verge);       // decorative; routing never uses it
    for (const [c, w, l] of lines) if (c === 2) strip(g, l, w, col.path);
    for (const [c, w, l] of lines) if (c !== 2) strip(g, l, w, c === 3 ? col.rail : col.road);
    for (const [c, , l] of lines) if (c === 0) strip(g, l, .18, col.line);
    for (const x of d.buildings) building(b, x);
    await new Promise(f => setTimeout(f));
    const ground = new T.Mesh(g.geometry(false), groundMat); ground.userData.water=water; ground.renderOrder = -5; ground.receiveShadow = true; out.add(ground);
    if (b.p.length) { const m = new T.Mesh(b.geometry(true), buildingMat); m.castShadow = m.receiveShadow = true; out.add(m); }
    const M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    TREES.forEach((_, k) => {
      const list = d.trees.filter(t => t[2] === k); if (!list.length) return;
      const m = new T.InstancedMesh(TREES[k][1], treeMat, list.length); m.castShadow = true; m.userData.kind = k;
      list.forEach(([x, y, , s], i) => { const z = s / 100; m.setMatrixAt(i, M.compose(new T.Vector3(x / 100, 0, -y / 100), q.setFromAxisAngle(up, (x + y) % 4 * Math.PI / 2), new T.Vector3(z, z, z))); });
      m.computeBoundingSphere(); out.add(m);
    });
    return out;
  }
}

