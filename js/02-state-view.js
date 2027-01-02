/* CAD Personal v115 · Estado, inicio, editor, cámara, cubo de vistas y picking */
let db={projects:[]},project=null,sel=null,sels=[];
let cam={yaw:PI/4,pitch:.5,dist:260,t:[0,0,0]};
let sketching=null,sub='rect',draft=null,pickPlane=false;
let showGrid=true,showAxis=true,wire=false,snapOn=true;
let hist=[],hi=-1,cardOpen=false;
let W=0,H=0,dpr=1;
const cv=$('#cv'),g=cv.getContext('2d'),cvb=$('#cvb'),gb=cvb.getContext('2d'),cube=$('#cube'),cg=cube.getContext('2d');

let viewLock=false,lockT=0;
function lockNote(){const n=Date.now();if(n-lockT>1500){lockT=n;toast('Giro bloqueado · toca el candado para girar')}}
function in3D(){return $('#editor').classList.contains('on')&&!sketching}
function toast(m,ms=1800,force=false){if(in3D()&&!force)return;const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),ms)}
function hint(m,ms=2600){return;const h=$('#hint2');h.textContent=m;h.classList.add('on');clearTimeout(h._t);h._t=setTimeout(()=>h.classList.remove('on'),ms)}
function showUndo(msg,fn,ms=5000){
  if(in3D())return;
  const b=$('#undobar');$('#undoTxt').textContent=msg;b.classList.add('on');
  $('#undoBtn').onclick=()=>{clearTimeout(b._t);b.classList.remove('on');fn()};
  clearTimeout(b._t);b._t=setTimeout(()=>b.classList.remove('on'),ms);
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){console.error(e);if(typeof toast==='function')toast('No se pudo guardar. Exporta el proyecto a JSON',5000,true)}}
function mark(){if(!project)return;project.updated=Date.now();save()}
function snapshot(){return JSON.stringify({sketches:project.sketches,bodies:project.bodies,solids:project.solids||[],folders:project.folders||[],fseq:project.fseq||1,seq:project.seq})}
function checkpoint(){
  hist=hist.slice(0,hi+1);hist.push(snapshot());if(hist.length>80)hist.shift();hi=hist.length-1;mark();
  scheduleThumb();
}
let thumbTimer=0;
function refreshThumb(){
  if(!project||M3.ts||sketching||!$('#editor').classList.contains('on'))return;
  try{project.thumb=makeThumb(project);save()}catch(e){console.warn('Miniatura:',e)}
}
function scheduleThumb(){clearTimeout(thumbTimer);thumbTimer=setTimeout(refreshThumb,1200)}
function applySnap(s){
  const d=JSON.parse(s);project.sketches=d.sketches;project.bodies=d.bodies;project.seq=d.seq;project.solids=d.solids||[];project.fseq=d.fseq||1;project.folders=d.folders||[];rebuildAll();
  sel=null;sels=[];if(sketching&&!project.sketches.find(k=>k.id===sketching))exitSketch(true);
  refresh();
}
function undo(){if(hi>0){hi--;applySnap(hist[hi]);mark()}else toast('Nada que deshacer')}
function redo(){if(hi<hist.length-1){hi++;applySnap(hist[hi]);mark()}else toast('Nada que rehacer')}

function template(t){return {sketches:[],bodies:[],solids:[],fseq:1,seq:1}}
function load(){
  try{const r=localStorage.getItem(KEY);if(r){db=JSON.parse(r);if(!Array.isArray(db.projects))db.projects=[]}}catch(e){}
  db.projects.forEach(p=>{p.bodies=[]});
}
function newProject(name,tpl){
  const p={id:uid(),name:name||'Sin título',created:Date.now(),updated:Date.now(),...template(tpl)};
  db.projects.unshift(p);save();openProject(p.id);
}

/* ---------- thumbnails ---------- */
function makeThumb(p){
  if(!p)return '';
  const c=document.createElement('canvas');c.width=360;c.height=232;
  const x=c.getContext('2d');
  const C=getCam(fitCam(p,360,232),360,232);
  try{renderScene(x,360,232,C,p,{grid:true,axis:true,wire:false,thumb:true,cam:fitCam(p,360,232)})}catch(e){console.warn('Miniatura:',e)}
  return c.toDataURL('image/png');
}

