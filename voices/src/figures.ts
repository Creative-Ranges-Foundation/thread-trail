// Stand-in characters and landmark shapes. All original, built from simple solids. None is a finished model.
import * as T from 'three';
const ramp = new T.DataTexture(new Uint8Array([120, 120, 120, 255, 200, 200, 200, 255, 255, 255, 255, 255]), 3, 1); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
const mats = new Map<string, T.Material>(); const mat = (c: string) => { if (!mats.has(c)) mats.set(c, new T.MeshToonMaterial({ color: c, gradientMap: ramp, side: T.DoubleSide })); return mats.get(c)!; };
const put = (p: T.Object3D, g: T.BufferGeometry, c: string, x = 0, y = 0, z = 0, s: [number, number, number] = [1, 1, 1]) => { const m = new T.Mesh(g, mat(c)); m.position.set(x, y, z); m.scale.set(...s); m.castShadow = true; p.add(m); return m; };
/** Join a group's own meshes into one, so a figure costs a few draws and not fifty. */
const joined = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, side: T.DoubleSide });
function join(g: T.Object3D) {
  for (const c of [...g.children]) if (!(c instanceof T.Mesh)) join(c);
  const all = g.children.filter((c): c is T.Mesh => c instanceof T.Mesh && c.material instanceof T.MeshToonMaterial); if (all.length < 2) return;
  const p: number[] = [], n: number[] = [], k: number[] = [];
  for (const m of all) { m.updateMatrix(); const q = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix), c = (m.material as T.MeshToonMaterial).color; p.push(...q.getAttribute('position').array); n.push(...q.getAttribute('normal').array); for (let i = 0; i < q.getAttribute('position').count; i++) k.push(c.r, c.g, c.b); g.remove(m); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); o.setAttribute('color', new T.Float32BufferAttribute(k, 3)); const m = new T.Mesh(o, joined); m.castShadow = true; g.add(m);
}
const ball = new T.BoxGeometry(2, 2, 2), pill = (r: number, h: number) => new T.BoxGeometry(2*r, h+2*r, 2*r);

// Tile the front of the head in one plane. Each pixel belongs to just
// one surface even with a low-precision depth buffer on mobile.
function face(head: T.Group, skin: string) {
  const skull = new T.BoxGeometry(.33,.37,.34);
  const front = skull.groups.find(g => g.materialIndex === 4)!; // +Z
  const indices = Array.from(skull.index!.array);
  indices.splice(front.start,front.count);
  skull.setIndex(indices);
  skull.clearGroups();
  put(head,skull,skin,0,.14,0);
  const xs = [-165,-96,-84,-73,-56,-44,-36,36,44,56,73,84,96,165];
  const ys = [-45,46,60,98,105,146,163,169,182,325];
  for (let i=1;i<xs.length;i++) for (let j=1;j<ys.length;j++) {
    const l=xs[i-1], r=xs[i], b=ys[j-1], t=ys[j];
    const x=Math.abs(l+r)/2, y=(b+t)/2;
    let colour=skin;
    if (x>36 && x<96 && y>98 && y<182) colour='#ffffff';
    if (x>44 && x<84 && y>105 && y<169) colour='#5b3418';
    if (x>56 && x<73 && y>146 && y<163) colour='#fffbee';
    if (x<36 && y>46 && y<60) colour='#61342b';
    const tile = new T.PlaneGeometry();
    tile.setAttribute('position',new T.Float32BufferAttribute([
      l/1000,t/1000,.17, r/1000,t/1000,.17,
      l/1000,b/1000,.17, r/1000,b/1000,.17
    ],3));
    put(head,tile,colour);
  }
}

