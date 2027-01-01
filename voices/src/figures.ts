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
  for (const m of all) { m.updateMatrix(); const q = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix), c = (m.material as T.MeshToonMaterial).color; p.push(...q.getAttribute('position').array); n.push(...q.getAttribute('normal').array); const colours = q.getAttribute('color');
    if (colours) k.push(...colours.array);
    else for (let i = 0; i < q.getAttribute('position').count; i++) k.push(c.r, c.g, c.b);
    g.remove(m); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); o.setAttribute('color', new T.Float32BufferAttribute(k, 3)); const m = new T.Mesh(o, joined); m.castShadow = true; g.add(m);
}
const ball = new T.BoxGeometry(2, 2, 2), pill = (r: number, h: number) => new T.BoxGeometry(2*r, h+2*r, 2*r);

const unit = new T.BoxGeometry();
const shade = (colour:string, gain:number) => '#'+new T.Color(colour).multiplyScalar(gain).getHexString();
function detail(group:T.Object3D, colour:string,x:number,y:number,z:number,w:number,h:number,d:number) {
  return put(group,unit,colour,x,y,z,[w,h,d]);
}

// Bake low-contrast pixel patches into the cloth, without extra draw calls,
// texture downloads or time-dependent noise. Each pair of triangles is one tile.
function fabric(mesh:T.Mesh, colour:string, step=.064, contrast=.16) {
  mesh.geometry.computeBoundingBox();
  const size = mesh.geometry.boundingBox!.getSize(new T.Vector3()).multiply(mesh.scale);
  const cells = (n:number) => Math.max(1,Math.round(n/step));
  const geo = new T.BoxGeometry(size.x,size.y,size.z,cells(size.x),cells(size.y),cells(size.z)).toNonIndexed();
  const rgb:number[] = [], base = new T.Color(colour);
  let seed = base.getHex() + 31*Math.round(mesh.position.x*100);
  for (let i=0;i<geo.attributes.position.count;i+=6) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    const gain = 1+contrast*((seed>>>30)-1.5);
    for(let k=0;k<6;k++) rgb.push(base.r*gain,base.g*gain,base.b*gain);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  mesh.geometry=geo;
  mesh.scale.setScalar(1);
}

// Tile the front of the head in one plane. Each pixel belongs to just
// one surface even with a low-precision depth buffer on mobile.
function face(head: T.Group, skin: string, hair:string, chat=false) {
  const skull = new T.BoxGeometry(.33,.37,.34);
  const front = skull.groups.find(g => g.materialIndex === 4)!; // +Z
  const indices = Array.from(skull.index!.array);
  indices.splice(front.start,front.count);
  skull.setIndex(indices);
  skull.clearGroups();
  put(head,skull,skin,0,.14,0);
  // Isolate the face colours for conversation without touching the trail mesh.
  const tiles = chat ? new T.Group() : head;
  if (chat) { tiles.name='features'; head.add(tiles); }
  const xs = [-165,-96,-84,-73,-56,-44,-36,36,44,56,73,84,96,165];
  if(chat) xs.splice(7,0,-23,23);
  const ys = [-45,46,60,98,105,146,163,169,182,325];
  if(chat) { ys.splice(1,0,19,32); ys.splice(5,0,71); ys.splice(8,0,133); }
  for (let i=1;i<xs.length;i++) for (let j=1;j<ys.length;j++) {
    const l=xs[i-1], r=xs[i], b=ys[j-1], t=ys[j];
    const x=Math.abs(l+r)/2, y=(b+t)/2;
    let colour=skin;
    if (x>36 && x<96 && y>98 && y<182) colour='#ffffff';
    if (x>44 && x<84 && y>105 && y<169) colour='#5b3418';
    if (x>44 && x<84 && y>146 && y<169) colour='#302024';
    if (x>36 && x<96 && y>169 && y<182) colour=shade(hair,.48);
    if (x>96 && y>98 && y<105) colour=shade(skin,.84);
    if (x>56 && x<73 && y>146 && y<163) colour='#fffbee';
    if (x<36 && y>46 && y<60) colour='#61342b';
    const tile = new T.PlaneGeometry();
    tile.setAttribute('position',new T.Float32BufferAttribute([
      l/1000,t/1000,.17, r/1000,t/1000,.17,
      l/1000,b/1000,.17, r/1000,b/1000,.17
    ],3));
    put(tiles,tile,colour);
  }
  detail(head,shade(skin,.93),0,.093,.181,.033,.037,.026);
  for (const side of [-1,1]) {
    const brow = detail(head,shade(hair,.72),side*.067,.195,.18,.074,.016,.022);
    brow.rotation.z=-side*.075;
    if(chat) {
      const pivot = new T.Group();
      pivot.name='brow'+side;
      pivot.position.copy(brow.position);
      brow.position.set(0,0,0);
      head.add(pivot);
      pivot.add(brow);
    }
    detail(head,skin,side*.178,.124,.059,.043,.075,.046);
    detail(head,shade(skin,.68),side*.198,.122,.063,.014,.041,.026);
    for(let i=0;i<3;i++)
      detail(head,shade(hair,[1.32,.81,1.08][i]),side*.17,.194-i*.006,.14-i*.054,.037,.09+i*.013,.054);
  }

}

