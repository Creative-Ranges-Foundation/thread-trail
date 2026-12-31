// Thread Trail: walk to memorials, stitch a patch at each, fill the quilt.
// No server, no accounts. Progress is kept in this browser's localStorage; location is only held in memory.
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const KEY = 'thread-trail-v1';
const COL = { 'Macedon Ranges': ['#6f7a52', '#4e5739'], Sunbury: ['#9a8299', '#6e5a6e'], Hepburn: ['#ce8c6a', '#a45f3e'], Mitchell: ['#93b8d1', '#4e7e9e'], 'Mount Alexander': ['#e3be72', '#b08737'] };
const colour = s => COL[s.shire] || ['#7fafa6', '#4e8279'];

// ---------- saved progress ----------
let save = { practice: {}, real: {} };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) save = { practice: s.practice || {}, real: s.real || {} }; } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

let mode = null, sites = [], me = null, heading = 0, acc = 0, moving = false, over = false, map, meMark, walkTo = null, driving = false, watch = null, inRange = null, asks = {};
const got = () => save[mode || 'practice'];

// ---------- geometry ----------
const R = Math.PI / 180, MLAT = 111320, mlng = lat => 111320 * Math.cos(lat * R);
const vec = (a, b) => [(b[0] - a[0]) * mlng(a[1]), (b[1] - a[1]) * MLAT];
const dist = (a, b) => Math.hypot(...vec(a, b));
const bearing = (a, b) => { const [x, y] = vec(a, b); return Math.atan2(x, y) / R; };
const step = (a, x, y) => [a[0] + x / mlng(a[1]), a[1] + y / MLAT];
const say = m => m < 950 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 9950 ? 1 : 0) + ' km';
// How close counts. Indoor rolls can be collected from the front door, since buildings close and GPS is weak inside.
const reach = s => (kind(s) === 'avenue' ? 120 : s.indoor ? 90 : 50) + (s.approx ? 80 : 0) + (mode === 'real' ? Math.min(acc, 40) : 0);

// ---------- art ----------
const ICON = {
  memorial: '<path d="M44 26l6-8 6 8 3 38H41z"/><path d="M34 64h32v7H34zM28 71h44v7H28z"/>',
  cross: '<path d="M46 16h8v13h13v8H54v27h-8V37H33v-8h13z"/><path d="M38 64h24v7H38zM30 71h40v7H30z"/>',
  avenue: '<path d="M32 24c-13 9-13 27-3 31v22h6V55c10-4 10-22-3-31zM68 24c-13 9-13 27-3 31v22h6V55c10-4 10-22-3-31z"/><path d="M47 50h6l5 28H42z" opacity=".65"/>',
  honour_roll: '<path fill-rule="evenodd" d="M26 32l24-13 24 13v44H26zM33 38h15v3H33zm19 0h15v3H52zM33 46h15v3H33zm19 0h15v3H52zM33 54h15v3H33zm19 0h15v3H52zM33 62h15v3H33zm19 0h15v3H52z"/>',
  hall: '<path fill-rule="evenodd" d="M22 42l28-20 28 20v5H22zM26 50h48v27H26zM45 58h10v19H45zM32 56h7v9h-7zm29 0h7v9h-7z"/>',
  gate: '<path fill-rule="evenodd" d="M20 26h14v52H20zM66 26h14v52H66zM18 20h18v6H18zm46 0h18v6H64zM34 40h32v5H34zm0 26h32v5H34zM38 45h4v21h-4zm10 0h4v21h-4zm10 0h4v21h-4z"/>',
  window: '<path fill-rule="evenodd" d="M28 78V44c0-14 10-22 22-26 12 4 22 12 22 26v34zM34 72h13V50H34zm19 0h13V50H53zM34 44h13V27c-8 4-13 9-13 17zm19 0h13c0-8-5-13-13-17z"/>',
  park: '<path d="M50 18c-17 8-24 25-16 35 4 5 9 6 13 5v20h6V58c4 1 9 0 13-5 8-10 1-27-16-35z"/>'
};
const kind = s => { const t = (s.type + ' ' + s.name).toLowerCase();
  if (/honou?r.?(roll|board)/.test(t)) return 'honour_roll'; if (/avenue/.test(t)) return 'avenue'; if (/cross/.test(t)) return 'cross';
  if (/window/.test(s.type)) return 'window'; if (/gate/.test(t)) return 'gate';
  if (/hall|institute|rsl|school|church|museum/.test(t)) return 'hall'; if (/park|garden|reserve|ground|tree|walk/.test(t)) return 'park'; return 'memorial'; };