export class Avatar {
  root = new T.Group(); private body = new T.Group(); private legs: T.Group[] = []; private knees: T.Group[] = []; private arms: T.Group[] = []; private head = new T.Group(); private tail?: T.Group; private phase = 0; private found = 0;
  readonly who: 'a' | 'b';
  constructor(who: 'a' | 'b') {
    this.who = who;
    const a = who === 'a', skin = a ? '#f0bf98' : '#c98d62', hair = a ? '#5a3524' : '#2d211d', trousers = a ? '#8b7a57' : '#b79a66';
    this.root.add(this.body);
    for (const s of [-1, 1]) {
      const hip = new T.Group(), knee = new T.Group(); hip.position.set(s * .105, .8, 0); put(hip, pill(.085, .26), trousers, 0, -.19, 0); knee.position.y = -.38; put(knee, new T.BoxGeometry(.17,.32,.17), a ? trousers : skin, 0, -.16, 0);
      // Shin, red upper and sole meet edge to edge.
      put(knee, ball, '#e43828', 0, -.335, .035, [.085, .015, .14]);
      put(knee, ball, '#f4efe3', 0, -.385, .035, [.085, .035, .14]); hip.add(knee); this.body.add(hip); this.legs.push(hip); this.knees.push(knee);
      const arm = new T.Group(); arm.position.set(s * .27, 1.22, 0); arm.rotation.z = s * .14; put(arm, pill(.084, .2), '#e43828', 0, -.14, 0); put(arm, ball, '#f8eed8', 0, -.29, 0, [.075, .035, .075]); put(arm, pill(.05, .12), skin, 0, -.39, .02); put(arm, ball, '#0f1c2b', 0, -.49, .03, [.055, .06, .06]); this.body.add(arm); this.arms.push(arm);
    }
    put(this.body, pill(.205, .3), '#e43828', 0, 1.05, 0, [1, 1, .78]); put(this.body, ball, '#a81d25', 0, 1.32, -.06, [.19, .1, .15]);
    // Backpack, worn on the back (the figure faces +z)
    const box = new T.BoxGeometry(1, 1, 1, 2, 2, 2); put(this.body, box, '#638234', 0, 1.09, -.24, [.34, .42, .2]); put(this.body, box, '#374c25', 0, 1, -.36, [.25, .19, .07]); put(this.body, pill(.04, .22), '#6f7547', 0, 1.33, -.23).rotation.z = Math.PI / 2;
    put(this.body, box, '#0f1c2b', 0, 1.18, -.345, [.2, .075, .02]); for (let i = 0; i < 4; i++) put(this.body, ball, '#e0323a', Math.cos(i * 1.57) * .038, 1.02 + Math.sin(i * 1.57) * .038, -.4, [.035, .035, .01]); put(this.body, ball, '#191513', 0, 1.02, -.408, [.014, .014, .01]);
    for (const side of [-1, 1]) {
      put(this.body, box, '#425132', side*.152, 1.13, .17, [.063,.47,.045]);
      put(this.body, box, '#ffbd4a', side*.152, 1.02, .2, [.068,.065,.02]);
    }
    put(this.body, box, '#81252a', 0, .82, 0, [.425,.09,.33]);
    const h = this.head; h.position.y = 1.43; h.scale.setScalar(1.32); this.body.add(h); face(h, skin); put(h, ball, hair, 0, .17, -.035, [.182, .185, .172]);
    for (const s of [-1, 1]) {
      put(h, ball, skin, s * .163, .13, 0, [.025, .04, .03]);
    }
    put(h, ball, '#f4efe3', 0, .29, -.01, [.2, .08, .2]); put(h, ball, '#e43828', 0, .225, .2, [.13, .016, .13]); put(h, ball, '#e43828', 0, .375, -.01, [.022, .014, .022]);
    put(h, box, '#db3322', 0, .3, .192, [.078,.08,.018]);
    if (a) { const t = this.tail = new T.Group(); t.position.set(0, .2, -.22); put(t, ball, '#e43828', 0, 0, 0, [.04, .04, .04]); put(t, pill(.068, .25), hair, 0, -.15, -.05).rotation.x = .3; h.add(t); }
    else for (let i = -2; i < 3; i++) put(h, new T.BoxGeometry(.06, .1, .045), hair, i * .055, .07, -.17).rotation.x = 0;
    join(this.root);
  }
  discover() { this.found = 1.8; }
  /** speed in metres a second. Stride length sets the pace, so feet do not slide. */
  update(dt: number, speed: number, t: number) {
    const run = Math.min(1, Math.max(0, (speed - 2.2) / 1.6)), amp = Math.min(1, speed / 1.1) * (.5 + run * .35), stride = 1.35 + run * 1.1; this.phase += dt * Math.min(speed, 6) / stride * 2 * Math.PI;
    const s = Math.sin(this.phase), idle = 1 - Math.min(1, speed / .6);
    [1, -1].forEach((k, i) => { this.legs[i].rotation.x = -s * k * amp; this.knees[i].rotation.x = Math.max(0, Math.sin(this.phase * 1 + (k > 0 ? 2.2 : 5.34))) * amp * 1.5; this.arms[i].rotation.x = s * k * amp * .9 - run * .5 + idle * Math.sin(t * 1.4 + i) * .03; });
    this.body.position.y = Math.abs(Math.cos(this.phase)) * .045 * amp * 2 - .02 * amp; this.body.rotation.x = .04 * amp + run * .16; this.head.rotation.y = idle * Math.sin(t * .5) * .35; this.head.rotation.x = 0;
    if (this.tail) this.tail.rotation.set(-.25 * amp + .1 * Math.sin(this.phase * 2) * amp, 0, s * .18 * amp + idle * Math.sin(t) * .04);
    if (this.found > 0) { this.found -= dt; const k = Math.min(1, (1.8 - this.found) * 3, this.found * 3); this.arms[1].rotation.x = -2.4 * k; this.head.rotation.x = -.3 * k; this.head.rotation.y = 0; }
  }
}
/** Clock tower stand-in, from register descriptions and photos: 18.3 m, square, tapered. Widths are estimates. */
export function clockTower() {
  const g = new T.Group(), cream = '#eadfb9', trim = '#f5edd2', dark = '#39424a', dome = '#66776a';
  const shaft = (b: number, t: number, y0: number, y1: number, c = cream) => { const m = put(g, new T.CylinderGeometry(t / Math.SQRT2, b / Math.SQRT2, y1 - y0, 4, 1), c, 0, (y0 + y1) / 2, 0); m.rotation.y = Math.PI / 4; return m; };
  put(g, new T.CylinderGeometry(4.6, 4.6, .5, 24), '#6f8f55', 0, .25, 0); put(g, new T.CylinderGeometry(3.9, 3.9, .54, 24), '#b98b7a', 0, .27, 0);
  shaft(5.4, 4.8, 0, 6.5); shaft(5.3, 5.3, 6.5, 6.8, trim); shaft(4.9, 4.9, 6.8, 7.1, trim); shaft(4.3, 2.95, 7.1, 16.9); shaft(3.5, 3.5, 16.9, 17.1, trim); shaft(3.2, 3.2, 17.1, 17.25, trim);
  put(g, new T.CylinderGeometry(1.2, 1.3, .4, 8), cream, 0, 17.4, 0); put(g, new T.SphereGeometry(1.15, 16, 8, 0, 6.2832, 0, 1.571), dome, 0, 17.55, 0, [1, .66, 1]); put(g, new T.CylinderGeometry(.04, .05, 2.6, 6), '#e6e6e6', 0, 19.5, 0);
  for (let i = 0; i < 4; i++) {
    const s = new T.Group(); s.rotation.y = i * Math.PI / 2; g.add(s);
    put(s, new T.BoxGeometry(1.3, 1.1, .08), dark, 0, 2.7, 2.6); put(s, new T.BoxGeometry(.8, .4, .08), dark, 0, 3.7, 2.55);
    put(s, new T.BoxGeometry(.95, 1.9, .1), dark, 0, 14.3, 1.62); put(s, new T.CylinderGeometry(1, .8, .25, 16, 1, false, -Math.PI / 2, Math.PI), trim, 0, 13.1, 1.68);
    const rail = new T.CylinderGeometry(.95, .95, .8, 12, 1, true, -Math.PI / 2, Math.PI), r = new T.Mesh(rail, new T.MeshBasicMaterial({ color: '#20262b', wireframe: true })); r.position.set(0, 13.6, 1.68); s.add(r);
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.translate(64, 64); x.fillStyle = '#20262b'; x.beginPath(); x.arc(0, 0, 64, 0, 7); x.fill(); x.fillStyle = '#fbf7ea'; x.beginPath(); x.arc(0, 0, 57, 0, 7); x.fill(); x.fillStyle = x.strokeStyle = '#20262b';
    for (let h = 0; h < 12; h++) { x.save(); x.rotate(h * Math.PI / 6); x.fillRect(-3, -53, 6, h % 3 ? 9 : 15); x.restore(); } const now = new Date(), hr = (now.getHours() % 12 + now.getMinutes() / 60) * Math.PI / 6, mn = now.getMinutes() * Math.PI / 30; x.lineCap = 'round'; for (const [a, l, w] of [[hr, 28, 7], [mn, 42, 5]]) { x.lineWidth = w; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.sin(a) * l, -Math.cos(a) * l); x.stroke(); }
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const f = new T.Mesh(new T.CircleGeometry(.95, 24), new T.MeshBasicMaterial({ map: tx })); f.position.set(0, 16, 1.62); s.add(f);
  }
  join(g); return g;
}
/** General shapes for places without a checked model. */
export function general(kind: string) {
  const g = new T.Group(), s = '#cfc6b4';
  if (kind === 'stone') { put(g, new T.BoxGeometry(2, 1.65, 2), '#a89f8c', 0, .7, 0, [1.2, .9, .7]); put(g, new T.BoxGeometry(.9, .5, .06), '#4a3d2c', 0, .8, .66).rotation.x = -.25; }
  else { put(g, new T.BoxGeometry(2.6, .3, 2.6), s, 0, .15, 0); put(g, new T.BoxGeometry(1.7, .9, 1.7), s, 0, .75, 0); put(g, new T.CylinderGeometry(.42, .72, 3.2, 4), s, 0, 2.8, 0).rotation.y = Math.PI / 4; put(g, new T.ConeGeometry(.42, .5, 4), s, 0, 4.65, 0).rotation.y = Math.PI / 4; }
  join(g); return g;
}