export class Avatar {
  root = new T.Group(); private body = new T.Group(); private legs: T.Group[] = []; private knees: T.Group[] = []; private arms: T.Group[] = []; private head = new T.Group(); private tail?: T.Group; private phase = 0; private found = 0;
  readonly who: 'a' | 'b';
  constructor(who: 'a' | 'b', chat=false) {
    this.who = who;
    const a = who === 'a', skin = a ? '#f0bf98' : '#c98d62', hair = a ? '#5a3524' : '#2d211d', trousers = a ? '#8b7a57' : '#b79a66';
    this.root.add(this.body);
    for (const s of [-1, 1]) {
      const hip = new T.Group(), knee = new T.Group(); hip.position.set(s * .105, .8, 0); fabric(put(hip, pill(.085, .26), trousers, 0, -.19, 0),trousers); knee.position.y = -.38; put(knee, new T.BoxGeometry(.163,.32,.163), a ? trousers : skin, 0, -.16, 0);
      detail(hip,shade(trousers,.64),s*.085,-.172,0,.024,.142,.138);
      detail(hip,shade(trousers,1.25),s*.092,-.13,0,.03,.042,.145);
      detail(knee,'#815136',0,-.059,.089,.12,.105,.028);
      detail(knee,'#b87948',0,-.059,.106,.089,.069,.016);
      detail(knee,'#433b36',0,-.261,0,.179,.08,.179);
      detail(knee,'#e7b661',0,-.266,.093,.091,.022,.017);
      // Shin, red upper and sole meet edge to edge.
      put(knee, ball, '#e43828', 0, -.335, .035, [.085, .015, .14]);
      put(knee, ball, '#f4efe3', 0, -.385, .035, [.085, .035, .14]); detail(knee,'#af2926',0,-.311,.129,.157,.032,.085);
      for(const z of [.111,.15]) detail(knee,'#ffe6b8',0,-.29,z,.106,.013,.019);
      hip.add(knee); this.body.add(hip); this.legs.push(hip); this.knees.push(knee);
      const arm = new T.Group(); arm.position.set(s * .27, 1.22, 0); arm.rotation.z = s * .14; fabric(detail(arm,'#e43828',0,-.114,0,.168,.316,.168),'#e43828');
      detail(arm,'#ffbe54',0,-.195,0,.175,.026,.175);
      detail(arm,'#fff0ce',0,-.298,0,.174,.052,.174);
      detail(arm,skin,0,-.377,.02,.10,.106,.1);
      detail(arm,'#374856',0,-.421,.02,.124,.045,.122);
      detail(arm,'#55cfce',s*.062,-.42,.02,.022,.034,.054);
      detail(arm,'#263a48',-s*.052,-.478,.076,.045,.071,.055);
       put(arm, ball, '#0f1c2b', 0, -.49, .03, [.055, .06, .06]); this.body.add(arm); this.arms.push(arm);
    }
    fabric(put(this.body, pill(.205, .3), '#e43828', 0, 1.05, 0, [1, 1, .78]),'#e43828');
    detail(this.body,'#7e2326',0,1.12,.163,.038,.52,.019);
    detail(this.body,'#ffca61',0,1.245,.18,.036,.066,.026);
    detail(this.body,'#173e47',0,1.36,.16,.185,.09,.045);
     put(this.body, ball, '#a81d25', 0, 1.32, -.06, [.19, .1, .15]);
    // Backpack, worn on the back (the figure faces +z)
    const box = new T.BoxGeometry(1, 1, 1, 2, 2, 2); fabric(detail(this.body,'#638234',0,1.09,-.24,.34,.42,.2),'#638234',.053);
    detail(this.body,'#886039',0,1.26,-.358,.43,.108,.11);
    for(const side of [-1,1]) {
      detail(this.body,'#432e27',side*.13,1.26,-.358,.042,.124,.129);
      detail(this.body,'#ffbd4a',side*.13,1.26,-.426,.033,.042,.017);
      detail(this.body,'#334926',side*.167,1.005,-.255,.063,.183,.126);
      detail(this.body,'#91ae53',side*.167,1.073,-.255,.072,.053,.143);
    }
     put(this.body, box, '#374c25', 0, 1, -.36, [.25, .19, .07]); put(this.body, pill(.04, .22), '#6f7547', 0, 1.33, -.23).rotation.z = Math.PI / 2;
    put(this.body, box, '#0f1c2b', 0, 1.18, -.345, [.2, .075, .02]); for (let i = 0; i < 4; i++) put(this.body, ball, '#e0323a', Math.cos(i * 1.57) * .038, 1.02 + Math.sin(i * 1.57) * .038, -.4, [.035, .035, .01]); put(this.body, ball, '#191513', 0, 1.02, -.408, [.014, .014, .01]);
    for (const side of [-1, 1]) {
      detail(this.body,'#982321',side*.075,.948,.169,.089,.104,.024);
      detail(this.body,'#ff8050',side*.075,.983,.184,.096,.028,.018);
      detail(this.body,'#fff1ce',side*.153,1.28,.198,.045,.047,.019);
      put(this.body, box, '#425132', side*.152, 1.13, .17, [.063,.47,.045]);
      put(this.body, box, '#ffbd4a', side*.152, 1.02, .2, [.068,.065,.02]);
    }
    put(this.body, box, '#81252a', 0, .82, 0, [.425,.09,.33]);
    const h = this.head; h.position.y = 1.43; h.scale.setScalar(1.32); this.body.add(h); h.name="head"; face(h, skin, hair,chat); put(h, ball, hair, 0, .17, -.035, [.182, .185, .172]);
    fabric(detail(h,'#f4efe3',0,.29,-.01,.4,.16,.4),'#f4efe3',.05,.075);
    detail(h,'#b82a27',0,.222,-.01,.409,.026,.407);
    detail(h,'#af2424',0,.246,-.216,.21,.044,.022);
    detail(h,'#ffca61',0,.246,-.234,.052,.038,.02);
    detail(h,'#ffd45e',0,.302,.208,.032,.033,.021).rotation.z=.785;
    put(h, ball, '#e43828', 0, .225, .2, [.13, .016, .13]); put(h, ball, '#e43828', 0, .375, -.01, [.022, .014, .022]);
    put(h, box, '#db3322', 0, .3, .192, [.078,.08,.018]);
    if (a) { const t = this.tail = new T.Group(); t.position.set(0, .2, -.22); put(t, ball, '#e43828', 0, 0, 0, [.04, .04, .04]); detail(t,hair,0,-.15,-.05,.136,.386,.136).rotation.x = .3; for(const side of [-1,1]) detail(t,shade(hair,side<0?1.42:.72),side*.046,-.19,-.132,.052,.32,.055).rotation.x=.3;
      h.add(t); }
    else for (let i = -2; i < 3; i++) put(h, new T.BoxGeometry(.055, .1, .045), shade(hair,1.3+i*.24), i * .055, .065+Math.abs(i)*.009, -.201).rotation.x = 0;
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
export function storyteller(v: import('./stories.ts').Voice, chat=false) {
  const g = new T.Group(), cube = new T.BoxGeometry();
  // Keep articulated parts separate only in the conversation view.
  let parent=g;
  const joint=(name:string,x:number,y:number) => {
    if (!chat) return g;
    const pivot=new T.Group();
    pivot.name=name;
    pivot.position.set(x,y,0);
    g.add(pivot);
    return pivot;
  };
  const neck=joint('head',0,1.44);
  const arms=[joint('left',-.33,1.31),joint('right',.33,1.31)];
  const elbows=[joint("leftElbow",-.33,1.085),joint("rightElbow",.33,1.085)];
  const block = (c:string, x:number,y:number,z:number,w:number,h:number,d:number) =>
    put(parent,cube,c,x-parent.position.x,y-parent.position.y,z,[w,h,d]);
  const {outfit:o,skin,hair,shirt} = v, uniform = ['army','navy','air'].includes(o);
  const trousers = o === 'army' ? '#48532e' : '#233449';
  for (const side of [-1,1]) {
    const x=.125*side, arm=.33*side;
    fabric(block(trousers,x,.47,0,.22,.66,.27),trousers,.075,.19);
    block('#322628',x,.095,.04,.23,.11,.35);
    block('#171923',x,.02,.04,.234,.04,.355);
    block('#654838',x,.14,.18,.18,.042,.084);
    for (const y of [.081,.114]) block('#ae845a',x,y,.223,.115,.014,.021);
    block(shade(trousers,.64),side*.229,.5,0,.041,.204,.196);
    block(shade(trousers,1.58),side*.238,.57,0,.045,.049,.205);
    block(shade(trousers,1.55),x,.197,0,.228,.069,.282);
    parent=arms[side<0?0:1];
    if(chat) {
      fabric(block(shirt,arm,1.219,0,.15,.292,.25),shirt,.066);
      parent=elbows[side<0?0:1];
      fabric(block(shirt,arm,1.034,0,.147,.158,.242),shirt,.066);
    } else fabric(block(shirt,arm,1.16,0,.15,.41,.25),shirt,.066);
    block(shade(shirt,.6),arm,.934,0,.157,.042,.258);
    block(shade(shirt,1.36),arm,.983,0,.155,.025,.256);
    block(skin,arm,.82,0,.14,.186,.21);
    block(shade(skin,.91),arm-side*.056,.812,.108,.052,.081,.06);
    if(side<0) {
      block('#403436',arm,.885,0,.15,.038,.218);
      block('#a9e2e8',arm-.077,.885,0,.022,.045,.069);
    }
    parent=g;
  }
  fabric(block(shirt,0,1.08,0,.5,.65,.32),shirt,.064,o==='army'?.29:.13);
  block('#453128',0,.786,0,.51,.073,.335);
  block('#e5ad5c',0,.788,.177,.091,.054,.029);
  const head=new T.Group();
  head.position.y=1.44;
  head.scale.setScalar(1.28);
  face(head,skin,hair,chat);
  parent=neck;
  head.position.y-=neck.position.y;
  // Bake the static head into the same draw call as the outfit.
  head.updateMatrix();
  for(const part of [...head.children]) {
    part.applyMatrix4(head.matrix);
    neck.add(part);
  }
  fabric(block(hair,0,1.655,-.133,.479,.411,.195),hair,.065,.23);
  const capped=uniform||o==='dad', long=['mum','shop','doctor'].includes(o);
  const style=parseInt(hair.slice(-2),16)%3;
  for(let i=-3;i<=3;i++) {
    const lift=capped?0:v.id==='guide-remembers' ? .057-.016*Math.abs(i) :
      v.id==='guide-tower' ? .012 : ((i+4+style*2)%3)*.022;
    const depth=capped?.405:.48;
    block(shade(hair,[.68,1.42,1.04,1.7][(i+4+style)%4]),i*.07,1.804+lift,-.008,.07,.151+lift,depth);
    if (!capped) block(shade(hair,1.48+lift*9),i*.07,1.772+lift,.24,.069,.068,.052);
  }
  if(v.id==='guide-rsl') {
    block(hair,-.185,1.432,-.115,.138,.411,.237);
    block('#e0aa47',-.195,1.695,.222,.07,.037,.039);
  }
  if(v.id==='guide-remembers'||o==='doctor') {
    for(const side of [-1,1]) {
      const x=side*.084;
      for(const y of [1.551,1.678]) block('#493533',x,y,.247,.151,.014,.02);
      for(const end of [-1,1]) block('#493533',x+end*.068,1.614,.247,.015,.113,.02);
    }
    block('#493533',0,1.631,.247,.023,.015,.02);
  }
  if(long) block(hair,0,1.35,-.19,.388,.3,.155);
  if(o==='mum') block(hair,0,1.818,-.246,.277,.236,.22);
  if(o==='butcher') block(hair,0,1.531,.233,.147,.032,.041);
  parent=g;
  if(o==='mum'||o==='dad'||uniform) {
    block(shade(shirt,.62),0,1.076,.169,.028,.49,.025);
    for(const y of [.923,1.05,1.177]) block('#ffdc9c',0,y,.19,.024,.024,.016);
  }
  for (const s of [-1,1]) {
    block(shade(shirt,.72),s*.089,1.332,.173,.167,.067,.041).rotation.z=s*.31;
    if(uniform) {
      block(shade(shirt,.7),s*.135,1.138,.174,.145,.135,.025);
      block(shade(shirt,1.24),s*.135,1.191,.194,.15,.033,.023);
    }
    parent=neck;
    if(o==='mum') block('#ffd175',s*.247,1.544,.117,.037,.06,.029);
    parent=g;
    if(o==='shop'||o==='butcher') block('#805534',s*.134,1.319,.189,.037,.14,.031);
    if (o==='doctor'||o==='mum'||o==='shop') {
      parent=neck;
      fabric(block(hair,s*.235,1.55,-.09,.065,.435,.259),hair,.068,.19);
      parent=g;
    }
    if (o==='doctor') block('#19505a',s*.09,1.27,.17,.03,.26,.03);
    if (uniform) block('#ccd2bc',s*.126,1.225,.168,.13,.026,.018);
  }
  if (o==='doctor') block('#569195',0,1.14,.18,.19,.065,.05);
  if (o==='butcher'||o==='shop') {
    block(o==='shop'?'#1b5a54':'#fff4dc',0,1,.18,.39,.61,.04);
    block('#b78557',0,.98,.215,.23,.12,.03);
    block('#593930',0,1.029,.239,.238,.026,.018);
    for(const side of [-1,1]) block('#ffd788',side*.135,1.253,.213,.034,.033,.022);
  }
  if (uniform||o==='dad') {
    parent=neck;
    const hat=o==='navy'?'#f8f4e8':shirt;
    fabric(block(hat,0,1.905,0,.55,.16,.5),hat,.071,.1);
    block(shade(trousers,1.3),0,1.866,0,.556,.033,.51);
    block(trousers,0,1.84,.21,.51,.045,.25);
    block('#efc45b',0,1.92,.26,.074,.056,.02);
  }
  if (o==='guide') {
    // Gold lanyard, visitor badge and a pocket notebook.
    for(const side of [-1,1]) block('#ffc856',side*.055,1.27,.17,.022,.27,.018).rotation.z=side*-.33;
    block('#ffecc0',0,1.085,.18,.125,.135,.024);
    block('#0b3449',0,1.1,.195,.082,.03,.01);
    parent=elbows[1];
    block('#813329',.335,.78,.13,.22,.285,.08);
    block('#fce5bd',.335,.78,.18,.165,.22,.014);
    for(const y of [.737,.772,.807,.842]) block('#9a6c45',.335,y,.193,.115,.011,.012);
    block('#ed5537',.38,.682,.193,.023,.069,.015);
  }

  if(chat) elbows.forEach((elbow,i)=>{
    elbow.position.sub(arms[i].position);
    arms[i].add(elbow);
  });
  join(g);
  return g;
}