const ring = (n, r) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI - Math.PI / 2, k = r / Math.pow(Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5, .2); return [50 + Math.cos(a) * k, 50 + Math.sin(a) * k]; });
// state: 0 not collected, 1 stitched, 2 looked closer (cream second row), 3 answered the indoor question (gold second row and corner knots)
function patch(s, st, bare) {
  const [a, b] = colour(s);
  if (!st) return `<g><rect x="8" y="8" width="84" height="84" rx="17" fill="#e8ddc8" stroke="#a89c80" stroke-width="2" stroke-dasharray="6 5"/><g fill="#a89c80">${ICON[kind(s)]}</g></g>`;
  const dash = (r, c) => `<rect x="${50 - r}" y="${50 - r}" width="${2 * r}" height="${2 * r}" rx="13" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-dasharray="7 6"/>`;
  return `<g><rect x="8" y="10" width="84" height="84" rx="17" fill="${b}"/><rect x="8" y="7" width="84" height="84" rx="17" fill="${a}"/><path d="M8 24a17 17 0 0117-17h50a17 17 0 0117 17z" fill="#fff" opacity=".12"/>${bare ? '' : dash(37, '#c0524e')}${st > 1 ? dash(31.5, st > 2 ? '#f0c65a' : '#fbf7ef') : ''}${st > 2 ? [[13, 12], [87, 12], [13, 86], [87, 86]].map(p => `<circle cx="${p[0] < 50 ? 19 : 81}" cy="${p[1] < 50 ? 18 : 80}" r="4" fill="#f0c65a"/>`).join('') : ''}<g fill="#2f332c" opacity=".22" transform="translate(11.5 14) scale(.8)">${ICON[kind(s)]}</g><g fill="#fbf7ef" transform="translate(10 11) scale(.8)">${ICON[kind(s)]}</g></g>`;
}
const svg = (inner, box = '0 0 100 100') => `<svg viewBox="${box}">${inner}</svg>`;
const state = s => { const g = got()[s.id]; return g ? (g.inside ? 3 : g.looked ? 2 : 1) : 0; };
const BIRD = '<ellipse cx="50" cy="95" rx="25" ry="5" fill="#2d3530" opacity=".28"/><path d="M43 80v13h-6M56 80v13h-6" stroke="#4a4f49" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M24 58L4 83l27-9z" fill="#20252a"/><path d="M17 66l-9 15 16-6z" fill="#f4f1e8"/><path d="M20 62c0-22 16-31 31-31 17 0 24 13 24 26 0 17-12 28-28 28S20 78 20 62z" fill="#20252a"/><path d="M29 53c10-9 25-6 31 4-8 12-22 15-32 9 4-3 4-8 1-13z" fill="#f4f1e8"/><path d="M31 58c10-3 19-2 26 1-7 9-18 11-27 7z" fill="#39424a"/><path d="M52 34c-9 5-12 13-9 19 9 3 20-1 25-9z" fill="#f4f1e8"/><circle cx="66" cy="27" r="17" fill="#20252a"/><path d="M80 22l19 7-19 6z" fill="#c9d0cf"/><path d="M92 26.500l7 2.500-7 2.500z" fill="#39424a"/><circle cx="71" cy="23" r="4.600" fill="#c97b3a"/><circle cx="72" cy="23" r="2.300" fill="#111"/><path d="M52 41c8 6 20 6 28 0l1 6c-9 6-22 6-30 0z" fill="#c0524e"/><path d="M55 46l-7 14 10-4 3-8z" fill="#9e4340"/>';

