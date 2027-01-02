/* CAD Personal v115 · Gestos, modo boceto, menús, exportación, inicio y ajustes */
const T={mode:'none',x:0,y:0,lx:0,ly:0,t0:0,moved:false,pd:0,pmx:0,pmy:0,orig:null,p0:null,hi:0,a0:0,b0:0,btn:0};
const pt=e=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
const CURSOR={on:true,dy:54,dx:0};
try{const c=JSON.parse(localStorage.getItem('cad-cursor')||'null');if(c)Object.assign(CURSOR,c)}catch(e){}
function saveCursor(){try{localStorage.setItem('cad-cursor',JSON.stringify(CURSOR))}catch(e){}}
const PC={on:false,fx:-1e5,fy:-1e5,x:0,y:0};
const PM={on:false,timer:0,sx:0,sy:0,t0:0,lx:0,ly:0};
const PM_TOL=20;
function preciseMap(fx,fy){
  const x=clamp(fx+CURSOR.dx,8,W-8),y=clamp(fy-CURSOR.dy,32,H-10);
  PC.on=true;PC.fx=fx;PC.fy=fy;PC.x=x;PC.y=y;
  return [x,y];
}
function goPrecise(){
  if(PM.on)return;
  PM.on=true;
  if(navigator.vibrate)try{navigator.vibrate(12)}catch(e){}
  const [x,y]=preciseMap(PM.sx,PM.sy);
  T.lx=x;T.ly=y;
  if(T.mode==='draw'&&!T.fromArm){draft=null;snapMark=null}
  if(T.mode==='tap'&&T.moved)T.moved=false;
  symUpdateHover(x,y);liveUpdate(x,y);if(sub==='select'||!sketching)selHover=hoverAt(x,y);
  draw();
}
function startPreciseTimer(fx,fy){
  if(PM.on||T.fromArm||armPt&&T.mode==='draw')return;
  clearTimeout(PM.timer);PM.sx=fx;PM.sy=fy;PM.t0=Date.now();PC.on=false;
  PM.lx=fx;PM.ly=fy;
  PM.timer=setTimeout(()=>{if(!T.moved&&Math.hypot(PM.lx-PM.sx,PM.ly-PM.sy)<PM_TOL&&T.mode!=='pinch')goPrecise()},SET.hold);
}
function cancelPrecise(){
  clearTimeout(PM.timer);PM.on=false;PC.on=false;PM.t0=0;
}
function cursorHide(){PC.on=false}
function ptOnPlane(x,y){const sk=activeSk();return sk?rayPlane(rayAt(x,y,getCam(cam,W,H)),PLANES[sk.plane]):null}
function startDrag(x,y,panMode,touch){
  symHover=null;selHover=null;
  T.touch=!!touch;T.rx=PC.fx;T.ry=PC.fy;
  T.x=T.lx=x;T.y=T.ly=y;T.t0=Date.now();T.moved=false;T.mode='orbit';
  if(panMode){T.mode='pan';return}
  if(!sketching&&M3.ts){const gh=gizmoHit(x,y);if(gh){T.mode='g3';dragStart(gh,x,y);return}}
  selHover=hoverAt(x,y);
  const sk=activeSk();if(!sk)return;
  const C=getCam(cam,W,H),pp=rayPlane(rayAt(x,y,C),PLANES[sk.plane]);if(!pp)return;
  if(sub==='select')selHover=hoverAt(x,y);
  const ch=consHitAt(x,y);if(ch){T.mode='consdel';T.ch=ch;return}
  const dh=dimHitAt(x,y);
  if(dh&&sel&&(dh.h.sid===sel.id||(dh.h.spec&&dh.h.spec.own===sel.id))){T.mode='dim';T.dh=dh;return}
  const hh=(DRAW_TOOLS.includes(sub)||TAP_TOOLS.includes(sub)||CONT_TOOLS.includes(sub))?null:hitHandle(x,y,C);
  if(hh&&pairLocked(sk,hh.sh.id)){toast('Cota bloqueada');T.mode='orbit';return}
  if(hh){T.mode='handle';T.hi=hh.i;T.orig=JSON.parse(JSON.stringify(hh.sh));return}
  if(sub==='arct'){
    const ts=findTanStart(sk,pp[0],pp[1]);
    if(!ts){toast('Empieza en el extremo de una línea o arco');T.mode='orbit';return}
    tanCtx=ts;T.a0=ts.P[0];T.b0=ts.P[1];draft=null;snapMark=ts.P;T.mode='draw';draw();return;
  }
  if(sub==='k_sym'){T.mode='tap';symUpdateHover(x,y);draw();return}
  if(DRAW_TOOLS.includes(sub)){
    if(armPt){
      T.a0=armPt[0];T.b0=armPt[1];T.fromArm=true;
      const [a,b]=snapPt(pp[0],pp[1],sk,{from:[T.a0,T.b0]});
      draft=makeDraft(sub,T.a0,T.b0,a,b);T.mode='draw';draw();return;
    }
    T.fromArm=false;
    const [a,b]=snapPt(pp[0],pp[1],sk);T.a0=a;T.b0=b;
    T.tanDir=sub==='line'?findTanStart(sk,a,b):null;
    draft=makeDraft(sub,a,b,a,b);T.mode='draw';draw();return;
  }
  if(CONT_TOOLS.includes(sub)){T.mode='cont';T.changed=false;T.ax=x;T.ay=y;return}
  if(TAP_TOOLS.includes(sub)){T.mode='tap';liveUpdate(x,y);return}
  // Arrastre libre con 1 dedo en modo select: orbita la vista para que el área de trabajo nunca se congele.
  // Si el usuario suelta sin arrastrar (tap), endDrag llamará automáticamente a onTap() para seleccionar.
  T.mode='orbit';
}
function moveDrag(x,y,touch){
  T.rx=PC.fx;T.ry=PC.fy;
  if(T.mode==='g3'){dragMove(x,y);T.lx=x;T.ly=y;return}
  if(PM.on){T.lx=x;T.ly=y;symUpdateHover(x,y);liveUpdate(x,y);selHover=hoverAt(x,y);draw();return}
  if(Math.hypot(x-T.x,y-T.y)>(T.mode==='tap'?PM_TOL+4:7))T.moved=true;
  const dx=x-T.lx,dy=y-T.ly,sk=activeSk();
  if(!T.moved&&sk)selHover=hoverAt(x,y);
  if(sub==='select'&&T.moved&&!PM.on)selHover=null;
  if(T.mode==='tap'&&T.moved&&!PM.on){T.mode='orbit';symHover=null}
  else if(T.mode==='tap'&&!PM.on){symUpdateHover(x,y);liveUpdate(x,y)}
  if(T.mode==='cont'){
    if(T.moved&&sk&&Math.hypot(x-T.ax,y-T.ay)>4){
      const pp=ptOnPlane(x,y);T.ax=x;T.ay=y;
      if(pp){const ok=sub==='trim'?trimAt(pp[0],pp[1],true):deleteAt(pp[0],pp[1],true);if(ok)T.changed=true}
    }
    T.lx=x;T.ly=y;draw();return;
  }
  if(T.mode==='dim'){
    if(T.moved&&T.dh.h.d&&sk){const pp=ptOnPlane(x,y),sp=T.dh.h.spec;if(pp&&sp){T.dh.h.d.off=clamp((pp[0]-sp.A0[0])*sp.n[0]+(pp[1]-sp.A0[1])*sp.n[1],-800,800);T.dragged=true}}
    T.lx=x;T.ly=y;draw();return;
  }
  if(T.mode==='orbit'){if(T.moved){if(viewLock)lockNote();else{cam.yaw-=dx*.0085;cam.pitch=clamp(cam.pitch+dy*.0085,-1.53,1.53);cancelAnimationFrame(twRaf)}}}
  else if(T.mode==='pan')panCam(dx,dy);
  else if(T.mode==='draw'&&sk){
    const pp=ptOnPlane(x,y);
    selHover=hoverAt(x,y);
    if(pp){
      if(sub==='arct'){const [a,b]=snapPt(pp[0],pp[1],sk);draft=makeDraft('arct',T.a0,T.b0,a,b)}
      else{const [a,b]=snapPt(pp[0],pp[1],sk,{from:[T.a0,T.b0],tanDir:sub==='line'?T.tanDir:null});draft=makeDraft(sub,T.a0,T.b0,a,b)}
    }
  }
  else if(T.mode==='handle'&&sk){
    const pp=ptOnPlane(x,y),sh=selShape();
    if(pp&&sh){const [a,b]=snapPt(pp[0],pp[1],sk,{skip:sh.id});handlesOf(T.orig)[T.hi].set(sh,T.orig,a,b);enforceLocks(sh,T.orig,T.hi);solveSketch(sk,[sh.id],{sid:sh.id,idx:T.hi});renderCardValues()}
  }
  else if(T.mode==='move'&&sk&&T.moved){
    const pp=ptOnPlane(x,y);
    if(pp){snapMark=null;const da=snapV(pp[0]-T.p0[0]),db=snapV(pp[1]-T.p0[1]);replaceShape(sk,mapShape(T.orig,(a,b)=>[a+da,b+db],{aa:true}));solveSketch(sk,[sel.id]);renderCardValues()}
  }
  T.lx=x;T.ly=y;draw();
}
function panCam(dx,dy){
  const C=getCam(cam,W,H),k=cam.dist/C.focal;
  cam.t=V.add(cam.t,V.add(V.mul(C.r,-dx*k),V.mul(C.u,dy*k)));
}
function commitDraft(){
  const sk=activeSk();if(!sk)return;
  const d=JSON.parse(JSON.stringify(draft));d.id=uid();
  sk.shapes.push(d);
  const ctx={};
  if(sub==='arct'&&tanCtx)ctx.tan={ref:tanCtx.ref,end:tanCtx.end};
  else if(sub==='line'){if(tanNote&&T.tanDir)ctx.tan={ref:T.tanDir.ref,end:T.tanDir.end};else if(lastHV)ctx.hv=lastHV;else if(lastRel)ctx.rel=lastRel}
  autoCons(sk,d,ctx);
  sel={k:'shape',sk:sk.id,id:d.id};sels=[sel];cardOpen=true;armPt=null;
  if(sub==='arc'){sub='select';hint('Arrastra el punto central para curvar el arco',3200)}
  checkpoint();refresh();
  if((sub==='polygon'||sub==='polygonc')&&d.type==='polygon')polyAfter(sk,d);
}
function polySetN(sh,v){
  const o=Math.max(3,sh.n|0),n=clamp(Math.round(v),3,64);
  if(sh.circ){const ap=sh.r*Math.cos(PI/o);sh.rot=(sh.rot||0)+PI/o-PI/n;sh.r=ap/Math.cos(PI/n)}
  sh.n=n;
}
function polyApo(sh){return sh.r*Math.cos(PI/Math.max(3,sh.n|0))}
function polyAfter(sk,d){
  sk.dims=sk.dims||[];
  sk.dims.push({sid:d.id,key:'r',off:mmpp()*30},{sid:d.id,key:'n',off:0});
  checkpoint();refresh();
  const C=getCam(cam,W,H),pc=toCam(planePt(PLANES[sk.plane],d.cx,d.cy),C),s=scr(pc,C);
  openCalc({anchor:{x:s[0]-40,y:s[1]-12,w:80,h:24},value:d.n,unit:'lados',int:true,min:3,
    onOk:v=>{d.n=clamp(Math.round(v),3,64);opts.polyN=d.n;solveFor(d.id);checkpoint();refresh()}});
}
let lastTap=0;
function doubleTapGrid(x,y){
  if(sketching||pickPlane)return;
  const C=getCam(cam,W,H);
  if(pickBody(x,y,C))return;
  const p=rayPlane(rayAt(x,y,C),PLANES.XY);
  if(p&&Math.hypot(p[0],p[1])<cam.dist*6){startSketch('XY');toast('Boceto en el plano de la rejilla (XY)')}
  else toast('Doble toque sobre la rejilla para dibujar en ella');
}
function endDrag(){
  const m=T.mode,pm=PM.on,px=PC.x,py=PC.y;selHover=null;splCur=null;mtCur=null;filHover=null;offHover=null;
T.mode='none';cancelPrecise();
  if(m==='g3'){dragEnd();T.moved=false;draw();return}
  if(T.touch)cursorHide();
  if(m!=='draw'&&m!=='orbit'&&pm){}
  if(m==='draw'){
    if(pm&&!T.fromArm){
      const pp=ptOnPlane(px,py),sk=activeSk();
      if(pp){
        if(sk){const sp=snapPt(pp[0],pp[1],sk);armPt=[sp[0],sp[1]];snapMark=[sp[0],sp[1]]}
        else armPt=[pp[0],pp[1]];
        hint('Inicio colocado. Arrastra para dibujar',2200)
      }
      draft=null;
    }else if(draft&&draftOk(draft)&&(T.moved||T.fromArm)){
      commitDraft();armPt=null;
    }else if(!T.moved&&!pm&&!T.fromArm&&sketching){
      const sk=activeSk(),pp=ptOnPlane(T.x,T.y);
      if(sk&&pp){
        const sp=snapPt(pp[0],pp[1],sk);
        armPt=[sp[0],sp[1]];snapMark=[sp[0],sp[1]];draft=null;
        hint('Inicio colocado. Arrastra para dibujar',2200);
      }
    }
    if(!armPt){draft=null;snapMark=null;tanNote=null;tanCtx=null;T.tanDir=null}
    else{draft=null;snapMark=armPt;T.tanDir=null}
  }
  else if(m==='consdel'){
    if(!T.moved){const sk2=T.ch.sk;sk2.cons=sk2.cons.filter(c=>c!==T.ch.c);checkpoint();refresh();toast('Restricción eliminada')}
  }
  else if(m==='dim'){
    if(T.dragged){T.dragged=false;checkpoint();refresh()}
    else if(!T.moved){if(T.dh.onDel&&T.dh.h.del)T.dh.h.del();else if(T.dh.onLock)T.dh.h.toggle();else editDim(T.dh.h)}
  }
  else if(pm&&(m==='move'||m==='handle'||m==='dim'||m==='consdel')){
    if(DRAW_TOOLS.includes(sub)||TAP_TOOLS.includes(sub)||CONT_TOOLS.includes(sub)){const pp=ptOnPlane(px,py);if(pp)armPt=[pp[0],pp[1]];draw()}
    else onTap(px,py);
  }
  else if(m==='handle'||(m==='move'&&T.moved)){snapMark=null;checkpoint();refresh()}
  else if(m==='move'&&!T.moved&&sub==='select'){
    const C2=getCam(cam,W,H),sk2=activeSk();
    const h2=(sk2&&pickShape(T.x,T.y,C2,sk2.id))||null;
    if(h2){sel=h2;cardOpen=true;refresh()}
  }
  else if(m==='cont'&&!pm){
    if(T.changed){checkpoint();refresh()}
    else if(!T.moved&&Date.now()-T.t0<1400){const pp=ptOnPlane(T.x,T.y);if(pp){if(sub==='trim')trimAt(pp[0],pp[1]);else deleteAt(pp[0],pp[1])}}
  }
  else if(m==='tap'&&!pm){
    if(false){const pp2=ptOnPlane(px,py);if(pp2){armPt=[pp2[0],pp2[1]];hint('Punto colocado. Toca otra vez para usar la cruz',2000);draw()}}
    else if(!T.moved&&Date.now()-T.t0<1400)doTapTool(T.x,T.y);
  }
  else if(pm&&(m==='orbit'||m==='tap'||m==='cont')){
    if(sketching&&DRAW_TOOLS.includes(sub)){const pp=ptOnPlane(px,py);if(pp){armPt=[pp[0],pp[1]];draw()}}
    else if(sketching&&TAP_TOOLS.includes(sub)){doTapTool(px,py)}
    else if(sketching&&CONT_TOOLS.includes(sub)){const pp=ptOnPlane(px,py);if(pp){if(sub==='trim')trimAt(pp[0],pp[1]);else deleteAt(pp[0],pp[1])}}
    else onTap(px,py);
  }
  else if(m==='orbit'&&!T.moved&&Date.now()-T.t0<1400){
    const n=Date.now();
    if(!sketching&&!M3.ts&&n-lastTap<380){lastTap=0;if(bodiesList().length&&m3Dbl(T.x,T.y)){draw();return}doubleTapGrid(T.x,T.y);draw();return}
    lastTap=n;onTap(T.x,T.y);
  }
  T.moved=false;
  draw();
}
cv.addEventListener('touchstart',e=>{
  e.preventDefault();closePop();
  if(e.touches.length>=2){
    draft=null;cancelPrecise();T.mode='pinch';
    const a=e.touches[0],b=e.touches[1];T.pd=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    T.pmx=(a.clientX+b.clientX)/2;T.pmy=(a.clientY+b.clientY)/2;return;
  }
  const [fx,fy]=pt(e.touches[0]);
  hovPend=[fx,fy];
  if(sketching){const sk0=activeSk();const pp0=ptOnPlane(fx,fy);if(sk0&&pp0)snapPt(pp0[0],pp0[1],sk0,armPt?{from:armPt}:{})}
  if(armPt&&DRAW_TOOLS.includes(sub)){const [mx,my]=preciseMap(fx,fy);startDrag(mx,my,false,true)}
  else startDrag(fx,fy,false,true);
  startPreciseTimer(fx,fy);
},{passive:false});
cv.addEventListener('touchmove',e=>{
  e.preventDefault();
  if(e.touches.length>=2&&T.mode==='pinch'){
    const a=e.touches[0],b=e.touches[1],d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    const mx=(a.clientX+b.clientX)/2,my=(a.clientY+b.clientY)/2;
    if(T.pd>0)cam.dist=clamp(cam.dist*T.pd/d,5,20000);
    panCam(mx-T.pmx,my-T.pmy);T.pd=d;T.pmx=mx;T.pmy=my;draw();return;
  }
  if(e.touches.length===1&&T.mode!=='pinch'){
    const [fx,fy]=pt(e.touches[0]);
    if(!PM.on){PM.lx=fx;PM.ly=fy;if(Math.hypot(fx-PM.sx,fy-PM.sy)>PM_TOL){clearTimeout(PM.timer);PM.t0=0}}
    const [x,y]=(PM.on||(T.mode==='draw'&&T.fromArm))?preciseMap(fx,fy):[fx,fy];
    moveDrag(x,y,true);
  }
},{passive:false});
cv.addEventListener('touchend',e=>{
  e.preventDefault();
  if(T.mode==='pinch'){if(e.touches.length===0)T.mode='none';return}
  endDrag();
},{passive:false});
cv.addEventListener('touchcancel',()=>{symHover=null;selHover=null;T.mode='none';draft=null;cancelPrecise();draw()},{passive:false});
let lastTouchTs=0;
cv.addEventListener('touchstart',()=>{lastTouchTs=Date.now()},{passive:true});
cv.addEventListener('mousedown',e=>{
  if(Date.now()-lastTouchTs<700)return;
  closePop();
  const [fx,fy]=pt(e);
  if(e.pointerType==='mouse'||!('ontouchstart' in window)){PC.on=true;PC.fx=fx;PC.fy=fy;PC.x=fx;PC.y=fy;startDrag(fx,fy,e.button===1||e.button===2||e.shiftKey,false);T.btn=e.button}
  else{startDrag(fx,fy,e.button===1||e.button===2||e.shiftKey,true);startPreciseTimer(fx,fy);T.btn=e.button}
});
window.addEventListener('mousemove',e=>{
  if(T.mode==='none'){
    const [hx,hy]=pt(e);
    if(sketching)liveUpdate(hx,hy);
    queueHover(hx,hy);return;
  }
  if(Date.now()-lastTouchTs<700)return;
  const [fx,fy]=pt(e);
  if(!('ontouchstart' in window)){PC.on=true;PC.fx=fx;PC.fy=fy;PC.x=fx;PC.y=fy;moveDrag(fx,fy,false)}
  else{const [x,y]=PM.on?preciseMap(fx,fy):[fx,fy];moveDrag(x,y,true)}
});
window.addEventListener('mouseup',()=>{if(T.mode!=='none'&&Date.now()-lastTouchTs>=700)endDrag()});
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('mouseleave',()=>{selHover=null;M3.hover=null;draw()});
window.addEventListener('blur',()=>{T.mode='none';draft=null;snapMark=null;selHover=null;cancelPrecise();draw()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){T.mode='none';draft=null;snapMark=null;selHover=null;cancelPrecise()}});
cv.addEventListener('wheel',e=>{e.preventDefault();cam.dist=clamp(cam.dist*(e.deltaY>0?1.1:.9),5,20000);draw()},{passive:false});