/* ---------- home ---------- */
function ago(ts){
  const s=Math.floor((Date.now()-ts)/1000);
  if(s<60)return 'Ahora';if(s<3600)return Math.floor(s/60)+' min';if(s<86400)return Math.floor(s/3600)+' h';
  return new Date(ts).toLocaleDateString('es-PE',{day:'2-digit',month:'short'});
}
function renderHome(filter){
  const q=(filter||'').toLowerCase().trim();
  const list=db.projects.filter(p=>!q||p.name.toLowerCase().includes(q)).sort((a,b)=>b.updated-a.updated);
  $('#grid').innerHTML=list.map(p=>{
    if(!p.thumb)p.thumb=makeThumb(p);
    return `<article class="card" data-id="${p.id}"><img src="${p.thumb}" alt="">
      <div class="card-info"><div><b>${esc(p.name)}</b><small>${ago(p.updated)} · ${(p.solids||[]).length} ${(p.solids||[]).length===1?'cuerpo':'cuerpos'}</small></div>
      <button class="more" data-id="${p.id}">⋯</button></div></article>`}).join('');
  $('#count').textContent=list.length+(list.length===1?' proyecto':' proyectos');
  $('#empty').style.display=list.length?'none':'block';applyView();
  $$('.card').forEach(c=>c.onclick=()=>openProject(c.dataset.id));
  $$('.more').forEach(b=>b.onclick=e=>{e.stopPropagation();projMenu(b.dataset.id)});
  save();
}
function closePmenu(){$('#pmenuBg').classList.remove('on')}
$('#pmenuCancel').onclick=closePmenu;
$('#pmenuBg').onclick=e=>{if(e.target===$('#pmenuBg'))closePmenu()};
function projMenu(id){
  const p=db.projects.find(x=>x.id===id);if(!p)return;
  $('#pmenuTitle').textContent=p.name;
  $('#pmenuSub').textContent=ago(p.updated)+' · '+p.bodies.length+' cuerpos';
  $('#pmenuOpen').onclick=()=>{closePmenu();openProject(id)};
  $('#pmenuRename').onclick=()=>{closePmenu();modal('Renombrar proyecto','Escribe el nuevo nombre para este diseño.',p.name,'Guardar',n=>{if(n.trim()){p.name=n.trim();p.updated=Date.now();save();renderHome('')}})};
  $('#pmenuDup').onclick=()=>{closePmenu();const c=JSON.parse(JSON.stringify(p));c.id=uid();c.name=p.name+' copia';c.created=c.updated=Date.now();db.projects.unshift(c);save();renderHome('');toast('Proyecto duplicado')};
  $('#pmenuDel').onclick=()=>{closePmenu();const idx=db.projects.findIndex(x=>x.id===id);if(idx<0)return;const gone=db.projects.splice(idx,1)[0];save();renderHome('');showUndo('Proyecto eliminado',()=>{db.projects.splice(Math.min(idx,db.projects.length),0,gone);save();renderHome($('#search').value)})};
  $('#pmenuBg').classList.add('on');
}

/* ---------- editor open/close ---------- */
function openProject(id){
  project=db.projects.find(p=>p.id===id);if(!project)return;
  project.solids=project.solids||[];project.fseq=project.fseq||1;M3.sel={type:'none',bodies:[],faces:[],edges:[]};M3.hover=null;M3.ts=null;M3.toolsOpen=false;
  glInit();
  if(CADK.status==='ready')rebuildAll();else initCadKernel();
  sel=null;sels=[];sketching=null;draft=null;cardOpen=false;wire=false;sub='select';
  $('#bWire').classList.remove('on');$('#bLock').classList.toggle('on',viewLock);$('#bSnap').classList.toggle('on',snapOn);$('#bGrid').classList.toggle('on',showGrid);
  $('#home').classList.remove('on');$('#editor').classList.add('on');document.body.classList.add('edit');
  $('#pname').value=project.name;
  hist=[snapshot()];hi=0;
  requestAnimationFrame(()=>{
    resize();cam=fitCam(project);
    if(window.innerWidth>820)$('#items').classList.add('on');else $('#items').classList.remove('on');
    refresh();
    hint('1 dedo: orbitar · 2 dedos: zoom/mover · doble toque en la rejilla: dibujar');
  });
}
function goHome(){
  if(project){project.thumb=makeThumb(project);mark()}
  exitSketch(true);closePop();
  $('#editor').classList.remove('on');$('#home').classList.add('on');document.body.classList.remove('edit');
  project=null;sel=null;sels=[];M3.sel={type:'none',bodies:[],faces:[],edges:[]};M3.hover=null;M3.ts=null;glPreview(null);renderHome($('#search').value);
}

