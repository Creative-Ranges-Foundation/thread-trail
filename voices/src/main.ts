import { Splashes } from './splash.ts';
import { locate, streetSheet, siteDetail, drawStreets } from './woodend.ts';
import { Encounter, typeReply } from './dialogue.ts';
import * as T from 'three';
import { bearing, dist, projector, say, turn, type XY } from './geo.ts';
import { anchor, collect, people, virtualReach, totals, voices, type Ledger } from './stories.ts';
import { conversation, journal, memorial, receipt } from './journal.ts';
import { storyteller, Avatar, clockTower, general } from './figures.ts';
import { Player } from './player.ts';
import { goal, inReach, type Place } from './places.ts';
import { along, LocalGraph, pointAt, type RoutingProvider, type Warning, type WalkRoute } from './route.ts';
import { Stats } from './stats.ts';
import { pave, shade, World } from './world.ts';
const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
type Cam = 'adventure' | 'map' | 'trail'; type Mode = 'gps' | 'practice' | 'test';
const RADIUS: Record<Cam, number> = { adventure: 350, map: 600, trail: 700 }, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WARN: Partial<Record<Warning, string>> = { busy_road: 'Part of this walk is beside a busy road.', no_footpath_data: 'We don’t know where all the footpaths are.', steps: 'There are steps on the way.', unmarked_crossing: 'This way crosses a busy road where no crossing is mapped. Find a proper crossing.', ends_short_of_destination: 'We couldn’t find a mapped way there.' };