/* ---------- sketch mode ---------- */
const BASE_MENU=$('#menu').innerHTML;
const ICONS={
  select:'<path d="M6 3l12 8-5 1.2 3 6-2.5 1.2-3-6L6 17z"/>',
  line:'<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.4"/><circle cx="19" cy="5" r="1.4"/>',
  arc:'<path d="M4 18Q12 2 20 18"/>',
  circle:'<circle cx="12" cy="12" r="7.5"/>',
  rect:'<rect x="4" y="6" width="16" height="12"/>',
  rectc:'<rect x="4" y="6" width="16" height="12"/><circle cx="12" cy="12" r="1.3"/>',
  ellipse:'<ellipse cx="12" cy="12" rx="9" ry="5.5"/>',
  polygon:'<circle cx="12" cy="12" r="9" stroke-dasharray="2 2.4" opacity=".6"/><path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/>',
  polygonc:'<circle cx="12" cy="12" r="8.2" stroke-dasharray="2 2.4" opacity=".6"/><path d="M12 2l8.7 5v10L12 22l-8.7-5V7z"/>',
  slot:'<rect x="3" y="8" width="18" height="8" rx="4"/>',
  spline:'<path d="M3 16C7 4 10 20 14 10S19 8 21 6"/>',
  trim:'<circle cx="7" cy="7" r="2.4"/><circle cx="7" cy="17" r="2.4"/><path d="M9 8.6L20 18M9 15.4L20 6"/>',
  fillet:'<path d="M5 4v8a7 7 0 0 0 7 7h8"/>',
  chamfer:'<path d="M5 4v9l6 6h9"/>',
  offset:'<rect x="3.5" y="5" width="17" height="14" rx="2"/><rect x="8" y="9" width="8" height="6" rx="1"/>',
  mirror:'<path d="M12 3v18"/><path d="M8 7L3 12l5 5z"/><path d="M16 7l5 5-5 5z"/>',
  pattern:'<circle cx="5.5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="18.5" cy="12" r="2.2"/>',
  xform:'<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  constr:'<path d="M3 12h3M10.5 12h3M18 12h3"/>',
  del:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'
};
const NAMES={select:'Elegir',line:'Línea',arc:'Arco',circle:'Círculo',rect:'Rectángulo',rectc:'Rectángulo',ellipse:'Elipse',polygon:'Polígono inscrito',polygonc:'Polígono circunscrito',slot:'Ranura',spline:'Spline',trim:'Recortar',fillet:'Filete',chamfer:'Chaflán',offset:'Equidistancia',mirror:'Espejo',pattern:'Patrón',xform:'Mover/Girar',dim:'Cota',cons:'Restricción',k_par:'Paralela',k_perp:'Perpendicular',k_tan:'Tangente',k_coin:'Coincidente',k_mid:'Punto medio',k_conc:'Concéntrico',k_hv:'Horizontal/Vertical',k_eq:'Igual',k_sym:'Simetría',k_disc:'Desconectar',k_lock:'Bloquear',arc3:'Arco 3 puntos',arct:'Arco tangente',bspline:'Spline de control',rect3:'Rectángulo 3 puntos',circle3:'Círculo 3 puntos',ellipsea:'Elipse por ejes',slotc:'Ranura desde el centro',text:'Texto',extend:'Extender',scale:'Escalar',delete:'Borrar'};
ICONS.items='<path d="M12 4l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4M4 16l8 4 8-4"/>';
ICONS.exit='<path d="M6 6l12 12M18 6L6 18"/>';
ICONS.more='<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>';
ICONS.isolate='<path d="M12 3l7.5 4.5v9L12 21l-7.5-4.5v-9z"/><circle cx="12" cy="12" r="2.6"/>';
ICONS.dim='<path d="M4 7v10M20 7v10M4 12h16M8 9l-4 3 4 3M16 9l4 3-4 3"/>';
ICONS.undo='<path d="M9 8L5 12l4 4"/><path d="M5 12h9a5 5 0 0 1 0 10" transform="translate(0 -5)"/>';
ICONS.redo='<path d="M15 8l4 4-4 4"/><path d="M19 12h-9a5 5 0 0 0 0 10" transform="translate(0 -5)"/>';
ICONS.home='<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>';
ICONS.dots='<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>';
const HINTS={select:'Elige una herramienta a la izquierda o toca una forma',line:'Arrastra para dibujar una línea (se ajusta a horizontal/vertical)',arc:'Arrastra de extremo a extremo y curva con el punto central',circle:'Arrastra desde el centro',rect:'Arrastra de esquina a esquina',rectc:'Arrastra desde el centro hacia una esquina',ellipse:'Arrastra desde el centro: ancho y alto',polygon:'Inscrito: arrastra desde el centro hasta un vértice (R)',polygonc:'Circunscrito: arrastra desde el centro hasta el punto medio de un lado (A)',slot:'Arrastra de un centro a otro',spline:'Toca puntos. Toca el primero para cerrar',trim:'Toca el tramo que quieres eliminar',fillet:'Toca una esquina entre dos líneas o un rectángulo',chamfer:'Toca una esquina (o el borde de un rectángulo para todas) para cortarla en diagonal',offset:'Toca un trazo: aparece la copia a 0.5 cm. Toca la flecha para cambiar de lado y la etiqueta para escribir la distancia',mirror:'Selecciona una forma y elige el eje',pattern:'Selecciona una forma y define el patrón',xform:'Selecciona una forma y escribe el movimiento o el giro',dim:'Toca una forma para acotarla, o dos puntos para medir la distancia',cons:'Toca un elemento (o dos) y elige la restricción',arc3:'Toca inicio, fin y un punto sobre el arco',arct:'Arrastra desde el extremo de una línea o arco: el arco nace tangente',bspline:'Toca los puntos de control. Toca el primero para cerrar',rect3:'Toca los extremos de un lado y luego el ancho',circle3:'Toca tres puntos de la circunferencia',ellipsea:'Arrastra el eje mayor desde el centro',slotc:'Arrastra desde el centro hasta el extremo',text:'Toca donde quieres colocar el texto',extend:'Toca el extremo de una línea o arco para extenderlo',scale:'Selecciona una forma y define la escala',delete:'Toca o arrastra sobre las formas para borrarlas'};
let menuKey='',isolate=false;
function skItem(k,label,subl,o={}){
  const on=o.on?'on':'',has=o.has?'has':'';
  return `<div class="srow"><button class="stile ${on} ${has} ${o.dim?'dim':''}" data-k="${k}"><svg viewBox="0 0 24 24">${ICONS[o.icon||k]}</svg></button>`+(label?`<button class="spill" data-k="${k}"><b>${label}</b>${subl?`<small>${subl}</small>`:''}</button>`:'')+'</div>';
}
Object.assign(ICONS,{
  k_set:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  k_par:'<path d="M7 19L13 5M12 19L18 5"/>',
  k_perp:'<path d="M6 5v14h12"/><path d="M6 14h5v5"/>',
  k_tan:'<path d="M3 18h8"/><path d="M11 18A8 8 0 0 0 19 10"/>',
  k_coin:'<circle cx="12" cy="12" r="2.6"/><path d="M4 20l6-6M20 4l-6 6"/>',
  k_mid:'<path d="M4 18L20 6"/><circle cx="12" cy="12" r="2"/><path d="M12 15v5"/>',
  k_conc:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',
  k_hv:'<path d="M4 12h16"/><path d="M12 4v16" opacity=".55"/>',
  k_eq:'<path d="M5 9h14M5 15h14"/>',
  k_sym:'<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M7 8l-3 4 3 4M17 8l3 4-3 4"/>',
  k_disc:'<path d="M9 15l-3 3a3 3 0 0 1-4-4l3-3M15 9l3-3a3 3 0 0 1 4 4l-3 3"/><path d="M9 15l6-6" stroke-dasharray="2 3"/>',
  k_lock:'<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',

  cons:'<circle cx="7" cy="7" r="2.6"/><circle cx="17" cy="17" r="2.6"/><path d="M9 9l6 6"/>',
  arc3:'<path d="M4 18Q12 2 20 18"/><circle cx="4" cy="18" r="1.5"/><circle cx="20" cy="18" r="1.5"/><circle cx="12" cy="7.5" r="1.5"/>',
  arct:'<path d="M3 18h8"/><path d="M11 18A8 8 0 0 0 19 10"/><circle cx="11" cy="18" r="1.5"/>',
  bspline:'<path d="M3 17C7 6 11 20 15 10S19 8 21 5"/><circle cx="3" cy="17" r="1.3"/><circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="19" r="1.3"/>',
  rect3:'<path d="M5 13L13 4l7 8-8 9z"/>',
  
  circle3:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="4" r="1.3"/><circle cx="19" cy="16" r="1.3"/><circle cx="5" cy="16" r="1.3"/>',
  ellipsea:'<ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(-28 12 12)"/>',
  slotc:'<rect x="3" y="8" width="18" height="8" rx="4"/><circle cx="12" cy="12" r="1.4"/>',
  text:'<path d="M5 6h14M12 6v13M9 19h6"/>',
  project:'<path d="M4 5h9v9H4z"/><path d="M13 9h7v11H9v-6" stroke-dasharray="2 2"/>',
  extend:'<path d="M3 17h8"/><path d="M12 17h5" stroke-dasharray="2 2"/><path d="M20 4v16"/>',
  scale:'<rect x="4" y="10" width="10" height="10"/><path d="M14 10l6-6M15 4h5v5"/>',
  delete:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6"/>'
});
const SKORDER=[
  ['items','Elementos','',{icon:'items'}],['exit','Salir del boceto','',{icon:'exit'}],'-',
  ['line','Línea','Automático'],['arc','Arco','Arrastrar'],['arc3','Arco','3 puntos'],['arct','Arco','Tangente'],
  ['spline','Spline','Ajuste'],['bspline','Spline','Puntos de control'],
  ['rect','Rectángulo','Diagonal'],['rectc','Rectángulo','Desde el centro'],['rect3','Rectángulo','3 puntos'],
  ['circle','Círculo','Centro'],['circle3','Círculo','3 puntos'],
  ['ellipse','Elipse','Caja'],['ellipsea','Elipse','Por ejes'],['polygon','Polígono','Inscrito'],['polygonc','Polígono','Circunscrito'],
  ['slot','Ranura','Entre centros'],['slotc','Ranura','Desde el centro'],['text','Texto',''],'-',
  ['extend','Extender',''],['trim','Recortar','Continuo'],['fillet','Filete',''],['chamfer','Chaflán',''],['offset','Equidistancia',''],'-',
  ['xform','Mover/Girar',''],['scale','Escalar',''],['pattern','Patrón','Lineal y circular'],'-',
  ['delete','Eliminar','Selección o arrastre'],'-',
  ['dim','Cota',''],['isolate','Aislar',null],'-',
  ['k_set','Restricciones','Ajustes'],['k_par','Paralela',''],['k_perp','Perpendicular',''],['k_tan','Tangente',''],['k_coin','Coincidente',''],['k_mid','Punto medio',''],['k_conc','Concéntrico',''],['k_hv','Horizontal/Vertical',''],['k_eq','Igual',''],['k_sym','Simetría',''],['k_disc','Desconectar',''],['k_lock','Bloquear',''],['constr','Construcción','Alternar']
];
function renderMenu(){
  const m=$('#menu');
  /* con una herramienta activa se oculta la lista; al tocar su chip vuelve a salir completa */
  m.classList.toggle('sk-collapsed',!!sketching&&sub!=='select');
  const key=sketching?`sk:${sub}:${isolate}:${autoOn}:${hi>0}:${hi<hist.length-1}`:'m3';
  if(key===menuKey)return;
  const sc=m.scrollTop;menuKey=key;
  if(!sketching){m.classList.remove('sk');m.classList.add('m3');m.innerHTML='';return}
  m.classList.remove('m3');m.classList.add('sk');
  m.innerHTML=SKORDER.map(it=>{
    if(it==='-')return '<div class="sdiv"></div>';
    const [k,label,subl,o]=it;
    if(k==='isolate')return skItem(k,label,isolate?'Sí':'No',{on:isolate});
    if(k==='k_set')return skItem(k,label,autoOn?'Automáticas: sí':'Automáticas: no',{on:autoOn});
    return skItem(k,label,subl,Object.assign({on:sub===k},o||{}));
  }).join('')+
  `<div class="sdiv"></div><div class="srow"><button class="stile ${hi>0?'':'dim'}" data-k="undo"><svg viewBox="0 0 24 24">${ICONS.undo}</svg></button><button class="stile ${hi<hist.length-1?'':'dim'}" data-k="redo"><svg viewBox="0 0 24 24">${ICONS.redo}</svg></button></div>`;
  m.scrollTop=sc;
}
function skMenuClick(k,el){
  if(k==='items')$('#items').classList.toggle('on');
  else if(k==='exit')exitSketch(false);
  else if(k==='isolate'){isolate=!isolate;refresh()}
  else if(k==='undo')undo();
  else if(k==='redo')redo();
  else chooseTool(k);
}
function chooseTool(k){
  if(k==='constr'){toggleConstr();return}
  if(k==='k_set'){autoOn=!autoOn;menuKey='';refresh();return}
  if(k==='del'){del();return}
  if(k==='delete'&&sel&&sel.k==='shape'){del();return}
  if(k===sub&&k!=='select')k='select';
  if(k==='k_sym'){sel=null;cardOpen=false}
  sub=k;spl=[];mt=[];cref=[];armPt=null;offPick=null;offView=null;offArrow=null;symPhase=0;symAxis=null;symHover=null;snapMark=null;snapEnt=null;snapLabel=null;snapGuides=null;lastRel=null;INFER.last=null;T.mode='none';draft=null;dimStart=null;cardOpen=false;
  if(HINTS[k])hint(HINTS[k],3200);
  if(k==='fillet'||k==='chamfer')toast('Toca una esquina',2000);
  refresh();
  if(sketching){const p=hovPend||[W/2,H/2];queueHover(p[0],p[1])}
}
function startSketch(plane){
  pickPlane=false;
  const sk={id:uid(),name:'Boceto '+String(project.sketches.length+1).padStart(2,'0'),plane,shapes:[],visible:true};
  project.sketches.push(sk);sketching=sk.id;sub='select';sel=null;sels=[];cardOpen=false;spl=[];
  tween({yaw:PLANES[plane].yaw,pitch:PLANES[plane].pitch,dist:Math.max(120,Math.min(cam.dist,220)),t:[0,0,0]});
  hint(HINTS.select,3200);
  refresh();
}
function editSketch(id){
  const sk=project.sketches.find(s=>s.id===id);if(!sk)return;
  sketching=id;sub='select';sk.visible=true;sel=null;sels=[];cardOpen=false;spl=[];
  tween({yaw:PLANES[sk.plane].yaw,pitch:PLANES[sk.plane].pitch,dist:Math.max(120,Math.min(cam.dist,220)),t:[0,0,0]});
  refresh();
}
function exitSketch(silent){
  if(!sketching)return;
  const sk=project.sketches.find(s=>s.id===sketching);
  if(sk&&!sk.shapes.length)project.sketches=project.sketches.filter(s=>s!==sk);
  sketching=null;draft=null;spl=[];mt=[];armPt=null;snapMark=null;dimStart=null;cardOpen=false;
  if(silent){sel=null;sels=[]}
  else{tween({yaw:PI/4,pitch:.5});checkpoint()}
  refresh();
}
function toolVariants(){
  return null;
  if(sub==='line'||sub==='arc')return [['line','Línea'],['arc','Arco']];
  if(sub==='rect'||sub==='rectc')return [['rect','Diagonal'],['rectc','Desde el centro']];
  return null;
}
function renderSkBar(){
  const b=$('#skbar'),row=$('#skrow');
  document.body.classList.toggle('sk-mode',!!sketching);
  if(!sketching){b.classList.remove('on');b.innerHTML='';row.classList.remove('on');row.innerHTML='';return}
  b.classList.add('on');
  b.innerHTML=`<button data-s="home" title="Inicio"><svg viewBox="0 0 24 24">${ICONS.home}</svg></button><button class="shr" data-s="share">Compartir</button><button data-s="more" title="Más"><svg viewBox="0 0 24 24">${ICONS.dots}</svg></button>`;
  b.querySelectorAll('button').forEach(x=>x.onclick=e=>{
    e.stopPropagation();const k=x.dataset.s;
    if(k==='home')goHome();
    else if(k==='share')popup([{label:'Proyecto JSON',run:exportJSON},{label:'Imagen PNG',run:exportPNG}],x,{below:true});
    else popup([{label:'Encajar vista',run:()=>tween(fitCam(project))},{label:'Ayuda',run:()=>$('#bHelp').click()},{label:'Renombrar proyecto',run:()=>modal('Renombrar proyecto','Escribe el nuevo nombre para este diseño.',project.name,'Guardar',n=>{if(n.trim()){project.name=n.trim();$('#pname').value=project.name;mark()}})}],x,{below:true});
  });
  row.innerHTML='';
  const add=(txt,cls,run)=>{const el=document.createElement('button');el.className=cls;el.innerHTML=txt;el.onclick=e=>{e.stopPropagation();run(el)};row.appendChild(el);return el};
  const fv=(k,o={})=>o.int?String(opts[k]):(o.u===undefined?fc(opts[k])+' cm':`${+(+opts[k]).toFixed(3)} ${o.u}`.trim());
  const optc=(l,k,o={})=>add(`${l} <b>${fv(k,o)}</b>`,'ochip',el=>openCalc({anchor:el,value:opts[k],unit:o.u??'mm',int:o.int,min:o.min,onOk:v=>{opts[k]=v;if(k==='dy'){CURSOR.dy=v;saveCursor()}refresh()}}));
  const tog=(l,k)=>add(l,'ochip'+(opts[k]?' on':''),()=>{opts[k]=!opts[k];refresh()});
  if(sub!=='select')add((NAMES[sub]||sub)+'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>','tchip',()=>chooseTool('select')).title='Terminar esta herramienta';
  if(DRAW_TOOLS.includes(sub))add('Auto-restricciones '+(autoOn?'sí':'no'),'ochip'+(autoOn?' on':''),()=>{autoOn=!autoOn;refresh()});
  switch(sub){
  case 'polygon':optc('Lados','polyN',{int:true,min:3,u:''});[[3,'△ 3'],[4,'□ 4'],[5,'⬠ 5'],[6,'⬡ 6'],[8,'8']].forEach(([n,l])=>add(l,'ochip'+(opts.polyN===n?' on':''),()=>{opts.polyN=n;const ps=selShape();if(ps&&ps.type==='polygon'){ps.n=n;checkpoint()}refresh()}));break;
  case 'slot':optc('Ancho','slotW',{min:.5});break;
  case 'fillet':case 'chamfer':break;
  case 'offset':break;
  case 'mirror':add('↔ Horizontal','ochip',()=>applyMirror('u'));add('↕ Vertical','ochip',()=>applyMirror('v'));tog('Todo','all');break;
  case 'pattern':optc('Cantidad','patN',{int:true,min:2,u:''});optc('ΔX','patDx');optc('ΔY','patDy');optc('Filas','patN2',{int:true,min:1,u:''});optc('Δ2X','patDx2');optc('Δ2Y','patDy2');add('Lineal','ochip pri',()=>applyPattern('lin'));optc('Centro X','patCx');optc('Centro Y','patCy');add('Circular','ochip pri',()=>applyPattern('circ'));tog('Todo','all');break;
  case 'xform':optc('Mover X','xDx');optc('Mover Y','xDy');optc('Girar','xRot',{u:'°'});add('Aplicar','ochip pri',applyXform);tog('Copiar','copy');tog('Todo','all');break;
  case 'scale':optc('Escala X','scX',{u:''});if(!opts.scUni)optc('Escala Y','scY',{u:''});tog('Uniforme','scUni');add('Aplicar','ochip pri',applyScale);tog('Copiar','copy');tog('Todo','all');break;
  case 'text':optc('Altura','textH',{min:1});tog('Negrita','textBold');add({l:'Izquierda',c:'Centro',r:'Derecha'}[opts.textAlign],'ochip',()=>{opts.textAlign={l:'c',c:'r',r:'l'}[opts.textAlign];refresh()});break;
  case 'bspline':add('Terminar','ochip pri',()=>finishSpline(false));add('Cerrar','ochip',()=>finishSpline(true));break;
  case 'k_sym':
    if(symPhase===0)add('Toca el eje','ochip pri',()=>{});
    else{
      add('Toca las líneas a copiar al otro lado','ochip pri',()=>{});
      add('Cambiar eje','ochip',()=>{symPhase=0;symAxis=null;symHover=null;refresh()});
      add('Listo','ochip',()=>{chooseTool('select')});
    }
    break;
  case 'cons':{
    const opts2=consOptions();
    if(!cref.length)add('Toca un elemento','ochip',()=>{});
    else if(cref.length===1&&!opts2.length)add('Toca un segundo elemento','ochip',()=>{});
    opts2.forEach(([l,c])=>add(l,'ochip pri',()=>applyConOption(c)));
    if(cref.length)add('Cancelar','ochip',()=>{cref=[];refresh()});
    break}
  case 'spline':add('Terminar','ochip pri',()=>finishSpline(false));add('Cerrar','ochip',()=>finishSpline(true));break;
  }
  const onlyChip=()=>[...row.children].forEach(x=>{if(!x.classList.contains('tchip'))x.remove()});
  if(sub==='polygon'||sub==='polygonc')onlyChip();
  if(sub==='offset'){
    onlyChip();
    add('Contorno (Loop)','ochip'+(offMode==='loop'?' on':''),()=>{offMode='loop';if(offPick){offPick=null;refresh()}else refresh()});
    add('Individual (Single)','ochip'+(offMode==='single'?' on':''),()=>{offMode='single';if(offPick){offPick=null;refresh()}else refresh()});
  }
  row.classList.toggle('on',row.children.length>0);
}