/* ---------- sizing ---------- */
function resize(){
  if(!$('#editor').classList.contains('on'))return;
  const r=$('#editor').getBoundingClientRect();
  const ndpr=Math.min(window.devicePixelRatio||1,2.5),nw=Math.max(1,r.width),nh=Math.max(1,r.height);
  const cw=Math.round(nw*ndpr),ch=Math.round(nh*ndpr);
  if(nw===W&&nh===H&&ndpr===dpr&&cv.width===cw&&cv.height===ch)return;
  dpr=ndpr;W=nw;H=nh;cv.width=cw;cv.height=ch;cvb.width=cw;cvb.height=ch;glResize();
  cube.width=Math.round(92*dpr);cube.height=Math.round(92*dpr);
  drawNow();
}
let drawRaf=0;
function draw(){
  if(!project||!W)return;
  if(drawRaf)return;
  drawRaf=requestAnimationFrame(()=>{drawRaf=0;try{drawNow()}catch(e){console.error(e)}});
}
function drawNow(){
  if(!project||!W)return;
  g.setTransform(dpr,0,0,dpr,0,0);
  const C=getCam(cam,W,H);
  const sk=sketching?project.sketches.find(s=>s.id===sketching):null;
  dimHits=[];consHits=[];offArrow=null;offLabel=null;computeOffView();
  let fg=null;
  if(sketching&&(sub==='fillet'||sub==='chamfer')){const tg=filPend?filPend.tg:filHover;if(tg&&!tg.err)fg={shape:filGhost(tg,sub,sub==='fillet'?opts.filR:opts.chaD),P:tg.P}}
  const OO={grid:showGrid,axis:showAxis,wire,sel,sels,activeSk:sketching,draft,gridPlane:sk?sk.plane:'XY',cam,pick:pickPlane,spl,splCur:(isSplT()&&spl.length)?splCur:null,splT:sub,filGhost:fg,mt,mtCur:(MT_NEED[sub]&&mt.length)?mtCur:null,off:offView,arm:armPt,tanNote,consAll:sub==='cons'||isK(sub),snap:snapMark,isolate:isolate&&!!sketching,dimsOn:true,handles:!(DRAW_TOOLS.includes(sub)||TAP_TOOLS.includes(sub))};
  if(GLV.on){gb.setTransform(dpr,0,0,dpr,0,0);renderScene(gb,W,H,C,project,Object.assign({},OO,{layer:'back'}));OO.layer='front'}
  else{gb.setTransform(1,0,0,1,0,0);gb.clearRect(0,0,cvb.width,cvb.height)}
  renderScene(g,W,H,C,project,OO);
  glRender(C);
  if(sk){
    const ss0=selShape();
    if(ss0&&(ss0.type==='line'||ss0.type==='arc')){
      let h=0;sk.shapes.forEach(q=>{for(const k in q){const v=q[k];if(typeof v==='number')h=(h*31+Math.round(v*100))%1000003}});
      const key=sk.id+'|'+ss0.id+'|'+(sel.tap?sel.tap.map(v=>v.toFixed(1)).join(','):'')+'|'+sk.shapes.length+'|'+h;
      if(!draw._lk||draw._lk.key!==key)draw._lk={key,lp:findLoop(sk,ss0,sel.tap)};
      const lp=draw._lk.lp;
      if(lp){
        const PLc=PLANES[sk.plane];g.save();g.beginPath();let ok=true;
        lp.pts.forEach((p,i)=>{const pc=toCam(planePt(PLc,p[0],p[1]),C);if(pc[2]<NEAR){ok=false;return}const q=scr(pc,C);if(i===0)g.moveTo(q[0],q[1]);else g.lineTo(q[0],q[1])});
        g.closePath();if(ok){g.fillStyle='rgba(60,200,255,.16)';g.fill()}g.restore();
        lp.members.forEach(m=>strokeEnt(g,C,sk,m,'#3cc8ff',3));
      }
    }
  }
  if(T.mode!=='orbit'&&T.mode!=='pan')drawHover(g,C,sk);
  if(sk&&sub==='k_sym'){
    if(symAxis){
      const L=Math.hypot(symAxis.x2-symAxis.x1,symAxis.y2-symAxis.y1)||1,ux=(symAxis.x2-symAxis.x1)/L,uy=(symAxis.y2-symAxis.y1)/L,E=600;
      strokeEnt(g,C,sk,{type:'line',x1:symAxis.x1-ux*E,y1:symAxis.y1-uy*E,x2:symAxis.x2+ux*E,y2:symAxis.y2+uy*E},'rgba(255,90,200,.85)',1.6,[10,5,2,5]);
    }
    if(symHover)strokeEnt(g,C,sk,symHover.e,symHover.kind==='axis'?'#ff5ac8':'#ffd54a',5);
  }
  if(sk&&sub==='offset'&&offHover){strokeEnt(g,C,sk,offHover.closed?offHover.shape:offHover.pk.ent,'#ffd24a',3.2)}
  if(missMark&&sk){const k=(Date.now()-missMark.t)/600,pc=toCam(planePt(PLANES[sk.plane],missMark.p[0],missMark.p[1]),C);if(pc[2]>NEAR){const q=scr(pc,C);g.save();g.strokeStyle=missMark.ok?`rgba(110,170,255,${1-k})`:`rgba(255,110,110,${1-k})`;g.lineWidth=2;g.beginPath();g.arc(q[0],q[1],8+k*16,0,TAU);g.stroke();g.restore()}}
  if(sk&&splCur&&isSplT()&&spl.length>=3&&Math.hypot(splCur[0]-spl[0][0],splCur[1]-spl[0][1])<12*mmpp()){
    const pc=toCam(planePt(PLANES[sk.plane],spl[0][0],spl[0][1]),C);
    if(pc[2]>NEAR){const q=scr(pc,C);g.save();g.beginPath();g.arc(q[0],q[1],10,0,TAU);g.strokeStyle='#59c987';g.lineWidth=2;g.stroke();g.restore()}
  }
  drawInferMarker(g,C,{sk});
  drawCursor(g,C,{sk,draft,tanNote});
  drawCube(C);
}

