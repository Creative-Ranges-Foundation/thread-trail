import * as T from 'three';

// Keep word breaks stable while typing. A screen reader gets one complete
// utterance, never a series of partially typed words.
export function typeReply(page: HTMLElement, reduced: boolean) {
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
    draw(0);
    typing = true;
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
  start(player:T.Group, speaker:T.Group) {
    this.cast.clear();
    for (const side of [-1,1]) {
      // Clones share the existing meshes and materials, never the world transforms.
      const model = (side<0 ? player : speaker).clone();
      model.visible = true;
      model.scale.setScalar(1);
      model.position.set(side*.62,0,0);
      model.rotation.set(0,side<0 ? 1.03 : -.68,0);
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
    this.cast.children[2].rotation.y = -.68 + Math.sin(time*1.9)*.045;
    gl.autoClear=false;
    gl.clearDepth();
    gl.setViewport(0,innerHeight-h,innerWidth,h);
    gl.render(this.stage,this.camera);
    gl.setViewport(0,0,innerWidth,innerHeight);
    gl.autoClear=true;
  }
}