$('scene').innerHTML = `<svg viewBox="0 60 400 470" preserveAspectRatio="xMidYMax meet"><defs><linearGradient id="sk" x2="0" y2="1"><stop offset=".45" stop-color="#93b8d1"/><stop offset="1" stop-color="#f4ecdd"/></linearGradient><linearGradient id="h1" x2="0" y2="1"><stop stop-color="#a7b79a"/><stop offset="1" stop-color="#87987a"/></linearGradient></defs>
<rect x="-600" y="-500" width="1600" height="1100" fill="url(#sk)"/><circle cx="318" cy="92" r="30" fill="#fbf7ef"/>
<path d="M-600 330C-400 230-250 300-120 260S60 150 150 158s120 80 230 84 300-60 620 40v600H-600z" fill="#a9bfc4"/>
<path d="M-600 370c250-90 420-30 600-60s240-70 420-20 380 10 580 20v560H-600z" fill="url(#h1)"/>
<g transform="translate(142 74) scale(.5)" fill="#fbf7ef"><path d="M46 20h9v17h15v9H55v128h-9V46H31v-9h15z"/><path d="M34 170h33v10H34z"/></g>
<path d="M-600 430c300-70 520-10 700-20s300-50 900-10v1100H-600z" fill="#6f7a52"/>
<path d="M176 408c-10 60 90 70 40 150s-160 100-190 260h330c-20-150 60-170 20-260S230 470 200 408z" fill="#e8ddc8"/>
<path d="M190 412c0 60 88 74 44 146s-90 110-98 250" fill="none" stroke="#c0524e" stroke-width="5" stroke-dasharray="15 11" stroke-linecap="round"/>
${[[18, 330, 1], [66, 345, .8], [330, 318, 1.1], [382, 340, .85], [-60, 330, 1.1], [450, 325, 1.1]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-4 40h8v62h-8z" fill="#5b4a3c"/><path d="M0-34c-34 24-36 76 0 92 36-16 34-68 0-92z" fill="#4e5739"/><path d="M0-34c-34 24-36 76 0 92-10-30-10-62 0-92z" fill="#606b45"/></g>`).join('')}
<g transform="translate(236 402) scale(1.12)">${BIRD}</g>
<g transform="translate(48 420) rotate(-7) scale(.92)">${patch({ shire: 'Hepburn', type: 'memorial', name: '' }, 1)}</g></svg>`;

// ---------- small UI ----------
let tt; const toast = (m, ms = 3200) => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), ms); };
let back = null;
const sheet = html => { back ??= document.activeElement; $('sheetBody').innerHTML = html; $('sheet').hidden = false; $('sheet').scrollTop = 0; $('sheet').querySelector('.x').focus({ preventScroll: true }); };
const shut = () => { $('sheet').hidden = true; back?.focus?.({ preventScroll: true }); back = null; };
$('sheet').querySelector('.x').onclick = shut;
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('sew').hidden) $('sew').hidden = true; else shut(); } });

function counts() { const n = sites.filter(s => got()[s.id]).length; $('count').textContent = n; $('total').textContent = 'of ' + sites.length; return n; }

function siteSheet(s) {
  const d = me ? dist(me, s.at) : null, st = state(s), near = d != null && d <= reach(s);
  sheet(`<div class="head">${svg(patch(s, st))}<div><h2>${esc(s.name)}</h2><p>${esc(s.town)}${d != null ? ' · ' + say(d) + ' away' : ''}</p></div></div>
  ${s.fact ? `<p>${esc(s.fact)}</p>` : ''}
  ${s.access ? `<p class="note">${esc(s.access)}</p>` : ''}
  ${s.indoor ? '<p class="note">This one is inside. If it’s closed, you can stitch the patch from out the front.</p>' : ''}
  ${s.approx ? '<p class="note">We’re still checking the exact spot, so you may need to look around.</p>' : ''}
  ${st ? `<p class="note">You stitched this patch on ${new Date(got()[s.id].t).toLocaleDateString('en-AU', { day: 'numeric', month: 'long' })}.</p>` : ''}
  ${near && !st ? '<button class="go" data-a="sew">Stitch this patch</button>' : bonus(s) ? `<button class="go" data-a="look">${question(s) ? 'Go inside for the bonus' : 'Look closer'}</button>` : ''}
  ${st ? '<div id="photo"></div>' : ''}
  ${mode === 'practice' && !near ? '<button class="go" data-a="jump">Take me near here</button>' : ''}
  ${mode === 'real' && !near ? `<a class="alt" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${s.at[1]},${s.at[0]}">Directions in Google Maps</a>` : ''}`);
  if (st) photo(s);
  $('sheetBody').onclick = e => { const a = e.target.dataset.a; if (!a) return; shut(); a === 'sew' ? sew(s) : a === 'look' ? look(s) : jump(s); };
}

function quilt() {
  const g = {}; sites.forEach(s => (g[s.shire] ||= []).push(s));
  const n = counts(), open = sites.reduce((a, s) => dist(me, s.at) < dist(me, a.at) ? s : a).shire;
  sheet(`<h2>Your quilt</h2><p>${n ? `${n} of ${sites.length} patches stitched.` : 'Your first patch goes here. Walk to a memorial to stitch it.'} ${mode === 'practice' ? 'These are practice patches, kept apart from the ones you walk to.' : ''}</p>
  ${Object.keys(g).sort().map(k => `<details ${k === open ? 'open' : ''}><summary>${esc(k)}<span>${g[k].filter(s => got()[s.id]).length} of ${g[k].length}</span></summary><div class="quilt">${g[k].map(s => `<button data-id="${esc(s.id)}">${svg(patch(s, state(s)))}${esc(s.name)}</button>`).join('')}</div></details>`).join('')}`);
  $('sheetBody').onclick = e => { const b = e.target.closest('[data-id]'); if (b) siteSheet(sites.find(s => s.id === b.dataset.id)); };
}

function menu() {
  sheet(`<h2>${mode === 'practice' ? 'Practice walk' : 'Walking'}</h2>
  <p>${mode === 'practice' ? 'Move with the round pad, tap the ground, or use the arrow keys. Swipe to look around.' : 'Walk, and the magpie walks with you. Swipe to look around.'}</p>
  <p class="note">Look up before you step. Cross roads with a grown-up. Memorials are quiet places, so walk and speak gently.</p>
  <button class="alt" data-a="mode">${mode === 'practice' ? 'Switch to real walking' : 'Switch to practice'}</button>
  ${mode === 'practice' ? '<button class="alt" data-a="clear">Clear practice patches</button><h3>Start somewhere else</h3><input id="find" type="search" placeholder="Find a town or memorial" aria-label="Find a town or memorial" autocomplete="off">' + [...sites].sort((a, b) => a.town.localeCompare(b.town) || a.name.localeCompare(b.name)).map(s => `<button class="pick" data-id="${esc(s.id)}">${esc(s.name)}<span>${esc(s.town)}</span></button>`).join('') : ''}`);
  if ($('find')) $('find').oninput = e => { const q = e.target.value.trim().toLowerCase(); $('sheetBody').querySelectorAll('.pick').forEach(b => { b.hidden = !b.textContent.toLowerCase().includes(q); }); };
  $('sheetBody').onclick = e => {
    const b = e.target.closest('[data-id]'), a = e.target.dataset.a;
    if (b) { shut(); jump(sites.find(s => s.id === b.dataset.id)); }
    if (a === 'mode') { shut(); mode === 'practice' ? real() : practice(); }
    if (a === 'clear') { save.practice = {}; for (const s of sites) photos('delete', 'practice:' + s.id).catch(() => {}); store(); shut(); marks(); toast('Practice patches cleared.'); }
  };
}

// ---------- stitching ----------
function sew(s) {
  const N = 14, pts = ring(N, 37), W = $('sew'), [a] = colour(s); let i = 0, down = false;
  W.innerHTML = `<h2>${esc(s.name)}</h2><p id="sewTip">Drag the thread from hole to hole.</p><svg viewBox="0 0 100 100" id="cloth" role="img" aria-label="Cloth patch">${patch(s, 1, true)}<path id="thr" fill="none" stroke="#c0524e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${pts.map((p, k) => `<circle class="hole" data-k="${k}" cx="${p[0]}" cy="${p[1]}" r="2.300" fill="#2f332c"/>`).join('')}<path id="needle" d="M0 0l9-15" stroke="#f4f1e8" stroke-width="1.800" stroke-linecap="round"/></svg><button class="alt" id="one">Sew one stitch</button><button class="alt" id="stop">Not now</button>`;
  W.hidden = false; $('one').focus();
  const holes = [...W.querySelectorAll('.hole')], thr = $('thr'), ndl = $('needle');
  const draw = tip => { const l = pts.slice(0, i); if (i === N) l.push(pts[0]); if (tip && i && i < N) l.push(tip);
    thr.setAttribute('d', l.length ? 'M' + l.map(p => p.join(' ')).join('L') : ''); const n = tip || pts[Math.min(i, N - 1)]; ndl.setAttribute('transform', `translate(${n[0]} ${n[1]})`);
    holes.forEach((h, k) => { h.classList.toggle('next', k === i); h.setAttribute('fill', k === i ? '#e3be72' : '#2f332c'); }); };
  const next = () => { if (i >= N) return; i++; navigator.vibrate?.(12); draw(); if (i === N) end(); };
  const hit = e => { const c = $('cloth'), r = c.getBoundingClientRect(), p = [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100];
    while (i < N && Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]) < 8) next(); if (i < N) draw(p); };
  const c = $('cloth');
  c.onpointerdown = e => { down = true; try { c.setPointerCapture(e.pointerId); } catch {} hit(e); };
  c.onpointermove = e => down && hit(e);
  c.onpointerup = c.onpointercancel = () => { down = false; if (i < N) draw(); };
  $('one').onclick = next; $('stop').onclick = () => { W.hidden = true; };
  function end() {
    c.onpointerdown = c.onpointermove = null; got()[s.id] = { t: Date.now(), looked: false }; store(); marks(); tick(); navigator.vibrate?.([40, 60, 40]);
    setTimeout(() => { if (W.hidden) return; const n = counts();
      W.innerHTML = `<div class="done-pop">${svg(patch(s, 1))}</div><h2>Stitched into your quilt</h2><p>${n} of ${sites.length} patches. ${n === sites.length ? 'Your quilt is full.' : ''}</p><button class="go" id="lk">${question(s) ? 'Go inside for the bonus' : 'Look closer'}</button><button class="alt" id="ok">Keep walking</button>`;
      $('lk').focus(); $('lk').onclick = () => { W.hidden = true; look(s); }; $('ok').onclick = () => { W.hidden = true; }; }, 500);
  }
  draw();
}