/* ---------- view cube ---------- */
let cubeHits=[],cubePts=[],cubeFlash=null;
const CUBE=[
  {name:'Superior',n:[0,0,1],o:[-1,1,1],r:[1,0,0],d:[0,-1,0],yaw:-PI/2,pitch:1.5},
  {name:'Inferior',n:[0,0,-1],o:[-1,-1,-1],r:[1,0,0],d:[0,1,0],yaw:-PI/2,pitch:-1.5},
  {name:'Frontal',n:[0,-1,0],o:[-1,-1,1],r:[1,0,0],d:[0,0,-1],yaw:-PI/2,pitch:0},
  {name:'Posterior',n:[0,1,0],o:[1,1,1],r:[-1,0,0],d:[0,0,-1],yaw:PI/2,pitch:0},
  {name:'Derecha',n:[1,0,0],o:[1,-1,1],r:[0,1,0],d:[0,0,-1],yaw:0,pitch:0},
  {name:'Izquierda',n:[-1,0,0],o:[-1,1,1],r:[0,-1,0],d:[0,0,-1],yaw:PI,pitch:0}
];
function drawCube(C){
  const k=17,cx=46,cy=48,P=p=>[cx+V.dot(p,C.r)*k,cy-V.dot(p,C.u)*k];
  cg.setTransform(dpr,0,0,dpr,0,0);cg.clearRect(0,0,92,92);
  cubeHits=[];
  const O=[-1,-1,-1];
  const ax=[['#e5646a',[1,0,0],'x'],['#59c987',[0,1,0],'y'],['#7c9bff',[0,0,1],'z']];
  cg.lineCap='round';
  ax.forEach(([col,d])=>{
    const a=P(O),e=P(V.add(O,V.mul(d,2.9)));
    cg.strokeStyle=col;cg.lineWidth=1.5;cg.beginPath();cg.moveTo(a[0],a[1]);cg.lineTo(e[0],e[1]);cg.stroke();
  });
  cg.lineJoin='round';
  CUBE.forEach(f=>{
    if(V.dot(f.n,C.f)>=0)return;
    const v0=f.o,v1=V.add(f.o,V.mul(f.r,2)),v2=V.add(v1,V.mul(f.d,2)),v3=V.add(f.o,V.mul(f.d,2));
    const pts=[v0,v1,v2,v3].map(P);
    const br=.5+.5*Math.max(0,V.dot(f.n,LIGHT));
    cg.beginPath();pts.forEach((p,i)=>i?cg.lineTo(p[0],p[1]):cg.moveTo(p[0],p[1]));cg.closePath();
    cg.fillStyle=`rgb(${(58+44*br)|0},${(62+46*br)|0},${(76+50*br)|0})`;cg.fill();
    cg.strokeStyle='rgba(190,198,220,.75)';cg.lineWidth=1;cg.stroke();
    const e1=[pts[1][0]-pts[0][0],pts[1][1]-pts[0][1]],e2=[pts[3][0]-pts[0][0],pts[3][1]-pts[0][1]];
    cg.save();
    cg.setTransform(dpr*e1[0]/100,dpr*e1[1]/100,dpr*e2[0]/100,dpr*e2[1]/100,dpr*pts[0][0],dpr*pts[0][1]);
    cg.fillStyle='#eef1fa';cg.font='600 17px -apple-system,Roboto,sans-serif';cg.textAlign='center';cg.textBaseline='middle';
    cg.fillText(f.name,50,52);
    cg.restore();
    cubeHits.push({f,pts});
  });
  cubePts=[];
  const cand=[];
  for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1])cand.push({v:[sx,sy,sz],r:8,corner:true});
  for(const a of[-1,1])for(const b of[-1,1]){cand.push({v:[a,b,0],r:6.5});cand.push({v:[a,0,b],r:6.5});cand.push({v:[0,a,b],r:6.5})}
  cand.forEach(c=>{
    if(V.dot(c.v,C.f)>=-0.01)return;
    const p=P(c.v),l=V.len(c.v);
    cubePts.push({p,r:c.r,yaw:Math.atan2(c.v[1],c.v[0]),pitch:Math.asin(c.v[2]/l)});
    cg.beginPath();cg.arc(p[0],p[1],c.corner?2.6:1.9,0,PI*2);cg.fillStyle=c.corner?'rgba(220,228,255,.85)':'rgba(220,228,255,.55)';cg.fill();
  });
  if(cubeFlash){cg.beginPath();cg.arc(cubeFlash[0],cubeFlash[1],7,0,PI*2);cg.fillStyle='rgba(76,125,255,.65)';cg.fill()}
  ax.forEach(([col,d,l])=>{
    const e=P(V.add(O,V.mul(d,3.55)));
    cg.fillStyle=col;cg.font='700 10px -apple-system,Roboto,sans-serif';cg.textAlign='center';cg.textBaseline='middle';
    cg.fillText(l,e[0],e[1]);
  });
}
let lastCube=0;
function cubeTap(x,y){
  if(viewLock){lockNote();return true}
  const now=Date.now(),dbl=now-lastCube<420;lastCube=now;
  if(dbl){tween(fitCam(project));toast('Vista predeterminada');lastCube=0;return true}
  let best=null,bd=1e9;
  cubePts.forEach(c=>{const d=Math.hypot(x-c.p[0],y-c.p[1]);if(d<=c.r&&d<bd){bd=d;best=c}});
  if(best){
    cubeFlash=best.p;draw();setTimeout(()=>{cubeFlash=null;draw()},260);
    tween({yaw:best.yaw,pitch:clamp(best.pitch,-1.5,1.5)});return true;
  }
  for(const h of cubeHits){if(pip(x,y,h.pts)){tween({yaw:h.f.yaw,pitch:h.f.pitch});return true}}
  return false;
}
cube.addEventListener('touchstart',e=>{e.preventDefault();const t=e.changedTouches[0],r=cube.getBoundingClientRect();cubeTap(t.clientX-r.left,t.clientY-r.top)},{passive:false});
cube.addEventListener('click',e=>{const r=cube.getBoundingClientRect();cubeTap(e.clientX-r.left,e.clientY-r.top)});