/* ---------- contextual pill ---------- */
function renderCtx(){
  /* sin ventana flotante: las acciones están en Herramientas 3D */
  const c=$('#ctx');c.classList.remove('on');c.innerHTML='';
  if(!sketching&&sels.length&&!sel)sel=sels[sels.length-1];
}
function findLoop(sk,start,tap){
  const pool=sk.shapes.filter(x=>!x.hidden&&!x.constr&&(x.type==='line'||x.type==='arc'));
  if(!pool.includes(start))pool.push(start);
  const eps=.08,nodes=[];
  const nid=p=>{for(let i=0;i<nodes.length;i++)if(Math.hypot(nodes[i][0]-p[0],nodes[i][1]-p[1])<eps)return i;nodes.push(p);return nodes.length-1};
  const edges=[];
  pool.forEach(sh=>{const sm=sample(sh,96).pts;if(sm.length<2)return;const a=nid(sm[0]),b=nid(sm[sm.length-1]);if(a===b)return;edges.push({sh,pts:sm,a,b})});
  const startE=edges.find(e=>e.sh===start);if(!startE)return null;
  const adj=nodes.map(()=>[]);
  edges.forEach(e=>{adj[e.a].push({e,to:e.b,rev:false});adj[e.b].push({e,to:e.a,rev:true})});
  const cycles=[],used=new Set([startE]),vis=new Set([startE.b]),path=[{e:startE,rev:false}];
  let steps=0;
  const dfs=cur=>{
    if(cycles.length>=40||steps>30000)return;
    for(const h of adj[cur]){
      steps++;if(used.has(h.e))continue;
      if(h.to===startE.a){
        if(path.length>=2)cycles.push(path.concat([{e:h.e,rev:h.rev}]).slice());
        continue;
      }
      if(vis.has(h.to))continue;
      used.add(h.e);vis.add(h.to);path.push({e:h.e,rev:h.rev});
      dfs(h.to);
      path.pop();vis.delete(h.to);used.delete(h.e);
    }
  };
  dfs(startE.b);
  const loops=cycles.map(cy=>{
    let pts=[];
    cy.forEach((st,i)=>{const p=st.rev?st.e.pts.slice().reverse():st.e.pts;(i===0?p:p.slice(1)).forEach(q=>pts.push(q.slice()))});
    pts.pop();
    return {pts,members:cy.map(st=>st.e.sh),segs:cy.map(st=>({sh:st.e.sh,rev:st.rev})),area:Math.abs(polyArea(pts))};
  }).filter(l=>l.pts.length>=3&&l.area>1e-4);
  if(!loops.length)return null;
  let pick=null;
  if(tap){loops.filter(l=>pip(tap[0],tap[1],l.pts)).forEach(l=>{if(!pick||l.area<pick.area)pick=l})}
  if(!pick)loops.forEach(l=>{if(!pick||l.area<pick.area)pick=l});
  return {pts:pick.pts,members:pick.members,segs:pick.segs};
}
function ptsInside(ring,pts){return pts.every(q=>pip(q[0],q[1],ring))}
function extrude(){
  const list=(sels&&sels.length?sels:(sel?[sel]:[])).filter(x=>x.k==='shape');
  if(!list.length)return toast('Selecciona un perfil de boceto');
  const targetSet=new Set(list.map(x=>x.sk+'|'+x.id));
  const created=[],hiddenMembers=new Set();
  let holesTotal=0,skipped=0;
  list.forEach(item=>{
    const sk=project.sketches.find(s=>s.id===item.sk),sh=sk&&sk.shapes.find(s=>s.id===item.id);
    if(!sk||!sh||sh.constr){skipped++;return}
    let prof=null,members=[sh],outerPts=null;
    if(closedShape(sh)){
      prof=JSON.parse(JSON.stringify(sh));delete prof.id;delete prof.hidden;delete prof.constr;delete prof.lk;
      if(sh.type==='spline'||sh.type==='bspline')prof={type:'poly',pts:sample(sh,64).pts};
      outerPts=sample(sh,64).pts;
    }else if(sh.type==='line'||sh.type==='arc'){
      const lp=findLoop(sk,sh,item.tap);if(!lp){skipped++;return}
      prof={type:'poly',pts:lp.pts};members=lp.members;outerPts=lp.pts;
    }else{skipped++;return}
    const holes=(prof.holes||[]).map(h=>h.map(q=>q.slice()));
    sk.shapes.forEach(o2=>{
      if(o2.hidden||o2.constr||members.includes(o2)||!closedShape(o2))return;
      if(targetSet.has(sk.id+'|'+o2.id))return;
      const sm=sample(o2,64).pts;
      if(sm.length>=3&&ptsInside(outerPts,sm)){holes.push(sm);members.push(o2)}
    });
    if(holes.length){prof.holes=holes;holesTotal+=holes.length}
    const b={id:uid(),name:'Cuerpo '+String(project.seq++).padStart(2,'0'),plane:sk.plane,profile:prof,dist:20,pos:[0,0,0],visible:true};
    project.bodies.push(b);created.push(b);
    members.forEach(m=>hiddenMembers.add(sk.id+'|'+m.id));
  });
  if(!created.length){toast(skipped?'El perfil no está cerrado: une los extremos':'Esta forma no es un perfil cerrado');return}
  project.sketches.forEach(s=>s.shapes.forEach(sh=>{if(hiddenMembers.has(s.id+'|'+sh.id))sh.hidden=true}));
  const last=created[created.length-1];
  sel={k:'body',id:last.id};sels=created.map(b=>({k:'body',id:b.id}));
  checkpoint();refresh();
  if(created.length===1){
    openCalc({anchor:{x:W/2-40,y:Math.max(70,H*.22),w:80,h:24},value:last.dist,unit:'mm',onOk:v=>{last.dist=v;checkpoint();refresh()}});
    if(holesTotal)hint(`Perfil con ${holesTotal} agujero(s)`);
  }else{
    toast(`${created.length} cuerpos extruidos`);
  }
}
function duplicate(){
  const b=selObj();if(!b||sel.k!=='body')return toast('Selecciona un cuerpo');
  const c=JSON.parse(JSON.stringify(b));c.id=uid();c.name='Cuerpo '+String(project.seq++).padStart(2,'0');c.pos=[c.pos[0]+15,c.pos[1]+15,c.pos[2]];
  project.bodies.push(c);sel={k:'body',id:c.id};sels=[sel];checkpoint();refresh();toast('Cuerpo duplicado');
}
function toggleHide(){
  const b=selObj();if(!b||sel.k!=='body')return;b.visible=b.visible===false;checkpoint();refresh();
}
function del(){
  let targetSels=sels.length?sels:(sel?[sel]:[]);
  if(sel&&!targetSels.some(x=>x.k===sel.k&&x.id===sel.id&&(x.k!=='shape'||x.sk===sel.sk)))targetSels=[sel];
  if(!targetSels.length)return toast('Selecciona algo para eliminar');
  targetSels.forEach(sItem=>{
    if(sItem.k==='body'){
      project.bodies=project.bodies.filter(b=>b.id!==sItem.id);
    }else{
      const sk=project.sketches.find(s=>s.id===sItem.sk);
      if(sk){
        sk.shapes=sk.shapes.filter(s=>s.id!==sItem.id);
        if(!sk.shapes.length&&sk.id!==sketching)project.sketches=project.sketches.filter(s=>s!==sk);
      }
    }
  });
  sels=[];sel=null;cardOpen=false;checkpoint();refresh();
  toast(targetSels.length===1?'Eliminado':`${targetSels.length} elementos eliminados`);
}
/* ---------- card ---------- */
let cardRows=null,cardSlider=null;
const TOOLCARD=['polygon','slot','fillet','mirror','pattern','xform','spline','trim'];
function orow(l,k,o={}){return {l,step:o.step||1,get:()=>opts[k],set:v=>{opts[k]=o.int?Math.max(o.min??0,Math.round(v)):(o.min!=null?Math.max(o.min,v):v)},u:o.u}}
function toolCardDef(){
  switch(sub){
  case 'polygon':return {title:'Polígono',rows:[orow('Lados','polyN',{int:true,min:3,u:''})]};
  case 'slot':return {title:'Ranura',rows:[orow('Ancho','slotW',{min:.5})]};
  case 'chamfer':return {title:'Chaflán',info:'Toca una esquina de líneas, rectángulo o contorno.',rows:[orow('Distancia','chaD',{min:.1})]};
  case 'fillet':return {title:'Filete',info:'Toca una esquina entre dos líneas o un rectángulo.',rows:[orow('Radio','filR',{min:.1})]};
  case 'offset':return {title:'Offset',info:'Selecciona una forma. Negativo = hacia adentro.',rows:[orow('Distancia','offD')],checks:[['Todo el boceto','all']],buttons:[['Aplicar offset',applyOffset]]};
  case 'mirror':return {title:'Espejo',info:'Crea una copia reflejada respecto a un eje del boceto.',checks:[['Todo el boceto','all']],buttons:[['Eje horizontal (U)',()=>applyMirror('u')],['Eje vertical (V)',()=>applyMirror('v')]]};
  case 'pattern':return {title:'Patrón',rows:[orow('Cantidad','patN',{int:true,min:2,u:''}),orow('Δ X','patDx'),orow('Δ Y','patDy'),orow('Centro X','patCx'),orow('Centro Y','patCy')],checks:[['Todo el boceto','all']],buttons:[['Patrón lineal',()=>applyPattern('lin')],['Patrón circular',()=>applyPattern('circ')]]};
  case 'xform':return {title:'Mover / Girar',rows:[orow('Mover X','xDx'),orow('Mover Y','xDy'),orow('Girar','xRot',{u:'°'})],checks:[['Todo el boceto','all']],buttons:[['Aplicar',applyXform]]};
  case 'spline':return {title:'Spline',info:'Toca puntos. Toca el primero para cerrar.',buttons:[['Terminar',()=>finishSpline(false)],['Cerrar',()=>finishSpline(true)]]};
  case 'trim':return {title:'Recortar',info:'Toca el tramo que quieres eliminar entre intersecciones.'};
  }
  return null;
}
function sf(sh,l,k,min,u){return {l,get:()=>sh[k],set:v=>{sh[k]=min!=null?Math.max(min,v):v},u}}
function shapeCardDef(sh){
  const rows=[];
  const len=()=>Math.hypot(sh.x2-sh.x1,sh.y2-sh.y1);
  switch(sh.type){
  case 'line':rows.push(sf(sh,'X1','x1'),sf(sh,'Y1','y1'),sf(sh,'X2','x2'),sf(sh,'Y2','y2'),
    {l:'Longitud',get:len,set:v=>{const L=len()||1,k=Math.max(.01,v)/L;sh.x2=sh.x1+(sh.x2-sh.x1)*k;sh.y2=sh.y1+(sh.y2-sh.y1)*k}},
    {l:'Ángulo',u:'°',get:()=>Math.atan2(sh.y2-sh.y1,sh.x2-sh.x1)*180/PI,set:v=>{const L=len(),a=v*PI/180;sh.x2=sh.x1+Math.cos(a)*L;sh.y2=sh.y1+Math.sin(a)*L}});break;
  case 'arc':rows.push(sf(sh,'X1','x1'),sf(sh,'Y1','y1'),sf(sh,'X2','x2'),sf(sh,'Y2','y2'),sf(sh,'Medio X','xm'),sf(sh,'Medio Y','ym'),
    ...(sh.tan?[{l:'Radio',get:()=>{const i=arcInfo(sh);return i?i.r:0},set:v=>{const i=arcInfo(sh);if(i)tanArcSet(sh,Math.max(.1,v),Math.abs(i.sweep))}},{l:'Ángulo',u:'°',get:()=>{const i=arcInfo(sh);return i?Math.abs(i.sweep)*180/PI:0},set:v=>{const i=arcInfo(sh);if(i)tanArcSet(sh,i.r,clamp(v,1,359)*PI/180)}}]:[{l:'Radio',get:()=>{const i=arcInfo(sh);return i?i.r:0},set:v=>{
      const i=arcInfo(sh);if(!i)return;const mx=(sh.x1+sh.x2)/2,my=(sh.y1+sh.y2)/2,h=Math.hypot(sh.x2-sh.x1,sh.y2-sh.y1)/2;
      const r=Math.max(h+.01,v),s=r-Math.sqrt(r*r-h*h);let nx=sh.xm-mx,ny=sh.ym-my;const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;sh.xm=mx+nx*s;sh.ym=my+ny*s}}]));break;
  case 'circle':rows.push(sf(sh,'Centro X','cx'),sf(sh,'Centro Y','cy'),sf(sh,'Radio','r',.5));break;
  case 'rect':rows.push(sf(sh,'X','x'),sf(sh,'Y','y'),sf(sh,'Ancho','w',.5),sf(sh,'Alto','h',.5),{l:'Radio esquina',get:()=>sh.rad||0,set:v=>{sh.rad=Math.max(0,Math.min(v,sh.w/2,sh.h/2))}});break;
  case 'ellipse':rows.push(sf(sh,'Centro X','cx'),sf(sh,'Centro Y','cy'),sf(sh,'Radio X','rx',.5),sf(sh,'Radio Y','ry',.5),{l:'Giro',u:'°',get:()=>(sh.rot||0)*180/PI,set:v=>{sh.rot=v*PI/180}});break;
  case 'polygon':{
    const nn=()=>Math.max(3,sh.n|0);
    const rR={l:'Radio al vértice (R)',get:()=>sh.r,set:v=>{sh.r=Math.max(.5,v)}};
    const rA={l:'Apotema (A)',get:()=>polyApo(sh),set:v=>{sh.r=Math.max(.25,v)/Math.cos(PI/nn())}};
    const rL={l:'Lado (L)',get:()=>2*sh.r*Math.sin(PI/nn()),set:v=>{sh.r=Math.max(.25,v)/(2*Math.sin(PI/nn()))}};
    rows.push(sf(sh,'Centro X','cx'),sf(sh,'Centro Y','cy'),...(sh.circ?[rA,rR,rL]:[rR,rA,rL]),{l:'Lados',u:'',get:()=>sh.n,set:v=>polySetN(sh,v)},{l:'Giro',u:'°',get:()=>(sh.rot||0)*180/PI,set:v=>{sh.rot=v*PI/180}});break}
  case 'slot':rows.push(sf(sh,'X1','x1'),sf(sh,'Y1','y1'),sf(sh,'X2','x2'),sf(sh,'Y2','y2'),sf(sh,'Ancho','w',.5));break;
  }
  const buttons=[];
  if(sh.type==='line'){buttons.push(['Horizontal',()=>{sh.y2=sh.y1}],['Vertical',()=>{sh.x2=sh.x1}])}
  buttons.push([sh.constr?'Quitar construcción':'Construcción',()=>{sh.constr=!sh.constr}]);
  const names={line:'Línea',arc:'Arco',circle:'Círculo',rect:'Rectángulo',ellipse:'Elipse',polygon:'Polígono',slot:'Ranura',spline:'Spline',poly:'Contorno'};
  return {title:sh.type==='polygon'?(sh.circ?'Polígono circunscrito':'Polígono inscrito'):(names[sh.type]||'Forma'),rows,buttons,cp:true,rebuild:true};
}
function bodyCardDef(b){
  const p=b.profile,rows=[];
  const f=(l,get,set,min)=>rows.push({l,get,set:v=>set(min!=null?Math.max(min,v):v)});
  f('Posición X',()=>b.pos[0],v=>b.pos[0]=v);f('Posición Y',()=>b.pos[1],v=>b.pos[1]=v);f('Posición Z',()=>b.pos[2],v=>b.pos[2]=v);
  if(p.type==='rect'){f('Ancho',()=>p.w,v=>p.w=v,.5);f('Alto',()=>p.h,v=>p.h=v,.5);f('Radio esquina',()=>p.rad||0,v=>p.rad=Math.max(0,Math.min(v,p.w/2,p.h/2)))}
  else if(p.type==='circle')f('Radio',()=>p.r,v=>p.r=v,.5);
  else if(p.type==='ellipse'){f('Radio X',()=>p.rx,v=>p.rx=v,.5);f('Radio Y',()=>p.ry,v=>p.ry=v,.5)}
  else if(p.type==='polygon'){f('Radio al vértice',()=>p.r,v=>p.r=v,.5);f('Apotema',()=>p.r*Math.cos(PI/Math.max(3,p.n|0)),v=>p.r=v/Math.cos(PI/Math.max(3,p.n|0)),.25)}
  else if(p.type==='slot')f('Ancho',()=>p.w,v=>p.w=v,.5);
  f('Distancia',()=>b.dist,v=>b.dist=v);
  return {title:b.name,rows,cp:true,slider:{idx:rows.length-1}};
}
function renderCardValues(){
  if(!cardRows)return;
  $$('#card input[data-i]').forEach(inp=>{if(document.activeElement!==inp){const r=cardRows[+inp.dataset.i];if(r)inp.value=fmt(r.get())}});
}
function renderCard(){const c=$('#card');c.classList.remove('on');c.innerHTML='';cardRows=null}

