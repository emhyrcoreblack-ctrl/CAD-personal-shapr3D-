/* CAD Personal v115 · Kernel OpenCascade, modelador 3D, malla, WebGL y cuerpos */
class CadKernel{
  constructor(oc){this.oc=oc}
  _ctor(names,args){
    const cand=[];names.forEach(n=>{cand.push(n);for(let i=1;i<=6;i++)cand.push(n+'_'+i)});
    let last=null;
    for(const n of cand){const C=this.oc[n];if(typeof C==='function'){try{return new C(...args)}catch(e){last=e}}}
    throw new Error('Constructor OCCT no disponible: '+names.join(' / ')+(last?' · '+last.message:''));
  }
  box(w,d,h){return this._ctor(['BRepPrimAPI_MakeBox_2','BRepPrimAPI_MakeBox'], [w,d,h]).Shape()}
  cylinder(r,h){return this._ctor(['BRepPrimAPI_MakeCylinder_2','BRepPrimAPI_MakeCylinder'], [r,h]).Shape()}
  isValid(shape){
    const C=this.oc.BRepCheck_Analyzer;
    if(typeof C!=='function')throw new Error('BRepCheck_Analyzer no está disponible');
    let last=null;
    for(const args of [[shape,1,0],[shape,true,false],[shape,1],[shape,true],[shape]]){
      let a=null;try{a=new C(...args)}catch(e){last=e;continue}
      const ms=['IsValid','IsValid_1','IsValid_2','IsValid_3'];
      for(const mn of ms){const f=a[mn];if(typeof f!=='function')continue;
        for(const ma of [[],[shape]]){try{const r=f.apply(a,ma);if(r===true||r===1)return true;if(r===false||r===0)return false}catch(e){last=e}}
      }
    }
    throw new Error('BRepCheck_Analyzer no pudo evaluar el sólido'+(last?' · '+last.message:''));
  }
  volume(shape){
    const p=this._ctor(['GProp_GProps'], []);
    const f=this.oc.BRepGProp;
    if(f&&typeof f.VolumeProperties_1==='function')f.VolumeProperties_1(shape,p,false,false,false);
    else if(f&&typeof f.VolumeProperties==='function')f.VolumeProperties(shape,p);
    else throw new Error('BRepGProp no disponible');
    return p.Mass();
  }
  bbox(shape){
    const b=this._ctor(['Bnd_Box'], []);
    const lib=this.oc.BRepBndLib;
    if(lib&&typeof lib.Add==='function')lib.Add(shape,b,false);
    else if(lib&&typeof lib.AddOptimal==='function')lib.AddOptimal(shape,b,false);
    else throw new Error('BRepBndLib.Add no está disponible');
    let mn=null,mx=null,last=null;
    for(const pair of [['CornerMin','CornerMax'],['CornerMin_1','CornerMax_1']]){
      try{
        const a=b[pair[0]],c=b[pair[1]];
        if(typeof a==='function'&&typeof c==='function'){mn=a.call(b);mx=c.call(b);if(mn&&mx)break}
      }catch(e){last=e}
    }
    if(!mn||!mx)throw new Error('No se pudo leer la caja envolvente'+(last?' · '+last.message:''));
    return {x:mx.X()-mn.X(),y:mx.Y()-mn.Y(),z:mx.Z()-mn.Z()};
  }
  smokeTest(){
    const shape=this.box(10,20,30);
    const valid=this.isValid(shape);
    const volume=this.volume(shape);
    if(Math.abs(volume-6000)>1e-6)throw new Error('Volumen B-Rep incorrecto: '+volume);
    if(!valid)throw new Error('El sólido B-Rep no es válido');
    return {valid,volume,shape};
  }
}
const CADK={status:'idle',message:'No inicializado',kernel:null,oc:null,result:null,
  version:'2.0.0-beta.b5ff984',
  base:'https://cdn.jsdelivr.net/npm/opencascade.js@2.0.0-beta.b5ff984/dist/',
  jsUrl:'https://cdn.jsdelivr.net/npm/opencascade.js@2.0.0-beta.b5ff984/dist/opencascade.full.js',
  wasmUrl:'https://cdn.jsdelivr.net/npm/opencascade.js@2.0.0-beta.b5ff984/dist/opencascade.full.wasm'};
function loadKernelScript(src){
  return new Promise((resolve,reject)=>{
    if(typeof window.initOpenCascade==='function'||typeof window.opencascade==='function')return resolve();
    const old=document.querySelector('script[data-cad-kernel]');if(old)old.remove();
    const sc=document.createElement('script');sc.src=src;sc.async=true;sc.dataset.cadKernel='1';
    sc.onload=()=>resolve();sc.onerror=()=>reject(new Error('No se pudo descargar OpenCascade.js desde el CDN'));
    document.head.appendChild(sc);
  });
}
let kernelPromise=null;
/* Usa la copia local de vendor/ si el servidor la tiene; si no, queda el CDN.
   Se comprueba una sola vez por sesión (antes eran tres peticiones HEAD). */
let vendorProbe=null;
function vendorBase(){
  if(!vendorProbe)vendorProbe=(async()=>{
    if(!location.protocol.startsWith('http'))return null;
    try{const b=new URL('vendor/',location.href).href;return (await fetch(b+'opencascade.full.js',{method:'HEAD'})).ok?b:null}catch(e){return null}
  })();
  return vendorProbe;
}
async function localLib(file){const b=await vendorBase();return b?b+file:null}
const CDN_URLS={js:CADK.jsUrl,wasm:CADK.wasmUrl,base:CADK.base,local:false};
let kernelUrlsP=null;
function kernelUrls(){
  if(!kernelUrlsP)kernelUrlsP=(async()=>{
    const b=await vendorBase();
    return b?{js:b+'opencascade.full.js',wasm:b+'opencascade.full.wasm',base:b,local:true}:CDN_URLS;
  })();
  return kernelUrlsP;
}
/* El .wasm (50 MB) se pide al mismo tiempo que el JS y se compila mientras baja. */
let wasmFetch=null;
function warmKernel(){
  if(wasmFetch||CADK.status==='ready')return;
  wasmFetch=kernelUrls().then(u=>fetch(u.wasm,{credentials:'same-origin'}));
  wasmFetch.catch(()=>{wasmFetch=null});
}
async function loadKernelInit(){
  try{
    const mod=await import(CADK.jsUrl);
    const init=mod.default||mod.initOpenCascade;
    if(typeof init==='function')return init;
  }catch(e){ /* La build puede ser UMD: se intenta el cargador clásico */ }
  await loadKernelScript(CADK.jsUrl);
  const init=window.initOpenCascade||window.opencascade;
  if(typeof init!=='function')throw new Error('OpenCascade.js se descargó pero no expone initOpenCascade');
  return init;
}
async function bootKernel(u){
  CADK.jsUrl=u.js;CADK.wasmUrl=u.wasm;CADK.base=u.base;
  warmKernel();
  let failWasm;const wasmFail=new Promise((_,rej)=>{failWasm=rej});
  const init=await loadKernelInit();
  if(typeof init!=='function')throw new Error('La build descargada no expone una función de inicialización');
  CADK.message='Descargando WebAssembly (puede tardar)…';renderSettings();
  const oc=await Promise.race([init({
    locateFile:p=>/\.wasm$/i.test(p)?CADK.wasmUrl:CADK.base+p,
    instantiateWasm:(imports,receive)=>{
      const p=wasmFetch||fetch(CADK.wasmUrl,{credentials:'same-origin'});wasmFetch=null;
      (async()=>{
        let out;
        try{out=await WebAssembly.instantiateStreaming(await p,imports)}
        catch(e){const buf=await (await fetch(CADK.wasmUrl,{credentials:'same-origin'})).arrayBuffer();out=await WebAssembly.instantiate(buf,imports)}
        receive(out.instance,out.module);
      })().catch(failWasm);
      return {};
    }
  }),wasmFail]);
  return oc;
}
function initCadKernel(){
  if(kernelPromise)return kernelPromise;
  kernelPromise=(async()=>{
    try{
      CADK.status='loading';CADK.message='Descargando OpenCascade.js…';renderSettings();
      const u=await kernelUrls();let oc;
      try{oc=await bootKernel(u)}
      catch(e){
        if(!u.local)throw e;
        console.warn('Copia local de OpenCascade falló, se usa el CDN:',e);
        kernelUrlsP=Promise.resolve(CDN_URLS);wasmFetch=null;
        oc=await bootKernel(CDN_URLS);
      }
      const kernel=new CadKernel(oc);
      const r=kernel.smokeTest();
      CADK.oc=oc;CADK.kernel=kernel;CADK.result=r;CADK.status='ready';
      CADK.message=`OpenCascade listo · caja 10×20×30 mm · volumen ${r.volume.toFixed(2)} mm³ · sólido válido`;
    }catch(e){
      CADK.status='error';CADK.message=(e&&e.message)?e.message:String(e);kernelPromise=null;
    }
    try{renderSettings()}catch(e){}
    if(CADK.status==='ready'){try{rebuildAll()}catch(e){console.error(e)}}
  })();
  return kernelPromise;
}