const ASK = {
  names: ['Read the names slowly. Can you find two people with the same surname?', 'Choose one name and say it out loud, quietly.', 'Can you find someone with your first name, or the name of someone you know?'],
  place: ['Walk all the way around it. What is it made of?', 'Can you find a year carved or written here?', 'What can you see from here that people 100 years ago could have seen too?']
};
// Indoor sites can have a question whose answer is on the honour roll (questions.json). Practice mode uses a stand-in, so the step can be tried.
const question = s => { if (!s.indoor) return null; const l = asks[s.id];
  if (l?.length) return l[0];
  return mode === 'practice' ? { sample: true, q: `How many letters are in the word ${s.town}?`, a: [String(s.town.replace(/[^a-z]/gi, '').length)] } : null; };
// GPS drifts inside a building, so the bonus also stays open for two hours after stitching.
const bonus = s => { const st = state(s), g = got()[s.id]; return st && (question(s) ? st < 3 : st < 2) && ((me && dist(me, s.at) <= reach(s)) || Date.now() - g.t < 72e5); };
const plain = t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function inside(s, q, n = 0) { // a site can have several questions, asked in order because later ones say “on the same roll”
  sheet(`<div class="head">${svg(patch(s, 3))}<h2>Inside bonus</h2></div>${q.sample ? '<p class="note">This is a practice question. We don’t have a real one for this place yet.</p>' : mode === 'practice' ? `<p class="note">You’d find this on the roll inside. For practice, the answer is ${esc(q.a[0])}.</p>` : ''}
  <p>${esc(q.q)}</p><form id="ans"><input id="ansIn" autocomplete="off" aria-label="Your answer" placeholder="Your answer"><button class="go">Check my answer</button></form><p id="ansSay" role="status"></p>
  ${q.sample ? '' : '<p class="note">Go in with a grown-up, and only when it’s open. If it’s closed, you still keep your patch and can come back for this.</p><button class="alt" data-a="skip">I can’t find it</button>'}<button class="alt" data-a="n">Not today</button>`);
  $('ans').onsubmit = e => { e.preventDefault(); const v = plain($('ansIn').value); if (!v) return;
    if (q.a.some(a => plain(a) === v)) { const more = !q.sample && asks[s.id][n + 1]; if (more) { inside(s, more, n + 1); toast('That’s it. One more.'); return; } got()[s.id].inside = true; store(); marks(); siteSheet(s); toast('That’s it. Gold stitches added.'); }
    else $('ansSay').textContent = 'Not quite. Have another look, and take your time.'; };
  $('sheetBody').onclick = e => { const a = e.target.dataset.a; if (a) shut(); if (a === 'skip') look(s, true); };
}

