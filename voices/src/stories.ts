import type { Place } from './places.ts';
import type { XY } from './geo.ts';

// All narrators are fictional. Guide records cite the historical material. The positions are virtual meeting spots, not addresses.
export interface Voice {
  id: string; name: string; role: string; topic: string; xy: XY;
  record?: { site:string; subject:string; link:string; sources:[string,string][] };
  outfit: 'guide'|'doctor'|'mum'|'dad'|'butcher'|'shop'|'army'|'navy'|'air';
  shirt: string; skin: string; hair: string;
  intro: string; questions: [string,string][];
}
export const voices: Voice[] = [
  {
    id:'dr-leila', name:'Dr Leila', role:'GP · Army Reserve', topic:'East Timor', xy:[-132,26],
    outfit:'doctor', shirt:'#f3f4e5', skin:'#b7754c', hair:'#302126',
    intro:'You’re collecting stories for VOICES? I’ve got two things in this bag. A stethoscope and a very old picture book.',
    questions:[
      ['Where did the book go?', 'I took it with me when I served as an Australian Army Reserve doctor in East Timor. A little boy in the waiting room spotted the cockatoo on the cover. He did a better cockatoo screech than I could. Soon the whole queue was laughing.'],
      ['Why do you still carry it?', 'When I opened my practice here, I put that book in the waiting room. It kept disappearing into little backpacks. Now I keep a copy in my bag. That boy taught me to start with a game before I reached for the stethoscope.']
    ]
  },
  {
    id:'tom', name:'Tom', role:'Butcher · former Army cook', topic:'Vietnam', xy:[-181,35],
    outfit:'butcher', shirt:'#aa3538', skin:'#edb288', hair:'#d5c9b9',
    intro:'That notebook of yours looks just like Dad’s. His was full of recipes, all for a hundred people.',
    questions:[
      ['Who was he cooking for?', 'Dad served with the Australian Army in Vietnam. He kept a list of birthdays in the back of his recipe book. If he could manage a cake, he’d ice the name on top with a paper cone.'],
      ['Did you follow him into the Army?', 'I did. I cooked on exercises here in Australia. My first week back in the butcher shop, Mum asked me to make gravy for Sunday lunch. I started by peeling twenty onions.']
    ]
  },
  {
    id:'jo', name:'Jo', role:'Mum · former Navy sailor', topic:'Life at sea', xy:[-90,42],
    outfit:'mum', shirt:'#ba4282', skin:'#824e36', hair:'#211931',
    intro:'See this blue thread? My daughter’s teaching me to sew. She can’t believe I used to mend my own uniform.',
    questions:[
      ['What did you do at sea?', 'I served in the Royal Australian Navy. I worked with stores. When someone needed a part, I had to know exactly which shelf it lived on, even when everything around me was moving.'],
      ['How did you keep in touch?', 'My daughter and I picked the same chapter book. I’d record myself reading a chapter before sailing. She’d draw what she thought happened next. When I got home, we made her pictures into a second ending.']
    ]
  },
  {
    id:'ben', name:'Ben', role:'Dad · Air Force Reserve', topic:'Afghanistan', xy:[-45,23],
    outfit:'dad', shirt:'#188895', skin:'#d69b68', hair:'#633c21',
    intro:'I’m on school pickup today. My sister used to do it for me on Reserve days. Then it was my turn to help her.',
    questions:[
      ['Where did your sister serve?', 'She went to Afghanistan with the Australian Army. Every Friday her son and I recorded the noises of home for her. The gate squeaking, the dog, even the washing machine when it got out of balance.'],
      ['Which sound did she keep?', 'The recording of her boy losing his first tooth. You hear him start to say “Friday”, then a little clink on the plate. She still plays it on his birthday. I’m in the Air Force Reserve, and I’ve borrowed their idea for my kids.']
    ]
  },
  {
    id:'mei', name:'Mei', role:'Shop owner · former Army reservist', topic:'Korea', xy:[8,68],
    outfit:'shop', shirt:'#ef9e25', skin:'#e4a57b', hair:'#342028',
    intro:'That tin in my shop window belonged to Pop. He kept every envelope Nan sent him, but hardly any letters.',
    questions:[
      ['Why the envelopes?', 'Pop was an Australian sailor during the Korean War. Nan drew a tiny picture on the back of each envelope. One shows a row of shops and a bicycle leaning against a post. The letters were private, he said. The drawings were for all of us.'],
      ['What did you draw?', 'When I joined the Army Reserve I drew my boots on an envelope for Pop. One lace was undone. He posted it straight back with the lace drawn in a bow. I’ve put that one in the tin too.']
    ]
  },
  {
    id:'ravi', name:'Ravi', role:'Serving · Australian Army', topic:'Family keepsakes', xy:[72,145],
    outfit:'army', shirt:'#637646', skin:'#884933', hair:'#25191b',
    intro:'I’m in uniform for a school visit. The kids always ask about my boots. Today I’ve brought my great-grandmother’s pencil.',
    questions:[
      ['What did she do?', 'She served in the Australian Women’s Army Service during the Second World War. She worked in an office. She used a pencil to mark the jobs still to do, then rubbed them out as each one was finished.'],
      ['Why keep such a little thing?', 'She sharpened it down until she could barely hold it. Most of the work she did vanished off those lists. I like having something I can hold up and say, “She was here too.”']
    ]
  },
  {
    id:'nell', name:'Nell', role:'Serving · Royal Australian Navy', topic:'Iraq', xy:[144,240],
    outfit:'navy', shirt:'#224572', skin:'#f2ba96', hair:'#803e22',
    intro:'My brother and I both joined the services. He still reckons the best thing I ever sent him was a football match with no pictures.',
    questions:[
      ['Where was your brother?', 'He was serving in Iraq with the Australian Army. Our local footy club didn’t film matches, so I called a whole game into a little recorder. The wind drowned out half the second quarter.'],
      ['Did he hear the final score?', 'Yes, but he wrote back asking for more of the crowd. He’d recognised Dad shouting “Go wide!” Now when I’m away with the Navy, my brother sends me the sounds from the boundary.']
    ]
  },
  {
    id:'alex', name:'Alex', role:'Serving · Royal Australian Air Force', topic:'Ground crew', xy:[197,289],
    outfit:'air', shirt:'#527db3', skin:'#b77a56', hair:'#342e29',
    intro:'I work on the ground. When I tell people I’m in the Air Force, the first thing they ask is what I fly.',
    questions:[
      ['What do you tell them?', 'I tell them I’m an aircraft technician. A lot of my day is spent checking things alongside somebody else. When we finish, we count our tools together. Even a missing socket matters.'],
      ['Who taught you to count tools?', 'My aunt worked on aircraft too. At home she traced every spanner onto a board. When I was small I thought it was a puzzle. These days I teach apprentices, and I still start with her puzzle.']
    ]
  },
  {
    id:'guide-rsl', name:'Mara', role:'RSL mural guide', topic:'RSL mural', xy:[-201,36],
    outfit:'guide', shirt:'#88436b', skin:'#d59268', hair:'#482818',
    record:{
      site:'woodend-rsl-memorial', subject:'Private Sydney Allan Johnston',
      link:'Named on the mural at the RSL, beside the collective memorial.',
      sources:[['RSL mural transcription','https://www.hmdb.org/m.asp?m=313590'],
        ['War memorial inscription','https://www.hmdb.org/m.asp?m=313593'],
        ['Tower initials','https://www.hmdb.org/m.asp?m=313599']]
    },
    intro:'Two memorials here tell different parts of the story. The stone commemorates the fallen together. On the mural, one voice belongs to Private Sydney Allan Johnston.',
    questions:[
      ['What did he say?', 'The mural preserves his words about home. He said the experience had taught him a lot, especially how much he appreciated Woodend. What would you miss about home if you had to leave?'],
      ['Where else can we look?', 'The clock tower’s First World War list includes S. A. Johnston. Matching initials are a clue. Before joining those records we would need another detail, like a service number.']
    ]
  },
  {
    id:'guide-tower', name:'Kit', role:'Clock tower guide', topic:'Nursing', xy:[-31,6],
    outfit:'guide', shirt:'#006c72', skin:'#995332', hair:'#241926',
    record:{
      site:'woodend-clock-tower', subject:'Sister Agnes Coate',
      link:'The tower transcription reads “Agnes Coates (Nurse)”. The biography linked to this tower uses Coate.',
      sources:[['Tower inscription transcription','https://www.hmdb.org/m.asp?m=313599'],
        ['Places of Pride · Sister Agnes Coate','https://placesofpride.awm.gov.au/stories/250261/agnes-coate-aans']]
    },
    intro:'A single letter makes this story tricky. A transcription of the tower lists nurse Agnes Coates. The Australian War Memorial’s Places of Pride story for this tower spells her surname Coate.',
    questions:[
      ['Where did Agnes nurse?', 'Agnes was born in Woodend in 1876. During the First World War she worked at Victoria War Hospital in Bombay, now Mumbai. Her next hospital was made of tents in northern Greece.'],
      ['Who cared for her?', 'In 1918 Agnes fell ill herself. She received care in Egypt and recovered for a time in Geelong. In 1926 she was nursing again at Caulfield Repatriation Hospital in Victoria.']
    ]
  },
  {
    id:'guide-remembers', name:'Val', role:'Australia Remembers guide', topic:'Woodend', xy:[211,344],
    outfit:'guide', shirt:'#324e97', skin:'#eab98a', hair:'#d0c6b7',
    record:{
      site:'woodend-australia-remembers', subject:'Private John William Richard McKemmish',
      link:'Woodend-born Second World War veteran. His name has not been verified on this plaque.',
      sources:[['DVA · Second World War Nominal Roll · VX149508','https://nominal-rolls.dva.gov.au/veteran?c=WW2&id=551103']]
    },
    intro:'This memorial remembers the district’s service in the Second World War. Here’s a Woodend name from the DVA roll, John William Richard McKemmish. We haven’t confirmed his name on the plaque.',
    questions:[
      ['How do we know he was local?', 'The roll gives Woodend as John’s birthplace in 1923. It lists Alphington as his locality when he enlisted in 1944. Two places in one record tell us about different moments in his life.'],
      ['What was his posting?', 'John was an Australian Army private, service number VX149508. When he was discharged on 27 June 1946, his posting was 4 Australian Supply Depot Platoon. A final posting is just one snapshot of a service career.']
    ]
  }
];