/* ============ MODELADOR 3D: cuerpos B-Rep reales ============ */
const SB={};            /* cuerpos en memoria: id -> {shape,mesh,volume,area,valid,src} */
const M3={toolsOpen:false,sel:{type:'none',bodies:[],faces:[],edges:[]},hover:null,ts:null,drag:null,lastTap:0,report:null,how:'',warned:false};
const SOL_N=48;
const nn=a=>a.filter(x=>x!==null&&x!==undefined);
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function ocNames(n){const a=[n];for(let i=1;i<=SOL_N;i++)a.push(n+'_'+i);return a}
function ocNew(name,args){
  const oc=CADK.oc;if(!oc)throw new Error('El motor 3D no está inicializado');
  let last='';
  for(const n of ocNames(name)){const C=oc[n];if(typeof C!=='function')continue;
    try{return new C(...args)}catch(e){last=n+': '+((e&&e.message)||e)}}
  throw new Error(name+'('+args.length+' arg.) no disponible'+(last?' · '+last:''));
}
function ocCall(obj,name,args){
  let last='';
  for(const n of ocNames(name)){const f=obj[n];if(typeof f!=='function')continue;
    try{return f.apply(obj,args)}catch(e){last=n+': '+((e&&e.message)||e)}}
  throw new Error(name+'('+args.length+' arg.) no disponible'+(last?' · '+last:''));
}
function ocStatic(cls,name,args){const o=CADK.oc[cls];if(!o)throw new Error(cls+' no disponible');return ocCall(o,name,args)}
function ocV(fn,vars){let err=null;for(const a of vars){try{return fn(a)}catch(e){err=e}}throw err||new Error('Sin variantes')}
const ocNewV=(name,vars)=>ocV(a=>ocNew(name,a),vars);
const ocCallV=(obj,name,vars)=>ocV(a=>ocCall(obj,name,a),vars);
const ocStaticV=(cls,name,vars)=>ocV(a=>ocStatic(cls,name,a),vars);
function ocPR(){try{return ocNew('Message_ProgressRange',[])}catch(e){return null}}
const ocPnt=p=>ocNew('gp_Pnt',[p[0],p[1],p[2]]);
const ocVec=v=>ocNew('gp_Vec',[v[0],v[1],v[2]]);
const ocDir=v=>ocNew('gp_Dir',[v[0],v[1],v[2]]);
function ocPolyWire(p3){
  const mk=ocNew('BRepBuilderAPI_MakePolygon',[]);
  p3.forEach(p=>ocCall(mk,'Add',[ocPnt(p)]));
  ocCall(mk,'Close',[]);
  if(typeof mk.IsDone==='function'&&!mk.IsDone())throw new Error('No se pudo crear el contorno poligonal');
  return ocCall(mk,'Wire',[]);
}
function ocCircleWire(c3,n3,r){
  const ax=ocNew('gp_Ax2',[ocPnt(c3),ocDir(n3)]);
  const circ=ocNew('gp_Circ',[ax,r]);
  const e=ocNew('BRepBuilderAPI_MakeEdge',[circ]);
  const w=ocNew('BRepBuilderAPI_MakeWire',[ocCall(e,'Edge',[])]);
  return ocCall(w,'Wire',[]);
}
function cleanRing(pts){
  const o=[];pts.forEach(p=>{const q=o[o.length-1];if(!q||Math.hypot(q[0]-p[0],q[1]-p[1])>1e-6)o.push([p[0],p[1]])});
  while(o.length>1&&Math.hypot(o[0][0]-o[o.length-1][0],o[0][1]-o[o.length-1][1])<=1e-6)o.pop();
  return o;
}
const C45=Math.SQRT1_2;
function roundedRectSegs(sh){
  const x0=Math.min(sh.x,sh.x+sh.w),x1=Math.max(sh.x,sh.x+sh.w),y0=Math.min(sh.y,sh.y+sh.h),y1=Math.max(sh.y,sh.y+sh.h);
  const r=Math.min(sh.rad||0,Math.abs(sh.w)/2,Math.abs(sh.h)/2),c=r*C45,S=[];
  const ln=(a,b)=>{if(Math.hypot(b[0]-a[0],b[1]-a[1])>1e-6)S.push({t:'line',a,b})};
  const ar=(a,m,b)=>S.push({t:'arc',a,m,b});
  ln([x0+r,y0],[x1-r,y0]);ar([x1-r,y0],[x1-r+c,y0+r-c],[x1,y0+r]);
  ln([x1,y0+r],[x1,y1-r]);ar([x1,y1-r],[x1-r+c,y1-r+c],[x1-r,y1]);
  ln([x1-r,y1],[x0+r,y1]);ar([x0+r,y1],[x0+r-c,y1-r+c],[x0,y1-r]);
  ln([x0,y1-r],[x0,y0+r]);ar([x0,y0+r],[x0+r-c,y0+r-c],[x0+r,y0]);
  return S;
}
function slotSegs(sh){
  const th=Math.atan2(sh.y2-sh.y1,sh.x2-sh.x1),r=sh.w/2,ux=Math.cos(th),uy=Math.sin(th),nx=-uy,ny=ux;
  const p1=[sh.x1,sh.y1],p2=[sh.x2,sh.y2],A=(p,s,t)=>[p[0]+nx*r*s+ux*r*t,p[1]+ny*r*s+uy*r*t];
  const S=[];
  if(Math.hypot(p2[0]-p1[0],p2[1]-p1[1])>1e-6)S.push({t:'line',a:A(p1,-1,0),b:A(p2,-1,0)});
  S.push({t:'arc',a:A(p2,-1,0),m:A(p2,0,1),b:A(p2,1,0)});
  if(Math.hypot(p2[0]-p1[0],p2[1]-p1[1])>1e-6)S.push({t:'line',a:A(p2,1,0),b:A(p1,1,0)});
  S.push({t:'arc',a:A(p1,1,0),m:A(p1,0,-1),b:A(p1,-1,0)});
  return S;
}
function snapSegs(S){
  const n=S.length;
  for(let i=0;i<n;i++){S[i].b=S[(i+1)%n].a.slice();S[i].a=S[i].a.slice()}
  return S;
}
function reverseSegs(S){
  const o=S.slice().reverse().map(s=>s.t==='arc'?{t:'arc',a:s.b,m:s.m,b:s.a}:{t:'line',a:s.b,b:s.a});
  return snapSegs(o);
}
function circ3(a,b,c){
  const d=2*(a[0]*(b[1]-c[1])+b[0]*(c[1]-a[1])+c[0]*(a[1]-b[1]));
  if(Math.abs(d)<1e-9)return null;
  const a2=a[0]*a[0]+a[1]*a[1],b2=b[0]*b[0]+b[1]*b[1],c2=c[0]*c[0]+c[1]*c[1];
  const ux=(a2*(b[1]-c[1])+b2*(c[1]-a[1])+c2*(a[1]-b[1]))/d,uy=(a2*(c[0]-b[0])+b2*(a[0]-c[0])+c2*(b[0]-a[0]))/d;
  return {cx:ux,cy:uy,r:Math.hypot(a[0]-ux,a[1]-uy)};
}
/* Detecta tramos de un polígono cuyos puntos muestrean un círculo (filetes del boceto) */
function polyArcRuns(pts){
  const n=pts.length;if(n<6)return null;
  const P=i=>pts[((i%n)+n)%n];
  const T=[];for(let i=0;i<n;i++)T.push(circ3(P(i-1),P(i),P(i+1)));
  const same=(i,j)=>{const a=T[((i%n)+n)%n],b=T[((j%n)+n)%n];if(!a||!b)return false;const tol=1e-4*Math.max(a.r,b.r,1e-6);return Math.abs(a.r-b.r)<tol&&Math.hypot(a.cx-b.cx,a.cy-b.cy)<tol};
  let s0=-1;for(let i=0;i<n;i++)if(!same(i-1,i)){s0=i;break}
  if(s0<0)return null;
  const edgeArc=new Array(n).fill(-1),runs=[];
  let i=s0,cnt=0;
  while(cnt<n){
    let j=i;while(cnt+(j-i)+1<n&&same(j,j+1))j++;
    const L=j-i+1;
    if(L>=2&&T[((i%n)+n)%n]){
      const t=T[((i%n)+n)%n];
      let cmin=1e18,cmax=0;
      for(let e2=i-1;e2<=j;e2++){const c=Math.hypot(P(e2+1)[0]-P(e2)[0],P(e2+1)[1]-P(e2)[1]);cmin=Math.min(cmin,c);cmax=Math.max(cmax,c)}
      const step=2*Math.asin(Math.min(1,cmax/2/t.r))*180/PI;
      if(step<=16&&cmax<=cmin*1.05){
        const id=runs.length;runs.push({first:i-1,last:j});
        for(let e=i-1;e<=j;e++)edgeArc[((e%n)+n)%n]=id;
      }
    }
    cnt+=L;i=j+1;
  }
  return runs.length?{n,P,edgeArc,runs}:null;
}
/* Índices de puntos interiores de arcos: no se muestran como nodos en el boceto */
function polyArcInner(pts){
  const out=new Set();let R=null;
  try{R=polyArcRuns(pts)}catch(e){}
  if(!R)return out;
  R.runs.forEach(r=>{for(let e=r.first+1;e<=r.last;e++)out.add(((e%R.n)+R.n)%R.n)});
  return out;
}
function polyToSegs(pts){
  const R=polyArcRuns(pts);if(!R)return null;
  const {n,P,edgeArc}=R;
  const S=[];
  let k0=-1;for(let e=0;e<n;e++){if(edgeArc[e]!==edgeArc[(e-1+n)%n]){k0=e;break}}
  if(k0<0)return null;
  let e=k0,done=0;
  while(done<n){
    const id=edgeArc[e%n];
    if(id<0){S.push({t:'line',a:P(e).slice(),b:P(e+1).slice()});e++;done++}
    else{
      let f=e;while(edgeArc[(f+1)%n]===id&&done+(f-e)+1<n)f++;
      const a=P(e),b=P(f+1),mid=P(Math.floor((e+f+1)/2));
      S.push({t:'arc',a:a.slice(),m:mid.slice(),b:b.slice()});
      done+=f-e+1;e=f+1;
    }
  }
  return S.some(s=>s.t==='arc')?snapSegs(S.filter(s=>s.t==='arc'||Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1])>1e-9)):null;
}
function loopFromShape(sh){
  if(sh.type==='circle')return {kind:'circle',cx:sh.cx,cy:sh.cy,r:sh.r,approx:false};
  if(sh.type==='ellipse'&&sh.rx>1e-6&&sh.ry>1e-6)return {kind:'ellipse',cx:sh.cx,cy:sh.cy,rx:sh.rx,ry:sh.ry,rot:sh.rot||0,pts:cleanRing(sample(sh,160).pts),approx:false};
  if(sh.type==='rect'&&sh.rad>0){
    const segs=snapSegs(roundedRectSegs(sh));
    return {kind:'poly',pts:cleanRing(sample(sh,160).pts),segs,approx:false};
  }
  if(sh.type==='slot'&&sh.w>1e-6){
    const segs=snapSegs(slotSegs(sh));
    return {kind:'poly',pts:cleanRing(sample(sh,160).pts),segs,approx:false};
  }
  const pts=cleanRing(sample(sh,sh.type==='spline'||sh.type==='bspline'?220:96).pts);
  if(sh.type==='poly'&&!sh.txt){
    let segs=null;try{segs=polyToSegs(pts)}catch(e){}
    if(segs)return {kind:'poly',pts,segs,approx:false};
  }
  const exact=(sh.type==='rect'&&!(sh.rad>0))||sh.type==='polygon'||sh.type==='poly';
  return {kind:'poly',pts,approx:!exact};
}
function loopSegsFromMembers(lp){
  if(!lp.segs)return null;
  const S=lp.segs.map(({sh,rev})=>{
    if(sh.type==='line'){const a=[sh.x1,sh.y1],b=[sh.x2,sh.y2];return rev?{t:'line',a:b,b:a}:{t:'line',a,b}}
    if(sh.type==='arc'){const a=[sh.x1,sh.y1],m=[sh.xm,sh.ym],b=[sh.x2,sh.y2];return rev?{t:'arc',a:b,m,b:a}:{t:'arc',a,m,b}}
    return null;
  });
  if(S.some(x=>!x))return null;
  return snapSegs(S);
}
function resolveProfile(f,skList){
  const sk=skList.find(s=>s.id===f.sk);if(!sk)return null;
  const sh=sk.shapes.find(s=>s.id===f.shapeId);if(!sh)return null;
  let outer=null;
  if(closedShape(sh))outer=loopFromShape(sh);
  else if(sh.type==='line'||sh.type==='arc'){
    const lp=findLoop(sk,sh,f.tap);if(!lp)return null;
    const segs=loopSegsFromMembers(lp);
    outer={kind:'poly',pts:cleanRing(lp.pts),segs,approx:!segs&&lp.members.some(m=>m.type==='arc')};
  }else return null;
  if(outer.kind==='poly'||outer.kind==='ellipse'){
    if(outer.pts.length<3||Math.abs(polyArea(outer.pts))<1e-6)return null;
    if(polyArea(outer.pts)<0){outer.pts.reverse();if(outer.segs)outer.segs=reverseSegs(outer.segs);if(outer.kind==='ellipse'){outer.rot=(outer.rot||0);outer.flip=true}}
  }else if(!(outer.r>1e-6))return null;
  const holes=[];
  (f.holes||[]).forEach(id=>{
    const h=sk.shapes.find(s=>s.id===id);if(!h||!closedShape(h))return;
    const L=loopFromShape(h);
    if(L.kind==='poly'||L.kind==='ellipse'){if(L.pts.length<3||Math.abs(polyArea(L.pts))<1e-6)return;if(polyArea(L.pts)>0){L.pts.reverse();if(L.segs)L.segs=reverseSegs(L.segs)}}
    holes.push(L);
  });
  return {plane:sk.plane,outer,holes,approx:outer.approx||holes.some(h=>h.approx)};
}
function ocSegEdge(sg,P,off){
  const pt=q=>ocPnt(planePt(P,q[0],q[1],off));
  const line=()=>ocCall(ocNew('BRepBuilderAPI_MakeEdge',[pt(sg.a),pt(sg.b)]),'Edge',[]);
  if(sg.t==='line')return line();
  const info=arcInfo({x1:sg.a[0],y1:sg.a[1],xm:sg.m[0],ym:sg.m[1],x2:sg.b[0],y2:sg.b[1]});
  if(!info||!(info.r>1e-6)||info.r>1e7)return line();
  const ccw=info.sweep>=0,N=ccw?P.n:[-P.n[0],-P.n[1],-P.n[2]];
  const ax=ocNew('gp_Ax2',[ocPnt(planePt(P,info.cx,info.cy,off)),ocDir(N),ocDir(P.u)]);
  const circ=ocNew('gp_Circ',[ax,info.r]);
  const t0=nrm2(ccw?info.a0:-info.a0),t1=t0+Math.abs(info.sweep);
  return ocCall(ocNew('BRepBuilderAPI_MakeEdge',[circ,t0,t1]),'Edge',[]);
}
function ocSegsWire(segs,P,off){
  const mw=ocNew('BRepBuilderAPI_MakeWire',[]);
  segs.forEach(s=>{ocCall(mw,'Add',[ocSegEdge(s,P,off)]);if(typeof mw.IsDone==='function'&&!mw.IsDone())throw new Error('Contorno con arcos no conectado')});
  return ocCall(mw,'Wire',[]);
}
function ocEllipseWire(L,P,off,hole){
  let a=L.rx,b=L.ry,rot=L.rot||0;
  if(b>a){const t=a;a=b;b=t;rot+=PI/2}
  const xd=V.add(V.mul(P.u,Math.cos(rot)),V.mul(P.v,Math.sin(rot)));
  const N=hole?[-P.n[0],-P.n[1],-P.n[2]]:P.n;
  const ax=ocNew('gp_Ax2',[ocPnt(planePt(P,L.cx,L.cy,off)),ocDir(N),ocDir(xd)]);
  const el=ocNew('gp_Elips',[ax,a,b]);
  const e=ocCall(ocNew('BRepBuilderAPI_MakeEdge',[el]),'Edge',[]);
  return ocCall(ocNew('BRepBuilderAPI_MakeWire',[e]),'Wire',[]);
}
function plainLoop(L){return L.kind==='circle'?L:{kind:'poly',pts:L.pts}}
function ocLoopWire(L,P,off,hole){
  const n=P.n;
  if(L.kind==='ellipse'){
    try{return ocEllipseWire(L,P,off,hole)}catch(e){L.approx=true;return ocPolyWire(L.pts.map(q=>planePt(P,q[0],q[1],off)))}
  }
  if(L.kind==='poly'&&L.segs){
    try{return ocSegsWire(L.segs,P,off)}catch(e){L.approx=true;console.warn('Contorno exacto no disponible:',e&&e.message)}
  }
  if(L.kind==='circle'){
    const dir=hole?[-n[0],-n[1],-n[2]]:n;
    try{return ocCircleWire(planePt(P,L.cx,L.cy,off),dir,L.r)}
    catch(e){
      const pts=[];for(let i=0;i<128;i++){const a=(hole?-1:1)*i/128*TAU;pts.push([L.cx+Math.cos(a)*L.r,L.cy+Math.sin(a)*L.r])}
      L.approx=true;return ocPolyWire(pts.map(q=>planePt(P,q[0],q[1],off)));
    }
  }
  return ocPolyWire(L.pts.map(q=>planePt(P,q[0],q[1],off)));
}
function ocMakeFace(prof,off){
  const P=PLANES[prof.plane];
  const mf=ocNew('BRepBuilderAPI_MakeFace',[ocLoopWire(prof.outer,P,off,false),true]);
  prof.holes.forEach(h=>ocCall(mf,'Add',[ocLoopWire(h,P,off,true)]));
  if(typeof mf.IsDone==='function'&&!mf.IsDone())throw new Error('No se pudo crear la cara del perfil');
  return ocCall(mf,'Face',[]);
}
function ocPrism(face,v){
  const mk=ocNew('BRepPrimAPI_MakePrism',[face,ocVec(v),false,true]);
  if(typeof mk.IsDone==='function'&&!mk.IsDone())throw new Error('La extrusión no se pudo completar');
  return ocCall(mk,'Shape',[]);
}
function offsetRing(pts,e){
  const n=pts.length,N=pts.map((p,i)=>{const q=pts[(i+1)%n],dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy)||1;return [dy/L,-dx/L]});
  const out=pts.map((p,i)=>{const a=N[(i+n-1)%n],b=N[i],k=e/Math.max(.05,1+a[0]*b[0]+a[1]*b[1]);return [p[0]+(a[0]+b[0])*k,p[1]+(a[1]+b[1])*k]});
  out.forEach((p,i)=>{const q=out[(i+1)%n],o=pts[i],r=pts[(i+1)%n];if((q[0]-p[0])*(r[0]-o[0])+(q[1]-p[1])*(r[1]-o[1])<=0)throw new Error('Ángulo de inclinación demasiado grande')});
  return out;
}
function offsetLoop(L,e){
  if(!e)return L;
  if(L.kind==='circle'){if(!(L.r+e[1]>1e-3))throw new Error('Ángulo de inclinación demasiado grande');return Object.assign({},L,{r:L.r+e[1]})}
  return {kind:'poly',pts:offsetRing(L.pts,e[1])};
}
function draftSolid(prof,sections,hole,L){
  const P=PLANES[prof.plane],th=ocNew('BRepOffsetAPI_ThruSections',[true,true,1e-6]);
  sections.forEach(([off,e])=>{
    let q=L;
    if(L.kind==='circle'){const r=L.r+(hole?-e:e);if(!(r>1e-3))throw new Error('Ángulo de inclinación demasiado grande');q=Object.assign({},L,{r})}
    else if(e)q={kind:'poly',pts:offsetRing(L.pts,e)};
    ocCall(th,'AddWire',[ocLoopWire(q,P,off,false)]);
  });
  const pr=ocPR();ocCallV(th,'Build',[nn([pr]),[]]);
  if(typeof th.IsDone==='function'&&!th.IsDone())throw new Error('No se pudo crear la inclinación');
  return ocCall(th,'Shape',[]);
}
function extrudeProfile(f,skList,dist,sym,opt={}){
  const prof=resolveProfile(f,skList);
  if(!prof)throw new Error('El perfil no existe o no está cerrado');
  if(!Number.isFinite(dist)||Math.abs(dist)<1e-6)throw new Error('La distancia debe ser distinta de cero');
  const n=PLANES[prof.plane].n,start=opt.start||0,off0=start+(sym?-dist/2:0);
  if(opt.draft){
    const e=Math.tan(opt.draft*PI/180)*Math.abs(sym?dist/2:dist);
    const sec=sym?[[off0,e],[start,0],[off0+dist,e]]:[[start,0],[start+dist,e]];
    let shape=draftSolid(prof,sec,false,plainLoop(prof.outer));
    prof.holes.forEach(h=>{shape=opBool('subtract',shape,draftSolid(prof,sec,true,plainLoop(h)))});
    return {shape,prof};
  }
  return {shape:ocPrism(ocMakeFace(prof,off0),[n[0]*dist,n[1]*dist,n[2]*dist]),prof};
}
/* ---- topología indexada ---- */
function subMap(shape,kind){
  const oc=CADK.oc,en=oc.TopAbs_ShapeEnum,T=en?en['TopAbs_'+kind]:oc['TopAbs_'+kind];
  const map=ocNew('TopTools_IndexedMapOfShape',[]);
  ocStaticV('TopExp','MapShapes',[[shape,T,map],[shape,map]]);
  const n=map.Extent();
  const castName=kind==='FACE'?'Face':'Edge';
  return {map,n,get:i=>ocStatic('TopoDS',castName,[map.FindKey(i+1)]),indexOf:s=>map.FindIndex(s)-1};
}
/* ---- operaciones sobre sólidos ---- */
function opBool(kind,a,b){
  const cls={union:'BRepAlgoAPI_Fuse',subtract:'BRepAlgoAPI_Cut',intersect:'BRepAlgoAPI_Common'}[kind],pr=ocPR();
  const mk=ocNewV(cls,[nn([a,b,pr]),[a,b]]);
  if(typeof mk.IsDone==='function'&&!mk.IsDone()){try{ocCallV(mk,'Build',[nn([pr]),[]])}catch(e){}}
  if(typeof mk.IsDone==='function'&&!mk.IsDone())throw new Error('La operación booleana no se pudo completar');
  return ocCall(mk,'Shape',[]);
}
function opClean(shape){
  try{
    const u=ocNew('ShapeUpgrade_UnifySameDomain',[shape,true,true,true]);
    ocCall(u,'Build',[]);return ocCall(u,'Shape',[]);
  }catch(e){return shape}
}
function opPushPull(shape,faces,dist,mesh){
  let cur=shape;
  const fm=subMap(shape,'FACE');
  faces.forEach(i=>{
    const info=mesh.faces[i];if(!info.planar)throw new Error('Desplazar cara solo funciona en caras planas');
    const n=info.normal,face=fm.get(i),prism=ocPrism(face,[n[0]*dist,n[1]*dist,n[2]*dist]);
    cur=opBool(dist>=0?'union':'subtract',cur,prism);
  });
  return opClean(cur);
}
function makePrimitive(kind){
  const s=40;
  if(kind==='box')return ocCall(ocNewV('BRepPrimAPI_MakeBox',[[ocPnt([-s/2,-s/2,0]),s,s,s],[s,s,s]]),'Shape',[]);
  if(kind==='cyl')return ocCall(ocNew('BRepPrimAPI_MakeCylinder',[s/2,s]),'Shape',[]);
  if(kind==='sphere')return ocCall(ocNew('BRepPrimAPI_MakeSphere',[s/2]),'Shape',[]);
  if(kind==='cone')return ocCall(ocNew('BRepPrimAPI_MakeCone',[s/2,0,s]),'Shape',[]);
  throw new Error('Primitiva desconocida');
}
/* ---- persistencia BREP ---- */
function brepWrite(shape){
  const oc=CADK.oc,pr=ocPR();
  ocStaticV('BRepTools','Write',[nn([shape,'/b.brep',pr]),[shape,'/b.brep']]);
  const u8=oc.FS.readFile('/b.brep');try{oc.FS.unlink('/b.brep')}catch(e){}
  return new TextDecoder().decode(u8);
}
function brepRead(txt){
  const oc=CADK.oc;oc.FS.writeFile('/r.brep',txt);
  const sh=ocNew('TopoDS_Shape',[]),bld=ocNew('BRep_Builder',[]),pr=ocPR();
  ocStaticV('BRepTools','Read',[nn([sh,'/r.brep',bld,pr]),[sh,'/r.brep',bld]]);
  try{oc.FS.unlink('/r.brep')}catch(e){}
  return sh;
}
function solidCount(shape){
  const oc=CADK.oc,en=oc.TopAbs_ShapeEnum,S=en?en.TopAbs_SOLID:oc.TopAbs_SOLID,ANY=en?en.TopAbs_SHAPE:oc.TopAbs_SHAPE;
  const ex=ocNew('TopExp_Explorer',[shape,S,ANY]);let n=0;while(ex.More()){n++;ex.Next()}return n;
}
function splitSolids(shape){
  const oc=CADK.oc,en=oc.TopAbs_ShapeEnum,S=en?en.TopAbs_SOLID:oc.TopAbs_SOLID,ANY=en?en.TopAbs_SHAPE:oc.TopAbs_SHAPE;
  const ex=ocNew('TopExp_Explorer',[shape,S,ANY]),txt=[];
  while(ex.More()){txt.push(brepWrite(ocStatic('TopoDS','Solid',[ex.Current()])));ex.Next()}
  return txt.map(brepRead);
}
/* ---- malla ---- */
function faceTrisPoly(face){
  const oc=CADK.oc,loc=ocNew('TopLoc_Location',[]);
  let h=ocStatic('BRep_Tool','Triangulation',[face,loc,0]);
  if(h&&h.result)h=h.result;
  if(!h||(typeof h.IsNull==='function'&&h.IsNull()))throw new Error('Cara sin triangulación');
  const t=typeof h.get==='function'?h.get():h;
  let nn_,nt;
  try{nn_=t.NbNodes();nt=t.NbTriangles()}catch(e){nn_=t.Nodes().Length();nt=t.Triangles().Length()}
  const tr=(typeof loc.IsIdentity==='function'&&!loc.IsIdentity())?loc.Transformation():null;
  const pts=[],tri=[];
  for(let i=1;i<=nn_;i++){let p=typeof t.Node==='function'?t.Node(i):t.Nodes().Value(i);if(tr)p=p.Transformed(tr);pts.push([p.X(),p.Y(),p.Z()])}
  for(let i=1;i<=nt;i++){const T=typeof t.Triangle==='function'?t.Triangle(i):t.Triangles().Value(i);tri.push([T.Value(1)-1,T.Value(2)-1,T.Value(3)-1])}
  let rev=false;
  try{const o=ocCall(face,'Orientation',[]);rev=(o.value===oc.TopAbs_Orientation.TopAbs_REVERSED.value)}catch(e){}
  return {pts,tri,rev};
}
function parseSTL(u8){
  const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength),pts=[],tri=[],map=new Map();
  const add=(x,y,z)=>{const k=x.toFixed(6)+','+y.toFixed(6)+','+z.toFixed(6);let i=map.get(k);if(i===undefined){i=pts.length;pts.push([x,y,z]);map.set(k,i)}return i};
  const n=u8.byteLength>=84?dv.getUint32(80,true):0;
  if(n>0&&84+n*50===u8.byteLength){
    for(let i=0;i<n;i++){const o=84+i*50+12,v=[];for(let k=0;k<3;k++)v.push(add(dv.getFloat32(o+k*12,true),dv.getFloat32(o+k*12+4,true),dv.getFloat32(o+k*12+8,true)));tri.push(v)}
  }else{
    const txt=new TextDecoder().decode(u8),re=/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g;let m,cur=[];
    while((m=re.exec(txt))){cur.push(add(+m[1],+m[2],+m[3]));if(cur.length===3){tri.push(cur);cur=[]}}
  }
  return {pts,tri,rev:false};
}
function faceTrisSTL(face){
  const oc=CADK.oc,w=ocNew('StlAPI_Writer',[]),pr=ocPR();
  ocCallV(w,'Write',[nn([face,'/cadface.stl',pr]),[face,'/cadface.stl',false]]);
  const u8=oc.FS.readFile('/cadface.stl');try{oc.FS.unlink('/cadface.stl')}catch(e){}
  return parseSTL(u8);
}
function edgePolys(shape){
  const oc=CADK.oc,em=subMap(shape,'EDGE'),out=[];
  for(let i=0;i<em.n;i++){
    const e=em.get(i),ad=ocNew('BRepAdaptor_Curve',[e]);
    const a=ad.FirstParameter(),b=ad.LastParameter();
    let n=32;try{if(ad.GetType().value===oc.GeomAbs_CurveType.GeomAbs_Line.value)n=1}catch(er){}
    const pts=[];for(let k=0;k<=n;k++){const p=ad.Value(a+(b-a)*k/n);pts.push([p.X(),p.Y(),p.Z()])}
    let len=0;for(let k=0;k<pts.length-1;k++)len+=Math.hypot(pts[k+1][0]-pts[k][0],pts[k+1][1]-pts[k][1],pts[k+1][2]-pts[k][2]);
    out.push({idx:i,pts,length:len});
  }
  return out;
}
function meshShape(shape,coarse){
  const bb=CADK.kernel.bbox(shape),diag=Math.hypot(bb.x,bb.y,bb.z)||1;
  ocNew('BRepMesh_IncrementalMesh',[shape,Math.max(diag*(coarse?0.004:0.0008),0.003),false,coarse?0.3:0.12,false]);
  const fm=subMap(shape,'FACE'),raw=[];let how='Poly_Triangulation';
  for(let i=0;i<fm.n;i++){
    const face=fm.get(i);let t;
    try{t=faceTrisPoly(face)}catch(e1){
      try{t=faceTrisSTL(face);how='STL'}catch(e2){throw new Error('No se pudo triangular una cara · '+e1.message+' | '+e2.message)}
    }
    raw.push(t);
  }
  M3.how=how;
  const mesh=processMesh(raw);
  mesh.edges=edgePolys(shape);
  try{markSoftEdges(mesh)}catch(e){}
  return mesh;
}
const SM_KEY=(q,o)=>Math.round(q[o]*1e3)+','+Math.round(q[o+1]*1e3)+','+Math.round(q[o+2]*1e3);
function smoothNormals(faces){
  let tc=0;faces.forEach(f=>{tc+=f.n});if(tc>250000)return;
  const cosT=Math.cos(32*PI/180),G=new Map();
  faces.forEach(fc=>{const q=fc.pos;for(let i=0;i<fc.n;i++){
    const o=i*9,ux=q[o+3]-q[o],uy=q[o+4]-q[o+1],uz=q[o+5]-q[o+2],vx=q[o+6]-q[o],vy=q[o+7]-q[o+1],vz=q[o+8]-q[o+2];
    const X=uy*vz-uz*vy,Y=uz*vx-ux*vz,Z=ux*vy-uy*vx,A=Math.hypot(X,Y,Z);if(!(A>1e-14))continue;
    const t=[X/A,Y/A,Z/A,A];
    for(let v=0;v<3;v++){const k=SM_KEY(q,o+v*3);let l=G.get(k);if(!l){l=[];G.set(k,l)}l.push(t)}
  }});
  faces.forEach(fc=>{const q=fc.pos;for(let i=0;i<fc.n;i++){
    const n0=[fc.nrm[i*3],fc.nrm[i*3+1],fc.nrm[i*3+2]];
    for(let v=0;v<3;v++){
      const l=G.get(SM_KEY(q,i*9+v*3));let x=0,y=0,z=0;
      if(l)for(const t of l){if(t[0]*n0[0]+t[1]*n0[1]+t[2]*n0[2]>=cosT){x+=t[0]*t[3];y+=t[1]*t[3];z+=t[2]*t[3]}}
      const L=Math.hypot(x,y,z);const o=i*9+v*3;
      if(L>1e-12){fc.vn[o]=x/L;fc.vn[o+1]=y/L;fc.vn[o+2]=z/L}else{fc.vn[o]=n0[0];fc.vn[o+1]=n0[1];fc.vn[o+2]=n0[2]}
    }
  }});
}
function markSoftEdges(mesh){
  let tc=0;mesh.faces.forEach(f=>{tc+=f.n});if(tc>200000)return;
  const E=new Map(),cosS=Math.cos(12*PI/180);
  const kk=(q,o)=>SM_KEY(q,o);
  mesh.faces.forEach((fc,fi)=>{
    const q=fc.pos;
    for(let i=0;i<fc.n;i++){
      const o=i*9,ux=q[o+3]-q[o],uy=q[o+4]-q[o+1],uz=q[o+5]-q[o+2],vx=q[o+6]-q[o],vy=q[o+7]-q[o+1],vz=q[o+8]-q[o+2];
      const X=uy*vz-uz*vy,Y=uz*vx-ux*vz,Z=ux*vy-uy*vx,A=Math.hypot(X,Y,Z);if(!(A>1e-12))continue;
      const n=[X/A,Y/A,Z/A],K=[kk(q,o),kk(q,o+3),kk(q,o+6)];
      for(let s=0;s<3;s++){
        const a=K[s],b=K[(s+1)%3];if(a===b)continue;
        const key=a<b?a+'|'+b:b+'|'+a;let l=E.get(key);if(!l){l=[];E.set(key,l)}
        l.push({fi,n});
      }
    }
  });
  mesh.edges.forEach(ed=>{
    const P0=ed.pts[0],P1=ed.pts[ed.pts.length-1];
    if(ed.pts.length>2){
      const dx=P1[0]-P0[0],dy=P1[1]-P0[1],dz=P1[2]-P0[2],L=Math.hypot(dx,dy,dz)||1;
      for(const q of ed.pts){
        const wx=q[0]-P0[0],wy=q[1]-P0[1],wz=q[2]-P0[2];
        const cx=wy*dz-wz*dy,cy=wz*dx-wx*dz,cz=wx*dy-wy*dx;
        if(Math.hypot(cx,cy,cz)/L>1e-5*L+1e-7)return;
      }
    }
    const a=kk(P0,0),b=kk(P1,0),key=a<b?a+'|'+b:b+'|'+a;
    const l=E.get(key);if(!l)return;
    const fs=[...new Set(l.map(x=>x.fi))];if(fs.length!==2)return;
    const n1=l.find(x=>x.fi===fs[0]).n,n2=l.find(x=>x.fi===fs[1]).n;
    if(n1[0]*n2[0]+n1[1]*n2[1]+n1[2]*n2[2]>cosS)ed.soft=true;
  });
}
function processMesh(raw){
  const faces=raw.map(r=>{
    const pos=[];
    r.tri.forEach(t=>{let a=r.pts[t[0]],b=r.pts[t[1]],c=r.pts[t[2]];if(r.rev){const x=b;b=c;c=x}pos.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2])});
    return {pos,n:pos.length/9};
  });
  let vol=0;
  faces.forEach(fc=>{const p=fc.pos;for(let i=0;i<fc.n;i++){const o=i*9;
    vol+=(p[o]*(p[o+4]*p[o+8]-p[o+5]*p[o+7])-p[o+1]*(p[o+3]*p[o+8]-p[o+5]*p[o+6])+p[o+2]*(p[o+3]*p[o+7]-p[o+4]*p[o+6]))/6}});
  const flip=vol<0,mn=[1e18,1e18,1e18],mx=[-1e18,-1e18,-1e18];
  let total=0;
  faces.forEach((fc,idx)=>{
    const p=fc.pos;if(flip)for(let i=0;i<fc.n;i++){const o=i*9;for(let k=0;k<3;k++){const t=p[o+3+k];p[o+3+k]=p[o+6+k];p[o+6+k]=t}}
    fc.pos=Float64Array.from(p);fc.nrm=new Float64Array(fc.n*3);fc.vn=new Float32Array(fc.n*9);
    let area=0,cx=0,cy=0,cz=0,nx=0,ny=0,nz=0;const q=fc.pos;
    for(let i=0;i<fc.n;i++){
      const o=i*9,ux=q[o+3]-q[o],uy=q[o+4]-q[o+1],uz=q[o+5]-q[o+2],vx=q[o+6]-q[o],vy=q[o+7]-q[o+1],vz=q[o+8]-q[o+2];
      let X=uy*vz-uz*vy,Y=uz*vx-ux*vz,Z=ux*vy-uy*vx;const l=Math.hypot(X,Y,Z),a=l/2;
      if(l>0){X/=l;Y/=l;Z/=l}
      fc.nrm[i*3]=X;fc.nrm[i*3+1]=Y;fc.nrm[i*3+2]=Z;
      area+=a;nx+=X*a;ny+=Y*a;nz+=Z*a;
      cx+=a*(q[o]+q[o+3]+q[o+6])/3;cy+=a*(q[o+1]+q[o+4]+q[o+7])/3;cz+=a*(q[o+2]+q[o+5]+q[o+8])/3;
      for(let v=0;v<3;v++)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],q[o+v*3+k]);mx[k]=Math.max(mx[k],q[o+v*3+k])}
    }
    const nl=Math.hypot(nx,ny,nz)||1;
    fc.area=area;total+=area;fc.normal=[nx/nl,ny/nl,nz/nl];fc.centroid=area?[cx/area,cy/area,cz/area]:[0,0,0];
    fc.planar=true;
    for(let i=0;i<fc.n;i++){if(fc.nrm[i*3]*fc.normal[0]+fc.nrm[i*3+1]*fc.normal[1]+fc.nrm[i*3+2]*fc.normal[2]<.9999){fc.planar=false;break}}
    if(fc.planar){for(let i=0;i<fc.n*3;i++)fc.vn[i*3+0]=fc.normal[0],fc.vn[i*3+1]=fc.normal[1],fc.vn[i*3+2]=fc.normal[2]}
    else{
      const acc=new Map(),key=(o)=>Math.round(q[o]*1e4)+','+Math.round(q[o+1]*1e4)+','+Math.round(q[o+2]*1e4);
      for(let i=0;i<fc.n;i++){
        for(let v=0;v<3;v++){const k=key(i*9+v*3);let r=acc.get(k);if(!r){r=[0,0,0];acc.set(k,r)}r[0]+=fc.nrm[i*3];r[1]+=fc.nrm[i*3+1];r[2]+=fc.nrm[i*3+2]}
      }
      for(let i=0;i<fc.n;i++)for(let v=0;v<3;v++){const r=acc.get(key(i*9+v*3)),l=Math.hypot(r[0],r[1],r[2])||1;const o=i*9+v*3;fc.vn[o]=r[0]/l;fc.vn[o+1]=r[1]/l;fc.vn[o+2]=r[2]/l}
    }
    fc.idx=idx;fc.id='f'+idx;
  });
  try{smoothNormals(faces)}catch(er){}
  const bboxPts=[];for(const x of [mn[0],mx[0]])for(const y of [mn[1],mx[1]])for(const z of [mn[2],mx[2]])bboxPts.push([x,y,z]);
  return {faces,edges:[],bbox:{min:mn,max:mx},bboxPts,volume:Math.abs(vol),area:total,triCount:faces.reduce((s,x)=>s+x.n,0)};
}
/* ---- cuerpos ---- */
let VER=0;
function makeEntry(shape,coarse){
  const k=CADK.kernel,e={shape,ver:++VER};
  e.valid=k.isValid(shape);
  if(!e.valid)throw new Error('OpenCascade marcó el sólido como inválido');
  e.volume=k.volume(shape);
  if(!(e.volume>1e-9))throw new Error('El resultado no tiene volumen');
  e.mesh=meshShape(shape,coarse);e.area=e.mesh.area;
  return e;
}
const BODY_DEF='#cfd4dc';
const COLORS=[BODY_DEF];
function bodyColor(c){return (!c||c==='#9db0d6')?BODY_DEF:c}
function bodiesList(){return (project&&project.solids)||[]}
function visEntries(){const o=[];bodiesList().forEach(b=>{const e=SB[b.id];if(b.visible!==false&&e&&e.mesh)o.push({b,e})});return o}
function addBody(shape,name,color){
  const parts=solidCount(shape)>1?splitSolids(shape):[shape],made=[];
  parts.forEach((p,i)=>{
    const e=makeEntry(p);project.solids=project.solids||[];project.fseq=project.fseq||1;
    const b={id:uid(),name:(name||('Cuerpo '+project.fseq))+(parts.length>1?' '+(i+1):''),color:color||COLORS[(project.fseq-1)%COLORS.length],visible:true,brep:null};
    project.fseq++;
    try{b.brep=brepWrite(p)}catch(er){if(!M3.warned){M3.warned=true;toast('No se pudo guardar el B-Rep: '+er.message,5000,true)}}
    e.src=b.brep;SB[b.id]=e;project.solids.push(b);made.push(b);
  });
  if(!made.length)throw new Error('El resultado está vacío');
  return made;
}
function replaceBody(b,shape){
  const e=makeEntry(shape);
  try{b.brep=brepWrite(shape)}catch(er){b.brep=null}
  e.src=b.brep;SB[b.id]=e;return e;
}
function removeBody(id){project.solids=(project.solids||[]).filter(b=>b.id!==id);delete SB[id]}
function rebuildAll(){
  if(!project||CADK.status!=='ready')return;
  (project.solids||[]).forEach(b=>{
    const cur=SB[b.id];if(cur&&b.brep&&cur.src===b.brep)return;
    if(!b.brep){if(!cur)b.err='Sin B-Rep guardado';return}
    try{const e=makeEntry(brepRead(b.brep));e.src=b.brep;SB[b.id]=e;b.err=null}catch(er){b.err=er.message;delete SB[b.id]}
  });
  Object.keys(SB).forEach(id=>{if(!(project.solids||[]).some(b=>b.id===id))delete SB[id]});
  if(project.features&&project.features.length){
    project.features.forEach(f=>{try{const r=extrudeProfile(f,project.sketches,f.dist,f.sym);addBody(r.shape,f.name)}catch(er){console.error(er)}});
    project.features=[];
  }
  m3Clean();draw();
}
function m3Clean(){
  const S=M3.sel,ids=bodiesList().map(b=>b.id);
  S.bodies=S.bodies.filter(i=>ids.includes(i));
  if(!S.bodies.length){M3.sel={type:'none',bodies:[],faces:[],edges:[]}}
  else if(S.type!=='body'){const e=SB[S.bodies[0]];if(!e||(S.faces.some(i=>!e.mesh.faces[i]))||(S.edges.some(i=>!e.mesh.edges[i])))M3.sel={type:'none',bodies:[],faces:[],edges:[]}}
}
const m3Bounds=()=>{const pts=[];visEntries().forEach(({e})=>e.mesh.bboxPts.forEach(q=>pts.push(q)));return pts};
/* ---- selección y picking ---- */
function rayHitMesh(R,mesh){
  let best=null;
  mesh.faces.forEach((fc,fi)=>{const p=fc.pos;
    for(let i=0;i<fc.n;i++){
      const o=i*9,e1x=p[o+3]-p[o],e1y=p[o+4]-p[o+1],e1z=p[o+5]-p[o+2],e2x=p[o+6]-p[o],e2y=p[o+7]-p[o+1],e2z=p[o+8]-p[o+2];
      const px=R.d[1]*e2z-R.d[2]*e2y,py=R.d[2]*e2x-R.d[0]*e2z,pz=R.d[0]*e2y-R.d[1]*e2x;
      const det=e1x*px+e1y*py+e1z*pz;if(det<=1e-12)continue;
      const tx=R.o[0]-p[o],ty=R.o[1]-p[o+1],tz=R.o[2]-p[o+2],u=(tx*px+ty*py+tz*pz)/det;if(u<0||u>1)continue;
      const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x,v=(R.d[0]*qx+R.d[1]*qy+R.d[2]*qz)/det;if(v<0||u+v>1)continue;
      const t=(e2x*qx+e2y*qy+e2z*qz)/det;if(t>1e-6&&(!best||t<best.t))best={t,fi};
    }});
  return best;
}
function pickSolid(x,y,C){
  const R=rayAt(x,y,C);let best=null;
  const list=visEntries();
  list.forEach(({b,e})=>{const h=rayHitMesh(R,e.mesh);if(h&&(!best||h.t<best.t))best={b:b.id,type:'face',i:h.fi,t:h.t}});
  let eb=null,ed=12;
  list.forEach(({b,e})=>e.mesh.edges.forEach(ed0=>{
    if(ed0.soft)return;for(let k=0;k<ed0.pts.length-1;k++){
      const a=toCam(ed0.pts[k],C),c=toCam(ed0.pts[k+1],C);if(a[2]<NEAR||c[2]<NEAR)continue;
      const A=scr(a,C),B=scr(c,C),dd=distSeg(x,y,A,B);
      if(dd<ed){const m=ed0.pts[k],dep=Math.hypot(m[0]-C.eye[0],m[1]-C.eye[1],m[2]-C.eye[2]);
        if(!best||dep<=best.t*1.02+1){ed=dd;eb={b:b.id,type:'edge',i:ed0.idx}}}
    }}));
  return eb||best;
}
function m3Select(hit,add){
  const S=M3.sel;
  if(!hit){M3.sel={type:'none',bodies:[],faces:[],edges:[]};return}
  if(S.type===hit.type&&S.bodies[0]===hit.b&&add){
    const arr=hit.type==='face'?S.faces:S.edges,k=arr.indexOf(hit.i);
    if(k>=0)arr.splice(k,1);else arr.push(hit.i);
    if(!arr.length)M3.sel={type:'none',bodies:[],faces:[],edges:[]};
    return;
  }
  M3.sel={type:hit.type,bodies:[hit.b],faces:hit.type==='face'?[hit.i]:[],edges:hit.type==='edge'?[hit.i]:[]};
}
function m3SelBody(id,multi){
  const S=M3.sel;
  if(multi&&S.type==='body'){const k=S.bodies.indexOf(id);if(k>=0)S.bodies.splice(k,1);else S.bodies.push(id);if(!S.bodies.length)M3.sel={type:'none',bodies:[],faces:[],edges:[]}}
  else M3.sel={type:'body',bodies:[id],faces:[],edges:[]};
}
function m3Tap(x,y,C){
  if(M3.ts)return false;
  const hit=pickSolid(x,y,C);
  sel=null;sels=[];cardOpen=false;
  if(hit)m3Select(hit,true);else{if(M3.sel.type==='none')return false;M3.sel={type:'none',bodies:[],faces:[],edges:[]}}
  refresh();return true;
}
function m3Dbl(x,y){
  const C=getCam(cam,W,H),hit=pickSolid(x,y,C);
  if(!hit)return false;m3SelBody(hit.b,false);refresh();return true;
}
function m3Info(){
  const S=M3.sel,L=bodiesList().filter(b=>b.visible!==false&&SB[b.id]);
  let vol=0,area=0;L.forEach(b=>{const e=SB[b.id];if(e){vol+=e.volume||0;area+=e.area||0}});
  const f2=v=>(Math.round(v*100)/100).toLocaleString('en-US');
  let t=L.length+' cuerpo'+(L.length===1?'':'s')+' · '+f2(area/100)+' cm² · '+f2(vol/1000)+' cm³';
  const E=SB[S.bodies[0]];
  if(!E)return t;
  if(S.type==='face')t=S.faces.length+' cara'+(S.faces.length===1?'':'s')+' · '+f2(S.faces.reduce((a,i)=>a+((E.mesh.faces[i]&&E.mesh.faces[i].area)||0),0)/100)+' cm²';
  else if(S.type==='edge')t=S.edges.length+' arista'+(S.edges.length===1?'':'s')+' · '+f2(S.edges.reduce((a,i)=>a+((E.mesh.edges[i]&&E.mesh.edges[i].length)||0),0)/10)+' cm';
  else if(S.type==='body'){let v=0,a=0;S.bodies.forEach(i=>{if(SB[i]){v+=SB[i].volume;a+=SB[i].area}});t=S.bodies.length+' cuerpo'+(S.bodies.length===1?'':'s')+' seleccionado'+(S.bodies.length===1?'':'s')+' · '+f2(a/100)+' cm² · '+f2(v/1000)+' cm³'}
  return t;
}
/* ---- operaciones de usuario ---- */
function m3Commit(label,fn){
  try{fn();checkpoint();refresh();return true}
  catch(e){
    console.error(e);const msg=label+': '+((e&&e.message)||e);
    if(M3.ts){M3.ts.err=msg;exCardOpen=true;renderExCard()}
    else toast(msg,5000,true);
    return false;
  }
}
function needKernel(then){
  if(CADK.status==='ready')return true;
  toast('Inicializando motor 3D…',2500,true);
  initCadKernel().then(()=>{if(CADK.status==='ready')then();else toast('Motor 3D no disponible: '+CADK.message,5000,true)});
  return false;
}
function startExtrude(){
  if(M3.sel.type==='face'&&!(sel&&sel.k==='shape'))return startPush();
  let items=(sels&&sels.length?sels:(sel?[sel]:[])).filter(x=>x.k==='shape');
  if(!items.length){
    const all=[];project.sketches.forEach(k=>{if(k.visible!==false)k.shapes.forEach(h=>{if(!h.hidden&&!h.constr&&closedShape(h))all.push({k:'shape',sk:k.id,id:h.id})})});
    const area=x=>{const h=project.sketches.find(k=>k.id===x.sk).shapes.find(q=>q.id===x.id);return Math.abs(polyArea(sample(h,48).pts))};
    if(all.length)items=[all.sort((a,b)=>area(b)-area(a))[0]];
  }
  if(!items.length)return toast('Selecciona un perfil cerrado',2500,true);
  if(sketching)exitSketch(false);
  project.fseq=project.fseq||1;
  const targetIds=new Set(items.map(x=>x.id)),specs=[];
  for(const item of items){
    const sk=project.sketches.find(s=>s.id===item.sk),sh=sk&&sk.shapes.find(s=>s.id===item.id);
    if(!sk||!sh||sh.constr)continue;
    const f={sk:sk.id,shapeId:sh.id,tap:item.tap||null,holes:[]};
    const prof0=resolveProfile(f,project.sketches);
    if(!prof0){toast('El perfil no está cerrado: une los extremos',3000,true);return}
    const outerPts=prof0.outer.kind==='circle'?sample({type:'circle',cx:prof0.outer.cx,cy:prof0.outer.cy,r:prof0.outer.r},96).pts:prof0.outer.pts;
    const memberIds=new Set([sh.id]);
    if(sh.type==='line'||sh.type==='arc'){const lp=findLoop(sk,sh,item.tap);if(lp)lp.members.forEach(m=>memberIds.add(m.id))}
    sk.shapes.forEach(o2=>{if(o2.hidden||o2.constr||memberIds.has(o2.id)||targetIds.has(o2.id)||!closedShape(o2))return;const sm=sample(o2,64).pts;if(sm.length>=3&&ptsInside(outerPts,sm))f.holes.push(o2.id)});
    specs.push({f,sk});
  }
  if(!specs.length)return toast('Selecciona un perfil cerrado',2500,true);
  sels=[];sel=null;M3.sel={type:'none',bodies:[],faces:[],edges:[]};
  M3.ts={type:'extrude',specs,dist:20,mode:'auto',eff:'new',sym:false,extent:'dist',start:0,draft:0,pick:null,base:null,dirty:true};
  tsBase();tsPreview();refresh();tween(fitCam(project));
}
function tsBase(){
  const T=M3.ts;
  if(T.type==='extrude'){
    const f=T.specs[0].f,prof=resolveProfile(f,project.sketches),P=PLANES[prof.plane];
    let c=[0,0];
    if(prof.outer.kind==='circle')c=[prof.outer.cx,prof.outer.cy];
    else{const p=prof.outer.pts;c=[p.reduce((a,q)=>a+q[0],0)/p.length,p.reduce((a,q)=>a+q[1],0)/p.length]}
    T.base={p:planePt(P,c[0],c[1],T.start||0),n:P.n};
  }else if(T.type==='offset'){
    const e=SB[T.body],fs=T.faces.map(i=>e.mesh.faces[i]);
    const c=[0,0,0];fs.forEach(f=>{for(let k=0;k<3;k++)c[k]+=f.centroid[k]/fs.length});
    T.base={p:c,n:fs[0].normal};
  }
}
function tsPreview(){
  const T=M3.ts;if(!T)return;
  if(T.type==='extrude'&&CADK.status!=='ready'){
    tsBase();T.pv=null;glPreview(null);draw();updateTsPill();
    if(CADK.status!=='error'&&!T.waiting){T.waiting=true;initCadKernel().then(()=>{T.waiting=false;if(M3.ts===T){if(CADK.status==='ready')tsPreview();else{exCardOpen=true;refresh()}}})}
    return;
  }
  const t0=performance.now();
  try{
    let shape=null,hide=[];
    if(T.type==='extrude'){
      if(T.extent==='all')exThroughAll(T);
      tsBase();
      const parts=T.specs.map(s=>extrudeProfile(Object.assign({id:'x'},s.f),project.sketches,T.dist,T.sym,{start:T.start,draft:T.draft}).shape);
      shape=parts[0];for(let i=1;i<parts.length;i++)shape=opBool('union',shape,parts[i]);
      T.prism=shape;T.prismEntry=makeEntry(shape,true);T.distC=T.dist;T.result=null;T.joined=[];T.cutRes=[];
      let mode=T.mode;
      const cand=visEntries().filter(({e})=>boxHit(e.mesh.bbox,T.prismEntry.mesh.bbox));
      const sug=cand.length?autoMode(shape,cand):'new';T.sug=sug;
      if(mode==='auto')mode=sug;
      T.eff=mode;
      if(mode!=='new'){
        if(mode==='join'){
          let res=shape;
          cand.forEach(c=>{try{const r=opBool('union',res,c.e.shape);if(solidCount(r)===1){res=r;T.joined.push(c)}}catch(er){}});
          if(T.joined.length)T.result=opClean(res);
        }else cand.forEach(({b,e})=>{try{const r=opBool(mode==='intersect'?'intersect':'subtract',e.shape,shape);if(mode!=='intersect'||solidCount(r)>0)T.cutRes.push({b,r})}catch(er){}});
      }
    }else if(T.type==='offset'){
      const e=SB[T.body];if(Math.abs(T.dist)<1e-6){T.result=null;T.pv=null;glPreview(null);return}
      T.result=opPushPull(e.shape,T.faces,T.dist,e.mesh);hide=[T.body];
    }
    let pv=null;
    if(T.type==='extrude'){
      if(T.eff==='join'&&T.result)pv={entry:makeEntry(T.result,true),ghost:false,hide:T.joined.map(c=>c.b.id)};
      else if((T.eff==='cut'||T.eff==='intersect')&&T.cutRes.length){
        const extras=[];
        T.cutRes.forEach(({b,r})=>{try{if(solidCount(r)>0)extras.push({entry:makeEntry(r,true),color:b.color})}catch(er){}});
        pv={entry:T.prismEntry,ghost:true,tint:T.eff==='cut'?'red':'blue',hide:T.cutRes.map(c=>c.b.id),extras};
      }
      else pv={entry:T.prismEntry,ghost:true,hide:[]};
    }else pv={entry:makeEntry(T.result,true),ghost:false,hide};
    T.pv=pv;T.err=null;glPreview(pv);
  }catch(e){T.err=(e&&e.message)||String(e);T.pv=null;glPreview(null)}
  T.cost=performance.now()-t0;draw();updateTsPill();
}
function safeVol(sh){try{return CADK.kernel.volume(sh)}catch(e){return 0}}
function autoMode(shape,cand){
  if(!cand.length)return 'new';
  const pv=Math.abs(safeVol(shape)),eps=Math.max(1e-6,pv*0.001);
  for(const c of cand){
    try{const r=opBool('intersect',c.e.shape,shape);if(solidCount(r)>0&&Math.abs(safeVol(r))>eps)return 'cut'}catch(er){}
  }
  for(const c of cand){
    try{const r=opBool('union',shape,c.e.shape);if(solidCount(r)===1)return 'join'}catch(er){}
  }
  return 'new';
}
function boxHit(a,b){for(let k=0;k<3;k++){if(a.max[k]<b.min[k]-1e-6||b.max[k]<a.min[k]-1e-6)return false}return true}
let tsRaf=0,tsLast=0;
function tsSchedule(){
  if(tsRaf)return;
  const wait=Math.max(0,(M3.ts&&M3.ts.cost>90?160:0)-(performance.now()-tsLast));
  tsRaf=setTimeout(()=>{tsRaf=0;tsLast=performance.now();tsPreview()},wait);
}
function tsCancel(){if(!M3.ts)return;clearTimeout(tsRaf);tsRaf=0;M3.ts=null;glPreview(null);updateTsPill();refresh()}
function tsApply(){
  const T=M3.ts;if(!T)return;
  if(T.err||(T.type==='extrude'&&CADK.status!=='ready')){exCardOpen=true;renderExCard();return}
  if(T.type==='offset'&&Math.abs(T.dist)<1e-6)return toast('Arrastra la flecha para empujar o tirar de la cara',3000,true);
  if(!T.pv)return toast('Nada que aplicar',2500,true);
  const ok=m3Commit('No se pudo aplicar',()=>{
    if(T.type==='extrude'){
      const MD=T.eff||T.mode;
      if(MD==='new'||(MD==='join'&&!T.joined.length)){const made=addBody(T.prism,null);M3.sel={type:'body',bodies:made.map(b=>b.id),faces:[],edges:[]}}
      else if(MD==='cut'&&!T.cutRes.length)throw new Error('El perfil no corta ningún cuerpo');
      else if(MD==='intersect'&&!T.cutRes.length)throw new Error('La extrusión no se cruza con ningún cuerpo');
      else if(MD==='join'){const first=T.joined[0].b;replaceBody(first,T.result);T.joined.slice(1).forEach(c=>removeBody(c.b.id));M3.sel={type:'body',bodies:[first.id],faces:[],edges:[]}}
      else{T.cutRes.forEach(({b,r})=>{replaceBody(b,opClean(r))});M3.sel={type:'none',bodies:[],faces:[],edges:[]}}
      T.specs.forEach(s=>{s.sk.visible=false});
    }else if(T.type==='offset'){
      const b=bodiesList().find(x=>x.id===T.body);replaceBody(b,T.result);M3.sel={type:'body',bodies:[b.id],faces:[],edges:[]};
    }
  });
  if(ok){M3.ts=null;glPreview(null);updateTsPill()}
}
function startPush(){
  const S=M3.sel;if(S.type!=='face')return;
  if(!needKernel(startPush))return;
  const e=SB[S.bodies[0]];
  if(!e||!e.mesh)return toast('El cuerpo no está reconstruido',3000,true);
  if(S.faces.some(i=>!e.mesh.faces[i]||!e.mesh.faces[i].planar))return toast('Desplazar cara solo funciona con caras planas',3000,true);
  M3.ts={type:'offset',body:S.bodies[0],faces:S.faces.slice(),dist:0,base:null};tsBase();updateTsPill();draw();
}
function m3Delete(){
  const S=M3.sel;if(S.type==='none')return;
  if(S.type!=='body'){M3.sel={type:'body',bodies:S.bodies.slice(),faces:[],edges:[]};}
  const ids=M3.sel.bodies.slice();
  ids.forEach(removeBody);M3.sel={type:'none',bodies:[],faces:[],edges:[]};checkpoint();refresh();
  showUndo(ids.length+' cuerpo'+(ids.length>1?'s':'')+' eliminado'+(ids.length>1?'s':''),undo);
}
function startSketchPick(){
  pickPlane=!pickPlane;
  if(pickPlane){tween({yaw:PI/4,pitch:.5});hint('Toca un cuadro de color junto al origen: azul = Superior, verde = Frontal, rojo = Lateral',4200)}
  draw();
}
/* ---- barra de herramientas contextual ---- */
const MI={
  sketch:'<path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/><path d="M14 7l3 3"/>',
  extrude:'<path d="M5 14l7 4 7-4V9l-7 4-7-4z"/><path d="M12 13V3M9 6l3-3 3 3"/>',
  prims:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12L4 7.5M12 12v9"/>',
  fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  move:'<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  scale:'<rect x="4" y="10" width="10" height="10"/><path d="M14 10l6-6M15 4h5v5"/>',
  union:'<rect x="3" y="3" width="11" height="11" rx="1"/><rect x="10" y="10" width="11" height="11" rx="1"/>',
  subtract:'<rect x="3" y="3" width="12" height="12" rx="1"/><rect x="10" y="10" width="11" height="11" rx="1" stroke-dasharray="2 2"/>',
  intersect:'<rect x="3" y="3" width="12" height="12" rx="1" stroke-dasharray="2 2"/><rect x="9" y="9" width="12" height="12" rx="1" stroke-dasharray="2 2"/><rect x="9" y="9" width="6" height="6"/>',
  mirror:'<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 7L3 12l6 5zM15 7l6 5-6 5z"/>',
  color:'<circle cx="12" cy="12" r="8"/><circle cx="9" cy="10" r="1.2"/><circle cx="14" cy="9" r="1.2"/><circle cx="15" cy="14" r="1.2"/>',
  dup:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  del:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  push:'<path d="M5 15l7 4 7-4"/><path d="M5 11l7 4 7-4-7-4z"/><path d="M12 7V2M9 5l3-3 3 3"/>',
  fillet:'<path d="M5 19V9a4 4 0 0 1 4-4h10"/><path d="M5 19h14"/>',
  shell:'<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="8" y="8" width="8" height="8" rx="1"/>',
  selbody:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/>',
  desel:'<rect x="4" y="4" width="16" height="16" rx="3" stroke-dasharray="3 3"/><path d="M9 9l6 6M15 9l-6 6"/>'
};
const LOGO='<path d="M12 2.5l8.2 4.7L12 12 3.8 7.2z" fill="#6fa0ff" stroke="none"/><path d="M3.8 7.2L12 12v9.5l-8.2-4.7z" fill="#ff8a4c" stroke="none"/><path d="M20.2 7.2L12 12v9.5l8.2-4.7z" fill="#c07bff" stroke="none"/>';
/* ---- píldora de herramienta ---- */
/* ---- opciones de Extrude (ventana de la píldora superior) ---- */
function updateTsPill(){renderExCard();if(typeof renderExBar==='function')renderExBar()}
const EX_OPT={
  's:0':'Un lado: extruye en una sola dirección desde el perfil.',
  's:1':'Simétrica: reparte la distancia, mitad a cada lado del perfil.',
  'e:dist':'Distancia: escribe la longitud o arrastra la flecha azul.',
  'e:obj':'Hasta cara: toca una cara plana paralela al perfil y la extrusión llegará hasta ella.',
  'e:all':'Atravesar: extruye hasta cruzar todos los cuerpos en esa dirección.',
  'dist':'Distancia: toca el valor para escribirlo. Un valor negativo extruye al lado contrario.',
  'flip':'Invertir: cambia el sentido de la extrusión.',
  'o:p':'Perfil: la extrusión empieza en el plano del boceto.',
  'o:o':'Desfase: la extrusión empieza a la distancia que escribas del plano del boceto.',
  'o:f':'Desde cara: toca una cara plana paralela al perfil para empezar desde ella.',
  'draft':'Inclinación: ángulo de salida de las paredes, entre −45° y 45°. Con 0° son rectas.',
  'm:auto':'Auto: elige solo entre Nuevo, Unir o Restar según cómo toca la extrusión a los cuerpos.',
  'm:new':'Nuevo: crea un cuerpo independiente.',
  'm:join':'Unir: fusiona la extrusión con el cuerpo que toca.',
  'm:cut':'Restar: quita de los cuerpos la zona que atraviesa la extrusión.',
  'm:intersect':'Intersecar: conserva solo la zona donde la extrusión y el cuerpo coinciden.'
};
function exHint(T){
  if(T.type!=='extrude')return {opt:'Toca el valor y escribe la distancia, o arrastra la flecha azul.',warn:''};
  const N={new:'Nuevo',join:'Unir',cut:'Restar',intersect:'Intersecar'};
  const eff=T.eff||'new',sug=T.sug||'new',hasB=visEntries().length>0;
  const warns=[];
  const opt=T.lastOpt?EX_OPT[T.lastOpt]||'':'';
  let op='';
  if(T.mode==='auto')op='Auto eligió «'+N[eff]+'»: '+({new:'la extrusión no toca ningún cuerpo, se crea uno nuevo.',join:'la extrusión toca un cuerpo y se une a él.',cut:'la extrusión entra en un cuerpo y le quita material.'}[eff]||'');
  else op=EX_OPT['m:'+T.mode]||'';
  if(T.mode==='new'){
    if(sug==='cut')warns.push('Se superpone con un cuerpo: quedarán dos cuerpos cruzados. Usa Restar para hacer un hueco o Unir para fusionarlos.');
    else if(sug==='join')warns.push('Toca otro cuerpo pero no se unirá. Usa Unir si quieres fusionarlos.');
  }else if(T.mode==='join'){
    if(!hasB)warns.push('No hay cuerpos para unir: se creará un cuerpo nuevo.');
    else if(!(T.joined||[]).length)warns.push('No toca ningún cuerpo: se creará como cuerpo nuevo.');
    else if(sug==='cut')warns.push('La extrusión entra en el cuerpo y Unir no quita material. Para hacer un hueco usa Restar.');
  }else if(T.mode==='cut'){
    if(!hasB)warns.push('No hay cuerpos de los que restar.');
    else if(sug==='join')warns.push('Solo toca el cuerpo por una cara, no lo atraviesa: no quitará material. Usa Unir o invierte la dirección.');
    else if(sug!=='cut')warns.push('No atraviesa ningún cuerpo: no restará nada. Aumenta la distancia o cambia la dirección.');
  }else if(T.mode==='intersect'){
    if(!hasB)warns.push('No hay cuerpos para intersecar.');
    else if(sug!=='cut')warns.push('No se cruza con ningún cuerpo: no habrá resultado.');
  }
  if((T.extent==='all'||T.extent==='obj'||T.pick==='to'||T.pick==='from'||T.startMode==='face')&&!hasB)warns.push('Esta opción necesita un cuerpo existente y no hay ninguno.');
  if(T.sym&&T.extent==='obj')warns.push('Simétrica no se combina con Hasta cara: se usará Distancia.');
  if(T.extent==='all'&&T.mode==='new'&&hasB)warns.push('Atravesar sin restar no corta nada: elige Restar para perforar.');
  if(T.draft&&T.extent==='all')warns.push('La inclinación puede fallar al atravesar cuerpos grandes.');
  return {opt,op,warn:warns.join(' ')};
}
function renderExCard(){
  const c=$('#exCard'),T=M3.ts;if(!c)return;
  if(!T||!exCardOpen){c.classList.remove('on');c.innerHTML='';return}
  const row=(label,items)=>`<div class="exr"><small>${label}</small><div class="exs">${items.map(([k,l,on])=>`<button class="${on?'on':''}" data-x="${k}">${l}</button>`).join('')}</div></div>`;
  let h='';
  if(T.type==='extrude'){
    h=row('Resultado',[['m:auto','Auto'+(T.mode==='auto'?' · '+({new:'Nuevo',join:'Unir',cut:'Restar',intersect:'Intersecar'}[T.eff]||''):''),T.mode==='auto'],['m:new','Nuevo',T.mode==='new'],['m:join','Unir',T.mode==='join'],['m:cut','Restar',T.mode==='cut'],['m:intersect','Intersecar',T.mode==='intersect']])
     +row('Lados',[['s:0','Un lado',!T.sym],['s:1','Simétrica',T.sym]])
     +row('Extensión',[['e:dist','Distancia',T.extent==='dist'],['e:obj','Hasta cara',T.extent==='obj'||T.pick==='to'],['e:all','Atravesar',T.extent==='all']])
     +row('Distancia',[['dist',fc(T.dist)+' cm']])
     +row('Dirección',[['flip','Invertir']])
     +row('Inicio',[['o:p','Perfil',!T.start],['o:o','Desfase'+(T.start&&T.startMode!=='face'?' '+fc(T.start)+' cm':''),!!T.start&&T.startMode!=='face'],['o:f','Desde cara',T.startMode==='face'||T.pick==='from']])
     +row('Inclinación',[['draft',(T.draft||0)+'°']]);
  }else h=row('Distancia',[['dist',fc(T.dist)+' cm']]);
  const motor=CADK.status==='ready'?'':CADK.status==='error'?`<p class="exerr">Motor 3D no disponible: ${esc(CADK.message)}</p><button data-x="retry">Reintentar</button>`:'<p>Cargando motor 3D…</p>';
  const hh=exHint(T);
  const box=(txt,col,bg)=>txt?`<div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:${bg};color:${col};font-size:11.5px;line-height:1.4;text-align:left">${esc(txt)}</div>`:'';
  c.innerHTML=motor+(T.err?`<p class="exerr">${esc(T.err)}</p>`:'')+h
    +box(hh.opt,'#cfd6ee','rgba(47,107,255,.14)')+box(hh.op&&hh.op!==hh.opt?hh.op:'','#b9bccb','rgba(255,255,255,.05)')+box(hh.warn?'⚠ '+hh.warn:'','#ffc27a','rgba(255,160,60,.14)')
    +'<p>Pulsa ✓ para confirmar o ✕ para cancelar.</p>';
  c.classList.add('on');
  c.querySelectorAll('[data-x]').forEach(b=>b.onclick=e=>{e.stopPropagation();exPick(b.dataset.x,b)});
}
function exPick(k,el){
  const T=M3.ts;if(!T)return;
  if(k!=='retry')T.lastOpt=k;
  if(k==='retry'){CADK.status='idle';tsPreview();refresh();return}
  const calc=(value,unit,fn)=>openCalc({anchor:el,value,unit,onOk:v=>{fn(v);tsBase();tsPreview()}});
  if(k==='dist')return calc(T.dist,'mm',v=>{T.dist=v;if(T.extent==='all')T.extent='dist'});
  if(k==='o:o')return calc(T.start||0,'mm',v=>{T.start=v;T.startMode=null;if(T.extent==='obj')T.extent='dist'});
  if(k==='draft')return calc(T.draft||0,'°',v=>{T.draft=clamp(v,-45,45)});
  if(k.startsWith('m:'))T.mode=k.slice(2);
  else if(k==='s:0'||k==='s:1'){T.sym=k==='s:1';if(T.sym&&T.extent==='obj')T.extent='dist'}
  else if(k==='e:dist')T.extent='dist';
  else if(k==='e:all'){if(visEntries().length)T.extent='all'}
  else if(k==='e:obj'||k==='o:f'){
    if(!visEntries().length)return;
    T.pick=k==='e:obj'?'to':'from';exCardOpen=false;renderExCard();return;
  }
  else if(k==='flip')T.dist=-T.dist;
  else if(k==='o:p'){T.start=0;T.startMode=null}
  tsBase();tsPreview();
}