// ---------- photo keepsake: kept in this browser only, never sent ----------
const db = () => new Promise((ok, no) => { const r = indexedDB.open('thread-trail', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const photos = async (how, ...a) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('photos', how === 'get' ? 'readonly' : 'readwrite'), r = t.objectStore('photos')[how](...a); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
let shotURL;
async function photo(s) {
  const key = mode + ':' + s.id, box = $('photo'); let b; try { b = await photos('get', key); } catch { return; }
  if (!box.isConnected) return; URL.revokeObjectURL(shotURL);
  box.innerHTML = `${b ? '<img alt="Your photo of this place">' : ''}<label class="alt" for="cam">${b ? 'Take a different photo' : 'Add a photo for yourself'}</label><input id="cam" type="file" accept="image/*" capture="environment">${b ? '<button class="alt" id="rmPhoto">Delete photo</button>' : ''}<p class="small">You don’t need a photo to earn a patch. Photos stay on this phone. Leave other people out of the picture, and ask first if you’re inside.</p>`;
  if (b) { shotURL = URL.createObjectURL(b); box.querySelector('img').src = shotURL; $('rmPhoto').onclick = async () => { try { await photos('delete', key); } catch { toast('That photo couldn’t be deleted. Try again.'); } if (box.isConnected) photo(s); }; }
  $('cam').onchange = async e => { const f = e.target.files[0]; if (!f) return;
    try { const im = await createImageBitmap(f), k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); // redrawing also drops the location stored in the photo
      const j = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); await photos('put', j, key); if (box.isConnected) photo(s); toast('Photo kept on this phone.'); }
    catch { toast('That photo couldn’t be saved. Try another one.'); } };
}

function look(s, skip) {
  const iq = question(s); if (iq && !skip) return inside(s, iq);
  const l = ASK[/honour_roll|memorial|hall/.test(kind(s)) ? 'names' : 'place'], q = l[[...s.id].reduce((a, c) => a + c.charCodeAt(0), 0) % l.length];
  sheet(`<div class="head">${svg(patch(s, 2))}<h2>Look closer</h2></div><p>${q}</p><p class="note">Take your time. Do this and your patch gets a second row of stitches.</p><button class="go" data-a="y">I had a look</button><button class="alt" data-a="n">Not today</button>`);
  $('sheetBody').onclick = e => { const a = e.target.dataset.a; if (!a) return; shut(); if (a === 'y' && got()[s.id]) { got()[s.id].looked = true; store(); marks(); toast('Second row of stitches added.'); } };
}

// ---------- map ----------
const m = (n, min) => ['interpolate', ['exponential', 2], ['zoom'], 13, Math.max(n * .131, min), 20, n * 16.8];
const col = f => ({ type: 'geojson', data: { type: 'FeatureCollection', features: f } });
const dec = a => { let x = 0, y = 0; const o = []; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([144 + x / 1e5, -37 + y / 1e5]); } return o; };
const line = (a, p) => ({ type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates: dec(a) } });
const poly = (a, p) => ({ type: 'Feature', properties: p, geometry: { type: 'Polygon', coordinates: [dec(a)] } });
const load = u => fetch(u).then(r => { if (!r.ok) throw Error(u); return r.json(); });
const FONT = ['Poppins, sans-serif'];