let twRaf=0;
function tween(to,ms=380){
  cancelAnimationFrame(twRaf);
  const f={yaw:cam.yaw,pitch:cam.pitch,dist:cam.dist,t:[...cam.t]};
  let dy=(to.yaw??f.yaw)-f.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));
  const tp=to.pitch??f.pitch,td=to.dist??f.dist,tt=to.t??f.t;
  const t0=performance.now();
  const step=now=>{
    const k=clamp((now-t0)/ms,0,1),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
    cam.yaw=f.yaw+dy*e;cam.pitch=f.pitch+(tp-f.pitch)*e;cam.dist=f.dist+(td-f.dist)*e;
    cam.t=[f.t[0]+(tt[0]-f.t[0])*e,f.t[1]+(tt[1]-f.t[1])*e,f.t[2]+(tt[2]-f.t[2])*e];
    draw();if(k<1)twRaf=requestAnimationFrame(step);
  };
  twRaf=requestAnimationFrame(step);
}

/* ---------- picking ---------- */
function snapV(v){return snapOn?Math.round(v):Math.round(v*10)/10}
const norm2=a=>{const l=Math.hypot(a[0],a[1])||1;return [a[0]/l,a[1]/l]};
function pickBody(x,y,C){
  let best=null,bd=1e9;
  project.bodies.forEach(b=>{
    if(b.visible===false)return;
    const geo=bodyGeo(b,48);
    for(const f of geo.faces){
      if(V.dot(f.n,V.sub(C.eye,f.fc))<=0)continue;
      const c3=(f.kind==='cap'&&f.lens.length>1?f.pts.slice(0,f.lens[0]):f.pts).map(p=>toCam(p,C));
      if(c3.some(p=>p[2]<NEAR))continue;
      const poly=c3.map(p=>scr(p,C));
      if(pip(x,y,poly)){const d=V.len(V.sub(f.fc,C.eye));if(d<bd){bd=d;best=b}}
    }
  });
  return best;
}
const DRAW_TOOLS=['line','arc','arct','circle','rect','rectc','ellipse','ellipsea','polygon','polygonc','slot','slotc'];
const MT_NEED={arc3:3,circle3:3,rect3:3};
const TAP_TOOLS=['offset','k_par','k_perp','k_tan','k_coin','k_mid','k_conc','k_hv','k_eq','k_sym','k_disc','k_lock','spline','bspline','fillet','chamfer','dim','cons','arc3','circle3','rect3','text' ,'extend'];
const CONT_TOOLS=['trim','delete'];
const opts={polyN:6,slotW:10,filR:5,chaD:5,offD:5,patN:4,patDx:20,patDy:0,patN2:1,patDx2:0,patDy2:20,patCx:0,patCy:0,xDx:0,xDy:0,xRot:0,all:false,copy:false,scX:1.5,scY:1.5,scUni:true,textH:20,textBold:false,textAlign:'l',arcCW:false,dy:58};
let snapMark=null,spl=[],mt=[],snapLabel=null,snapKind=null,snapEnt=null,lastRel=null,snapGuides=null,inferOff=false,splCur=null,mtCur=null,filHover=null,filPend=null;
function isSplT(){return sub==='spline'||sub==='bspline'}
function liveUpdate(x,y){
  const sk=activeSk();splCur=null;mtCur=null;filHover=null;offHover=null;
  if(!sk)return;
  if(sub==='offset'){const q=ptOnPlane(x,y);if(q)offHover=offTarget(q[0],q[1]);return}
  if(sub==='fillet'||sub==='chamfer'){const q=ptOnPlane(x,y);if(q)filHover=filTarget(q[0],q[1]);return}
  const needS=isSplT()&&spl.length,needM=MT_NEED[sub]&&mt.length;
  if(!needS&&!needM)return;
  const pp=ptOnPlane(x,y);if(!pp)return;
  const [a,b]=snapPt(pp[0],pp[1],sk);
  if(needS)splCur=[a,b];else mtCur=[a,b];
}
function mtGhost(t,m,c){
  const P=m.concat([c]);if(P.length<2)return null;
  const ln={type:'line',x1:P[0][0],y1:P[0][1],x2:P[P.length-1][0],y2:P[P.length-1][1]};
  if(P.length<3)return ln;
  if(t==='arc3'){const s={type:'arc',x1:P[0][0],y1:P[0][1],x2:P[1][0],y2:P[1][1],xm:P[2][0],ym:P[2][1]};return arcInfo(s)?s:ln}
  if(t==='circle3'){const i=arcInfo({x1:P[0][0],y1:P[0][1],xm:P[1][0],ym:P[1][1],x2:P[2][0],y2:P[2][1]});return i?{type:'circle',cx:i.cx,cy:i.cy,r:i.r}:ln}
  if(t==='rect3'){
    const dx=P[1][0]-P[0][0],dy=P[1][1]-P[0][1],L=Math.hypot(dx,dy);if(L<1e-6)return ln;
    const n=[-dy/L,dx/L],w=(P[2][0]-P[0][0])*n[0]+(P[2][1]-P[0][1])*n[1];
    return {type:'poly',pts:[P[0],P[1],[P[1][0]+n[0]*w,P[1][1]+n[1]*w],[P[0][0]+n[0]*w,P[0][1]+n[1]*w]]};
  }
  return ln;
}
function activeSk(){return sketching?project.sketches.find(s=>s.id===sketching):null}
function mmpp(){return cam.dist/(Math.max(W,H)*1.1)}
function shapeBBox(sh){
  const L=(x1,y1,x2,y2)=>({x0:Math.min(x1,x2),x1:Math.max(x1,x2),y0:Math.min(y1,y2),y1:Math.max(y1,y2)});
  switch(sh.type){
  case 'line':return L(sh.x1,sh.y1,sh.x2,sh.y2);
  case 'circle':return {x0:sh.cx-sh.r,x1:sh.cx+sh.r,y0:sh.cy-sh.r,y1:sh.cy+sh.r};
  case 'ellipse':return {x0:sh.cx-sh.rx,x1:sh.cx+sh.rx,y0:sh.cy-sh.ry,y1:sh.cy+sh.ry};
  case 'arc':return L(Math.min(sh.x1,sh.x2,sh.xm),Math.min(sh.y1,sh.y2,sh.ym),Math.max(sh.x1,sh.x2,sh.xm),Math.max(sh.y1,sh.y2,sh.ym));
  case 'rect':return L(sh.x,sh.y,sh.x+sh.w,sh.y+sh.h);
  case 'slot':return L(sh.x1,sh.y1,sh.x2,sh.y2);
  default:{const ps=typedPoints(sh).map(t=>t.p);if(!ps.length)return null;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;ps.forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])});return {x0,x1,y0,y1}}
  }
}
function nearBox(sh,a,b,r){const q=shapeBBox(sh);return q&&a>=q.x0-r&&a<=q.x1+r&&b>=q.y0-r&&b<=q.y1+r}
function selShape(){const sk=activeSk();return sk&&sel&&sel.k==='shape'&&sel.sk===sk.id?sk.shapes.find(s=>s.id===sel.id):null}
function distSeg(a,b,p,q){const dx=q[0]-p[0],dy=q[1]-p[1],l2=dx*dx+dy*dy,t=l2?clamp(((a-p[0])*dx+(b-p[1])*dy)/l2,0,1):0;return Math.hypot(a-(p[0]+t*dx),b-(p[1]+t*dy))}
function distPoly(pts,closed,a,b){let m=1e9;const n=pts.length;for(let i=0;i<(closed?n:n-1);i++)m=Math.min(m,distSeg(a,b,pts[i],pts[(i+1)%n]));return m}
function pickShape(x,y,C,only){
  const R=rayAt(x,y,C);
  const list=only?project.sketches.filter(s=>s.id===only):project.sketches.filter(s=>s.visible!==false);
  const tol=18*cam.dist/C.focal;
  let best=null,bd=1e9,inside=null,ia=1e18;
  list.forEach(sk=>{
    const pp=rayPlane(R,PLANES[sk.plane]);if(!pp)return;
    sk.shapes.forEach(sh=>{
      if(sh.hidden)return;
      const sm=sample(sh,64),d=distPoly(sm.pts,sm.closed,pp[0],pp[1]);
      if(d<tol&&d<bd){bd=d;best={k:'shape',sk:sk.id,id:sh.id,tap:[pp[0],pp[1]]}}
      if(sm.closed&&!sh.constr&&pip(pp[0],pp[1],sm.pts)){const ar=Math.abs(polyArea(sm.pts));if(ar<ia){ia=ar;inside={k:'shape',sk:sk.id,id:sh.id,tap:[pp[0],pp[1]]}}}
    });
    if(!best&&!inside){
      const ls=sk.shapes.filter(x=>!x.hidden&&!x.constr&&(x.type==='line'||x.type==='arc')).slice(0,60);
      let bl=null;
      ls.forEach(l=>{const lp=findLoop(sk,l,[pp[0],pp[1]]);if(lp&&pip(pp[0],pp[1],lp.pts)){const ar=Math.abs(polyArea(lp.pts));if(!bl||ar<bl.ar)bl={ar,id:l.id,sk:sk.id,pp}}});
      if(bl)inside={k:'shape',sk:bl.sk,id:bl.id,tap:[bl.pp[0],bl.pp[1]]};
    }
  });
  return best||inside;
}
function selObj(){
  if(!sel||!project)return null;
  if(sel.k==='body')return project.bodies.find(b=>b.id===sel.id)||null;
  const sk=project.sketches.find(s=>s.id===sel.sk);return sk?sk.shapes.find(s=>s.id===sel.id)||null:null;
}
function toggleSel(item){
  M3.sel={type:'none',bodies:[],faces:[],edges:[]};
  if(!item){sels=[];sel=null;cardOpen=false;refresh();return}
  let idx=-1;
  for(let i=0;i<sels.length;i++){
    const sItem=sels[i];
    if(sItem.k===item.k){
      if(sItem.k==='body'&&sItem.id===item.id){idx=i;break}
      if(sItem.k==='shape'&&sItem.sk===item.sk){
        if(sItem.id===item.id){idx=i;break}
        const sk=project.sketches.find(s=>s.id===item.sk);
        if(sk){
          const shA=sk.shapes.find(s=>s.id===sItem.id),shB=sk.shapes.find(s=>s.id===item.id);
          if(shA&&shB&&(shA.type==='line'||shA.type==='arc')&&(shB.type==='line'||shB.type==='arc')){
            const lp=findLoop(sk,shA,sItem.tap);
            if(lp&&lp.members.some(m=>m.id===item.id)){idx=i;break}
          }
        }
      }
    }
  }
  if(idx>=0){
    sels.splice(idx,1);
    sel=sels.length?sels[sels.length-1]:null;
  }else{
    sels.push(item);
    sel=item;
  }
  cardOpen=!!sel&&sel.k==='shape'&&sels.length===1;
  refresh();
}
function onTap(x,y){
  const C=getCam(cam,W,H);
  closePop();
  if(!sketching&&M3.ts){tsTap(x,y,C);return}
  if(pickPlane){const pl=hitPickSquare(x,y,C,cam);pickPlane=false;if(pl){startSketch(pl);return}refresh();return}
  if(!sketching&&bodiesList().length&&m3Tap(x,y,C))return;
  let hit=null;
  if(sketching){
    hit=pickShape(x,y,C,sketching);
    if(!hit){const bd=pickBody(x,y,C);if(bd)hit={k:'body',id:bd.id}}
    if(!hit)hit=pickShape(x,y,C);
  }else{
    const b=pickBody(x,y,C);
    if(b)hit={k:'body',id:b.id};else hit=pickShape(x,y,C);
  }
  toggleSel(hit);
}
/* ---------- geometría de boceto: puntos, handles, transformaciones ---------- */

document.addEventListener('visibilitychange',()=>{if(document.hidden)refreshThumb()});
window.addEventListener('pagehide',refreshThumb);