/* ---- flecha de extrusión ---- */
function gizmoGeom(C){
  const T=M3.ts;if(!T||!T.base)return null;
  return {kind:'dist',c:V.add(T.base.p,V.mul(T.base.n,T.dist*(T.sym?.5:1))),n:T.base.n,L:cam.dist*.2};
}
function draftGeom(){
  const T=M3.ts;
  if(!T||T.type!=='extrude'||!T.base||!T.prismEntry||!T.pv)return null;
  const P=PLANES[resolveProfile(T.specs[0].f,project.sketches).plane],u=P.u,n=T.base.n;
  const top=V.add(T.base.p,V.mul(n,T.dist*(T.sym?.5:1)));
  let mx=-1e9;T.prismEntry.mesh.bboxPts.forEach(q=>{mx=Math.max(mx,V.dot(q,u))});
  const c=V.add(top,V.mul(u,mx-V.dot(top,u)));
  return {kind:'draft',c,n:u,L:cam.dist*.1};
}
function gizmoHit(x,y){
  if(!M3.ts)return null;
  const R=M3.labelRect,AR=M3.arrowRect,DR=M3.draftRect;
  if(DR&&distSeg(x,y,DR.a,DR.b)<24)return {kind:'draft'};
  if(R&&x>=R.x-6&&x<=R.x+R.w+6&&y>=R.y-6&&y<=R.y+R.h+6)return {kind:'label'};
  if(AR&&distSeg(x,y,AR.a,AR.b)<26)return {kind:'dist'};
  return null;
}
function dragStart(h,x,y){
  const C=getCam(cam,W,H),T=M3.ts,G=h.kind==='draft'?draftGeom():gizmoGeom(C);
  if(h.kind==='draft'&&!G)return;
  if(h.kind==='dist'&&GLV.on&&(T.type==='offset'||(T.prismEntry&&CADK.status==='ready'))){
    try{
      if(T.type==='offset'){if(!T.ghost)T.ghost=offsetGhost(T);T.dist0=10;glPreview({entry:T.ghost,ghost:true,hide:[]})}
      else{T.dist0=T.distC||T.dist||10;glPreview({entry:T.prismEntry,ghost:true,hide:[]})}
      T.fast=true;
    }catch(e){T.fast=false}
  }
  M3.drag={h,x0:x,y0:y,G,C,moved:false,start:h.kind==='draft'?(T.draft||0):T.dist};
}
function dragMove(x,y){
  const D=M3.drag;if(!D)return;
  const T=M3.ts,C=D.C,G=D.G,S=p=>scr(toCam(p,C),C);
  if(D.h.kind==='label'){if(Math.hypot(x-D.x0,y-D.y0)>8)D.moved=true;return}
  D.moved=true;
  if(D.h.kind==='draft'){
    const A=S(G.c),B=S(V.add(G.c,V.mul(G.n,G.L))),dx=B[0]-A[0],dy=B[1]-A[1],l2=dx*dx+dy*dy||1;
    const delta=((x-D.x0)*dx+(y-D.y0)*dy)/l2*G.L,dd=Math.max(1,Math.abs(T.dist*(T.sym?.5:1)));
    let a=D.start+Math.atan(delta/dd)*180/PI;a=clamp(a,-45,45);
    if(snapOn)a=Math.round(a);
    T.draft=a;tsSchedule();updateTsPill();return;
  }
  const A=S(G.c),B=S(V.add(G.c,V.mul(G.n,G.L))),dx=B[0]-A[0],dy=B[1]-A[1],l2=dx*dx+dy*dy||1;
  let d=D.start+((x-D.x0)*dx+(y-D.y0)*dy)/l2*G.L/(T.sym?.5:1);
  if(snapOn)d=Math.round(d);
  T.dist=d;if(T.extent==='all')T.extent='dist';tsBase();
  if(T.fast&&GLV.on&&Math.abs(T.dist0)>1e-6){GLV.pvM=scaleMatrix(T.base.p,T.base.n,T.dist/T.dist0);draw()}else tsSchedule();
  updateTsPill();
}
function dragEnd(){
  const D=M3.drag,T=M3.ts;if(!D)return;M3.drag=null;
  if(!T){refresh();return}
  if(D.h.kind==='label'){if(!D.moved)openCalc({anchor:null,value:T.dist,unit:'mm',onOk:v=>{T.dist=v;if(T.extent==='all')T.extent='dist';tsBase();tsPreview()}});draw();return}
  T.fast=null;tsPreview();refresh();
}