async function initMap() {
  const [sj, reg, cl, qs] = await Promise.all([load('sites.json'), load('map/region.json'), load('map/cells.json'), load('questions.json').catch(() => ({}))]);
  asks = qs;
  sites = sj.sites.map(s => ({ ...s, shire: /hume/i.test(s.shire) ? 'Sunbury' : COL[s.shire] ? s.shire : 'Further out', at: [s.lng, s.lat] }));
  const have = new Set(cl), loaded = new Map();
  const lo = { maxzoom: 13.4 }, hi = { minzoom: 13.4 }, k = (...v) => ['in', ['get', 'k'], ['literal', v]];
  const road = (id, ks, w, min, c, extra) => ({ id, type: 'line', source: 'road', ...hi, filter: k(...ks), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c, 'line-width': m(w, min), ...extra } });
  map = new maplibregl.Map({
    container: 'map', center: [144.65, -37.3], zoom: 9, pitch: 0, maxPitch: 70, minZoom: 7.5, maxZoom: 19.5, attributionControl: false, dragPan: false, dragRotate: false, doubleClickZoom: false, keyboard: false, fadeDuration: 0, pixelRatio: Math.min(devicePixelRatio, 2),
    style: { version: 8, sky: { 'sky-color': '#93b8d1', 'horizon-color': '#cfe0e6', 'fog-color': '#cfe0e6', 'sky-horizon-blend': .7, 'horizon-fog-blend': .6, 'fog-ground-blend': .75 },
      light: { anchor: 'viewport', color: '#fff4e0', intensity: .35 },
      sources: { rg: col(reg.g.map(a => poly(a, {}))), rw: col(reg.w.filter(w => !w[0]).map(w => poly(w[1], {}))), rr: col(reg.w.filter(w => w[0]).map(w => line(w[1], {}))), rl: col(reg.l.map(a => line(a, {}))), rroad: col(reg.r.map(([k, a]) => line(a, { k }))),
        town: col(reg.t.map(([n, r, x, y]) => ({ type: 'Feature', properties: { n, r }, geometry: { type: 'Point', coordinates: [x, y] } }))),
        green: col([]), water: col([]), stream: col([]), road: col([]), bld: col([]), reach: col([]) },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#c9d3b4' } },
        { id: 'rg', type: 'fill', source: 'rg', ...lo, paint: { 'fill-color': '#a7b79a' } },
        { id: 'rw', type: 'fill', source: 'rw', ...lo, paint: { 'fill-color': '#93b8d1' } },
        { id: 'rr', type: 'line', source: 'rr', ...lo, paint: { 'line-color': '#93b8d1', 'line-width': 1.2 } },
        { id: 'r3', type: 'line', source: 'rroad', ...lo, minzoom: 10, filter: k(3), paint: { 'line-color': '#f4ecdd', 'line-width': 1.2 } },
        { id: 'r2', type: 'line', source: 'rroad', ...lo, filter: k(2), paint: { 'line-color': '#fbf7ef', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, .8, 13, 4] } },
        { id: 'r1', type: 'line', source: 'rroad', ...lo, filter: k(1), paint: { 'line-color': '#dcae62', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.6, 13, 6] } },
        { id: 'green', type: 'fill', source: 'green', ...hi, paint: { 'fill-color': ['match', ['get', 'k'], 1, '#a3b78e', 2, '#b5c78f', 3, '#b3bfa0', '#dccdae'] } },
        { id: 'water', type: 'fill', source: 'water', ...hi, paint: { 'fill-color': '#86b2cd' } },
        { id: 'stream', type: 'line', source: 'stream', ...hi, paint: { 'line-color': '#86b2cd', 'line-width': m(4, 1) } },
        { id: 'reach', type: 'fill', source: 'reach', ...hi, paint: { 'fill-color': ['get', 'c'], 'fill-opacity': .22 } },
        { id: 'reachl', type: 'line', source: 'reach', ...hi, paint: { 'line-color': ['get', 'c'], 'line-width': 3, 'line-dasharray': [2, 1.5] } },
        road('path', [6], 1.6, .8, '#e8ddc8', { 'line-dasharray': [2, 1.2] }),
        road('svc', [5], 4, 1, '#ece3d0'), road('case', [1, 2, 3, 4], 10.5, 2, '#aeb798'),
        road('street', [4], 8, 1.4, '#fbf7ef'), road('main', [2, 3], 9.5, 2.4, '#fff3d6'), road('hwy', [1], 11, 3, '#e3be72'),
        { id: 'rail', type: 'line', source: 'rl', paint: { 'line-color': '#6e5a6e', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, .8, 18, 5], 'line-dasharray': [3, 1.5] } },
        { id: 'bld', type: 'fill-extrusion', source: 'bld', minzoom: 14.5, paint: { 'fill-extrusion-color': ['match', ['%', ['get', 'h'], 3], 0, '#e8ddc8', 1, '#e3cdb8', '#dccdae'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': .92 } },
        { id: 'rname', type: 'symbol', source: 'road', minzoom: 15.5, filter: ['has', 'n'], layout: { 'symbol-placement': 'line', 'text-field': ['get', 'n'], 'text-font': FONT, 'text-size': 13, 'symbol-spacing': 300 }, paint: { 'text-color': '#565d50', 'text-halo-color': '#fbf7ef', 'text-halo-width': 2 } },
        { id: 'tname', type: 'symbol', source: 'town', maxzoom: 14.5, filter: ['<=', ['get', 'r'], ['step', ['zoom'], 1, 9.6, 2, 11.5, 3]], layout: { 'text-field': ['get', 'n'], 'text-font': FONT, 'text-size': ['match', ['get', 'r'], 1, 15, 13], 'symbol-sort-key': ['get', 'r'] }, paint: { 'text-color': '#2f332c', 'text-halo-color': '#fbf7ef', 'text-halo-width': 2 } }
      ] }
  });
  meMark = new maplibregl.Marker({ element: Object.assign(document.createElement('div'), { className: 'me', innerHTML: svg(BIRD) }), anchor: 'bottom' });
  await new Promise(r => map.once('load', r));

  let busy = false;
  map.cells = async at => { // keep only the map squares near the player
    if (busy) return; const want = new Set();
    for (const dx of [-.018, .018]) for (const dy of [-.014, .014]) { const c = Math.floor((at[0] + dx) * 5 + 1e-7) + '_' + Math.floor((at[1] + dy) * 5 + 1e-7); if (have.has(c)) want.add(c); }
    const miss = [...want].filter(c => !loaded.has(c)); if (!miss.length) return;
    busy = true;
    try { await Promise.all(miss.map(async c => loaded.set(c, await load('map/' + c + '.json')))); }
    catch { toast('Part of the map didn’t load. Check your connection.'); } finally { busy = false; }
    for (const c of [...loaded.keys()]) if (!want.has(c)) loaded.delete(c);
    const L = [...loaded.values()], put = (id, f) => map.getSource(id).setData(col(f).data);
    put('green', L.flatMap(c => c.g.map(([k, a]) => poly(a, { k })))); put('water', L.flatMap(c => c.w.filter(w => !w[0]).map(w => poly(w[1], {})))); put('stream', L.flatMap(c => c.w.filter(w => w[0]).map(w => line(w[1], {}))));
    put('road', L.flatMap(c => c.r.map(([k, n, a]) => line(a, n ? { k, n } : { k })))); put('bld', L.flatMap(c => c.b.map(([h, a]) => poly(a, { h }))));
  };

  for (const s of sites) {
    const el = document.createElement('button'); el.className = 'site'; el.setAttribute('aria-label', s.name);
    el.onclick = e => { e.stopPropagation(); siteSheet(s); }; s.el = el;
    s.mk = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(s.at);
  }
  const size = () => document.body.style.setProperty('--pin', Math.max(15, Math.min(46, 15 + (map.getZoom() - 8.6) * 9)) + 'px'); map.on('zoom', size); size();
  controls();
}