/* ---------- items panel ---------- */
function renderItems(){
  let h=`<div class="isec">EJES</div><div class="ir"><span class="t">⌖</span><div class="nm">Ejes 01</div><button class="eye ${showAxis?'':'off'}" data-t="axis">◉</button></div>`;
  if(project.bodies.length){
    h+='<div class="isec">CUERPOS</div>';
    project.bodies.forEach(b=>{h+=`<div class="ir ${sel&&sel.k==='body'&&sel.id===b.id?'on':''}" data-body="${b.id}"><span class="t">▣</span><div class="nm">${esc(b.name)}<small>${({rect:'Caja',circle:'Cilindro',ellipse:'Elipse',polygon:'Polígono',slot:'Ranura',poly:'Contorno'})[b.profile.type]||'Cuerpo'} · ${fc(Math.abs(b.dist))} cm</small></div><button class="eye ${b.visible===false?'off':''}" data-eye="${b.id}">◉</button></div>`});
  }
  h+=bodiesHTML();
  if(project.sketches.length){
    h+='<div class="isec">BOCETOS</div>';
    project.sketches.forEach(s=>{h+=`<div class="ir" data-sk="${s.id}"><span class="t">✎</span><div class="nm">${esc(s.name)}<small>${s.shapes.length} forma(s) · ${s.plane}</small></div><button class="eye ${s.visible===false?'off':''}" data-seye="${s.id}">◉</button></div>`});
  }
  $('#ilist').innerHTML=h;bindBodyRows();
  $$('#ilist [data-body]').forEach(r=>r.onclick=e=>{if(e.target.closest('.eye'))return;sel={k:'body',id:r.dataset.body};sels=[sel];refresh()});
  $$('#ilist [data-sk]').forEach(r=>r.onclick=e=>{if(e.target.closest('.eye'))return;const s=project.sketches.find(x=>x.id===r.dataset.sk);if(s&&s.shapes.length){const sh=s.shapes.find(x=>!x.hidden)||s.shapes[0];sel={k:'shape',sk:s.id,id:sh.id};sels=[sel];refresh()}});
  $$('#ilist [data-eye]').forEach(b=>b.onclick=()=>{const o=project.bodies.find(x=>x.id===b.dataset.eye);o.visible=o.visible===false;checkpoint();refresh()});
  $$('#ilist [data-seye]').forEach(b=>b.onclick=()=>{const o=project.sketches.find(x=>x.id===b.dataset.seye);o.visible=o.visible===false;checkpoint();refresh()});
  const ax=$('#ilist [data-t=axis]');if(ax)ax.onclick=()=>{showAxis=!showAxis;refresh()};
}

