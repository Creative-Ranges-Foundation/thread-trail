import type {XY} from './geo.ts';
import type {Place} from './places.ts';
type Bounds=Record<string,[number,number,number,number]>;
type Tile={roads:[number,number,string,number[]][],areas:[string,number[]][],buildings:[number[],...unknown[]][]};

export function localStart(at:XY,accuracy:number,tiles:Bounds){
  return accuracy>=0 && accuracy<=100 && Object.values(tiles).some(([l,b,r,t])=>
    at[0]>=l && at[0]<=r && at[1]>=b && at[1]<=t);
}

// Resolve once, even if a permission dialog outlives the timeout.
export function locate(toXY:(lng:number,lat:number)=>XY,tiles:Bounds):Promise<XY|null>{
  return new Promise(resolve=>{
    const timer=setTimeout(()=>resolve(null),9000);
    const finish=(point:XY|null)=>{clearTimeout(timer);resolve(point);};
    try{
      navigator.geolocation.getCurrentPosition(({coords:c,timestamp})=>{
        const xy=toXY(c.longitude,c.latitude);
        finish(Date.now()-timestamp<60000 && localStart(xy,c.accuracy,tiles)?xy:null);
      },()=>finish(null),{enableHighAccuracy:true,maximumAge:15000,timeout:8000});
    }catch{finish(null);}
  });
}