/* ---- opciones de Extrude: aplicar y alcance ---- */
let exCardOpen=false;
function exThroughAll(T){
  const prof=resolveProfile(T.specs[0].f,project.sketches),n=PLANES[prof.plane].n,dir=T.dist<0?-1:1;
  let far=0;
  visEntries().forEach(({e})=>{const b=e.mesh.bbox;for(let i=0;i<8;i++){const p=[0,1,2].map(k=>(i>>k&1)?b.max[k]:b.min[k]),h=V.dot(p,n)-(T.start||0);far=Math.max(far,T.sym?Math.abs(h)*2:h*dir)}});
  if(far<=1e-6){T.extent='dist';toast('No hay ningún cuerpo en esa dirección',3000,true);return}
  T.dist=dir*(far+((T.mode==='cut'||T.mode==='auto')?1:0));
}
function tsTap(x,y,C){
  const T=M3.ts;
  if(exCardOpen){exCardOpen=false;renderExCard();return}
  if(T.pick){
    const hit=pickSolid(x,y,C);
    if(!hit||hit.type!=='face'){toast('Toca una cara plana de un cuerpo',3000,true);return}
    const f=SB[hit.b].mesh.faces[hit.i],n=PLANES[resolveProfile(T.specs[0].f,project.sketches).plane].n;
    if(!f.normal||Math.abs(V.dot(f.normal,n))<.999){toast('La cara debe ser plana y paralela al perfil',3500,true);return}
    const h=V.dot(f.centroid,n);
    if(T.pick==='to'){if(Math.abs(h-T.start)<1e-6){toast('Esa cara está en el inicio',3000,true);return}T.dist=h-T.start;T.sym=false;T.extent='obj'}
    else{T.start=h;T.startMode='face'}
    T.pick=null;tsBase();tsPreview();return;
  }
  tsApply();
}

