import * as T from 'three';
import { bearing, dist, projector, say, turn, type XY } from './geo.ts';
import { Avatar, clockTower, general } from './figures.ts';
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
  const places: Place[] = m.places, router: RoutingProvider = new LocalGraph(walk, m.crossings), toXY = projector(m.origin), stats = new Stats(), player = new Player();
  const canvas = $<HTMLCanvasElement>('view'), gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'default' });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.info.autoReset = false;
  const scene = new T.Scene(), eye = new T.PerspectiveCamera(55, 1, .5, 2600), HAZE = new T.Color('#cfe0e3'); scene.fog = new T.Fog(HAZE, 160, 560);
  const sun = new T.DirectionalLight('#ffe2ae', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 320 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .15;
  scene.add(sun, sun.target, new T.HemisphereLight('#c9defa', '#a89a72', 1.7));
  const sky = new T.Mesh(new T.SphereGeometry(2000, 24, 12), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float h=p.y;vec3 c=mix(vec3(.96,.88,.72),vec3(.63,.82,.99),smoothstep(-.02,.09,h));c=mix(c,vec3(.055,.34,.89),smoothstep(.06,.55,h));float r=sin(atan(p.x,p.z)*5.+1.)*.012+sin(atan(p.x,p.z)*13.)*.006+.05;c=mix(c,vec3(.21,.40,.43),1.-smoothstep(floor(r*150.)/150.-.001,floor(r*150.)/150.+.001,h));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); sky.renderOrder = -20; scene.add(sky);
  const ground = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshLambertMaterial({ color: '#90bc4e', depthTest: false, depthWrite: false })); ground.rotation.x = -Math.PI / 2; ground.renderOrder = -10; ground.receiveShadow = true; scene.add(ground);
  pave(ground.material);
  const world = new World('world', m.tiles); scene.add(world.group);

  // ---------- places ----------
  const icon = (i: number, done: boolean) => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 168; const x = c.getContext('2d')!; x.translate(64, 62);
    x.fillStyle = '#f5b02e'; x.beginPath(); x.moveTo(-20, 48); x.lineTo(0, 100); x.lineTo(20, 48); x.fill(); x.beginPath(); x.arc(0, 0, 58, 0, 7); x.fill(); x.fillStyle = done ? '#5e7a5b' : '#0f1c2b'; x.beginPath(); x.arc(0, 0, 48, 0, 7); x.fill();
    x.fillStyle = '#ffdf94'; x.beginPath(); if (places[i].kind === 'clock_tower') { x.moveTo(-16, 34); x.lineTo(-10, -18); x.lineTo(10, -18); x.lineTo(16, 34); x.fill(); x.fillRect(-13, -24, 26, 6); x.beginPath(); x.arc(0, -24, 10, Math.PI, 0); x.fill(); x.fillRect(-1.5, -42, 3, 10); x.fillStyle = '#0f1c2b'; x.beginPath(); x.arc(0, -7, 6, 0, 7); x.fill(); } else if (places[i].kind === 'stone') { x.ellipse(0, 10, 30, 22, 0, 0, 7); x.fill(); x.fillStyle = '#0f1c2b'; x.fillRect(-15, 3, 30, 12); } else { x.moveTo(0, -36); x.lineTo(9, -26); x.lineTo(13, 22); x.lineTo(-13, 22); x.lineTo(-9, -26); x.fill(); x.fillRect(-24, 24, 48, 9); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  };
  const seen: Record<string, string> = JSON.parse(localStorage.getItem('voices-step1') || '{}');
  const pins = places.map((p, i) => {
    const g = p.kind === 'clock_tower' ? clockTower() : general(p.kind); g.position.set(p.xy[0], 0, -p.xy[1]); if (p.kind === 'clock_tower') g.rotation.y = .2; scene.add(g);
    const s = new T.Sprite(new T.SpriteMaterial({ map: icon(i, !!seen[p.id]), depthTest: false, fog: false })); s.center.set(.5, 0); s.position.set(p.xy[0], p.kind === 'clock_tower' ? 21.5 : 6, -p.xy[1]); s.renderOrder = 20; scene.add(s);
    const v = goal(p, [-150, 22]), ring = new T.Mesh(new T.RingGeometry(1.6, 2, 40), new T.MeshBasicMaterial({ color: '#ffc44d', transparent: true, opacity: .9, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(v[0], .06, -v[1]); ring.renderOrder = 3; scene.add(ring);
    return { p, s, ring };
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
  const plan = async () => { const n = ++asked, r = await router.walk({ from: player.pos, to: goal(places[stop], player.pos) }); if (n !== asked) return; route = r; offSince = 0; drawRibbon(wide || 1.3); const care = 'Use the footpath, and cross only at crossings.'; $('warn').textContent = [...r.warnings.map(w => WARN[w]).filter(Boolean), care].join(' '); clearTimeout(calm); calm = window.setTimeout(() => { $('warn').textContent = care; }, 12000); };
  const choose = (i: number) => { stop = i;
    $('target').textContent = places[i].name;
    plan(); };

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
  canvas.onpointerdown = e => { touch.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { const o = touch.get(e.pointerId); if (!o) return; const gap = () => { const [a, b] = [...touch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, g0 = touch.size === 2 ? gap() : 0; touch.set(e.pointerId, [e.clientX, e.clientY]); if (g0) { zoom = Math.max(.5, Math.min(2.2, zoom * g0 / Math.max(20, gap()))); return; } const dx = (e.clientX - o[0]) * .006; if (cam === 'adventure') { look += dx; lookUp = Math.max(-.6, Math.min(1.6, lookUp + (e.clientY - o[1]) * .006)); lookAt = performance.now(); } else spin += dx; };
  canvas.onpointerup = canvas.onpointercancel = e => { touch.delete(e.pointerId); }; canvas.onwheel = e => { zoom = Math.max(.5, Math.min(2.2, zoom * Math.exp(e.deltaY * .001))); };

  // ---------- practice controls ----------
  const keys = new Set<string>(), stick = { x: 0, y: 0, id: -1 }; let auto = false;
  addEventListener('keydown', e => { if (e.key.startsWith('Arrow')) { keys.add(e.key); if (mode) e.preventDefault(); } if (e.key === 'Escape') shut(); }); addEventListener('keyup', e => keys.delete(e.key));
  const pad = $('pad'), nub = pad.firstElementChild as HTMLElement, push = (e: PointerEvent) => { const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2; const l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; nub.style.transform = `translate(${stick.x * 30}px,${-stick.y * 30}px)`; setAuto(false); };
  pad.onpointerdown = e => { stick.id = e.pointerId; pad.setPointerCapture(e.pointerId); push(e); }; pad.onpointermove = e => { if (e.pointerId === stick.id) push(e); }; pad.onpointerup = pad.onpointercancel = () => { stick.id = -1; stick.x = stick.y = 0; nub.style.transform = ''; };
  const setAuto = (v: boolean) => { auto = v; $('auto').setAttribute('aria-pressed', String(v)); $('auto').textContent = v ? 'Stop' : 'Walk for me'; }; $('auto').onclick = () => setAuto(!auto);

  // ---------- GPS ----------
  let watch = 0, origin = 0, lastSeen = 0, compass: number | undefined, compassAt = 0, away = false; const now = () => performance.now() / 1000;
  const gps = () => {
    if (!navigator.geolocation) return gpsFail('This browser can’t find your location.'); origin = Date.now(); lastSeen = now();
    watch = navigator.geolocation.watchPosition(p => {
      const c = p.coords, t = Math.max(p.timestamp - origin, 0) / 1000 + 1; if (Date.now() - p.timestamp > 10000) return; const n = now(), g = stats.gps; if (g.last) g.gap = Math.max(g.gap, n - g.last); g.last = lastSeen = n; g.fixes++; g.acc.push(c.accuracy); stats.track.push({ t: Math.round(t), lat: c.latitude, lng: c.longitude, acc: Math.round(c.accuracy) });
      const xy = toXY(c.longitude, c.latitude), d = Math.hypot(...xy); stats.error = '';
      if (d > 1500) { if (!away) { away = true; tell(`You’re about ${say(d)} from Woodend`, 'This test only has Woodend in it. You can still use the speed test, or practise here.', true); } return; } away = false;
      const first = !player.fixes; if (!player.fix({ at: xy, acc: c.accuracy, t, heading: n - compassAt < 2 ? compass : undefined })) g.thrown++; if (first) { cur.set = false; choose(nearest()); }
    }, e => { if (e.code === 1) gpsFail('Location is turned off for this page. Allow it in your browser settings, then try again.'); else stats.error = 'No position found'; }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 30000 });
  };
  const gpsFail = (s: string) => { stats.error = s; tell('We can’t see where you are', s, true); };
  const nearest = () => places.reduce((b, p, i) => dist(player.pos, p.xy) < dist(player.pos, places[b].xy) ? i : b, 0);
  const onTurn = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => { const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : undefined); if (h != null) { compass = h * Math.PI / 180; compassAt = now(); } };
  let lock: any = null; const awake = async () => { try { lock = await (navigator as any).wakeLock?.request('screen'); } catch {} }; document.addEventListener('visibilitychange', () => { if (!document.hidden && mode) awake(); });

  // ---------- interface ----------
  const sheet = $('sheet'); let back: Element | null = null;
  const open = (html: string) => { setAuto(false); back = document.activeElement; $('page').innerHTML = html; sheet.hidden = false; $('hud').inert = true; sheet.scrollTop = 0; $('close').focus({ preventScroll: true }); }, shut = () => { if (sheet.hidden) return; sheet.hidden = true; $('hud').inert = false; (back as HTMLElement)?.focus?.({ preventScroll: true }); }; $('close').onclick = shut;
  const tell = (h: string, s: string, offer = false) => { open(`<h2>${esc(h)}</h2><p>${esc(s)}</p>${offer ? '<button class="go" data-a="practice">Practise here</button><button class="alt" data-a="test">Run the speed test</button>' : ''}`); };
  const story = (p: Place) => open(`<p class="tag">Discovered</p><h2>${esc(p.name)}</h2><p class="care">${esc(p.note)}</p>${p.facts.map(f => `<p>${esc(f)}</p>`).join('')}<div class="hold"><b>Placeholder</b><p>A real story from a local family will go here, once we have one with permission.</p></div><p class="src">Sources: ${p.sources.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(', ')}. The model is a stand-in, not a finished likeness.</p>${places.every(q => seen[q.id]) ? '<p><b>You’ve finished the Woodend trail.</b></p>' : ''}`);
  const find = (i: number) => { const p = places[i]; seen[p.id] ??= new Date().toISOString(); try { localStorage.setItem('voices-step1', JSON.stringify(seen)); } catch {} (pins[i].s.material as T.SpriteMaterial).map = icon(i, true); avatar.discover(); story(p); const next = places.findIndex(q => !seen[q.id]); if (next >= 0) choose(next); trail(); };
  const trail = () => { $('stops').innerHTML = places.map((p, i) => `<button data-stop="${i}" aria-label="${esc(p.name)}${seen[p.id] ? ', found' : ''}" class="${seen[p.id] ? 'done' : ''}" aria-pressed="${i === stop}">${seen[p.id] ? '✓' : i + 1}</button>`).join(''); };
  $('stops').onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-stop]'); if (b) { choose(+b.dataset.stop!); trail(); } };
  let near = -1; $('found').onclick = () => { if (near >= 0) { navigator.vibrate?.(30); find(near); } };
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
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'), a = b?.dataset.a; if (!a) return;
    if (a === 'practice' || a === 'test') { shut(); begin(a); } if (a === 'home') { location.reload(); }
    if (a === 'copy') { const t = 'VOICES phone test\n' + results().map(r => r.join(': ')).join('\n'); try { await navigator.clipboard.writeText(t); b!.textContent = 'Copied'; } catch { const x = document.createElement('textarea'); x.value = t; x.readOnly = true; b!.replaceWith(x); x.select(); } }
    if (a === 'track') { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([JSON.stringify(stats.track)], { type: 'application/json' })); l.download = 'woodend-walk.json'; l.click(); }
  };

  // ---------- modes ----------
  let testAt = 0; const peak = { calls: 0, tris: 0 }; let trailLine: XY[] = [];
  const begin = async (k: Mode) => {
    if (watch) { navigator.geolocation.clearWatch(watch); watch = 0; } mode = k; document.body.dataset.mode = k; $('start').hidden = true; $('hud').hidden = false; awake(); setAuto(false); peak.calls = peak.tris = 0;
    if (k === 'gps') { const D = DeviceOrientationEvent as any; try { if (D?.requestPermission) await D.requestPermission(); } catch {} addEventListener('deviceorientationabsolute' in window ? 'deviceorientationabsolute' as any : 'deviceorientation', onTurn); player.fixes = 0; gps(); player.place([-150, 22], 1.3); }
    else { player.place(k === 'test' ? places[0].xy : [-138, 26], 1.75); player.want = null; }
    if (k === 'test') { setCam('adventure'); trailLine = []; let f = places[0].xy; for (const p of places.slice(1)) { const to = goal(p, f); trailLine.push(...(await router.walk({ from: f, to })).geometry); f = to; } testAt = now() + 3; stats.reset(); choose(1); }
    else { setCam('adventure'); choose(k === 'practice' ? 1 : nearest()); }
    cur.set = false; stats.reset(); trail();
  };
  $('goGps').onclick = () => begin('gps'); $('goPractice').onclick = () => begin('practice'); $('goTest').onclick = () => begin('test');

  // ---------- each frame ----------
  let last = 0, slow = 0; const M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), S = new T.Vector3(1, 1, 1), V = new T.Vector3();
  const tick = (ms: number) => {
    requestAnimationFrame(tick); if (document.hidden) { last = 0; return; } if (last && ms - last < 14) return;          // cap fast screens near 60
    const real = last ? ms - last : 16, dt = Math.min(.1, real / 1000), t = ms / 1000; last = ms; if (mode) stats.frame(real);
    if (mode === 'gps') player.follow(dt);
    else if (mode === 'practice' && sheet.hidden) {
      let x = stick.x + +keys.has('ArrowRight') - +keys.has('ArrowLeft'), y = stick.y + +keys.has('ArrowUp') - +keys.has('ArrowDown'); const l = Math.hypot(x, y);
      if (l > .1) { const v = Math.min(1, l) * (cam === 'adventure' ? 4 : 14); const h = (cam === 'adventure' ? player.heading + look : cam === 'map' ? spin : 0); if (cam === 'adventure') { player.heading += x * dt * 1.7; const f = y / l * v * (y < 0 ? .5 : 1); player.want = null; player.drive(Math.sin(player.heading) * f, Math.cos(player.heading) * f, dt); player.want = null; } else player.drive((x * Math.cos(h) + y * Math.sin(h)) / l * v, (-x * Math.sin(h) + y * Math.cos(h)) / l * v, dt); if (auto) setAuto(false); }
      else if (auto && route) { const a = along(route.geometry, player.pos); if (a.left < .5) { setAuto(false); player.drive(0, 0, dt); } else { const p = pointAt(route.geometry, a.done + 3).at, d = dist(p, player.pos) || 1, v = Math.min(3.4, a.left); player.drive((p[0] - player.pos[0]) / d * v, (p[1] - player.pos[1]) / d * v, dt); } } else player.drive(0, 0, dt);
    } else if (mode === 'test') {
      const q = Math.max(0, now() - testAt), L = trailLine.reduce((s, p, i) => i ? s + dist(trailLine[i - 1], p) : 0, 0), k = q / 75; if (q <= 0) stats.reset();
      if (k < 1) { const p = pointAt(trailLine, k * L), n = pointAt(trailLine, k * L + 2).at; player.drive((p.at[0] - player.pos[0]) / dt, (p.at[1] - player.pos[1]) / dt, dt); player.want = bearing(p.at, n); const c: Cam = k < .55 ? 'adventure' : k < .8 ? 'map' : k < .9 ? 'trail' : 'adventure'; if (c !== cam) setCam(c); $('count').textContent = `Speed test: ${Math.ceil(75 - q)} s left`; }
      else { mode = null; document.body.dataset.mode = ''; $('count').textContent = ''; showResults('Speed test finished'); }
    }
    const [x, y] = player.pos; avatar.root.position.set(x, 0, -y); avatar.root.rotation.y = mode ? Math.PI - player.heading : -1.05; const big = cam === 'adventure' ? 1 : cam === 'map' ? 5 * zoom : 22; avatar.root.scale.setScalar(big); avatar.update(dt, mode === 'test' ? 3 : player.speed / Math.max(1, big * .5), t);
    if (cam === 'adventure' && t - lookAt / 1000 > 4 && !touch.size) { look *= Math.exp(-dt * 2); lookUp *= Math.exp(-dt * 2); }
    const fov = pose(), k = cur.set ? 1 - Math.exp(-dt * (cam === 'adventure' ? 5 : 4)) : 1; if (player.jumped) { cur.set = false; player.jumped = false; } cur.p.lerp(at, k); cur.a.lerp(aim, k); cur.fov += (fov - cur.fov) * k; cur.set = true;
    eye.position.copy(cur.p); eye.lookAt(cur.a); if (Math.abs(eye.fov - cur.fov) > .01) { eye.fov = cur.fov; eye.updateProjectionMatrix(); } sky.position.copy(eye.position);
    const fog = scene.fog as T.Fog, h = eye.position.y; fog.near = cam === 'adventure' ? 150 : h * 1.4; fog.far = cam === 'adventure' ? 520 : h * 1.4 + 900;
    shade.avatar.value.set(x, 1.1, -y); shade.eye.value.copy(eye.position); shade.cut.value = cam === 'adventure' ? 1 : 0;
    const sh = cam === 'adventure' ? 70 : cam === 'map' ? 150 : 0; sun.castShadow = sh > 0; if (sh && sun.shadow.camera.right !== sh) { Object.assign(sun.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh }); sun.shadow.camera.updateProjectionMatrix(); }
    const step = sh / 512 || 1, fx = cam === 'adventure' ? x + Math.sin(player.heading) * 38 : x, fy = cam === 'adventure' ? y + Math.cos(player.heading) * 38 : y, sx = Math.round(fx / step) * step, sz = Math.round(-fy / step) * step; sun.target.position.set(sx, 0, sz); sun.position.set(sx - 95, 105, sz + 70);
    for (const [i, q] of pins.entries()) { const d = eye.position.distanceTo(q.s.position), z = cam === 'adventure' ? Math.min(26, Math.max(1.6, d * .11)) : d * .075 * eye.fov / 40; q.s.scale.set(z * .762, z, 1); q.ring.visible = cam !== 'trail'; const r = 1 + (i === stop && !still ? .12 * Math.sin(t * 3) : 0); q.ring.scale.setScalar(r * (cam === 'map' ? 2 : 1)); }
    if (route) {
      const a = along(route.geometry, player.pos), w = cam === 'adventure' ? 1.3 : cam === 'map' ? 4 : 9; if (w !== wide) drawRibbon(w); arrows.visible = cam !== 'trail' && !(mode === 'gps' && player.acc > 50); arrows.count = 0; const gap = cam === 'map' ? 14 : 5, z = cam === 'map' ? 3 : .8, slide = still ? 0 : t * 1.2 % gap;
      if (arrows.visible) for (let i = 0; i < 48; i++) { const d = Math.max(0, a.done - (cam === 'map' ? 100 : 0)) + i * gap; const s = Math.floor(d / gap) * gap + gap + slide; const total = a.done + a.left; if (s > total - 1) break; const p = pointAt(route.geometry, s); M.compose(V.set(p.at[0], .08, -p.at[1]), Q.setFromAxisAngle(UP, -p.dir), S.setScalar(z)); arrows.setMatrixAt(arrows.count++, M); } arrows.instanceMatrix.needsUpdate = true;
      if (t - slow > .4) {
        slow = t; let s = route.steps[route.steps.length - 1], to = a.left; for (const e of route.steps.slice(1)) { const g = along(route.geometry, e.at).done; if (g > a.done + 4) { s = e; to = g - a.done; break; } }
        $('turn').dataset.turn = s.turn; $('how').textContent = s.turn === 'arrive' ? places[stop].name : s.text; $('far').textContent = `In ${say(to)}`; $('left').textContent = `${say(a.left)} · ${Math.max(1, Math.round(a.left / 72))} min`;
        if (mode !== 'test' && a.off > 30) { if (!offSince) offSince = t; else if (t - offSince > (mode === 'gps' ? 10 : 2)) plan(); } else offSince = 0;
        const reachable = (p: Place) => inReach(p, player.pos, mode === 'gps' ? player.acc : 0);
        near = mode === 'test' ? -1 : reachable(places[stop]) ? stop : places.findIndex(p => !seen[p.id] && reachable(p)); $('found').hidden = near < 0; if (near >= 0) $('foundName').textContent = places[near].name;
        if (mode === 'gps') $('count').textContent = away ? 'Outside the Woodend test area' : now() - lastSeen > 30 ? 'Your phone has lost you. Try moving into the open.' : player.acc > 50 ? 'Your phone is finding you' : player.fixes ? `GPS within ${Math.round(player.acc)} m` : 'Your phone is finding you'; else if (mode === 'practice') $('count').textContent = 'Practice';
        world.update(player.pos, RADIUS[cam]);
      }
    } else if (t - slow > .4) { slow = t; world.update(player.pos, 350); }
    gl.info.reset(); gl.render(scene, eye); if (gl.info.render.calls > peak.calls) peak.calls = gl.info.render.calls; if (gl.info.render.triangles > peak.tris) peak.tris = gl.info.render.triangles;
  };
  player.place([-138, 26], 1.75); wear('a'); $('credit').textContent = m.attribution; (window as any).__voices = { player, world, stats, setCam, get route() { return route; }, peak, seen, turn }; requestAnimationFrame(tick); $('start').classList.add('ready');
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stats.error = 'The 3D view stopped (graphics memory).'; showResults('The 3D view stopped'); });
}
start().catch(e => { console.error(e); $('fail').hidden = false; });