function refresh(){if(!project){draw();return} updateShaprUI();$('#editor').classList.toggle('io',$('#items').classList.contains('on'));renderItems();renderCtx();renderMenu();renderSkBar();renderCard();$('#bUndo').style.opacity=hi>0?1:.45;$('#bRedo').style.opacity=hi<hist.length-1?1:.45;0;draw()}

/* ---------- menus ---------- */
function showPropsPop(anchorEl){
  const o=selObj();if(!o){toast('Selecciona una forma o un cuerpo');return}
  const def=sel.k==='shape'?shapeCardDef(o):bodyCardDef(o);
  const items=def.rows.map(r=>({label:r.l,sub:fuLabel(r),run:()=>openCalc({anchor:anchorEl,value:r.get(),unit:r.u??'mm',onOk:v=>{r.set(v);if(sel&&sel.k==='shape')solveFor(sel.id);checkpoint();refresh();setTimeout(()=>showPropsPop(anchorEl),60)}})}));
  popup(items,anchorEl,{below:true});
}
function solveFor(sid){
  if(!project)return;
  project.sketches.forEach(sk=>{if(sk.shapes.some(s=>s.id===sid))solveSketch(sk,sid?[sid]:[])});
}
function closePop(){$('#pop').classList.remove('on')}
function popup(items,anchor,opts={}){
  const p=$('#pop');
  p.innerHTML=items.map((it,i)=>`<button data-i="${i}">${it.label}${it.sub?`<small>${it.sub}</small>`:''}</button>`).join('');
  const er=$('#editor').getBoundingClientRect(),ar=anchor.getBoundingClientRect();
  p.classList.add('on');
  if(opts.below){p.style.right='auto';p.style.left=Math.max(6,ar.left-er.left)+'px';p.style.top=(ar.bottom-er.top+6)+'px'}
  else if(opts.right){p.style.left='auto';p.style.right=(er.right-ar.right)+'px';p.style.top=(ar.bottom-er.top+6)+'px'}
  else{p.style.right='auto';p.style.left=(ar.right-er.left+6)+'px';p.style.top=Math.max(8,ar.top-er.top-6)+'px'}
  p.querySelectorAll('button').forEach(b=>b.onclick=ev=>{ev.stopPropagation();closePop();items[+b.dataset.i].run()});
}
$('#menu').addEventListener('click',e=>{
  const sk2=e.target.closest('[data-k]');
  if(sk2){e.stopPropagation();skMenuClick(sk2.dataset.k,sk2.closest('.srow').querySelector('.stile'));return}
  const b=e.target.closest('.mi');if(!b)return;
  e.stopPropagation();
  if(b.dataset.t){chooseTool(b.dataset.t);return}
  const m=b.dataset.m;
  if(m!=='sketch')pickPlane=false;
  if(m==='sketch'){pickPlane=!pickPlane;if(pickPlane){tween({yaw:PI/4,pitch:.5});hint('Toca un cuadro de color junto al origen: azul = Superior, verde = Frontal, rojo = Lateral',4200)}draw()}
  else if(m==='tools')popup([
    {label:'Duplicar',run:duplicate},{label:'Ocultar / mostrar',run:toggleHide},
    {label:'Encajar vista',run:()=>tween(fitCam(project))}
  ],b);
  else if(m==='del')del();
});
$('#bExport').onclick=e=>{e.stopPropagation();popup([
  {label:'Proyecto JSON',run:exportJSON},{label:'Imagen PNG',run:exportPNG}
],$('#bExport'),{right:true})};
document.addEventListener('click',e=>{if(!e.target.closest('#pop')&&!e.target.closest('#calc'))closePop()});