export const people: Place[] = voices.map(v => ({
  id:v.id, name:v.name, xy:v.xy, kind:'person', trigger:14, approx:false, facts:[], sources:[], note:v.role
}));
export const knowledge = (p: Place) => p.kind === 'person' ? 10 : 50;
export type Ledger = Record<string,string>;
export function totals(stops: Place[], seen: Ledger) {
  const saved = stops.filter(p => seen[p.id]);
  return { tokens:saved.length, knowledge:saved.reduce((n,p)=>n+knowledge(p),0),
    memorials:saved.filter(p=>p.kind !== 'person').length };
}
export function collect(seen: Ledger, place: Place) {
  if (seen[place.id]) return false;
  seen[place.id] = new Date().toISOString();
  return true;
}

// GPS routes stay on the original memorial trail. Conversations are virtual
// and can be opened anywhere in their associated memorial's catchment.
export function anchor(p:Place, memorials:Place[]) {
  const site = voices.find(v=>v.id===p.id)?.record?.site;
  const linked = memorials.find(m=>m.id===site);
  if (linked) return linked;
  const d = (m:Place) => Math.hypot(m.xy[0]-p.xy[0],m.xy[1]-p.xy[1]);
  return memorials.reduce((a,b)=>d(a)<d(b)?a:b);
}