/* ---- manipuladores (flechas y anillos) ---- */
function offsetGhost(T){
  const e=SB[T.body],fm=subMap(e.shape,'FACE');let sh=null;
  T.faces.forEach(i=>{const n=e.mesh.faces[i].normal,p=ocPrism(fm.get(i),[n[0]*10,n[1]*10,n[2]*10]);sh=sh?opBool('union',sh,p):p});
  return makeEntry(sh,true);
}
function scaleMatrix(p,n,k){
  const T=GLV.T,a=k-1,m=[1+a*n[0]*n[0],a*n[0]*n[1],a*n[0]*n[2],a*n[1]*n[0],1+a*n[1]*n[1],a*n[1]*n[2],a*n[2]*n[0],a*n[2]*n[1],1+a*n[2]*n[2]];
  const t=[p[0]-(m[0]*p[0]+m[1]*p[1]+m[2]*p[2]),p[1]-(m[3]*p[0]+m[4]*p[1]+m[5]*p[2]),p[2]-(m[6]*p[0]+m[7]*p[1]+m[8]*p[2])];
  return new T.Matrix4().set(m[0],m[1],m[2],t[0],m[3],m[4],m[5],t[1],m[6],m[7],m[8],t[2],0,0,0,1);
}
/* ---- visor WebGL (Three.js) con respaldo Canvas ---- */
const GLV={on:false,loading:false,err:'',T:null,r:null,scene:null,cam3:null,objs:{},pv:null,ov:{},key:{}};
async function glInit(){
  if(GLV.on||GLV.loading)return;GLV.loading=true;
  try{
    const THREE_CDN='https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',thrLocal=await localLib('three.module.js');
    let T;
    try{T=await import(thrLocal||THREE_CDN)}catch(e){if(!thrLocal)throw e;T=await import(THREE_CDN)}
    const cvg=$('#gl'),r=new T.WebGLRenderer({canvas:cvg,antialias:true,alpha:true});
    r.setPixelRatio(dpr);r.setSize(W||1,H||1,false);r.setClearColor(0x000000,0);
    const scene=new T.Scene(),cam3=new T.PerspectiveCamera(45,1,1,1000);
    scene.add(new T.HemisphereLight(0xffffff,0x6b707c,1.0));
    const dl=new T.DirectionalLight(0xffffff,.78);dl.position.set(-.5,.8,1);cam3.add(dl);
    const dl2=new T.DirectionalLight(0xdfe6ff,.28);dl2.position.set(.9,-.3,.4);cam3.add(dl2);
    scene.add(cam3);
    GLV.T=T;GLV.r=r;GLV.scene=scene;GLV.cam3=cam3;GLV.on=true;GLV.err='';
  }catch(e){GLV.err=(e&&e.message)||String(e);GLV.on=false}
  GLV.loading=false;try{renderSettings()}catch(e){}draw();
}
function glResize(){if(GLV.on){GLV.r.setPixelRatio(dpr);GLV.r.setSize(W,H,false)}}
function glDispose(o){o.grp.removeFromParent();o.geo.dispose();o.lg.dispose();o.mat.dispose();o.lines.material.dispose()}
function glBuild(e,color,ghost){
  const T=GLV.T,m=e.mesh,n=m.triCount,pos=new Float32Array(n*9),nr=new Float32Array(n*9);let o=0;
  m.faces.forEach(fc=>{for(let i=0;i<fc.pos.length;i++)pos[o+i]=fc.pos[i];nr.set(fc.vn,o);o+=fc.pos.length});
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(nr,3));
  const gh=ghost===true?'blue':ghost;
  const mat=new T.MeshStandardMaterial({color:new T.Color(gh?(gh==='red'?'#ff8f86':'#7fa8ff'):bodyColor(color)),metalness:0,roughness:.62,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,transparent:!!gh,opacity:gh?.58:1,depthWrite:!gh,side:gh?T.DoubleSide:T.FrontSide,emissive:new T.Color(gh?(gh==='red'?0x4a1410:0x10286a):0x000000)});
  const mesh=new T.Mesh(geo,mat),segs=[];
  m.edges.forEach(ed=>{if(ed.soft)return;for(let i=0;i<ed.pts.length-1;i++)segs.push(...ed.pts[i],...ed.pts[i+1])});
  const lg=new T.BufferGeometry();lg.setAttribute('position',new T.BufferAttribute(new Float32Array(segs),3));
  const lines=new T.LineSegments(lg,new T.LineBasicMaterial({color:gh?(gh==='red'?0xffd2cc:0xdfeaff):0x2a2d36}));
  const grp=new T.Group();grp.add(mesh,lines);grp.matrixAutoUpdate=false;GLV.scene.add(grp);
  return {grp,mesh,lines,mat,geo,lg,src:e,ghost:gh||false};
}
function glWire(o){
  if(!o||!o.mesh)return;
  o.mesh.visible=!wire;
  o.lines.material.depthTest=!wire;
  o.lines.material.color.set(wire?(o.ghost?0xdfeaff:0xbcd0ff):(o.ghost?(o.ghost==='red'?0xffd2cc:0xdfeaff):0x2a2d36));
  o.lines.renderOrder=wire?2:0;
}
function glPreview(pv){
  if(!GLV.on)return;GLV.pvM=null;
  if(GLV.pv){glDispose(GLV.pv);GLV.pv=null}
  (GLV.pvx||[]).forEach(glDispose);GLV.pvx=[];
  if(pv){
    GLV.pv=Object.assign(glBuild(pv.entry,pv.color||BODY_DEF,pv.ghost?(pv.tint||true):false),{hide:pv.hide||[]});
    (pv.extras||[]).forEach(x=>{try{GLV.pvx.push(glBuild(x.entry,x.color,false))}catch(er){}});
  }
}
function glOverlay(name,e,faces,color,op){
  const T=GLV.T,k=name+':'+(e?e.ver+'|'+faces.join():'');
  if(GLV.key[name]===k)return;GLV.key[name]=k;
  if(GLV.ov[name]){GLV.ov[name].removeFromParent();GLV.ov[name].geometry.dispose();GLV.ov[name]=null}
  if(!e||!faces.length)return;
  let n=0;faces.forEach(i=>n+=e.mesh.faces[i].pos.length);
  const pos=new Float32Array(n);let o=0;faces.forEach(i=>{const p=e.mesh.faces[i].pos;for(let j=0;j<p.length;j++)pos[o+j]=p[j];o+=p.length});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color,transparent:true,opacity:op,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  GLV.scene.add(m);GLV.ov[name]=m;
}
function glSync(){
  const T=GLV.T,ids=new Set(),S=M3.sel,hide=new Set((GLV.pv&&GLV.pv.hide)||[]);
  bodiesList().forEach(b=>{
    const e=SB[b.id];if(!e||!e.mesh)return;ids.add(b.id);
    let o=GLV.objs[b.id];
    if(!o||o.src!==e){if(o)glDispose(o);o=GLV.objs[b.id]=glBuild(e,bodyColor(b.color))}
    o.mat.color.set(bodyColor(b.color));
    const selB=S.type==='body'&&S.bodies.includes(b.id);
    o.mat.emissive.set(selB?0x1b3a8a:0x000000);
    o.grp.visible=b.visible!==false&&!hide.has(b.id);
    glWire(o);
    const mv=M3.ts&&M3.ts.type==='move'&&M3.ts.bodies.includes(b.id)&&GLV.dragM;
    if(mv){o.grp.matrix.copy(GLV.dragM)}else o.grp.matrix.identity();
    o.grp.matrixWorldNeedsUpdate=true;
  });
  Object.keys(GLV.objs).forEach(id=>{if(!ids.has(id)){glDispose(GLV.objs[id]);delete GLV.objs[id]}});
  const e0=S.bodies.length?SB[S.bodies[0]]:null;
  glOverlay('sel',S.type==='face'?e0:null,S.type==='face'?S.faces:[],0x4a74ff,.55);
  const H0=M3.hover;
  glOverlay('hov',H0&&H0.type==='face'&&!M3.ts?SB[H0.b]:null,H0&&H0.type==='face'?[H0.i]:[],0xffb03c,.35);
}
function glRender(C){
  if(!GLV.on)return;
  glSync();
  const T=GLV.T,c3=GLV.cam3;
  c3.fov=2*Math.atan((H/2)/C.focal)*180/PI;c3.aspect=W/H;c3.near=Math.max(.02,cam.dist*.01);c3.far=Math.max(5000,cam.dist*60);c3.updateProjectionMatrix();
  c3.position.set(C.eye[0],C.eye[1],C.eye[2]);
  c3.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(...C.r),new T.Vector3(...C.u),new T.Vector3(-C.f[0],-C.f[1],-C.f[2])));
  c3.updateMatrixWorld(true);
  if(GLV.pv){if(GLV.pvM)GLV.pv.grp.matrix.copy(GLV.pvM);else GLV.pv.grp.matrix.identity();GLV.pv.grp.matrixWorldNeedsUpdate=true;GLV.pv.grp.visible=true;glWire(GLV.pv)}
  (GLV.pvx||[]).forEach(glWire);
  GLV.r.render(GLV.scene,c3);
}
/* ---- respaldo Canvas 2D (sin WebGL) ---- */
function drawSolids(g,C,o){
  const TH=!!(o&&o.thumb);
  if(GLV.on&&!TH)return;
  const wr=TH?false:wire;
  let list=visEntries();const pvx=TH?null:(M3.ts&&M3.ts.pv);
  if(pvx){const hide=new Set(pvx.hide||[]);list=list.filter(({b})=>!hide.has(b.id));(pvx.extras||[]).forEach((x,i)=>list.push({b:{id:'__px'+i,color:bodyColor(x.color)},e:x.entry}));list.push({b:{id:'__pv',color:pvx.ghost?(pvx.tint==='red'?'#ff8f86':'#7fa8ff'):BODY_DEF},e:pvx.entry})}
  if(!list.length)return;
  const E=C.eye,tri=[],S=TH?{type:'none',bodies:[],faces:[],edges:[]}:M3.sel;
  list.forEach(({b,e})=>{
    const base=bodyColor(b.color).match(/\w\w/g).map(h=>parseInt(h,16));
    const selB=S.type==='body'&&S.bodies.includes(b.id);
    e.mesh.faces.forEach(fc=>{
      const isSel=selB||(S.type==='face'&&S.bodies[0]===b.id&&S.faces.includes(fc.idx));
      const isHov=!TH&&!isSel&&M3.hover&&M3.hover.type==='face'&&M3.hover.b===b.id&&M3.hover.i===fc.idx;
      const p=fc.pos,nr=fc.nrm;
      for(let i=0;i<fc.n;i++){
        const o9=i*9,mx=(p[o9]+p[o9+3]+p[o9+6])/3-E[0],my=(p[o9+1]+p[o9+4]+p[o9+7])/3-E[1],mz=(p[o9+2]+p[o9+5]+p[o9+8])/3-E[2];
        if(nr[i*3]*mx+nr[i*3+1]*my+nr[i*3+2]*mz>=0)continue;
        const sc=[],zz=[];let ok=true,zs=0;
        for(let v=0;v<3;v++){
          const dx=p[o9+v*3]-E[0],dy=p[o9+v*3+1]-E[1],dz=p[o9+v*3+2]-E[2],z=dx*C.f[0]+dy*C.f[1]+dz*C.f[2];
          if(z<NEAR){ok=false;break}
          sc.push(C.W/2+(dx*C.r[0]+dy*C.r[1]+dz*C.r[2])/z*C.focal,C.H/2-(dx*C.u[0]+dy*C.u[1]+dz*C.u[2])/z*C.focal);zs+=z;zz.push(z);
        }
        if(!ok)continue;
        const vv=fc.vn,ax=(vv[o9]+vv[o9+3]+vv[o9+6])/3,ay=(vv[o9+1]+vv[o9+4]+vv[o9+7])/3,az=(vv[o9+2]+vv[o9+5]+vv[o9+8])/3,al=Math.hypot(ax,ay,az)||1;
        tri.push({z:zs/3,sc,zz,k:.42+.58*Math.max(0,(ax*LIGHT[0]+ay*LIGHT[1]+az*LIGHT[2])/al),s:isSel?2:isHov?1:0,base});
      }
    });
  });
  tri.sort((a,b)=>b.z-a.z);
  g.save();g.lineJoin='round';g.lineWidth=.8;
  if(!wr)tri.forEach(t=>{
    let [r,gg,b]=t.base;if(t.s===2){r=74;gg=116;b=255}else if(t.s===1){r=255;gg=176;b=60}
    const col=`rgb(${Math.min(255,r*t.k|0)},${Math.min(255,gg*t.k|0)},${Math.min(255,b*t.k|0)})`;
    g.fillStyle=col;g.strokeStyle=col;g.beginPath();g.moveTo(t.sc[0],t.sc[1]);g.lineTo(t.sc[2],t.sc[3]);g.lineTo(t.sc[4],t.sc[5]);g.closePath();g.fill();g.stroke();
  });
  g.strokeStyle=wr?'#bcd0ff':'#10121a';g.lineWidth=wr?1.4:TH?.8:1.2;g.beginPath();
  /* buffer de profundidad: las aristas ocultas detrás del sólido no se dibujan */
  let zb=null;const ZW=Math.ceil(C.W),ZH=Math.ceil(C.H);
  if(!wr&&ZW>0&&ZH>0&&ZW*ZH<=1500000){
    zb=new Float32Array(ZW*ZH).fill(1e30);
    tri.forEach(t=>{
      const s=t.sc,x0=s[0],y0=s[1],x1=s[2],y1=s[3],x2=s[4],y2=s[5];
      const den=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);if(Math.abs(den)<1e-9)return;
      const i0=1/t.zz[0],i1=1/t.zz[1],i2=1/t.zz[2];
      const bx0=Math.max(0,Math.floor(Math.min(x0,x1,x2))),bx1=Math.min(ZW-1,Math.ceil(Math.max(x0,x1,x2)));
      const by0=Math.max(0,Math.floor(Math.min(y0,y1,y2))),by1=Math.min(ZH-1,Math.ceil(Math.max(y0,y1,y2)));
      for(let y=by0;y<=by1;y++)for(let x=bx0;x<=bx1;x++){
        const px=x+.5,py=y+.5;
        const a=((y1-y2)*(px-x2)+(x2-x1)*(py-y2))/den,b=((y2-y0)*(px-x2)+(x0-x2)*(py-y2))/den,c=1-a-b;
        if(a<-.02||b<-.02||c<-.02)continue;
        const z=1/(a*i0+b*i1+c*i2),ix=y*ZW+x;
        if(z<zb[ix])zb[ix]=z;
      }
    });
  }
  const vis=(x,y,z)=>{
    if(!zb)return true;
    const ix=Math.round(x),iy=Math.round(y);
    if(ix<0||iy<0||ix>=ZW||iy>=ZH)return true;
    let m=zb[iy*ZW+ix];
    if(ix>0)m=Math.min(m,zb[iy*ZW+ix-1]);if(ix<ZW-1)m=Math.min(m,zb[iy*ZW+ix+1]);
    if(iy>0)m=Math.min(m,zb[(iy-1)*ZW+ix]);if(iy<ZH-1)m=Math.min(m,zb[(iy+1)*ZW+ix]);
    return z<=m*1.01+.05;
  };
  list.forEach(({e})=>e.mesh.edges.forEach(ed=>{
    if(ed.soft)return;
    for(let k=0;k<ed.pts.length-1;k++){
      const a=toCam(ed.pts[k],C),c=toCam(ed.pts[k+1],C);if(a[2]<NEAR||c[2]<NEAR)continue;
      const A=scr(a,C),B=scr(c,C);
      if(!zb){g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);continue}
      const len=Math.hypot(B[0]-A[0],B[1]-A[1]),n=Math.min(300,Math.max(1,Math.ceil(len/2))),ia=1/a[2],ib=1/c[2];
      let on=false;
      for(let s=0;s<=n;s++){
        const t=s/n,x=A[0]+(B[0]-A[0])*t,y=A[1]+(B[1]-A[1])*t,z=1/(ia+(ib-ia)*t);
        if(vis(x,y,z)){if(!on){g.moveTo(x,y);on=true}else g.lineTo(x,y)}else on=false;
      }
    }
  }));
  g.stroke();g.restore();
}
/* ---- superposición 2D: aristas, flechas y anillos ---- */
function drawM3Overlay(g,C,o){
  M3.labelRect=null;M3.draftRect=null;
  const S=M3.sel;
  const seg=(pts,col,w)=>{g.beginPath();let on=false;for(let k=0;k<pts.length;k++){const q=toCam(pts[k],C);if(q[2]<NEAR){on=false;continue}const p=scr(q,C);if(!on){g.moveTo(p[0],p[1]);on=true}else g.lineTo(p[0],p[1])}g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.stroke()};
  g.save();
  if(S.type==='edge'&&SB[S.bodies[0]])S.edges.forEach(i=>{const ed=SB[S.bodies[0]].mesh.edges[i];if(ed)seg(ed.pts,'#ffb03c',3.4)});
  if(M3.hover&&M3.hover.type==='edge'&&SB[M3.hover.b]&&!M3.ts){const ed=SB[M3.hover.b].mesh.edges[M3.hover.i];if(ed)seg(ed.pts,'rgba(255,176,60,.8)',2.4)}
  if(S.type==='body')S.bodies.forEach(id=>{const e=SB[id];if(e)e.mesh.edges.filter(ed=>!ed.soft).forEach(ed=>seg(ed.pts,'rgba(120,160,255,.95)',1.6))});
  if(M3.ts&&M3.ts.type==='extrude'&&!M3.ts.pv){
    const T=M3.ts,a=(T.start||0)-(T.sym?T.dist/2:0),b=a+T.dist;
    T.specs.forEach(sp=>{
      const pr=resolveProfile(sp.f,project.sketches);if(!pr)return;const P=PLANES[pr.plane];
      [pr.outer,...pr.holes].forEach(L=>{
        const pts=L.kind==='circle'?sample({type:'circle',cx:L.cx,cy:L.cy,r:L.r},48).pts:L.pts;
        [a,b].forEach(off=>seg([...pts,pts[0]].map(q=>planePt(P,q[0],q[1],off)),'rgba(110,160,255,.95)',2));
        const step=Math.max(1,Math.ceil(pts.length/8));
        for(let i=0;i<pts.length;i+=step)seg([planePt(P,pts[i][0],pts[i][1],a),planePt(P,pts[i][0],pts[i][1],b)],'rgba(110,160,255,.7)',1.4);
      });
    });
  }
  const G=gizmoGeom(C);
  if(G){
    const Sp=p=>{const q=toCam(p,C);return q[2]<NEAR?null:scr(q,C)};
    if(G.kind==='dist'){
      const tipW=V.add(G.c,V.mul(G.n,G.L)),A=Sp(G.c),B=Sp(tipW);
      if(A&&B){
        /* flecha maciza estilo Shapr3D, nace en la cara que se mueve */
        let ux=B[0]-A[0],uy=B[1]-A[1];const l=Math.hypot(ux,uy)||1,sg=M3.ts.dist<0?-1:1;ux=ux/l*sg;uy=uy/l*sg;
        const P=(t,w)=>[A[0]+ux*t-uy*w,A[1]+uy*t+ux*w];
        g.beginPath();[[2,3.5],[30,3.5],[30,13],[56,0],[30,-13],[30,-3.5],[2,-3.5]].forEach(([t,w],i)=>{const p=P(t,w);i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])});g.closePath();
        g.lineJoin='round';g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=6;g.fillStyle='#2f7bff';g.fill();g.shadowBlur=0;g.strokeStyle='#cfe0ff';g.lineWidth=1.2;g.stroke();
        M3.arrowRect={a:[A[0],A[1]],b:P(56,0)};
        const txt=fc(M3.ts.dist)+' cm';g.font='700 13px -apple-system,Roboto,sans-serif';const w=g.measureText(txt).width+18,lx=Math.min(o&&o.W?o.W-w-8:A[0]+ux*30+22,A[0]+ux*30+22),ly=A[1]+uy*30-14;
        g.fillStyle='rgba(18,20,26,.96)';g.strokeStyle='#fff';g.lineWidth=1.2;g.beginPath();if(g.roundRect)g.roundRect(lx,ly,w,28,9);else g.rect(lx,ly,w,28);g.fill();g.stroke();
        g.fillStyle='#fff';g.textBaseline='middle';g.fillText(txt,lx+9,ly+14.5);M3.labelRect={x:lx,y:ly,w,h:28};
      }
    }
    const G2=draftGeom();
    if(G2){
      const A2=Sp(G2.c),B2=Sp(V.add(G2.c,V.mul(G2.n,G2.L)));
      if(A2&&B2){
        let ux=B2[0]-A2[0],uy=B2[1]-A2[1];const l=Math.hypot(ux,uy)||1;ux/=l;uy/=l;
        const P2=(t,w)=>[A2[0]+ux*t-uy*w,A2[1]+uy*t+ux*w];
        g.beginPath();[[2,2.5],[20,2.5],[20,9],[38,0],[20,-9],[20,-2.5],[2,-2.5]].forEach(([t,w],i)=>{const p=P2(t,w);i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])});g.closePath();
        g.lineJoin='round';g.shadowColor='rgba(0,0,0,.4)';g.shadowBlur=5;g.fillStyle='#8fb0ff';g.fill();g.shadowBlur=0;g.strokeStyle='#e6eeff';g.lineWidth=1;g.stroke();
        M3.draftRect={a:[A2[0],A2[1]],b:P2(38,0)};
        const dt=((M3.ts.draft||0)+'').replace(/\.0+$/,'')+'°';g.font='700 11px -apple-system,Roboto,sans-serif';
        const w2=g.measureText(dt).width+14,lx2=A2[0]+ux*20-w2/2,ly2=A2[1]+uy*20-30;
        g.fillStyle='rgba(18,20,26,.94)';g.strokeStyle='#8fb0ff';g.lineWidth=1;g.beginPath();if(g.roundRect)g.roundRect(lx2,ly2,w2,20,7);else g.rect(lx2,ly2,w2,20);g.fill();g.stroke();
        g.fillStyle='#fff';g.textBaseline='middle';g.fillText(dt,lx2+7,ly2+10.5);
      }
    }
  }
  g.restore();
  if(typeof placeExBadge==='function')placeExBadge();
  const st=$('#stat');if(st&&st.dataset.v!==m3Info()){st.dataset.v=m3Info();st.textContent=m3Info();st.classList.toggle('on',bodiesList().length>0||M3.sel.type!=='none')}
}
/* ---- panel de elementos ---- */
function bodiesHTML(){
  const L=bodiesList();if(!L.length)return '';
  const S=M3.sel;let h='<div class="isec">CUERPOS</div>';
  L.filter(b=>!b.used).forEach(b=>{
    const e=SB[b.id],on=S.type==='body'&&S.bodies.includes(b.id);
    h+=`<div class="ir ${on?'on':''}" data-sb="${b.id}"><button class="chk ${on?'on':''}" data-sbc="${b.id}"></button><span class="t" style="color:${b.color||'#9db0d6'}">▣</span><div class="nm">${esc(b.name)}<small>${e?(Math.round(e.volume/10)/100)+' cm³ · '+e.mesh.faces.length+' caras':esc(b.err||'sin reconstruir')}</small></div><button class="eye ${b.visible===false?'off':''}" data-sbe="${b.id}">◉</button></div>`;
  });
  const used=L.filter(b=>b.used);
  if(used.length){h+='<div class="isec">CUERPOS USADOS</div>';used.forEach(b=>{h+=`<div class="ir" data-sb="${b.id}"><span class="t">▢</span><div class="nm">${esc(b.name)}<small>herramienta de resta/intersección</small></div><button class="eye ${b.visible===false?'off':''}" data-sbe="${b.id}">◉</button></div>`})}
  return h;
}
function bindBodyRows(){
  $$('#ilist [data-sb]').forEach(r=>r.onclick=e=>{
    if(e.target.closest('.eye'))return;
    const multi=!!e.target.closest('.chk')||e.shiftKey;sel=null;sels=[];m3SelBody(r.dataset.sb,multi);refresh();
  });
  $$('#ilist [data-sbe]').forEach(b=>b.onclick=e=>{e.stopPropagation();const x=bodiesList().find(q=>q.id===b.dataset.sbe);if(x){x.visible=x.visible===false;checkpoint();refresh()}});
}