function marks() {
  for (const s of sites) { const st = state(s); s.el.innerHTML = svg(`<ellipse cx="32" cy="93" rx="14" ry="3.500" fill="#2d3530" opacity=".3"/><path d="M32 60v32" stroke="#5b4a3c" stroke-width="4" stroke-linecap="round"/><g class="tok"><g transform="scale(.64)">${patch(s, st || 1, !st)}</g>${st ? '<circle cx="54" cy="10" r="9" fill="#fbf7ef"/><path d="M50 10l3 3.500 6-7" fill="none" stroke="#4e5739" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</g>`, '0 0 64 96'); }
  map.getSource('reach').setData(col(sites.map(s => { const r = reach(s), c = Array.from({ length: 49 }, (_, i) => step(s.at, Math.cos(i / 24 * Math.PI) * r, Math.sin(i / 24 * Math.PI) * r)); return { type: 'Feature', properties: { c: colour(s)[1] }, geometry: { type: 'Polygon', coordinates: [c] } }; })).data);
  counts();
}

// ---------- moving and looking ----------
const keys = new Set(); let stick = [0, 0];
function controls() {
  const el = map.getCanvasContainer(); let px = null, trav = 0; const ids = new Set();
  el.addEventListener('pointerdown', e => { ids.add(e.pointerId); px = e.clientX; trav = 0; });
  addEventListener('pointermove', e => { if (px == null || ids.size !== 1 || over) return; const d = e.clientX - px; px = e.clientX; trav += Math.abs(d); if (trav > 6) map.setBearing(map.getBearing() - d * .4); });
  const up = e => { ids.delete(e.pointerId); if (!ids.size) px = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  map.touchZoomRotate.enable({ around: 'center' }); map.touchZoomRotate.disableRotation(); map.scrollZoom.enable({ around: 'center' }); map.touchPitch.disable();
  map.on('click', e => { if (mode === 'practice' && !over && trav < 8) walkTo = e.lngLat.toArray(); });
  const pad = $('pad'), nub = pad.firstElementChild; let on = false;
  const mv = e => { if (!on) return; const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left) / 60 - 1, y = (e.clientY - r.top) / 60 - 1; const l = Math.max(1, Math.hypot(x, y)); stick = [x / l, -y / l]; walkTo = null; nub.style.transform = `translate(${stick[0] * 34}px,${-stick[1] * 34}px)`; };
  pad.onpointerdown = e => { on = true; pad.setPointerCapture(e.pointerId); mv(e); }; pad.onpointermove = mv;
  pad.onpointerup = pad.onpointercancel = () => { on = false; stick = [0, 0]; nub.style.transform = ''; };
  const K = { ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r' };
  addEventListener('keydown', e => { if (K[e.key] && $('sheet').hidden && $('sew').hidden) { keys.add(K[e.key]); walkTo = null; } }); addEventListener('keyup', e => keys.delete(K[e.key])); addEventListener('blur', () => keys.clear());
}
const PAD = () => ({ top: innerHeight * .22, bottom: 0, left: 0, right: 0 });
let slow, last = 0, shown = null, target = null;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (t - last) / 1000); last = t; if (!me) return;
  let v = null;
  if (mode === 'practice' && $('sew').hidden && $('sheet').hidden) {
    let x = stick[0] + keys.has('r') - keys.has('l'), y = stick[1] + keys.has('u') - keys.has('d'); const l = Math.hypot(x, y);
    if (l > .15) { const b = map.getBearing() * R, k = 14 / Math.max(1, l); v = [(x * Math.cos(b) + y * Math.sin(b)) * k, (-x * Math.sin(b) + y * Math.cos(b)) * k]; }
    else if (walkTo) { const w = vec(me, walkTo), d = Math.hypot(...w); if (d < 1.5) walkTo = null; else v = w.map(q => q / d * Math.min(14, d / dt)); }
    if (v) me = step(me, v[0] * dt, v[1] * dt);
  } else if (mode === 'real' && target) { const w = vec(me, target), d = Math.hypot(...w); if (d > 400) me = target; else if (d > .5) { v = w; me = step(me, w[0] * Math.min(1, dt * 2.5), w[1] * Math.min(1, dt * 2.5)); } }
  const mvg = !!v && Math.hypot(...v) > 1; if (mvg) heading = Math.atan2(v[0], v[1]) / R;
  const el = meMark.getElement(); el.classList.toggle('walk', mvg); if (mvg) { const side = Math.sin((heading - map.getBearing()) * R); if (Math.abs(side) > .2) el.classList.toggle('left', side < 0); }
  if (!shown || shown[0] !== me[0] || shown[1] !== me[1]) { shown = me; meMark.setLngLat(me); if (!over && !map.isZooming() && !map.isEasing()) map.jumpTo({ center: me }); }
  if (t - (frame.n || 0) > 250) { frame.n = t; tick(); }
}
// only pins worth drawing are on the page: all of them in the overview, nearby ones while walking
function pins() { for (const s of sites) { const on = over || (me && dist(me, s.at) < 2500); if (on !== !!s.on) { s.on = on; on ? s.mk.addTo(map) : s.mk.remove(); } } }
function tick() {
  if (!me || !sites.length) return; map.cells(me); pins();
  let best = null, bd = 1e9; for (const s of sites) { const d = s.d = dist(me, s.at); s.el.classList.toggle('near', d <= reach(s)); if (!got()[s.id] && d < bd) { bd = d; best = s; } }
  $('near').hidden = !best; const here = best && bd <= reach(best) && !driving ? best : null;
  if (best) { $('nearText').children[0].textContent = best.name; $('nearText').children[1].textContent = bd <= reach(best) ? (driving ? 'Stop to stitch' : 'You’re here') : say(bd) + ' away'; $('nearText').onclick = () => siteSheet(best); $('arrow').style.transform = `rotate(${bearing(me, best.at) - map.getBearing()}deg)`; }
  if (here !== inRange) { inRange = here; if (here) navigator.vibrate?.(60); }
  $('stitchBtn').hidden = !here; $('stitchBtn').onclick = () => inRange && sew(inRange);
}