async function start() {
  const [m, walk] = await Promise.all(['manifest', 'walk'].map(async f => { const r = await fetch(`world/${f}.json`); if (!r.ok) throw Error(`${f} ${r.status}`); return r.json(); }));
  const memorials: Place[] = m.places, places = [...memorials, ...people], router: RoutingProvider = new LocalGraph(walk, m.crossings), toXY = projector(m.origin), stats = new Stats(), player = new Player();
  const canvas = $<HTMLCanvasElement>('view'), gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'default' });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.info.autoReset = false;
  const scene = new T.Scene(), eye = new T.PerspectiveCamera(55, 1, .5, 2600), HAZE = new T.Color('#b0ddff'); scene.fog = new T.Fog(HAZE, 160, 560);
  const sun = new T.DirectionalLight('#fff0cf', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 320 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .15;
  scene.add(sun, sun.target, new T.HemisphereLight('#d7ecff', '#c7b796', 1.95));
  const sky = new T.Mesh(new T.SphereGeometry(2000, 24, 12), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float h=p.y;vec3 c=mix(vec3(.96,.88,.72),vec3(.40,.74,1.),smoothstep(-.02,.09,h));c=mix(c,vec3(.052,.29,1.),smoothstep(.055,.41,h));float r=sin(atan(p.x,p.z)*5.+1.)*.012+sin(atan(p.x,p.z)*13.)*.006+.05;c=mix(c,vec3(.16,.46,.43),1.-smoothstep(floor(r*150.)/150.-.001,floor(r*150.)/150.+.001,h));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); sky.renderOrder = -20; scene.add(sky);
  const ground = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshLambertMaterial({ color: '#86d54e', depthTest: false, depthWrite: false })); ground.rotation.x = -Math.PI / 2; ground.renderOrder = -10; ground.receiveShadow = true; scene.add(ground);
  pave(ground.material);
  const world = new World('world', m.tiles); scene.add(world.group);

  const splashes=new Splashes();
  scene.add(splashes.root);
  const wet=(at:XY)=>world.onWater(at);

  // ---------- places ----------
  const icon = (i: number, done: boolean) => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 168; const x = c.getContext('2d')!; x.translate(64, 62);
    if (places[i].kind === 'person') {
      x.fillStyle = done ? '#86d54e' : '#60f2ee';
      x.fillRect(-54,-40,108,80); x.fillRect(-34,40,24,18);
      x.fillStyle = '#10233c'; x.fillRect(-46,-32,92,64);
      x.fillStyle = '#fff4c6';
      if (done) { x.font = 'bold 48px sans-serif'; x.fillText('✓',-19,18); }
      else for (const dx of [-26,0,26]) x.fillRect(dx-7,-7,14,14);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
    }
    x.fillStyle = '#f5b02e'; x.beginPath(); x.moveTo(-20, 48); x.lineTo(0, 100); x.lineTo(20, 48); x.fill(); x.beginPath(); x.arc(0, 0, 58, 0, 7); x.fill(); x.fillStyle = done ? '#5e7a5b' : '#0f1c2b'; x.beginPath(); x.arc(0, 0, 48, 0, 7); x.fill();
    x.fillStyle = '#ffdf94'; x.beginPath(); if (places[i].kind === 'clock_tower') { x.moveTo(-16, 34); x.lineTo(-10, -18); x.lineTo(10, -18); x.lineTo(16, 34); x.fill(); x.fillRect(-13, -24, 26, 6); x.beginPath(); x.arc(0, -24, 10, Math.PI, 0); x.fill(); x.fillRect(-1.5, -42, 3, 10); x.fillStyle = '#0f1c2b'; x.beginPath(); x.arc(0, -7, 6, 0, 7); x.fill(); } else if (places[i].kind === 'stone') { x.ellipse(0, 10, 30, 22, 0, 0, 7); x.fill(); x.fillStyle = '#0f1c2b'; x.fillRect(-15, 3, 30, 12); } else { x.moveTo(0, -36); x.lineTo(9, -26); x.lineTo(13, 22); x.lineTo(-13, 22); x.lineTo(-9, -26); x.fill(); x.fillRect(-24, 24, 48, 9); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  };
  const seen: Ledger = {};
  const loadProgress = () => {
    try {
      const prior = JSON.parse(localStorage.getItem('voices-step1') || '{}');
      for (const p of places) if (typeof prior?.[p.id] === 'string') seen[p.id] = prior[p.id];
    } catch { /* Storage may be unavailable in private browsing. */ }
  };
  loadProgress();
  const pins = places.map((p, i) => {
    const person = p.kind === 'person';
    const g = person ? storyteller(voices[i-memorials.length]) : p.kind === 'clock_tower' ? clockTower() : general(p.kind); g.position.set(p.xy[0], 0, -p.xy[1]); if (p.kind === 'clock_tower') g.rotation.y = .2; scene.add(g);
    const s = new T.Sprite(new T.SpriteMaterial({ map: icon(i, !!seen[p.id]), depthTest: false, fog: false })); s.center.set(.5, 0); s.position.set(p.xy[0], p.kind === 'clock_tower' ? 21.5 : person ? 2.35 : 6, -p.xy[1]); s.renderOrder = 20; scene.add(s);
    const v = goal(p, [-150, 22]), ring = new T.Mesh(new T.RingGeometry(1.6, 2, 40), new T.MeshBasicMaterial({ color: person ? '#60f2ee' : '#ffc44d', transparent: true, opacity: .9, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(v[0], .06, -v[1]); ring.renderOrder = 3; scene.add(ring);
    return { p, s, ring, g, person };
  });

  // ---------- route ----------
  const chevron = new T.BufferGeometry(); chevron.setAttribute('position', new T.Float32BufferAttribute([-.75, 0, .5, 0, 0, -.45, 0, 0, .1, 0, 0, -.45, .75, 0, .5, 0, 0, .1], 3));
  const arrows = new T.InstancedMesh(chevron, new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide, depthWrite: false, transparent: true, opacity: .95 }), 48); arrows.frustumCulled = false; arrows.renderOrder = 5; scene.add(arrows);
  const ribbonMat = new T.MeshBasicMaterial({ color: '#00caff', transparent: true, opacity: .87, depthWrite: false, side: T.DoubleSide }); let ribbon: T.Mesh | null = null, wide = 0;
  let route: WalkRoute | null = null, stop = 0, asked = 0, offSince = 0, calm = 0;
  const drawRibbon = (w: number) => {
    if (ribbon) { scene.remove(ribbon); ribbon.geometry.dispose(); ribbon = null; } wide = w; if (!route) return; const p: number[] = [], l = route.geometry;
    for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], L = dist(a, b) || 1, x = -(b[1] - a[1]) / L * w / 2, y = (b[0] - a[0]) / L * w / 2, q = [[a[0] + x, a[1] + y], [a[0] - x, a[1] - y], [b[0] - x, b[1] - y], [b[0] + x, b[1] + y]]; for (const k of [0, 1, 2, 0, 2, 3]) p.push(q[k][0], .05, -q[k][1]); if (i) for (let j = 0; j < 8; j++) { const c = (k: number) => [a[0] + Math.cos(k * Math.PI / 4) * w / 2, .05, -(a[1] + Math.sin(k * Math.PI / 4) * w / 2)]; p.push(a[0], .05, -a[1], ...c(j), ...c(j + 1)); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); ribbon = new T.Mesh(g, ribbonMat); ribbon.renderOrder = 4; scene.add(ribbon);
  };
  const destination = () => mode === 'gps' ? anchor(places[stop], memorials) : places[stop];
  const plan = async () => {
    const n = ++asked;
    const r = await router.walk({ from:player.pos, to:goal(destination(),player.pos) });
    if (n!==asked) return;
    route = r;
    autoDistance = offSince = 0;
    drawRibbon(wide || 1.3);
    clearTimeout(calm);
    if (mode==='practice') {
      $('warn').textContent = 'Use the joystick or arrows, or choose Walk for me.';
      return;
    }
    const care = 'Use the footpath, and cross only at crossings.';
    $('warn').textContent = [...r.warnings.map(w=>WARN[w]).filter(Boolean),care].join(' ');
    calm = window.setTimeout(()=>{ $('warn').textContent=care; },12000);
  };
  const choose = (i:number) => {
    stop = i;
    $('target').textContent = places[i].name;
    $('found').hidden = true;
    near = -1;
    setAuto(false);
    plan();
  };

  // ---------- player and cameras ----------
  let avatar = new Avatar('a'); scene.add(avatar.root); let mode: Mode | null = null, cam: Cam = 'adventure', look = 0, lookUp = 0, lookAt = 0, zoom = 1, spin = 0;
  const wear = (w: 'a' | 'b') => { scene.remove(avatar.root); avatar = new Avatar(w); scene.add(avatar.root); document.querySelectorAll<HTMLElement>('[data-who]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.who === w))); };
  const at = new T.Vector3(), aim = new T.Vector3(), cur = { p: new T.Vector3(), a: new T.Vector3(), fov: 55, set: false };
  const pose = () => {
    const [x, y] = player.pos;
    if (!$('start').hidden) {
      const side = innerWidth >= 850 && innerHeight >= 550;
      const d = side ? 4 : Math.max(6.4, 2.6 * innerHeight / Math.max(125, innerHeight - 480));
      at.set(x-d, 1.65, -y+d*.2);
      aim.set(x, side ? .96 : 1 + (innerHeight * .13 - 118)*d*.84/innerHeight, -y+(side ? innerWidth/innerHeight*.91 : 0));
      return 46;
    }
    if (cam === 'adventure') { const h = player.heading + look, f = innerHeight > innerWidth ? 1 : .85; at.set(x - Math.sin(h) * 6.2 * f, 3 + lookUp * 3, -(y - Math.cos(h) * 6.2 * f)); aim.set(x + Math.sin(h) * 7, 1.9 - lookUp * 1.5, -(y + Math.cos(h) * 7)); return 58; }
    if (cam === 'map') { const h = spin, d = 190 * zoom, p = .87; at.set(x - Math.sin(h) * Math.cos(p) * d, Math.sin(p) * d, -(y - Math.cos(h) * Math.cos(p) * d)); aim.set(x, 0, -y); return 40; }
    const l = [...places.map(p => p.xy), player.pos], x0 = Math.min(...l.map(p => p[0])), x1 = Math.max(...l.map(p => p[0])), y0 = Math.min(...l.map(p => p[1])), y1 = Math.max(...l.map(p => p[1])), d = Math.max((y1 - y0 + 330) / .63, (x1 - x0 + 210) / .63 / Math.min(1.4, innerWidth / innerHeight)) * zoom, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; aim.set(cx, 0, -cy); at.set(cx, d * .9, -cy + d * .42); return 35;
  };
  const setCam = (c: Cam) => { cam = c; zoom = 1; spin = 0; look = lookUp = 0; document.querySelectorAll<HTMLElement>('[data-cam]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cam === c))); if (still) cur.set = false; };
  document.querySelectorAll<HTMLElement>('[data-cam]').forEach(b => b.onclick = () => setCam(b.dataset.cam as Cam)); document.querySelectorAll<HTMLElement>('[data-who]').forEach(b => b.onclick = () => wear(b.dataset.who as 'a'));
  const resize = () => { gl.setSize(innerWidth, innerHeight, false); eye.aspect = innerWidth / innerHeight; eye.setViewOffset(innerWidth, innerHeight, 0, innerHeight > innerWidth ? innerHeight * .13 : 0, innerWidth, innerHeight); eye.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();
  const touch = new Map<number, [number, number]>();
  let tap:[number,number]|undefined;
  canvas.onpointerdown = e => {
    tap=touch.size ? undefined : [e.clientX,e.clientY];
    touch.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => {
    if(tap && Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>10) tap=undefined;
    const o = touch.get(e.pointerId); if (!o) return; const gap = () => { const [a, b] = [...touch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, g0 = touch.size === 2 ? gap() : 0; touch.set(e.pointerId, [e.clientX, e.clientY]); if (g0) { zoom = Math.max(.5, Math.min(2.2, zoom * g0 / Math.max(20, gap()))); return; } const dx = (e.clientX - o[0]) * .006; if (cam === 'adventure') { look += dx; lookUp = Math.max(-.6, Math.min(1.6, lookUp + (e.clientY - o[1]) * .006)); lookAt = performance.now(); } else spin += dx; };
  canvas.onpointercancel = e => { tap=undefined; touch.delete(e.pointerId); };
  canvas.onpointerup = e => {
    const start=tap;
    tap=undefined;
    if(!touch.delete(e.pointerId) || !start || Math.hypot(e.clientX-start[0],e.clientY-start[1])>10) return;
    if(!sheet.hidden || (mode!=='practice' && mode!=='gps')) return;
    const rect=canvas.getBoundingClientRect();
    const ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),eye);
    const hits=pins.flatMap(({person,g,s},i)=>{
      if(!person) return [];
      const hit=ray.intersectObjects([g,s].filter(obj=>obj.visible),true)[0];
      return hit ? [{i,d:hit.distance}] : [];
    }).sort((a,b)=>a.d-b.d);
    if(hits.length) meet(hits[0].i);
  };
  canvas.onwheel = e => { zoom = Math.max(.5, Math.min(2.2, zoom * Math.exp(e.deltaY * .001))); };

  // ---------- practice controls ----------
  const keys = new Set<string>(), stick = { x: 0, y: 0, id: -1 }; let auto = false;
  addEventListener('keydown', e => { if (sheet.hidden && e.key.startsWith('Arrow')) { keys.add(e.key); if (mode) e.preventDefault(); } if (e.key === 'Escape') shut(); }); addEventListener('keyup', e => keys.delete(e.key));
  const pad = $('pad'), nub = pad.firstElementChild as HTMLElement, push = (e: PointerEvent) => { const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2; const l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; nub.style.transform = `translate(${stick.x * 30}px,${-stick.y * 30}px)`; setAuto(false); };
  pad.onpointerdown = e => { stick.id = e.pointerId; pad.setPointerCapture(e.pointerId); push(e); }; pad.onpointermove = e => { if (e.pointerId === stick.id) push(e); }; pad.onpointerup = pad.onpointercancel = () => { stick.id = -1; stick.x = stick.y = 0; nub.style.transform = ''; };
  let autoDistance = 0;
  const setAuto = (v: boolean) => { auto = v;
    $('auto').setAttribute('aria-pressed', String(v));
    $('auto').textContent = v ? 'Stop' : 'Walk for me';
  };
  $('auto').onclick = () => {
    if (auto) setAuto(false);
    else { plan(); setAuto(true); }
  };

  // ---------- GPS ----------
  let watch: number | null = null, origin = 0, lastSeen = 0, compass: number | undefined, compassAt = 0, away = false; const now = () => performance.now() / 1000;
  const gps = () => {
    if (!navigator.geolocation) return gpsFail('This browser can’t find your location.'); origin = Date.now(); lastSeen = now();
    watch = navigator.geolocation.watchPosition(p => {
      if (mode !== 'gps') return;
      const c = p.coords, t = Math.max(p.timestamp - origin, 0) / 1000 + 1; if (Date.now() - p.timestamp > 10000) return; const n = now(), g = stats.gps; if (g.last) g.gap = Math.max(g.gap, n - g.last); g.last = lastSeen = n; g.fixes++; g.acc.push(c.accuracy); stats.track.push({ t: Math.round(t), lat: c.latitude, lng: c.longitude, acc: Math.round(c.accuracy) });
      const xy = toXY(c.longitude, c.latitude), d = Math.hypot(...xy); stats.error = '';
      if (d > 1500) { if (!away) { away = true; tell(`You’re about ${say(d)} from Woodend`, 'Play from anywhere to collect the same stories and tokens without GPS.', true); } return; } away = false;
      const first = !player.fixes; if (!player.fix({ at: xy, acc: c.accuracy, t, heading: n - compassAt < 2 ? compass : undefined })) g.thrown++; if (first) { cur.set = false; choose(nearest()); trail(); }
    }, e => { if (mode !== 'gps') return; if (e.code === 1) gpsFail('Location is turned off for this page. Allow it in your browser settings, then try again.'); else { stats.error = 'No position found'; if (!player.fixes && sheet.hidden) gpsFail('No position yet. You can collect the same stories without GPS.'); } }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 30000 });
  };
  const gpsFail = (s: string) => { stats.error = s; tell('We can’t see where you are', s, true); };
  const nearest = () => memorials.reduce((b, p, i) => dist(player.pos, p.xy) < dist(player.pos, places[b].xy) ? i : b, 0);
  const onTurn = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => { const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : undefined); if (h != null) { compass = h * Math.PI / 180; compassAt = now(); } };
  let lock: any = null; const awake = async () => { try { lock = await (navigator as any).wakeLock?.request('screen'); } catch {} }; document.addEventListener('visibilitychange', () => { if (!document.hidden && mode) awake(); });

  // ---------- interface ----------
  const sheet = $('sheet'); let back: Element | null = null;
  const stage = new Encounter();
  const backdrop = new T.PerspectiveCamera();
  let cancelReply:(()=>void)|undefined;
  const endReply = () => {
    cancelReply?.();
    cancelReply = undefined;
    sheet.classList.remove('chat');
    $('hud').style.visibility = '';
    canvas.inert = false;
  };
  const open = (html:string, speaker?:typeof voices[number]) => {
    const continuing = !!cancelReply && !!speaker;
    endReply();
    keys.clear(); setAuto(false);
    if (sheet.hidden) back = document.activeElement;
    $('page').innerHTML = html;
    sheet.hidden = false;
    $('hud').inert = true;
    sheet.scrollTop = 0;
    if (speaker) {
      sheet.classList.add('chat');
      $('hud').style.visibility = 'hidden';
      canvas.inert = true;
      if (!continuing) stage.start(avatar.who,speaker);
      cancelReply = typeReply($('page'),still,stage.cue);
      sheet.setAttribute('aria-label','Conversation');
      sheet.focus({preventScroll:true});
    } else {
      sheet.setAttribute('aria-label','Details');
      $('close').focus({preventScroll:true});
    }
  };
  const shut = () => {
    if (sheet.hidden) return;
    endReply();
    sheet.hidden=true;
    $('hud').inert=false;
    (back as HTMLElement)?.focus?.({preventScroll:true});
  };
  $('close').onclick=shut;
  const tell = (h: string, s: string, offer = false) => { open(`<h2>${esc(h)}</h2><p>${esc(s)}</p>${offer ? '<button class="go" data-a="practice">Play from anywhere</button><button class="alt" data-a="test">Run the speed test</button>' : ''}`); };
  const reachable = (p:Place) => {
    if (mode === 'practice') return virtualReach(p,player.pos) ||
      (!!voices.find(v=>v.id===p.id)?.record && virtualReach(anchor(p,memorials),player.pos));
    if (mode !== 'gps' || away || !player.fixes || now()-lastSeen>30 || player.acc>50) return false;
    return inReach(p, player.pos, player.acc) ||
      (p.kind==='person' && inReach(anchor(p,memorials),player.pos,player.acc));
  };
  const updateScore = () => {
    const s = totals(places,seen);
    $('tokens').textContent = s.tokens+' / '+places.length+' tokens';
    $('points').textContent = s.knowledge+' knowledge';
  };
  const book = () => open(journal(places,seen,mode==='gps',reachable));
  $('journal').onclick = book;
  const selectSite=(i:number)=>{
    $('siteDetail').innerHTML=siteDetail(memorials[i],i);
    $('page').querySelectorAll<HTMLElement>('[data-site]').forEach(b=>
      b.setAttribute('aria-pressed',String(Number(b.dataset.site)===i)));
  };
  $('streets').onclick=async ()=>{
    const i=stop<memorials.length?stop:nearest();
    open(streetSheet(memorials,i));
    const root=$('atlas');
    selectSite(i);
    await drawStreets(root,m.tiles,memorials,[...player.pos],route?.geometry??[]);
    if(root.isConnected) selectSite(Number($('siteTabs').querySelector<HTMLElement>('[aria-pressed=true]')!.dataset.site));
  };
  let active = -1, answers = 0;
  const read = (i:number, talk=false) => {
    const p = places[i];
    if (!seen[p.id] && !reachable(p)) return book();
    active = i; answers = 0;
    const chatting=p.kind==='person' && (talk || !seen[p.id]);
    open(p.kind==='person' ? conversation(i,p,0,!chatting) : memorial(i,p,!!seen[p.id],places,seen),
      chatting ? voices.find(v=>v.id===p.id) : undefined);
  };
  const meet = (i:number) => {
    const p=places[i];
    if(seen[p.id] || reachable(p)) return read(i,true);
    open(`<h2>${esc(p.name)}</h2><p>Get closer to start a conversation.</p>
      <button class="go" data-a="route" data-i="${i}">${mode==='practice'?'Walk for me':'Show route'}</button>`);
  };
  const nextStory = () => places.map((p,i)=>({i,p,d:dist(player.pos,p.xy)}))
    .filter(q=>!seen[q.p.id]).sort((a,b)=>a.d-b.d)[0]?.i ?? -1;
  const save = (i:number) => {
    const p = places[i];
    if (active!==i || (p.kind==='person' && !answers)) return;
    active=-1;
    loadProgress();
    if (!collect(seen,p)) { updateScore(); trail(); return book(); }
    let stored=true;
    try { localStorage.setItem('voices-step1',JSON.stringify(seen)); } catch { stored=false; }
    const mat = pins[i].s.material;
    mat.map?.dispose(); mat.map=icon(i,true);
    avatar.discover(); updateScore();
    // Keep a guide and their memorial together, whichever the player opens first.
    const pair=voices.find(v=>v.record && (v.id===p.id || v.record.site===p.id));
    const linked=places.findIndex(q=>q.id===(pair?.id===p.id ? pair.record?.site : pair?.id) && !seen[q.id]);
    const next=linked>=0 ? linked : nextStory();
    if (next>=0 && i===stop) choose(next);
    trail();
    open(receipt(p,places,seen,next) + (stored?'':'<p>Storage unavailable. Progress lasts only until you leave this page.</p>'));
  };
  const trail = () => { $('stops').innerHTML = memorials.map((p, i) => `<button data-stop="${i}" aria-label="${esc(p.name)}${seen[p.id] ? ', found' : ''}" class="${seen[p.id] ? 'done' : ''}" aria-pressed="${i === stop}">${seen[p.id] ? '✓' : i + 1}</button>`).join(''); };
  $('stops').onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-stop]'); if (b) { choose(+b.dataset.stop!); trail(); } };
  let near = -1; $('found').onclick = () => { if (near >= 0) { navigator.vibrate?.(30); read(near,true); } };
  const results = () => {
    const s = stats.sum(), b = stats.battery, g = stats.gps, a = [...g.acc].sort((x, y) => x - y), used = b ? Math.round((b.from - b.now) * 100) : 0;
    const app = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone;
    return [['Smooth frames', s.frames > 60 ? `${(s.smooth * 100).toFixed(0)}% (goal: 95%)` : 'Not enough yet'], ['Average speed', `${s.fps.toFixed(0)} frames a second`], ['Slowest 5% of frames', `${s.p95.toFixed(0)} ms or more`], ['Time measured', `${s.minutes.toFixed(1)} min`],
      ['Battery', b ? b.charging ? 'Charging, so not measured' : `${used}% used${s.minutes >= 10 ? `, about ${(used / s.minutes * 60).toFixed(0)}% an hour (goal: under 15%)` : '. Needs at least 10 minutes'}` : 'This browser doesn’t say. Note your battery level before and after.'],
      ['GPS', g.fixes ? `${g.fixes} readings, usually within ${Math.round(a[a.length >> 1])} m, longest gap ${g.gap.toFixed(0)} s` : stats.error || 'Not used'], ['Opened from', app ? 'Home screen' : 'Browser'], ['Drawing', `${peak.calls} draws, ${(peak.tris / 1000).toFixed(0)}k triangles at most`], ['Town pieces', `${world.stats.failed} failed, slowest build ${world.stats.build.toFixed(0)} ms`], ['Screen', `${innerWidth}×${innerHeight} at ${gl.getPixelRatio()}x`], ['Phone', navigator.userAgent]];
  };
  const showResults = (h = 'Phone test results') => open(`<h2>${h}</h2><table>${results().map(([k, v]) => `<tr><th>${k}</th><td>${esc(String(v))}</td></tr>`).join('')}</table><button class="go" data-a="copy">Copy results</button>${stats.track.length ? '<button class="alt" data-a="track">Save my walk path</button><p class="src">The copied results don’t include where you went. The walk path does, so share it only if you’re happy to.</p>' : ''}<button class="alt" data-a="home">Back to start</button>`);
  $('menu').onclick = () => showResults();
  $('page').onclick = async e => {
    const pin=(e.target as HTMLElement).closest<HTMLElement>('[data-site]');
    if(pin) return selectSite(Number(pin.dataset.site));
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'), a = b?.dataset.a; if (!a) return;
    const i = Number(b!.dataset.i);
    if (a === 'navigate') { shut(); choose(i); trail(); return; }
    if (a === 'journal') return book();
    if (a === 'talk') return meet(i);
    if (a === 'finish') return shut();
    if (a === 'read' || a === 'visit') return read(i);
    if (a === 'ask0' || a === 'ask1') {
      if (i!==active) return;
      answers |= 1 << Number(a.slice(-1));
      return open(conversation(i,places[i],answers,false,Number(a.slice(-1)),!!seen[places[i].id]),voices.find(v=>v.id===places[i].id));
    }
    if (a === 'save') return save(i);
    if (a === 'route') {
      if (reachable(places[i])) return read(i);
      shut(); choose(i); trail();
      if (mode==='practice') setAuto(true);
      return;
    }
    if (a === 'practice' || a === 'test') { shut(); begin(a); } if (a === 'home') { location.reload(); }
    if (a === 'copy') { const t = 'VOICES phone test\n' + results().map(r => r.join(': ')).join('\n'); try { await navigator.clipboard.writeText(t); b!.textContent = 'Copied'; } catch { const x = document.createElement('textarea'); x.value = t; x.readOnly = true; b!.replaceWith(x); x.select(); } }
    if (a === 'track') { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([JSON.stringify(stats.track)], { type: 'application/json' })); l.download = 'woodend-walk.json'; l.click(); }
  };

  // ---------- modes ----------
  let testAt = 0; const peak = { calls: 0, tris: 0 }; let trailLine: XY[] = [];
  let startRequest=0;
  const begin = async (k: Mode,at?:XY) => {
    ++startRequest;
    if (watch !== null) { navigator.geolocation.clearWatch(watch); watch = null; } mode = k; document.body.dataset.mode = k; $('start').hidden = true; $('hud').hidden = false; awake(); setAuto(false); peak.calls = peak.tris = 0;
    if (k === 'gps') { const D = window.DeviceOrientationEvent as any; try { if (D?.requestPermission) await D.requestPermission(); } catch {} addEventListener('deviceorientationabsolute' in window ? 'deviceorientationabsolute' as any : 'deviceorientation', onTurn); player.fixes = 0; gps(); player.place([-150, 22], 1.3); }
    else { player.place(k === 'test' ? places[0].xy : at ?? [-138, 26], 1.75); player.want = null; }
    if (k === 'test') { setCam('adventure'); trailLine = []; let f = places[0].xy; for (const p of memorials.slice(1)) { const to = goal(p, f); trailLine.push(...(await router.walk({ from: f, to })).geometry); f = to; } testAt = now() + 3; stats.reset(); choose(1); }
    else { setCam('adventure'); choose(k === 'practice' ? Math.max(0,nextStory()) : nearest()); }
    cur.set = false; stats.reset(); updateScore(); trail();
  };
  $('goGps').onclick = () => begin('gps'); $('skipLocation').onclick=()=>begin('practice');
  $('goPractice').onclick = async () => {
    const request=++startRequest;
    const button=$<HTMLButtonElement>('goPractice');
    button.disabled=true;
    button.textContent='Finding your starting point…';
    const at=await locate(toXY,m.tiles);
    if(request!==startRequest) return;
    await begin('practice',at??undefined);
    $('warn').textContent=at?'Started near you. Move with the joystick or Walk for me.':'Location unavailable or outside the map. Starting in central Woodend.';
  };
  $('goTest').onclick = () => begin('test');

  // ---------- each frame ----------
  let last = 0, slow = 0; const M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), S = new T.Vector3(1, 1, 1), V = new T.Vector3();
  const tick = (ms: number) => {
    requestAnimationFrame(tick); if (document.hidden) { last = 0; return; } if (last && ms - last < 14) return;          // cap fast screens near 60
    const real = last ? ms - last : 16, dt = Math.min(.1, real / 1000), t = ms / 1000; last = ms; if (mode) stats.frame(real);
    if (mode === 'gps') player.follow(dt);
    else if (mode === 'practice' && sheet.hidden) {
      let x = stick.x + +keys.has('ArrowRight') - +keys.has('ArrowLeft'), y = stick.y + +keys.has('ArrowUp') - +keys.has('ArrowDown'); const l = Math.hypot(x, y);
      if (l > .1) { const v = Math.min(1, l) * (cam === 'adventure' ? 4 : 14); const h = (cam === 'adventure' ? player.heading + look : cam === 'map' ? spin : 0); if (cam === 'adventure') { player.heading += x * dt * 1.7; const f = y / l * v * (y < 0 ? .5 : 1); player.want = null; player.drive(Math.sin(player.heading) * f, Math.cos(player.heading) * f, dt); player.want = null; } else player.drive((x * Math.cos(h) + y * Math.sin(h)) / l * v, (-x * Math.sin(h) + y * Math.cos(h)) / l * v, dt); if (auto) setAuto(false); }
      else if (auto && route && dt>0) {
        // Advance along the line itself, including sharp corners and doubled-back legs.
        const end = Math.max(0,route.lengthM-3);
        autoDistance = Math.min(end,autoDistance + dt*7);
        const [px,py] = pointAt(route.geometry,autoDistance).at;
        player.drive((px-player.pos[0])/dt,(py-player.pos[1])/dt,dt);
        if (autoDistance>=end || dist(player.pos,places[stop].xy)<3) setAuto(false);
      } else player.drive(0,0,dt);
    } else if (mode === 'test') {
      const q = Math.max(0, now() - testAt), L = trailLine.reduce((s, p, i) => i ? s + dist(trailLine[i - 1], p) : 0, 0), k = q / 75; if (q <= 0) stats.reset();
      if (k < 1) { const p = pointAt(trailLine, k * L), n = pointAt(trailLine, k * L + 2).at; player.drive((p.at[0] - player.pos[0]) / dt, (p.at[1] - player.pos[1]) / dt, dt); player.want = bearing(p.at, n); const c: Cam = k < .55 ? 'adventure' : k < .8 ? 'map' : k < .9 ? 'trail' : 'adventure'; if (c !== cam) setCam(c); $('count').textContent = `Speed test: ${Math.ceil(75 - q)} s left`; }
      else { mode = null; document.body.dataset.mode = ''; $('count').textContent = ''; showResults('Speed test finished'); }
    }
    const [x, y] = player.pos; avatar.root.position.set(x, 0, -y); avatar.root.rotation.y = mode ? Math.PI - player.heading : -1.05; const big = cam === 'adventure' ? 1 : cam === 'map' ? 5 * zoom : 22; avatar.root.scale.setScalar(big); avatar.update(dt, mode === 'test' ? 3 : player.speed / Math.max(1, big * .5), t);
    splashes.update(t,player.pos,player.heading,player.speed,big,
      mode==='practice' && cam!=='trail' && sheet.hidden && !still,wet);
    if (cam === 'adventure' && t - lookAt / 1000 > 4 && !touch.size) { look *= Math.exp(-dt * 2); lookUp *= Math.exp(-dt * 2); }
    const fov = pose(), k = cur.set ? 1 - Math.exp(-dt * (cam === 'adventure' ? 5 : 4)) : 1; if (player.jumped) { cur.set = false; player.jumped = false; } cur.p.lerp(at, k); cur.a.lerp(aim, k); cur.fov += (fov - cur.fov) * k; cur.set = true;
    eye.position.copy(cur.p); eye.lookAt(cur.a); if (Math.abs(eye.fov - cur.fov) > .01) { eye.fov = cur.fov; eye.updateProjectionMatrix(); } sky.position.copy(eye.position);
    const fog = scene.fog as T.Fog, h = eye.position.y; fog.near = cam === 'adventure' ? 150 : h * 1.4; fog.far = cam === 'adventure' ? 520 : h * 1.4 + 900;
    shade.avatar.value.set(x, 1.1, -y); shade.eye.value.copy(eye.position); shade.cut.value = cam === 'adventure' ? 1 : 0;
    const sh = cam === 'adventure' ? 70 : cam === 'map' ? 150 : 0; sun.castShadow = sh > 0; if (sh && sun.shadow.camera.right !== sh) { Object.assign(sun.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh }); sun.shadow.camera.updateProjectionMatrix(); }
    const step = sh / 512 || 1, fx = cam === 'adventure' ? x + Math.sin(player.heading) * 38 : x, fy = cam === 'adventure' ? y + Math.cos(player.heading) * 38 : y, sx = Math.round(fx / step) * step, sz = Math.round(-fy / step) * step; sun.target.position.set(sx, 0, sz); sun.position.set(sx - 95, 105, sz + 70);
    for (const [i, q] of pins.entries()) {
      if (q.person) {
        const range = dist(q.p.xy,player.pos);
        q.g.visible = !!mode && mode!=='test' && cam!=='trail' && range<160;
        q.s.visible = !!mode && mode!=='test' && (i===stop || ((!seen[q.p.id] || reachable(q.p)) && (cam==='map' || (cam==='adventure' && range<42))));
        q.ring.visible = q.s.visible && cam!=='trail';
        if (q.g.visible) q.g.rotation.y = Math.atan2(x-q.p.xy[0],q.p.xy[1]-y);
      }
      const d = eye.position.distanceTo(q.s.position), z = cam === 'adventure' ? Math.min(26, Math.max(1.6, d * .11)) : d * .075 * eye.fov / 40; q.s.scale.set(z * .762, z, 1); if (!q.person) q.ring.visible = cam !== 'trail'; const r = 1 + (i === stop && !still ? .12 * Math.sin(t * 3) : 0); q.ring.scale.setScalar(r * (cam === 'map' ? 2 : 1)); }
    if (route) {
      const a = along(route.geometry, player.pos), w = cam === 'adventure' ? 1.3 : cam === 'map' ? 4 : 9; if (w !== wide) drawRibbon(w); arrows.visible = cam !== 'trail' && !(mode === 'gps' && (away || !player.fixes || player.acc > 50 || now()-lastSeen>30)); arrows.count = 0; const gap = cam === 'map' ? 14 : 5, z = cam === 'map' ? 3 : .8, slide = still ? 0 : t * 1.2 % gap;
      if (arrows.visible) for (let i = 0; i < 48; i++) { const d = Math.max(0, a.done - (cam === 'map' ? 100 : 0)) + i * gap; const s = Math.floor(d / gap) * gap + gap + slide; const total = a.done + a.left; if (s > total - 1) break; const p = pointAt(route.geometry, s); M.compose(V.set(p.at[0], .08, -p.at[1]), Q.setFromAxisAngle(UP, -p.dir), S.setScalar(z)); arrows.setMatrixAt(arrows.count++, M); } arrows.instanceMatrix.needsUpdate = true;
      if (t - slow > .4) {
        slow = t; let s = route.steps[route.steps.length - 1], to = a.left; for (const e of route.steps.slice(1)) { const g = along(route.geometry, e.at).done; if (g > a.done + 4) { s = e; to = g - a.done; break; } }
        $('turn').dataset.turn = s.turn; $('how').textContent = s.turn === 'arrive' ? destination().name : s.text; $('far').textContent = `In ${say(to)}`; $('left').textContent = `${say(a.left)} · ${Math.max(1, Math.round(a.left / 72))} min`;
        if (mode !== 'test' && a.off > 30) { if (!offSince) offSince = t; else if (t - offSince > (mode === 'gps' ? 10 : 2)) plan(); } else offSince = 0;
        near = !mode || mode==='test' ? -1 : !seen[places[stop].id] && reachable(places[stop]) ? stop : auto ? -1 :
          places.map((p,i)=>({p,i})).filter(({p})=>(!seen[p.id] || p.kind==='person') && reachable(p))
            .sort((a,b)=>Number(!!seen[a.p.id])-Number(!!seen[b.p.id]) ||
              dist(a.p.xy,player.pos)-dist(b.p.xy,player.pos))[0]?.i ?? -1;
        $('found').hidden = near < 0;
        if (near>=0) {
          const p = places[near];
          $('prompt').textContent = (mode==='gps'?'Stop safely · ':'')+(p.kind==='person'?(seen[p.id]?'Talk again with':'Talk to'):'Visit memorial');
          $('foundName').textContent = p.name;
        }
        if (mode==='practice') {
          $('left').textContent = say(a.left);
          if (places.every(p=>seen[p.id])) {
            $('far').textContent = 'Trail complete';
            $('how').textContent = 'Read your journal';
            $('left').textContent = '';
          }
          if (near===stop) {
            $('far').textContent = places[stop].kind==='person' ? 'Talk nearby' : 'At the memorial';
            $('how').textContent = places[stop].name;
          }
        }
        const locating = mode==='gps' && (away || !player.fixes || player.acc>50 || now()-lastSeen>30);
        if (ribbon) ribbon.visible = !locating;
        if (locating) {
          $('far').textContent = 'Waiting for GPS';
          $('how').textContent = 'Stop somewhere safe.';
          $('left').textContent = '';
        }
        if (mode === 'gps') $('count').textContent = away ? 'Outside the Woodend test area' : now() - lastSeen > 30 ? 'Your phone has lost you. Try moving into the open.' : player.acc > 50 ? 'Your phone is finding you' : player.fixes ? `GPS within ${Math.round(player.acc)} m` : 'Your phone is finding you'; else if (mode === 'practice') $('count').textContent = 'Virtual';
        world.update(player.pos, RADIUS[cam]);
      }
    } else if (t - slow > .4) { slow = t; world.update(player.pos, 350); }
    const chatting = !!cancelReply;
    avatar.root.visible = !chatting;
    // Keep the map intact behind the encounter, with route markers out of shot.
    for (const q of pins) {
      if (!q.person) q.s.visible = !chatting;
      if (chatting) {
        q.s.visible = q.ring.visible = false;
        if (q.person) q.g.visible = false;
      }
    }
    const showRoute = ribbon?.visible;
    if (chatting) {
      arrows.visible=false;
      if (ribbon) ribbon.visible=false;
    }
    gl.info.reset();
    if (chatting) {
      // Raise the horizon on wide screens so both pairs of feet meet the ground.
      backdrop.copy(eye,false);
      const lift = innerWidth >= innerHeight ? .20 : .13;
      backdrop.setViewOffset(innerWidth,innerHeight,0,innerHeight*lift,innerWidth,innerHeight);
      gl.render(scene,backdrop);
      if (ribbon) ribbon.visible = !!showRoute;
      stage.render(gl,sheet.offsetTop,still ? 0 : t);
    } else gl.render(scene,eye);
    if (gl.info.render.calls > peak.calls) peak.calls = gl.info.render.calls; if (gl.info.render.triangles > peak.tris) peak.tris = gl.info.render.triangles;
  };
  player.place([-138, 26], 1.75); wear('a'); $('credit').textContent = m.attribution; (window as any).__voices = { player, world, stats, setCam, get route() { return route; }, peak, seen, turn }; requestAnimationFrame(tick); $('start').classList.add('ready');
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stats.error = 'The 3D view stopped (graphics memory).'; showResults('The 3D view stopped'); });
}
start().catch(e => { console.error(e); $('fail').hidden = false; });

