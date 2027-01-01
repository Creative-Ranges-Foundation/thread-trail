import { Avatar, storyteller } from './figures.ts';
import type { Voice } from './stories.ts';
import * as T from 'three';

// Keep word breaks stable while typing. A screen reader gets one complete
// utterance, never a series of partially typed words.
export function typeReply(page: HTMLElement, reduced: boolean, cue:(line:string,n:number,typing:boolean)=>void) {
  const text = page.querySelector<HTMLElement>('.speech')!;
  const full = text.textContent!;
  const step = page.querySelector<HTMLButtonElement>('.advance')!;
  const visible = document.createTextNode('');
  const rest = document.createElement('span');
  rest.style.visibility = 'hidden';
  text.setAttribute('aria-hidden','true');
  text.replaceChildren(visible,rest);
  const message = page.querySelector<HTMLElement>('.utterance')!;
  message.textContent = full;
  let frame = 0, offset = 0, line = '', typing = false;
  const draw = (n:number) => {
    cue(line,n,typing);
    visible.data = line.slice(0,n);
    rest.textContent = line.slice(n);
  };
  const finish = () => {
    cancelAnimationFrame(frame);
    typing = false;
    draw(line.length);
    step.textContent = offset < full.length ? 'Next ›' : '';
    step.disabled = offset >= full.length;
    step.setAttribute('aria-label',step.disabled ? 'Reply complete' : 'Next part of reply');
  };
  const show = (instant:boolean) => {
    cancelAnimationFrame(frame);
    const start = offset;
    // Fit whole words to the actual font and the space above the choices.
    const words = full.slice(start).match(/\S+\s*/g) || [];
    let lo = 1, hi = words.length;
    rest.textContent = '';
    while (lo < hi) {
      const mid = Math.ceil((lo+hi)/2);
      visible.data = words.slice(0,mid).join('');
      if (text.scrollHeight > text.clientHeight) hi = mid-1;
      else lo = mid;
    }
    line = words.slice(0,lo).join('');
    offset = start + line.length;
    text.scrollTop = 0;
    if (instant) return finish();
    typing = true;
    draw(0);
    step.disabled = false;
    step.textContent = 'Reveal ›';
    step.setAttribute('aria-label','Reveal this page of dialogue');
    const began = performance.now();
    const tick = (now:number) => {
      const n = Math.floor((now-began)/23);
      if (n >= line.length) return finish();
      draw(n);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };
  const advance = () => {
    if (typing) finish();
    else if (offset < full.length) show(reduced);
  };
  step.onclick = advance;
  text.onclick = advance;
  show(reduced);
  let width=text.clientWidth, height=text.clientHeight;
  const observer = new ResizeObserver(() => {
    if (width===text.clientWidth && height===text.clientHeight) return;
    width=text.clientWidth; height=text.clientHeight;
    offset -= line.length;
    show(true);
  });
  observer.observe(text);
  return () => { cancelAnimationFrame(frame); observer.disconnect(); };
}

// The typewriter is the speech clock. Pause on punctuation and vary the
// mouth shape at syllable speed instead of changing on every letter.
export function speechPose(line:string,n:number,guide:boolean) {
  const end=Math.min(n,5*Math.floor(n/5)+1);
  const word=line.slice(Math.max(0,end-3),end);
  const pause=/[,.!?;:]\s*$/.test(line.slice(Math.max(0,n-3),n));
  const mouth=!n||pause||/^[bmp]/i.test(word) ? 0 : /[aoeu]/i.test(word) ? 2 : 1;
  const phrase=line.slice(Math.max(0,n-46),n+12);
  const warm=!guide && /laughing|cockatoo|birthday|onions|puzzle|picture book|game|football|teaching me|go wide/i.test(phrase);
  const question=phrase.includes('?');
  const pulse=Math.sin(Math.PI*(n%82)/82)**2;
  const gesture=(guide ? .42 : 1)*pulse;
  return {mouth,warm,question,gesture};
}

// Recolour only the existing front tiles. No extra layers over the eyes.
export class Performer {
  private head:T.Object3D;
  private brows:T.Object3D[];
  private tiles:T.Mesh;
  private rest:Float32Array;
  private last=-1;
  private left?:T.Object3D;
  private right?:T.Object3D;
  private elbows:T.Object3D[];
  private browY:number;
  readonly model:T.Group;
  private speaker:boolean;
  constructor(model:T.Group,speaker:boolean) {
    this.model=model; this.speaker=speaker;
    this.head=model.getObjectByName('head')!;
    this.brows=[-1,1].map(side=>model.getObjectByName('brow'+side)!);
    this.browY=this.brows[0].position.y;
    this.elbows=['leftElbow','rightElbow'].map(name=>model.getObjectByName(name)!);
    this.left=model.getObjectByName('left');
    this.right=model.getObjectByName('right');
    this.tiles=model.getObjectByName('features')!.children[0] as T.Mesh;
    this.rest=new Float32Array(this.tiles.geometry.attributes.color.array);
  }
  private paint(blink:boolean,mouth:number,smile:boolean) {
    const key=Number(blink)*8+Number(smile)*4+mouth;
    if(key===this.last) return;
    this.last=key;
    const {color,position}=this.tiles.geometry.attributes;
    color.array.set(this.rest);
    const lip=new T.Color('#48212a'), tongue=new T.Color('#cf7764');
    // First tile is bare skin. The merged tiles each contain six vertices.
    const skin=new T.Color().fromArray(this.rest);
    for(let i=0;i<position.count;i+=6) {
      let x=0,y=0;
      for(let j=i;j<i+6;j++){ x+=position.getX(j); y+=position.getY(j); }
      x=Math.abs(x)*1000/6; y=y*1000/6;
      let c:T.Color|undefined;
      if(blink && x>36 && x<96 && y>98 && y<182) c=y>133 && y<146?lip:skin;
      if(x<36 && y>46 && y<60) c=lip;
      if(smile && x>36 && x<56 && y>60 && y<71) c=lip;
      if(mouth && x<36 && y>32 && y<46) c=lip;
      if(mouth===2 && x<23 && y>19 && y<32) c=tongue;
      if(c) for(let j=i;j<i+6;j++) color.setXYZ(j,c.r,c.g,c.b);
    }
    color.needsUpdate=true;
  }
  pose(t:number,p:ReturnType<typeof speechPose>,energy:number,guide:boolean) {
    const speaking=this.speaker, amount=speaking?energy:0;
    const cycle=(t+(speaking?1.7:.57))%(speaking?3.91:4.63);
    const blink=t>0 && (cycle<.145 || (!speaking && cycle>2.15 && cycle<2.28));
    this.paint(blink,amount?p.mouth:0,p.warm && t>0);
    const lift=(p.question ? .011 : .005)*amount;
    this.brows.forEach((b,i)=>{
      b.position.y=this.browY+lift*(i?1:.53);
      b.rotation.z=(i?1:-1)*(guide?-.13:p.warm ? .045 : -.075);
    });
    const nod=Math.max(0,Math.sin(t*2.55+(speaking?0:2.1)))**5;
    this.head.rotation.set(t ? nod*(speaking ? .065 : .105)*energy : 0,
      (speaking?-.13:.15)+Math.sin(t*1.52)*.04,
      speaking?(p.question ? .073 : -.029)*amount:.025*Math.sin(t*1.4),'YXZ');
    if(this.left && this.right) {
      const reach=p.gesture*amount;
      this.left.rotation.set(-reach*.52,0,-reach*.31);
      this.elbows[0].rotation.set(-reach*.94,reach*.18,0);
      this.elbows[1].rotation.x=-amount*(guide ? .18 : .46)*(1-p.gesture);
      this.right.rotation.set(-amount*(.09+.26*(1-p.gesture)),0,amount*.16);
    }
  }
}

// A separate camera keeps both figures in shot even when the player opens
// dialogue from the map, or GPS positions the speaker outside the camera.
export class Encounter {
  private stage = new T.Scene();
  private camera = new T.OrthographicCamera(-1,1,1,-1,.1,20);
  private cast = new T.Group();
  private floor = new T.Mesh(new T.CircleGeometry(.42,16),new T.MeshBasicMaterial({
    color:0x142c38,transparent:true,opacity:.32,depthWrite:false
  }));
  constructor() {
    const light = new T.DirectionalLight('#fff2d3',2.1);
    light.position.set(3,5,4);
    this.stage.add(this.cast,light,new T.HemisphereLight('#fffaf0','#d3cbc1',1.65));
    this.camera.position.set(0,1.65,6);
    this.camera.lookAt(0,1,0);
    this.floor.rotation.x=-Math.PI/2;
  }
  private actors:Performer[]=[];
  private guide=false;
  private pose=speechPose('',0,false);
  private energy=0;
  private speaking=false;
  private lastTime=0;
  cue=(line:string,n:number,typing:boolean)=>{
    this.speaking=typing;
    if(typing) this.pose=speechPose(line,n,this.guide);
    else this.pose={...this.pose,mouth:0};
  };
  start(who:'a'|'b', voice:Voice) {
    for(const actor of this.actors) actor.model.traverse(m=>{
      if(m instanceof T.Mesh && m.geometry.attributes.color) m.geometry.dispose();
    });
    this.cast.clear();
    this.actors=[];
    this.guide=!!voice.record;
    this.pose=speechPose('',0,this.guide);
    this.energy=0;
    this.lastTime=0;
    for (const side of [-1,1]) {
      const model=side<0 ? new Avatar(who,true).root : storyteller(voice,true);
      this.actors.push(new Performer(model,side>0));
      model.visible = true;
      model.scale.setScalar(1);
      model.position.set(side*.62,0,0);
      model.rotation.set(0,side<0 ? .74 : -.52,0);
      const shadow = this.floor.clone();
      shadow.position.set(side*.62,0,0);
      this.cast.add(model,shadow);
    }
  }
  render(gl:T.WebGLRenderer, height:number, time:number) {
    const h = Math.max(1,height), aspect = innerWidth/h;
    const half = Math.max(1.27,1.16/aspect);
    Object.assign(this.camera,{left:-half*aspect,right:half*aspect,top:half,bottom:-half});
    this.camera.updateProjectionMatrix();
    const dt=this.lastTime ? Math.max(0,time-this.lastTime) : .016;
    this.lastTime=time;
    this.energy+=((this.speaking && time ? 1 : 0)-this.energy)*(1-Math.exp(-12*dt));
    for(const actor of this.actors) actor.pose(time,this.pose,this.energy,this.guide);
    gl.autoClear=false;
    gl.clearDepth();
    gl.setViewport(0,innerHeight-h,innerWidth,h);
    gl.render(this.stage,this.camera);
    gl.setViewport(0,0,innerWidth,innerHeight);
    gl.autoClear=true;
  }
}