// The tower's viewing points are further than 28 m from the monument.
export function virtualReach(p:Place, at:XY) {
  const close=(xy:XY,r:number)=>Math.hypot(xy[0]-at[0],xy[1]-at[1])<=r;
  return close(p.xy,p.kind==='person'?14:28) || !!p.views?.some(v=>close(v.xy,14));
}

export const archives:Record<string,[string,string,string,string]> = {
  'woodend-rsl-memorial': [
    'A hall for the community',
    'Woodend’s RSL hall opened in 1955. A memorial can tell you who a town honours. A meeting hall gives people a place to keep telling those stories. Who in your community might remember a gathering here?',
    'Macedon Ranges Shire history · p. 125',
    'https://www.mrsc.vic.gov.au/files/assets/public/v/2/build-amp-plan/heritage-protection-and-planning/macedon-ranges-shire-thematic-environmental-history-draft-report-may-2022.pdf#page=125'
  ],
  'woodend-clock-tower': [
    'Sister Agnes Coate',
    'Agnes was born in Woodend in 1876. During the First World War she nursed in India and then in a tent hospital in Greece. After returning to Victoria, she went on to care for returned service personnel at Caulfield. What would you ask her about nursing in a tent?',
    'Places of Pride · Western Front Association Central Victoria',
    'https://placesofpride.awm.gov.au/stories/250261/agnes-coate-aans'
  ],
  'woodend-australia-remembers': [
    'A jumper knitted for peace',
    'On 15 August 1945, Lois Anne Martin celebrated in Melbourne in a jumper she had knitted ahead of time. The letters VP meant Victory in the Pacific. What everyday object would help someone remember a day like that?',
    'Australian War Memorial · VP or VJ Day?',
    'https://www.awm.gov.au/articles/encyclopedia/vp_day/name'
  ]
};