if($('#bHome')) $('#bHome').onclick=goHome;
if($('#bHelp')) $('#bHelp').onclick=()=>toast('1 dedo: orbitar · 2 dedos: zoom/mover · Boceto → elige plano → dibuja y acota',5200);
if($('#bUndo')) $('#bUndo').onclick=()=>{if(M3.ts){tsCancel();toast('Herramienta cancelada')}else undo()};
if($('#bRedo')) $('#bRedo').onclick=redo;
if($('#bLayers')) $('#bLayers').onclick=()=>$('#items').classList.toggle('on');
$('#iClose').onclick=()=>{ $('#items').classList.remove('on'); refresh(); };
$('#bWire').onclick=()=>{wire=!wire;$('#bWire').classList.toggle('on',wire);draw()};
$('#bSnap').onclick=()=>{snapOn=!snapOn;$('#bSnap').classList.toggle('on',snapOn);toast(snapOn?'Snap 1 mm (0.1 cm)':'Snap libre');refresh()};
$('#bGrid').onclick=()=>{showGrid=!showGrid;$('#bGrid').classList.toggle('on',showGrid);draw()};
$('#pname').oninput=e=>{if(project){project.name=e.target.value||'Sin título';mark()}};

/* ---------- export ---------- */
function dl(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
const safe=n=>(n||'proyecto').replace(/[^a-z0-9áéíóúñ_-]+/gi,'-').toLowerCase();
let STL_SEGS=600;
/* Triángulos de los cuerpos visibles: heredados (bodies) y sólidos B-Rep (solids). */
function exportParts(){
  const out=project.bodies.filter(b=>b.visible!==false).map(b=>({name:b.name,tris:geoTris(bodyGeo(b,STL_SEGS))}));
  (project.solids||[]).filter(b=>b.visible!==false&&SB[b.id]).forEach(b=>{
    const tris=[],v=(q,o)=>[q[o],q[o+1],q[o+2]];
    SB[b.id].mesh.faces.forEach(fc=>{for(let i=0;i<fc.n;i++){
      const o=i*9,p=[v(fc.pos,o),v(fc.pos,o+3),v(fc.pos,o+6)];
      const a=p[1].map((x,k)=>x-p[0][k]),c=p[2].map((x,k)=>x-p[0][k]);
      const m=[a[1]*c[2]-a[2]*c[1],a[2]*c[0]-a[0]*c[2],a[0]*c[1]-a[1]*c[0]],l=Math.hypot(...m)||1,fn=m.map(x=>x/l);
      tris.push({p,fn,n:[v(fc.vn,o),v(fc.vn,o+3),v(fc.vn,o+6)]});
    }});
    out.push({name:b.name,tris});
  });
  return out;
}
function exportSTL(){
  const bs=exportParts();if(!bs.length)return toast('No hay cuerpos para exportar');
  let t='solid cad_personal\n',n=0;
  bs.forEach(b=>{b.tris.forEach(tr=>{
    t+=`facet normal ${tr.fn[0].toFixed(5)} ${tr.fn[1].toFixed(5)} ${tr.fn[2].toFixed(5)}\n outer loop\n`;
    tr.p.forEach(p=>{t+=`  vertex ${p[0].toFixed(4)} ${p[1].toFixed(4)} ${p[2].toFixed(4)}\n`});
    t+=' endloop\nendfacet\n';n++;
  })});
  t+='endsolid cad_personal\n';
  dl(new Blob([t],{type:'model/stl'}),safe(project.name)+'.stl');toast(`STL exportado · ${n} triángulos`);
}
function meshData(){
  const out=[],cp=p=>[p[0]*.001,p[2]*.001,-p[1]*.001],cn=v=>[v[0],v[2],-v[1]];
  exportParts().forEach(b=>{
    const pos=[],nor=[],idx=[];
    b.tris.forEach(t=>{
      const base=pos.length/3;
      t.p.forEach((p,i)=>{pos.push(...cp(p));nor.push(...cn(t.n[i]))});
      idx.push(base,base+1,base+2);
    });
    out.push({name:b.name,pos,nor,idx});
  });
  return out;
}
function exportOBJ(){
  const ms=meshData();if(!ms.length)return toast('No hay cuerpos para exportar');
  let t='# CAD Personal · OBJ · metros · Y arriba\n',off=0,tris=0;
  ms.forEach(m=>{
    t+=`o ${m.name.replace(/\s+/g,'_')}\n`;
    for(let i=0;i<m.pos.length;i+=3)t+=`v ${m.pos[i].toFixed(6)} ${m.pos[i+1].toFixed(6)} ${m.pos[i+2].toFixed(6)}\n`;
    for(let i=0;i<m.nor.length;i+=3)t+=`vn ${m.nor[i].toFixed(5)} ${m.nor[i+1].toFixed(5)} ${m.nor[i+2].toFixed(5)}\n`;
    t+='s 1\n';
    for(let i=0;i<m.idx.length;i+=3){const a=m.idx[i]+1+off,b=m.idx[i+1]+1+off,c=m.idx[i+2]+1+off;t+=`f ${a}//${a} ${b}//${b} ${c}//${c}\n`;tris++}
    off+=m.pos.length/3;
  });
  dl(new Blob([t],{type:'text/plain'}),safe(project.name)+'.obj');toast(`OBJ exportado · ${tris} triángulos`);
}
function exportGLB(){
  const ms=meshData();if(!ms.length)return toast('No hay cuerpos para exportar');
  const chunks=[],bufferViews=[],accessors=[],meshes=[],nodes=[];let len=0;
  const addView=(arr,target)=>{const bytes=new Uint8Array(arr.buffer);bufferViews.push({buffer:0,byteOffset:len,byteLength:bytes.length,target});chunks.push(bytes);len+=bytes.length;return bufferViews.length-1};
  ms.forEach((m,i)=>{
    const P=new Float32Array(m.pos),N=new Float32Array(m.nor),I=new Uint32Array(m.idx);
    const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
    for(let k=0;k<P.length;k+=3)for(let j=0;j<3;j++){mn[j]=Math.min(mn[j],P[k+j]);mx[j]=Math.max(mx[j],P[k+j])}
    const vp=addView(P,34962),vn=addView(N,34962),vi=addView(I,34963);
    const a0=accessors.length;
    accessors.push({bufferView:vp,componentType:5126,count:P.length/3,type:'VEC3',min:mn,max:mx});
    accessors.push({bufferView:vn,componentType:5126,count:N.length/3,type:'VEC3'});
    accessors.push({bufferView:vi,componentType:5125,count:I.length,type:'SCALAR'});
    meshes.push({name:m.name,primitives:[{attributes:{POSITION:a0,NORMAL:a0+1},indices:a0+2,material:0}]});
    nodes.push({mesh:i,name:m.name});
  });
  const json={asset:{version:'2.0',generator:'CAD Personal'},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,
    materials:[{name:'Gris',pbrMetallicRoughness:{baseColorFactor:[.62,.66,.75,1],metallicFactor:.1,roughnessFactor:.5},doubleSided:true}],
    buffers:[{byteLength:len}],bufferViews,accessors};
  let js=new TextEncoder().encode(JSON.stringify(json));
  const jl=Math.ceil(js.length/4)*4,jb=new Uint8Array(jl).fill(32);jb.set(js);
  const bl=Math.ceil(len/4)*4,bb=new Uint8Array(bl);let o=0;chunks.forEach(c=>{bb.set(c,o);o+=c.length});
  const total=12+8+jl+8+bl,out=new ArrayBuffer(total),dv=new DataView(out),u8=new Uint8Array(out);
  dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);
  dv.setUint32(12,jl,true);dv.setUint32(16,0x4E4F534A,true);u8.set(jb,20);
  dv.setUint32(20+jl,bl,true);dv.setUint32(24+jl,0x004E4942,true);u8.set(bb,28+jl);
  dl(new Blob([out],{type:'model/gltf-binary'}),safe(project.name)+'.glb');toast('GLB exportado');
}
function exportJSON(){
  dl(new Blob([JSON.stringify({version:5,name:project.name,sketches:project.sketches,bodies:project.bodies,solids:project.solids||[],fseq:project.fseq||1,seq:project.seq},null,2)],{type:'application/json'}),safe(project.name)+'.json');toast('Proyecto exportado');
}
function exportPNG(){const oc2=document.createElement('canvas');oc2.width=cv.width;oc2.height=cv.height;const x2=oc2.getContext('2d');
  [cvb,$('#gl'),cv].forEach(c=>{try{x2.drawImage(c,0,0,oc2.width,oc2.height)}catch(e){}});
  oc2.toBlob(b=>{dl(b,safe(project.name)+'.png');toast('Imagen exportada')},'image/png')}