/* ---- pruebas reales del modelador ---- */

function renderSettings(){
  const sw=(k,l,sub)=>`<div class="set-row"><div class="set-t"><b>${l}</b>${sub?`<small>${sub}</small>`:''}</div><button class="sw ${SET[k]?'on':''}" data-sw="${k}" aria-label="${l}"><i></i></button></div>`;
  const st=(k,l,sub,val)=>`<div class="set-row"><div class="set-t"><b>${l}</b>${sub?`<small>${sub}</small>`:''}</div><div class="stp"><button data-st="${k}" data-d="-1">−</button><span>${val}</span><button data-st="${k}" data-d="1">+</button></div></div>`;
  const seg=(k,l,sub,opts)=>`<div class="set-row"><div class="set-t"><b>${l}</b>${sub?`<small>${sub}</small>`:''}</div><div class="seg">${opts.map(([v,t])=>`<button class="${SET[k]===v?'on':''}" data-sg="${k}" data-v="${v}">${t}</button>`).join('')}</div></div>`;
  const nP=db.projects.length;
  $('#settings').innerHTML=`
  <div class="set-card"><h4>Dibujo</h4>
    ${sw('snap','Imán','Ajusta a puntos y a la cuadrícula')}
    ${sw('grid','Rejilla visible','Al abrir un proyecto')}
    ${sw('axis','Ejes visibles','Al abrir un proyecto')}
    ${sw('auto','Auto-restricciones','Horizontal, vertical y coincidente al dibujar')}
  </div>
  <div class="set-card"><h4>Cursor de precisión</h4>
    ${st('dy','Distancia al dedo','Separación entre el dedo y la cruz',SET.dy+' px')}
    ${st('hold','Tiempo de pulsación','Mantén pulsado para activar el cursor',(SET.hold/1000).toFixed(2).replace(/0$/,'')+' s')}
  </div>
  <div class="set-card"><h4>Exportación</h4>
    ${seg('stl','Calidad de curvas','STL, OBJ y GLB',[[200,'Baja'],[600,'Media'],[1200,'Alta']])}
  </div>
  <div class="set-card"><h4>Motor CAD 3D</h4>
    <div class="set-row"><div class="set-t"><b>OpenCascade B-Rep</b><small id="kstat">${CADK.message}</small></div><button class="btn" data-act="kernel">${CADK.status==='ready'?'Probar':'Inicializar'}</button></div>
    <div class="set-row"><div class="set-t"><b>Visor 3D</b><small>${GLV.on?'WebGL activo (Three.js)':GLV.loading?'Cargando Three.js…':GLV.err?'Respaldo Canvas · '+esc(GLV.err):'Respaldo Canvas'}</small></div><button class="btn" data-act="gl">${GLV.on?'Activo':'Reintentar'}</button></div>
    ${CADK.status==='ready'?`<div class="set-row"><div class="set-t"><b>Pruebas del modelador</b><small>Extrusión, booleanas, mover, filete, vaciado, desplazar cara y B-Rep con el kernel real</small></div></div>`:''}
    ${(M3.report||[]).map(r=>`<div class="set-row"><div class="set-t"><b style="color:${r.ok===true?'#43c27a':r.ok===false?'#ff6b6b':'#e0b34a'}">${r.ok===true?'✔':r.ok===false?'✘':'–'} ${esc(r.name)}</b><small>${esc(r.detail||'')}</small></div></div>`).join('')}
  </div>
  <div class="set-card"><h4>Datos</h4>
    <div class="set-row"><div class="set-t"><b>Copia de seguridad</b><small>${nP} ${nP===1?'proyecto':'proyectos'} en este dispositivo</small></div><button class="btn" data-act="backup">Exportar</button></div>
    <div class="set-row"><div class="set-t"><b>Restaurar copia</b><small>Usa Importar y elige el archivo de copia</small></div><button class="btn" data-act="restore">Importar</button></div>
    <div class="set-row"><div class="set-t"><b>Restablecer ajustes</b></div><button class="btn" data-act="reset">Restablecer</button></div>
    <div class="set-row"><div class="set-t"><b style="color:#ff7b7b">Borrar todos los proyectos</b><small>Podrás deshacerlo unos segundos</small></div><button class="btn dng" data-act="wipe">${delArm>Date.now()?'Toca otra vez':'Borrar'}</button></div>
  </div>
  <div class="set-foot">CAD Personal · guardado local en este dispositivo</div>`;
}
$('#settings').addEventListener('click',e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.dataset.sw){const k=t.dataset.sw;SET[k]=!SET[k];saveSet();applySettings();renderSettings();return}
  if(t.dataset.st){
    const k=t.dataset.st,d=+t.dataset.d;
    if(k==='dy')SET.dy=clamp(SET.dy+d*10,20,140);
    else SET.hold=clamp(SET.hold+d*250,500,3000);
    saveSet();applySettings();renderSettings();return;
  }
  if(t.dataset.sg){SET[t.dataset.sg]=+t.dataset.v;saveSet();applySettings();renderSettings();return}
  const a=t.dataset.act;
  if(a==='gl'){glInit();return}
  if(a==='kernel'){
    if(CADK.status==='ready'){
      try{const r=CADK.kernel.smokeTest();CADK.result=r;CADK.message=`Prueba correcta · volumen ${r.volume.toFixed(2)} mm³ · sólido válido`;toast('Kernel B-Rep validado')}
      catch(e){CADK.message='Prueba fallida: '+e.message;toast('Prueba B-Rep fallida')}
      renderSettings();return;
    }
    initCadKernel();return;
  }
  if(a==='backup'){
    if(!db.projects.length)return toast('No hay proyectos para exportar');
    dl(new Blob([JSON.stringify({cadBackup:1,date:new Date().toISOString(),projects:db.projects.map(p=>{const c=Object.assign({},p);delete c.thumb;return c})},null,1)],{type:'application/json'}),'cad-personal-copia.json');
    toast('Copia exportada');
  }
  else if(a==='restore')$('#file').click();
  else if(a==='reset'){Object.assign(SET,SET_DEF);saveSet();applySettings();renderSettings();toast('Ajustes restablecidos')}
  else if(a==='wipe'){
    if(delArm>Date.now()){
      delArm=0;const old=db.projects.slice();db.projects=[];save();renderHome('');
      showUndo('Proyectos eliminados',()=>{db.projects=old;save();renderHome('')},7000);
    }else{delArm=Date.now()+4000;renderSettings();setTimeout(()=>{if(inSet)renderSettings()},4100)}
  }
});
applySettings();


/* ==================== SHAPR3D EXACT UI WIRING ==================== */