// Low-cost, original voxels. Uniforms indicate service only, with no rank or unit insignia.
export function storyteller(v: import('./stories.ts').Voice) {
  const g = new T.Group(), cube = new T.BoxGeometry();
  const block = (c:string, x:number,y:number,z:number,w:number,h:number,d:number) =>
    put(g,cube,c,x,y,z,[w,h,d]);
  const {outfit:o,skin,hair,shirt} = v, uniform = ['army','navy','air'].includes(o);
  const trousers = o === 'army' ? '#48532e' : '#233449';
  for (const side of [-1,1]) {
    block(trousers,.125*side,.44,0,.22,.76,.27);
    block('#322628',.125*side,.09,.04,.23,.18,.35);
    block(shirt,.33*side,1.14,0,.15,.45,.25);
    block(skin,.33*side,.83,0,.14,.21,.21);
  }
  block(shirt,0,1.08,0,.5,.65,.32);
  block(skin,0,1.6,0,.46,.45,.43);
  block(hair,0,1.82,-.02,.5,.15,.46);
  block(hair,0,1.62,-.18,.49,.37,.12);
  for (const s of [-1,1]) {
    block('#251e23',s*.087,1.61,.22,.045,.065,.015);
    if (o==='doctor'||o==='mum'||o==='shop') block(hair,s*.235,1.58,-.035,.065,.41,.31);
    if (o==='doctor') block('#19505a',s*.09,1.27,.17,.03,.26,.03);
    if (uniform) block('#ccd2bc',s*.126,1.225,.168,.13,.026,.018);
  }
  block('#773e39',0,1.48,.22,.095,.017,.015);
  if (o==='doctor') block('#569195',0,1.14,.18,.19,.065,.05);
  if (o==='butcher'||o==='shop') {
    block(o==='shop'?'#1b5a54':'#fff4dc',0,1,.18,.39,.61,.04);
    block('#b78557',0,.98,.21,.23,.12,.03);
  }
  if (uniform||o==='dad') {
    block(o==='navy'?'#f8f4e8':shirt,0,1.905,0,.55,.16,.5);
    block(trousers,0,1.84,.21,.51,.045,.25);
    block('#efc45b',0,1.92,.26,.074,.056,.02);
  }
  if (o==='guide') {
    // Gold lanyard, visitor badge and a pocket notebook.
    for(const side of [-1,1]) block('#ffc856',side*.055,1.27,.17,.022,.27,.018).rotation.z=side*-.33;
    block('#ffecc0',0,1.085,.18,.125,.135,.024);
    block('#0b3449',0,1.1,.195,.082,.03,.01);
    block('#813329',.335,.78,.13,.22,.285,.08);
    block('#fce5bd',.335,.78,.18,.165,.22,.014);
  }
  if (o==='army') for(const x of [-.16,.04,.17]) block('#424c30',x,1.08+x*.4,.165,.09,.075,.02);
  join(g);
  return g;
}