const records:Record<string,[string,string,string]>={
  'woodend-rsl-memorial':['RSL · 32 Anslow Street','https://www.hmdb.org/m.asp?m=313593','RSL photos'],
  'woodend-clock-tower':['Clock tower · High Street','https://placesofpride.awm.gov.au/memorials/250261','Tower photos'],
  'woodend-australia-remembers':['Australia Remembers · High Street','https://monumentaustralia.org.au/themes/conflict/multiple/display/106154-australia-remembers','Memorial record']
};
export function references(p:Place){
  if(!records[p.id]) return '';
  const [,url,title]=records[p.id];
  const point=p.lat+','+p.lng;
  const link=(href:string,label:string)=>`<a href="${href}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
  const photo=p.kind==='clock_tower'?`<figure class="towerPhoto">
    <img src="tower.png" alt="Woodend’s cream clock tower and dome on High Street" width="330" height="215">
    <figcaption>${link('https://commons.wikimedia.org/wiki/File:Woodend_War_Memorial_Clock_Tower.JPG','Mattinbgn')} ·
    ${link('https://creativecommons.org/licenses/by/3.0/','CC BY 3.0')} · resized</figcaption></figure>`:'';
  return `${photo}<div class="siteLinks">${link(url,title)}
    ${link('https://www.google.com/maps/@?api=1&map_action=pano&viewpoint='+point,'Street View')}
    ${link('https://www.google.com/maps/search/?api=1&query='+point,'Google Maps')}</div>`;
}

export function streetSheet(stops:Place[],selected:number){
  return `<h2>Woodend</h2><p class="src">North up · Blue dot marks your explorer</p>
    <div id="atlas"><canvas width="820" height="680" aria-label="Woodend streets and active route"></canvas></div>
    <small>© OpenStreetMap contributors, Overture Maps Foundation</small>
    <div id="siteTabs">${stops.map((p,i)=>`<button data-site="${i}" aria-pressed="${i===selected}">${i+1} · ${['RSL','Tower','1995'][i]}</button>`).join('')}</div>
    <div id="siteDetail"></div>`;
}

export function siteDetail(p:Place,i:number){
  return `<b>${records[p.id][0]}</b><p class="src">${p.approx?'Approximate pin · ':''}${p.note}</p>
  ${references(p)}<button class="go" data-a="navigate" data-i="${i}">Set destination · ${i+1}</button>`;
}

// Render the same local metre grid and street geometry as the 3D scene.
export async function drawStreets(root:HTMLElement,tiles:Bounds,stops:Place[],at:XY,line:XY[]){
  const canvas=root.querySelector('canvas')!,c=canvas.getContext('2d')!;
  const locations=[...stops.map(p=>p.xy),at,...line];
  const xs=locations.map(p=>p[0]),ys=locations.map(p=>p[1]);
  const l=Math.min(...xs),r=Math.max(...xs),b=Math.min(...ys),t=Math.max(...ys);
  const scale=Math.min(684/(r-l),460/(t-b));
  const X=(x:number)=>410+(x-(l+r)/2)*scale,Y=(y:number)=>340-(y-(b+t)/2)*scale;
  const pad=44/scale;
  const keys=Object.entries(tiles).filter(([,box])=>X(box[2]+pad)>0&&X(box[0]-pad)<820&&Y(box[1]-pad)>0&&Y(box[3]+pad)<680);
  const data:Tile[]=[];
  await Promise.all(keys.map(async ([key])=>{
    try {const res=await fetch('world/'+key+'.json'); if(res.ok) data.push(await res.json());}catch{}
  }));
  if(!root.isConnected) return;
  c.fillStyle='#e6ecd6';c.fillRect(0,0,820,680);
  function trace(a:number[]){
    c.beginPath();
    for(let i=0;i<a.length;i+=2)c.lineTo(X(a[i]/100),Y(a[i+1]/100));
  }
  for(const d of data)for(const [kind,a] of d.areas){
    trace(a);c.fillStyle=kind==='water'?'#83cfe9':'#a9d38e';c.fill();
  }
  for(const d of data)for(const [a] of d.buildings){
    trace(a);c.fillStyle='#c7bca9';c.fill();
  }
  c.lineCap='round';c.lineJoin='round';
  const roads=data.flatMap(d=>d.roads);
  for(const edge of [true,false])for(const [kind,w,,a] of roads){
    trace(a);c.strokeStyle=edge?'#b4b7a2':kind===3?'#817c75':kind===0?'#ffe1a0':'#fffef7';
    c.lineWidth=Math.max(2,w/10*scale)+(edge?2:0);c.stroke();
  }
  c.beginPath();for(const [x,y] of line)c.lineTo(X(x),Y(y));
  c.strokeStyle='#124569';c.lineWidth=12;c.stroke();c.strokeStyle='#00ccef';c.lineWidth=7;c.stroke();
  c.font='600 23px Poppins, sans-serif';c.textAlign='center';
  const used:XY[]=locations.slice(0,4).map(([x,y])=>[X(x),Y(y)]);
  for(const name of ['High Street','Anslow Street','Forest Street','Urquhart Street','Nicholson Street','Schaw Street','Jeffreys Street','Davy Street']){
    const candidates=roads.filter(row=>row[2]===name).flatMap(row=>{
      const a=row[3],out=[];
      for(let i=2;i<a.length;i+=2) {
        const x=X((a[i-2]+a[i])/200),y=Y((a[i-1]+a[i+1])/200);
        const dx=a[i]-a[i-2],dy=a[i-1]-a[i+1];
        if(x>98&&x<722&&y>88&&y<605&&!used.some(([u,v])=>Math.hypot(u-x,v-y)<158))
          out.push({x,y,angle:Math.atan(dy/(dx||1)),len:Math.hypot(dx,dy)});
      }
      return out;
    }).sort((a,b)=>b.len-a.len);
    if(!candidates.length) continue;
    const {x,y,angle}=candidates[0];used.push([x,y]);
    c.save();c.translate(x,y);c.rotate(angle);c.strokeStyle='#fff';c.lineWidth=6;
    c.strokeText(name,0,7);c.fillStyle='#233d49';c.fillText(name,0,7);c.restore();
  }
  c.fillStyle='#15334b';c.fillText('↑ N',48,41);
  if(data.length!==keys.length)c.fillText('Some streets unavailable',410,650);
  for(const [i,p] of stops.entries()){
    const pin=document.createElement('button');
    pin.className='sitePin';pin.dataset.site=String(i);pin.textContent=String(i+1);
    pin.setAttribute('aria-label',p.name);
    pin.style.left=X(p.xy[0])/8.2+'%';pin.style.top=Y(p.xy[1])/6.8+'%';root.append(pin);
  }
  c.beginPath();c.arc(X(at[0]),Y(at[1]),13,0,Math.PI*2);
  c.fillStyle='#0070ef';c.fill();c.lineWidth=5;c.strokeStyle='#fff';c.stroke();
}