function overview(on) {
  over = on; pins(); document.body.classList.toggle('over', on); $('overBtn').setAttribute('aria-label', on ? 'Back to walking' : 'See the whole map');
  on ? map.dragPan.enable() : map.dragPan.disable();
  if (on) { map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); const b = new maplibregl.LngLatBounds(); sites.forEach(s => b.extend(s.at)); map.fitBounds(b, { padding: { top: 90, bottom: 60, left: 40, right: 40 }, pitch: 0, bearing: 0, duration: 900 }); }
  else if (me) map.easeTo({ padding: PAD(), center: me, zoom: 17.3, pitch: 60, duration: 900 });
}
const jump = s => { walkTo = null; const a = [...s.id].reduce((p, c) => p + c.charCodeAt(0), 0); me = step(s.at, Math.cos(a) * 190, Math.sin(a) * 190); over = false; document.body.classList.remove('over'); map.dragPan.disable(); map.jumpTo({ padding: PAD(), center: me, zoom: 17.3, pitch: 60, bearing: bearing(me, s.at) }); tick(); };

// ---------- modes ----------
function enter(m2) {
  mode = m2; inRange = null; document.body.classList.toggle('practice', m2 === 'practice'); $('pad').hidden = m2 !== 'practice';
  $('modeTag').textContent = m2 === 'practice' ? 'Practice' : 'Walking'; $('start').hidden = true; $('hud').hidden = $('side').hidden = false;
  map.resize(); map.setPadding(PAD()); marks();
}
const place = () => { meMark.setLngLat(me).addTo(map); };
async function practice(at) {
  await ready; if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; driving = false; target = null; enter('practice');
  const s = sites.find(s => /romsey/i.test(s.town)) || sites[0]; me = s.at; jump(s); if (at) { me = at; map.jumpTo({ center: me }); } place();
  toast('Use the pad to walk to the patch.', 5000);
}
const noGPS = why => sheet(`<h2>We can’t find you yet</h2><p>${why}</p><button class="go" data-a="p">Practise instead</button><button class="alt" data-a="r">Try again</button>`) || ($('sheetBody').onclick = e => { const a = e.target.dataset.a; if (!a) return; shut(); a === 'p' ? practice() : real(); });
async function real() {
  await ready;
  const pol = document.permissionsPolicy || document.featurePolicy;
  if (!navigator.geolocation || !isSecureContext || (pol?.allowsFeature && !pol.allowsFeature('geolocation'))) return noGPS('This test page isn’t allowed to use your phone’s location. Real walking will work once the game has its own web address. You can try everything else in practice.');
  if (watch != null) navigator.geolocation.clearWatch(watch);
  toast('Finding you. Being outside helps.', 9000); let first = true, prev = null;
  watch = navigator.geolocation.watchPosition(p => {
    const at = [p.coords.longitude, p.coords.latitude]; acc = p.coords.accuracy || 0;
    let v = p.coords.speed; if (v == null && prev) { const dt = (p.timestamp - prev.t) / 1000; v = dt > 1 && acc < 40 ? dist(prev.at, at) / dt : 0; } prev = { at, t: p.timestamp };
    const fast = v > 7; if (fast && !driving) toast('You’re moving fast. If you’re in a car, give the phone to a passenger.', 6000); driving = fast; clearTimeout(slow); if (fast) slow = setTimeout(() => { driving = false; }, 8000); // standing still can send no more fixes
    target = at;
    if (first) { first = false; me = at; enter('real'); place(); overview(false); map.jumpTo({ center: me, zoom: 17.3, pitch: 60 }); toast(acc > 150 ? 'Your location is still settling. Give it a minute.' : 'Look up, then walk.'); }
    else marks.a !== Math.round(acc / 10) && (marks.a = Math.round(acc / 10), marks());
  }, e => { if (e.code === 1) noGPS('Location is turned off for this page. Ask a grown-up to allow it in the browser’s settings, then try again.'); else if (first) noGPS('Your phone couldn’t get a location. Step outside, away from tall walls, and try again.'); else toast('Lost your location for a moment.'); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 });
}

$('goPractice').onclick = () => practice(); $('goReal').onclick = () => real();
$('quiltBtn').onclick = quilt; $('menuBtn').onclick = menu; $('overBtn').onclick = () => overview(!over);
const ready = initMap();
ready.then(() => requestAnimationFrame(frame), e => { console.error(e); toast('The map didn’t load. Check your connection and open the page again.', 1e6); });
// keep the player's place if a new version of the page loads
const h = window.claude?.hot; h?.snapshot?.(() => ({ mode, me: mode === 'practice' ? me : null })); h?.ready?.(d => { if (d?.mode === 'practice' && d.me) practice(d.me); });
}