/* ---------- home wiring ---------- */
function modal(t,txt,val,ok,action){
  $('#mTitle').textContent=t;$('#mText').textContent=txt;$('#mInput').value=val;$('#mOk').textContent=ok;
  $('#modalBg').classList.add('on');modal.a=action;setTimeout(()=>$('#mInput').focus(),80);
}
const closeModal=()=>{$('#modalBg').classList.remove('on');modal.a=null};
$('#mCancel').onclick=closeModal;
$('#modalBg').onclick=e=>{if(e.target===$('#modalBg'))closeModal()};
$('#mOk').onclick=()=>{const v=$('#mInput').value,a=modal.a;closeModal();if(a)a(v)};
$('#mInput').onkeydown=e=>{if(e.key==='Enter')$('#mOk').click()};
$('#create').onclick=()=>modal('Nuevo proyecto','Asigna un nombre a tu diseño.','Sin título','Crear',n=>{if(n.trim())newProject(n.trim(),'blank')});
$$('.tpl').forEach(b=>b.onclick=()=>{const t=b.dataset.tpl;newProject('Proyecto nuevo','blank')});
(function(){const bub=$('#empty .bubble');if(!bub)return;bub.style.cursor='pointer';bub.setAttribute('role','button');bub.setAttribute('aria-label','Crear proyecto');bub.tabIndex=0;
  const go=()=>$('#create').click();bub.onclick=go;bub.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}};})();
