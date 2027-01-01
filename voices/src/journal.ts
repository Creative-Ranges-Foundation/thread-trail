import { references } from "./woodend.ts";
import type { Place } from './places.ts';
import { archives, knowledge, totals, voices, type Ledger } from './stories.ts';

const esc = (s:string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const action = (a:string, i:number, label:string, style='alt') =>
  `<button class="${style}" data-a="${a}" data-i="${i}">${label}</button>`;

export function journal(stops:Place[], seen:Ledger, gps:boolean, nearby:(p:Place)=>boolean) {
  const score = totals(stops,seen);
  const list = (person:boolean,guides=false) => stops.map((p,i) => {
    if ((p.kind==='person')!==person) return '';
    const v = voices.find(v=>v.id===p.id);
    if (!!v?.record!==guides) return '';
    const saved = !!seen[p.id], here = nearby(p);
    const label = saved ? 'Read' : here ? (person ? 'Talk' : 'Visit') : gps ? 'Route' : 'Go';
    const text = v?.record ? v.record.subject : v ? v.role : 'Memorial';
    return action(saved?'read':here?'visit':'route',i,
      `<span><b>${saved?'✓ ':''}${esc(p.name)}</b><small>${esc(text)} · ${knowledge(p)} knowledge</small></span><strong>${label} ›</strong>`, 'entry');
  }).join('');
  const guides=voices.filter(v=>v.record);
  const recorded=guides.filter(v=>seen[v.id]).length;
  return `<p class="tag">VOICES · WOODEND</p><h2>Story journal</h2>
    <div class="tally">${score.tokens} / ${stops.length} tokens · ${score.knowledge} knowledge
    <progress value="${score.tokens}" max="${stops.length}" aria-label="Stories collected"></progress></div>
    <p>${score.tokens===stops.length?'Your Woodend collection is complete. Revisit any story below.':'Collect one token per story. Memorials give the most knowledge. Both ways to play share this journal on this browser.'}</p>
    <p class="src">${gps?'Stop before reading. Characters are virtual. Follow routes to memorial viewing areas, never approach strangers.':'Choose Go to walk automatically. Use the joystick or arrow keys to explore freely.'}</p>
    <h3>Memorials · ${score.memorials} / ${stops.length-voices.length}</h3>${list(false)}
    <h3>Memorial guides · ${recorded} / ${guides.length}</h3>
    <p class="src">Fictional guides share documented history. Read a saved story to see its sources.</p>${list(true,true)}
    <h3>People · ${score.tokens-score.memorials-recorded} / ${voices.length-guides.length}</h3>
    <p class="src">Fictional conversations for the game. These are not recorded testimonies.</p>${list(true)}
    ${action('home',0,'Back to start')}`;
}

export function conversation(i:number, p:Place, answers:number, saved:boolean, last=answers===2?1:0, replay=false) {
  const v = voices.find(v=>v.id===p.id)!;
  const label=v.record?'HISTORY GUIDE':'FICTIONAL STORY';
  if (saved) return `<p class="tag">${label} · ${esc(v.topic)}</p>
    <h2>${esc(v.name)}</h2><p class="care">${esc(v.role)}</p>
    ${v.record?`<div class="archive"><b>${esc(v.record.subject)}</b><p>${esc(v.record.link)}</p>
      <small>Fictional guide · Historical sources</small><br>
      ${v.record.sources.map(([t,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`).join(' · ')}</div>`:''}
    ${action("talk",i,"Talk again with "+esc(v.name),"go")}
    <p>“${esc(v.intro)}”</p>
    ${v.questions.map(([q,a])=>`<p class="question">${esc(q)}</p><p>“${esc(a)}”</p>`).join('')}
    ${action('journal',0,'Story journal')}`;

  const line = answers ? v.questions[last][1] : v.intro;
  return `<div class="speaker"><h2>${esc(v.name)}</h2><span>${esc(v.role)}</span></div>
    <div class="speech">${esc(line)}</div>
    <span class="utterance" role="status" aria-atomic="true"></span>
    <div class="dialogue-meta"><span>${label} · ${esc(v.topic)}</span>
      <button class="advance"></button></div>
    <div class="choices">${v.questions.map(([q],n)=>answers & (1<<n) ? '' :
      action('ask'+n,i,esc(q))).join('')}
      ${!answers?'':replay?action('finish',i,'Finish conversation','go'):action('save',i,'Collect story · +10 knowledge','go')}</div>`;
}

export function memorial(i:number, p:Place, saved:boolean, stops:Place[]=[], seen:Ledger={}) {
  const guide=voices.find(v=>v.record?.site===p.id);
  const index=stops.findIndex(q=>q.id===guide?.id);
  const record = archives[p.id];
  return `<p class="tag">MEMORIAL · WOODEND</p><h2>${esc(p.name)}</h2>
    ${references(p)}<p class="care">${esc(p.note)}</p>${p.facts.map(f=>`<p>${esc(f)}</p>`).join('')}
    ${guide?.record && index>=0?action(seen[guide.id]?'read':'route',index,
      (seen[guide.id]?'Read':'Meet '+esc(guide.name))+' · '+esc(guide.record.subject)):''}
    ${record?`<div class="archive"><h3>${esc(record[0])}</h3><p>${esc(record[1])}</p><a class="src" href="${esc(record[3])}" target="_blank" rel="noopener noreferrer">${esc(record[2])}</a></div>`:''}
    <p class="src">Explore the records · ${p.sources.map(([t,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`).join(' · ')}. The 3D model is illustrative.</p>
    ${saved?action('journal',0,'Story journal'):action('save',i,'Collect memorial · +50 knowledge','go')}`;
}

export function receipt(p:Place, stops:Place[], seen:Ledger, next:number) {
  const s = totals(stops,seen);
  return `<p class="tag">SAVED TO YOUR JOURNAL</p>
    <h2>${esc(p.name)}</h2><p class="tally"><i class="coin" aria-hidden="true"></i> +1 token · +${knowledge(p)} knowledge</p>
    <p>${s.tokens} of ${stops.length} stories · ${s.knowledge} knowledge</p>
    ${s.tokens===stops.length ? '<p class="care">Woodend complete! You’ve collected all the voices and visited every memorial.</p>' :
    next>=0 ? action('route',next,'Next · '+esc(stops[next].name),'go') : ''}
    ${action('journal',0,'Story journal')}`;
}
