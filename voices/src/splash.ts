import * as T from 'three';
import type { XY } from './geo.ts';

// Ground is drawn in order without depth writes. Check the top triangle
// first, so a path or bridge laid over a creek stays dry.
export function waterAt(p: ArrayLike<number>, wet: Set<number>, [x,north]: XY) {
  const z=-north;
  for(let i=p.length-9;i>=0;i-=9){
    const ax=p[i],az=p[i+2], bx=p[i+3],bz=p[i+5], cx=p[i+6],cz=p[i+8];
    if(x<Math.min(ax,bx,cx)||x>Math.max(ax,bx,cx)||z<Math.min(az,bz,cz)||z>Math.max(az,bz,cz)) continue;
    const a=(bx-ax)*(z-az)-(bz-az)*(x-ax);
    const b=(cx-bx)*(z-bz)-(cz-bz)*(x-bx);
    const c=(ax-cx)*(z-cz)-(az-cz)*(x-cx);
    if(Math.abs(a+b+c)>1e-8 && (Math.min(a,b,c)>=0 || Math.max(a,b,c)<=0)) return wet.has(i);
  }
  return false;
}

export class Splashes {
  root=new T.Group();
  private drops=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),32);
  private transform=new T.Object3D();
  private waves=Array.from({length:4},()=>({
    ring:new T.Mesh(new T.RingGeometry(.85,1,12),new T.MeshBasicMaterial({
      color:0xc4faff,transparent:true,depthWrite:false
    })),start:-10,scale:1,side:1
  }));
  private foot=1;
  private next=0;
  private cursor=0;
  constructor(){
    this.root.add(this.drops);
    this.drops.frustumCulled=false;
    for(let i=0;i<32;i++) this.drops.setColorAt(i,new T.Color(i%2?0x77eeff:0xffffff));
    for(const w of this.waves){
      w.ring.rotation.x=-Math.PI/2;
      this.root.add(w.ring);
    }
    this.root.visible=false;
  }
  update(t:number, at:XY, heading:number, speed:number, scale:number, enabled:boolean, wet:(p:XY)=>boolean){
    if(!enabled){
      this.root.visible=false;
      for(const w of this.waves) w.start=-10;
      return;
    }
    if(speed>.1 && t>=this.next){
      this.next=t+Math.max(.17,Math.min(.44,.72*scale/speed));
      this.foot*=-1;
      const offset=.105*scale*this.foot;
      const foot:XY=[at[0]+offset*Math.cos(heading),at[1]-offset*Math.sin(heading)];
      if(wet(foot)){
        const wave=this.waves[this.cursor++%this.waves.length];
        wave.start=t; wave.scale=scale; wave.side=this.foot;
        wave.ring.position.set(foot[0],.035,-foot[1]);
      }
    }
    let count=0;
    this.root.visible=false;
    for(const w of this.waves){
      const age=t-w.start;
      w.ring.visible=age>=0 && age<.66;
      if(!w.ring.visible) continue;
      this.root.visible=true;
      w.ring.scale.setScalar(w.scale*(.1+.72*age));
      w.ring.material.opacity=.95*(1-age/.66);
      for(let j=0;j<8;j++){
        const life=age/(.32+.06*(j%3));
        if(life>=1) continue;
        const angle=j*Math.PI/4+w.side*.25;
        const radius=w.scale*(.085+life*(.43+.15*(j%2)));
        const o=this.transform;
        o.position.set(w.ring.position.x+Math.cos(angle)*radius,
          .04+w.scale*(1.2+.28*(j%3))*life*(1-life),
          w.ring.position.z+Math.sin(angle)*radius);
        o.rotation.set(life*3,angle,life*2);
        o.scale.setScalar(.105*w.scale*(1-life*.74));
        o.updateMatrix();
        this.drops.setMatrixAt(count++,o.matrix);
      }
    }
    this.drops.count=count;
    if(count) this.drops.instanceMatrix.needsUpdate=true;
  }
}