const toggleLock=e=>{if(e){e.preventDefault();e.stopPropagation()}viewLock=!viewLock;$('#bLock').classList.toggle('on',viewLock);toast(viewLock?'Giro bloqueado · zoom y desplazar siguen activos':'Giro desbloqueado')}; $('#bLock').addEventListener('pointerdown',e=>e.stopPropagation()); $('#bLock').addEventListener('click',toggleLock);
$('#import').onclick=()=>$('#file').click();
$('#file').onchange=e=>{
  const f=e.target.files[0];if(!f)return;const r=new FileReader();
  r.onload=()=>{try{const d=JSON.parse(r.result);
    if(d.cadBackup&&Array.isArray(d.projects)){d.projects.forEach(p=>{p.id=uid();db.projects.push(p)});save();renderHome('');toast(d.projects.length+' proyectos restaurados');return}
    if(!Array.isArray(d.bodies))throw 0;
    const p={id:uid(),name:d.name||'Importado',created:Date.now(),updated:Date.now(),sketches:d.sketches||[],bodies:[],solids:Array.isArray(d.solids)?d.solids:[],features:Array.isArray(d.features)?d.features:[],fseq:d.fseq||1,seq:d.seq||d.bodies.length+1};
    db.projects.unshift(p);save();openProject(p.id);toast('Proyecto importado')}catch(err){toast('Archivo no válido')}};
  r.readAsText(f);e.target.value='';
};
$('#search').oninput=e=>renderHome(e.target.value);
$$('.nav').forEach(b0=>b0.onclick=()=>{
  const b=(b0.classList.contains('on')&&b0.dataset.nav!=='recent')?document.querySelector('.nav[data-nav=recent]'):b0;
  $$('.nav').forEach(x=>x.classList.remove('on'));b.classList.add('on');
  const n=b.dataset.nav;$('#title').textContent={recent:'Recientes',projects:'Proyectos',templates:'Plantillas',learn:'Aprender',settings:'Ajustes'}[n];
  inSet=n==='settings';inLearn=n==='learn';
  renderHome($('#search').value);
});

new ResizeObserver(resize).observe($('#editor'));
window.addEventListener('resize',resize);
window.addEventListener('keydown',e=>{if(e.key==='Shift')inferOff=true});
window.addEventListener('keyup',e=>{if(e.key==='Shift')inferOff=false});
document.addEventListener('keydown',e=>{
  if(!project)return;
  if(['INPUT','TEXTAREA'].includes(document.activeElement.tagName))return;
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();del()}
  if(e.key==='Escape'){sel=null;cardOpen=false;refresh()}
  if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();undo()}
});
window.addEventListener('error',e=>{try{toast('Error: '+(e.message||'desconocido'))}catch(_){}});
window.__cad={api:{getHover:()=>selHover&&{k:selHover.kind,sub:selHover.sub||null,n:selHover.pts?selHover.pts.length:null},offArrow:()=>offArrow,offState:()=>offPick&&offPick.sgn,camState:()=>[cam.yaw,cam.pitch,cam.dist,...cam.t],getArm:()=>armPt,getDraft:()=>draft,getSel:()=>sel,getSels:()=>sels,solveSketch,addCon,autoCons,consOptions,applyConOption,toggleHV,get cref(){return cref},setCref:v=>{cref=v},textToShapes,createFromMT,projectBody,tapExtend,deleteAt,scaleShape,applyScale,createText,earClipHoles,capTris,get mt(){return mt},calcEval,openCalc,closeCalc,showPropsPop,addDimAt,dimSpecOf,shapeDims,dimHitAt,editDim,isolateGet:()=>isolate,renderMenu,skMenuClick,get dimHits(){return dimHits},opts,sample,arcInfo,activeSk,startSketch,chooseTool,trimAt,tapFillet,applyOffset,applyMirror,applyPattern,applyXform,extrude,findLoop,mapShape,offsetShape,bodyGeo,geoTris,earClip,finishSpline,ptOnPlane,makeDraft,draftOk,checkpoint,refresh,get spl(){return spl},get splCur(){return splCur},get mtCur(){return mtCur},tapChamfer,get offMode(){return offMode},setOffMode:m=>{offMode=m},get offPick(){return offPick},offLabelRect:()=>offLabel,offHoverGet:()=>!!offHover,get filHover(){return filHover},get filPend(){return filPend}},proj:P=>{const C=getCam(cam,W,H);return scr(toCam(P,C),C)},get pick(){return pickPlane},get p(){return project},get sel(){return sel},get cam(){return cam},get sk(){return sketching}};


/* ---------- ajustes ---------- */
const SKEY='cadPersonal.settings';
const SET_DEF={snap:true,grid:true,axis:true,auto:true,dy:54,hold:1500,stl:600};
const SET=Object.assign({},SET_DEF);
try{Object.assign(SET,JSON.parse(localStorage.getItem(SKEY)||'{}'))}catch(e){}
let inSet=false,inLearn=false,delArm=0;
function saveSet(){try{localStorage.setItem(SKEY,JSON.stringify(SET))}catch(e){}}
function applySettings(){
  snapOn=!!SET.snap;showGrid=!!SET.grid;showAxis=!!SET.axis;autoOn=!!SET.auto;
  CURSOR.dy=SET.dy;saveCursor();STL_SEGS=SET.stl;
}
function applyView(){
  const st=$('#settings');if(!st)return;
  const ln=$('#learn');
  $('#grid').style.display=(inSet||inLearn)?'none':'';
  ln.style.display=inLearn?'block':'none';
  if(inLearn){$('#empty').style.display='none';$('#count').textContent=''}
  if(inSet){$('#empty').style.display='none';st.style.display='block';$('#count').textContent='';renderSettings()}
  else st.style.display='none';
}

/* ---------- FASE 1: núcleo CAD B-Rep (OpenCascade.js) ---------- */
