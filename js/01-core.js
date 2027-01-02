/* CAD Personal v115 · Matemáticas, geometría y render del boceto 2D */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const KEY='cadPersonal.v4';
const PI=Math.PI;

/* ---------- math ---------- */
const V={
  add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],
  sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  len:a=>Math.hypot(a[0],a[1],a[2]),
  norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]}
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fmt=v=>(Math.round(v*10)/10).toFixed(1);
const fc=v=>String(Math.round(v/10*100)/100);
const fuLabel=r=>r.u===undefined?fc(r.get())+' cm':fmt(r.get())+' '+r.u;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const PLANES={
  XY:{name:'Superior (XY)',u:[1,0,0],v:[0,1,0],n:[0,0,1],yaw:-PI/2,pitch:1.5},
  XZ:{name:'Frontal (XZ)',u:[1,0,0],v:[0,0,1],n:[0,-1,0],yaw:-PI/2,pitch:0},
  YZ:{name:'Lateral (YZ)',u:[0,1,0],v:[0,0,1],n:[1,0,0],yaw:0,pitch:0}
};

function getCam(c,W,H){
  const cp=Math.cos(c.pitch),sp=Math.sin(c.pitch);
  const dir=[cp*Math.cos(c.yaw),cp*Math.sin(c.yaw),sp];
  const eye=V.add(c.t,V.mul(dir,c.dist));
  const f=V.mul(dir,-1);
  const up=Math.abs(f[2])>0.998?[0,1,0]:[0,0,1];
  const r=V.norm(V.cross(f,up));
  const u=V.cross(r,f);
  return {eye,f,r,u,W,H,focal:Math.max(W,H)*1.1};
}
const toCam=(P,C)=>{const d=V.sub(P,C.eye);return [V.dot(d,C.r),V.dot(d,C.u),V.dot(d,C.f)]};
const scr=(p,C)=>[C.W/2+p[0]/p[2]*C.focal,C.H/2-p[1]/p[2]*C.focal];
const NEAR=1;
function clipSeg(a,b){
  if(a[2]<NEAR&&b[2]<NEAR)return null;
  if(a[2]<NEAR){const t=(NEAR-a[2])/(b[2]-a[2]);a=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,NEAR]}
  else if(b[2]<NEAR){const t=(NEAR-b[2])/(a[2]-b[2]);b=[b[0]+(a[0]-b[0])*t,b[1]+(a[1]-b[1])*t,NEAR]}
  return [a,b];
}
function clipPoly(pts){
  const out=[];
  for(let i=0;i<pts.length;i++){
    const a=pts[i],b=pts[(i+1)%pts.length];
    const ain=a[2]>=NEAR,bin=b[2]>=NEAR;
    if(ain)out.push(a);
    if(ain!==bin){const t=(NEAR-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,NEAR])}
  }
  return out;
}
function seg3(g,C,A,B){
  const c=clipSeg(toCam(A,C),toCam(B,C)); if(!c)return false;
  const p=scr(c[0],C),q=scr(c[1],C); g.moveTo(p[0],p[1]); g.lineTo(q[0],q[1]); return true;
}
function poly3(g,C,pts){
  const cl=clipPoly(pts.map(p=>toCam(p,C))); if(cl.length<3)return false;
  g.beginPath(); cl.forEach((c,i)=>{const s=scr(c,C); i?g.lineTo(s[0],s[1]):g.moveTo(s[0],s[1])}); g.closePath(); return true;
}
function rayAt(sx,sy,C){
  const dx=(sx-C.W/2)/C.focal,dy=-(sy-C.H/2)/C.focal;
  return {o:C.eye,d:V.norm(V.add(V.add(V.mul(C.r,dx),V.mul(C.u,dy)),C.f))};
}
function rayPlane(R,PL){
  const den=V.dot(PL.n,R.d); if(Math.abs(den)<1e-5)return null;
  const t=-V.dot(PL.n,R.o)/den; if(t<=0)return null;
  const P=V.add(R.o,V.mul(R.d,t));
  return [V.dot(P,PL.u),V.dot(P,PL.v)];
}
function pip(x,y,poly){
  let ins=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1];
    if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))ins=!ins;
  }
  return ins;
}

/* ---------- geometry ---------- */
const LIGHT=V.norm([-.45,-.6,.65]);
function planePt(PL,a,b,off=0,pos=[0,0,0]){
  return [PL.u[0]*a+PL.v[0]*b+PL.n[0]*off+pos[0],PL.u[1]*a+PL.v[1]*b+PL.n[1]*off+pos[1],PL.u[2]*a+PL.v[2]*b+PL.n[2]*off+pos[2]];
}
const TAU=PI*2;
const nrm2=a=>((a%TAU)+TAU)%TAU;
function arcInfo(s){
  const ax=s.x1,ay=s.y1,bx=s.xm,by=s.ym,cx=s.x2,cy=s.y2;
  const d=2*(ax*(by-cy)+bx*(cy-ay)+cx*(ay-by));
  if(Math.abs(d)<1e-9)return null;
  const a2=ax*ax+ay*ay,b2=bx*bx+by*by,c2=cx*cx+cy*cy;
  const ux=(a2*(by-cy)+b2*(cy-ay)+c2*(ay-by))/d,uy=(a2*(cx-bx)+b2*(ax-cx)+c2*(bx-ax))/d;
  const r=Math.hypot(ax-ux,ay-uy),a0=Math.atan2(ay-uy,ax-ux),am=Math.atan2(by-uy,bx-ux),a1=Math.atan2(cy-uy,cx-ux);
  const ccw=nrm2(am-a0)<nrm2(a1-a0);
  const sweep=ccw?nrm2(a1-a0):-nrm2(a0-a1);
  return {cx:ux,cy:uy,r,a0,sweep};
}
function arcPts(i,res,u0=0,u1=1){
  const sw=i.sweep*(u1-u0),n=Math.max(2,Math.ceil(res*Math.abs(sw)/TAU)),out=[];
  for(let k=0;k<=n;k++){const a=i.a0+i.sweep*u0+sw*k/n;out.push([i.cx+Math.cos(a)*i.r,i.cy+Math.sin(a)*i.r])}
  return out;
}
function catmull(P,closed){
  const n=P.length;if(n<3)return P.map(p=>p.slice());
  const out=[],get=i=>closed?P[((i%n)+n)%n]:P[Math.max(0,Math.min(n-1,i))],segs=closed?n:n-1;
  for(let i=0;i<segs;i++){
    const p0=get(i-1),p1=get(i),p2=get(i+1),p3=get(i+2);
    for(let k=0;k<12;k++){const t=k/12,t2=t*t,t3=t2*t;
      out.push([0,1].map(j=>.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t2+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t3)))}
  }
  if(!closed)out.push(P[n-1].slice());
  return out;
}
function sample(sh,res){
  res=res||96;
  switch(sh.type){
  case 'line':return {pts:[[sh.x1,sh.y1],[sh.x2,sh.y2]],closed:false};
  case 'arc':{const i=arcInfo(sh);return {pts:i?arcPts(i,res):[[sh.x1,sh.y1],[sh.x2,sh.y2]],closed:false}}
  case 'circle':{const n=Math.max(24,res),p=[];for(let i=0;i<n;i++){const a=i/n*TAU;p.push([sh.cx+Math.cos(a)*sh.r,sh.cy+Math.sin(a)*sh.r])}return {pts:p,closed:true}}
  case 'rect':{
    const x=sh.x,y=sh.y,w=sh.w,h=sh.h,r=Math.min(sh.rad||0,Math.abs(w)/2,Math.abs(h)/2);
    if(r<=0)return {pts:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],closed:true};
    const p=[],n=Math.max(4,Math.round(res/4));
    const cor=(cx,cy,a0)=>{for(let i=0;i<=n;i++){const a=a0+PI/2*i/n;p.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])}};
    cor(x+w-r,y+r,-PI/2);cor(x+w-r,y+h-r,0);cor(x+r,y+h-r,PI/2);cor(x+r,y+r,PI);
    return {pts:p,closed:true};}
  case 'ellipse':{const n=Math.max(24,res),p=[],c=Math.cos(sh.rot||0),s=Math.sin(sh.rot||0);
    for(let i=0;i<n;i++){const t=i/n*TAU,x=sh.rx*Math.cos(t),y=sh.ry*Math.sin(t);p.push([sh.cx+x*c-y*s,sh.cy+x*s+y*c])}return {pts:p,closed:true}}
  case 'polygon':{const p=[],n=Math.max(3,sh.n|0);for(let i=0;i<n;i++){const a=(sh.rot||0)+i/n*TAU;p.push([sh.cx+Math.cos(a)*sh.r,sh.cy+Math.sin(a)*sh.r])}return {pts:p,closed:true}}
  case 'slot':{
    const th=Math.atan2(sh.y2-sh.y1,sh.x2-sh.x1),r=sh.w/2,n=Math.max(8,Math.round(res/2)),p=[];
    for(let i=0;i<=n;i++){const a=th-PI/2+PI*i/n;p.push([sh.x2+Math.cos(a)*r,sh.y2+Math.sin(a)*r])}
    for(let i=0;i<=n;i++){const a=th+PI/2+PI*i/n;p.push([sh.x1+Math.cos(a)*r,sh.y1+Math.sin(a)*r])}
    return {pts:p,closed:true};}
  case 'spline':return {pts:catmull(sh.pts,!!sh.closed),closed:!!sh.closed};
  case 'bspline':return {pts:bsplinePts(sh.pts,!!sh.closed),closed:!!sh.closed};
  case 'poly':return {pts:sh.pts,closed:true};
  }
  return {pts:[],closed:false};
}
const closedShape=s=>['circle','rect','ellipse','polygon','slot','poly'].includes(s.type)||((s.type==='spline'||s.type==='bspline')&&s.closed);
function bsplinePts(P,closed){
  const n=P.length;if(n<3)return P.map(p=>p.slice());
  let Q;
  if(closed)Q=[...P,P[0],P[1],P[2]];
  else Q=[P[0],P[0],...P,P[n-1],P[n-1]];
  const out=[];
  for(let i=0;i+3<Q.length;i++){
    const p0=Q[i],p1=Q[i+1],p2=Q[i+2],p3=Q[i+3];
    for(let k=0;k<12;k++){
      const t=k/12,t2=t*t,t3=t2*t;
      const b0=(1-3*t+3*t2-t3)/6,b1=(4-6*t2+3*t3)/6,b2=(1+3*t+3*t2-3*t3)/6,b3=t3/6;
      out.push([b0*p0[0]+b1*p1[0]+b2*p2[0]+b3*p3[0],b0*p0[1]+b1*p1[1]+b2*p2[1]+b3*p3[1]]);
    }
  }
  if(!closed)out.push(P[n-1].slice());
  return out;
}
function polyArea(p){let a=0;for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length];a+=p[i][0]*q[1]-q[0]*p[i][1]}return a/2}
function dedupeRing(raw){
  const out=[];
  raw.forEach(q=>{const l=out[out.length-1];if(!l||Math.hypot(l[0]-q[0],l[1]-q[1])>1e-6)out.push(q)});
  if(out.length>1&&Math.hypot(out[0][0]-out[out.length-1][0],out[0][1]-out[out.length-1][1])<1e-6)out.pop();
  return out;
}
function ringOf(p,seg){
  const res=seg||(p.type==='circle'?clamp(p.r*4,128,240):p.type==='ellipse'?clamp(Math.max(p.rx,p.ry)*4,128,240):128);
  return dedupeRing(sample(p,res).pts);
}
function holeRingsOf(p){return (p.holes||[]).map(h=>dedupeRing(h.map(q=>q.slice())))}
function bodyGeo(b,seg){
  const PL=PLANES[b.plane],p=b.profile,pos=b.pos||[0,0,0];
  let d=b.dist;if(Math.abs(d)<.1)d=d<0?-.1:.1;
  const sd=Math.sign(d);
  let outer=ringOf(p,seg);if(polyArea(outer)<0)outer=outer.slice().reverse();
  const holes=holeRingsOf(p).filter(h=>h.length>=3).map(h=>polyArea(h)>0?h.slice().reverse():h);
  const rings=[outer,...holes];
  const P3=(r,off)=>r.map(q=>planePt(PL,q[0],q[1],off,pos));
  const bots=rings.map(r=>P3(r,0)),tops=rings.map(r=>P3(r,d));
  const all=[...bots.flat(),...tops.flat()];
  const avg=ps=>V.mul(ps.reduce((s2,q)=>V.add(s2,q),[0,0,0]),1/ps.length);
  const center=avg(all);
  const faces=[],lens=rings.map(r=>r.length),ring2=rings.flat();
  faces.push({pts:bots.flat(),n:V.mul(PL.n,-sd),fc:avg(bots[0]),kind:'cap',ring2,lens});
  faces.push({pts:tops.flat(),n:V.mul(PL.n,sd),fc:avg(tops[0]),kind:'cap',ring2,lens});
  rings.forEach((ring,ri)=>{
    const m=ring.length,start=faces.length;
    for(let i=0;i<m;i++){
      const j=(i+1)%m,e=[ring[j][0]-ring[i][0],ring[j][1]-ring[i][1]];
      const nn=V.norm(V.add(V.mul(PL.u,e[1]),V.mul(PL.v,-e[0])));
      const pts=[bots[ri][i],bots[ri][j],tops[ri][j],tops[ri][i]];
      faces.push({pts,n:nn,fc:avg(pts),kind:'side',hole:ri>0,ri});
    }
    for(let i=0;i<m;i++){
      const f=faces[start+i],pv=faces[start+(i-1+m)%m],nx=faces[start+(i+1)%m];
      f.prevN=pv.n;f.nextN=nx.n;f.sharpPrev=V.dot(f.n,pv.n)<.94;f.sharpNext=V.dot(f.n,nx.n)<.94;
    }
  });
  return {faces,center,all};
}
const sameP=(a,b)=>Math.abs(a[0]-b[0])<1e-9&&Math.abs(a[1]-b[1])<1e-9;
function earClipOrder(pts,order){
  const tris=[],cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const inT=(p,a,b,c)=>cr(a,b,p)>=-1e-12&&cr(b,c,p)>=-1e-12&&cr(c,a,p)>=-1e-12;
  let idx=order.slice(),guard=0;
  while(idx.length>3&&guard++<order.length*order.length+20){
    let cut=false;
    for(let i=0;i<idx.length;i++){
      const i0=idx[(i+idx.length-1)%idx.length],i1=idx[i],i2=idx[(i+1)%idx.length];
      const a=pts[i0],b=pts[i1],c=pts[i2];
      if(cr(a,b,c)<=1e-12)continue;
      let ok=true;
      for(const k of idx){
        if(k===i0||k===i1||k===i2)continue;
        const q=pts[k];if(sameP(q,a)||sameP(q,b)||sameP(q,c))continue;
        if(inT(q,a,b,c)){ok=false;break}
      }
      if(ok){tris.push([i0,i1,i2]);idx.splice(i,1);cut=true;break}
    }
    if(!cut)break;
  }
  if(idx.length>=3)for(let i=1;i<idx.length-1;i++)tris.push([idx[0],idx[i],idx[i+1]]);
  return tris;
}
function earClip(poly){
  const n=poly.length;if(n<3)return [];
  const order=[...Array(n).keys()];if(polyArea(poly)<0)order.reverse();
  return earClipOrder(poly,order);
}
function segsCross(p,q,r,s2){
  const o=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const d1=o(p,q,r),d2=o(p,q,s2),d3=o(r,s2,p),d4=o(r,s2,q);
  return ((d1>1e-12&&d2<-1e-12)||(d1<-1e-12&&d2>1e-12))&&((d3>1e-12&&d4<-1e-12)||(d3<-1e-12&&d4>1e-12));
}
function earClipHoles(pts,lens){
  const rings=[];let o=0;lens.forEach(n=>{rings.push([...Array(n).keys()].map(i=>o+i));o+=n});
  let poly=rings[0].slice();
  const holes=rings.slice(1).sort((a,b)=>Math.max(...b.map(i=>pts[i][0]))-Math.max(...a.map(i=>pts[i][0])));
  const edges=[];rings.forEach(r=>r.forEach((i,k)=>edges.push([i,r[(k+1)%r.length]])));
  for(const h of holes){
    let mi=0;h.forEach((idx,k)=>{if(pts[idx][0]>pts[h[mi]][0])mi=k});
    const M=pts[h[mi]];let best=-1,bd=1e18;
    for(let k=0;k<poly.length;k++){
      const V2=pts[poly[k]],dd=(V2[0]-M[0])**2+(V2[1]-M[1])**2;if(dd>=bd)continue;
      let clear=true;
      for(const [e0,e1] of edges){
        if(e0===poly[k]||e1===poly[k]||e0===h[mi]||e1===h[mi])continue;
        if(segsCross(M,V2,pts[e0],pts[e1])){clear=false;break}
      }
      if(clear){bd=dd;best=k}
    }
    if(best<0)best=0;
    const hs=[...h.slice(mi),...h.slice(0,mi),h[mi]];
    poly=[...poly.slice(0,best+1),...hs,poly[best],...poly.slice(best+1)];
  }
  return earClipOrder(pts,poly);
}
function capTris(f){return f.lens.length>1?earClipHoles(f.ring2,f.lens):earClip(f.ring2)}
function geoTris(geo){
  const out=[];
  geo.faces.forEach(f=>{
    if(f.kind==='cap'){
      capTris(f).forEach(t=>{
        const p=t.map(i=>f.pts[i]);
        if(V.dot(V.cross(V.sub(p[1],p[0]),V.sub(p[2],p[0])),f.n)<0)p.reverse();
        out.push({p,n:[f.n,f.n,f.n],fn:f.n});
      });
    }else{
      const na=f.sharpPrev?f.n:V.norm(V.add(f.n,f.prevN)),nb=f.sharpNext?f.n:V.norm(V.add(f.n,f.nextN));
      const q=f.pts,nq=[na,nb,nb,na];
      [[0,1,2],[0,2,3]].forEach(t=>{
        let p=t.map(i=>q[i]),n=t.map(i=>nq[i]);
        if(V.dot(V.cross(V.sub(p[1],p[0]),V.sub(p[2],p[0])),f.n)<0){p=[p[0],p[2],p[1]];n=[n[0],n[2],n[1]]}
        out.push({p,n,fn:f.n});
      });
    }
  });
  return out;
}
function bounds3(st){
  if(!st)return null;
  const pts=[];
  st.bodies.forEach(b=>{if(b.visible!==false)pts.push(...bodyGeo(b,48).all)});
  m3Bounds().forEach(q=>pts.push(q));
  if(!pts.length)st.sketches.forEach(s=>s.shapes.forEach(sh=>{if(sh.hidden)return;sample(sh,32).pts.forEach(q=>pts.push(planePt(PLANES[s.plane],q[0],q[1])))}));
  if(!pts.length)return null;
  const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
  pts.forEach(p=>{for(let i=0;i<3;i++){mn[i]=Math.min(mn[i],p[i]);mx[i]=Math.max(mx[i],p[i])}});
  const c=V.mul(V.add(mn,mx),.5);return {c,r:Math.max(5,V.len(V.sub(mx,mn))/2)};
}
function fitCam(st,w,h){
  if(!st)return {yaw:PI/4,pitch:.45,dist:300,t:[0,0,0]};
  w=w||W||390;h=h||H||800;
  const b=bounds3(st),focal=Math.max(w,h)*1.1,half=Math.min(w,h)/2;
  if(!b)return {yaw:PI/4,pitch:.45,dist:300,t:[0,0,0]};
  return {yaw:PI/4,pitch:.5,dist:Math.max(80,b.r*focal/half*1.3),t:b.c};
}

/* ---------- rendering ---------- */
function niceStep(x){
  const c=[1,2,5];let p=1;
  for(let k=0;k<12;k++){for(const m of c){if(m*p>=x)return m*p}p*=10}
  return p;
}
function drawGrid(g,C,pk,cm){
  const PL=PLANES[pk];
  const step=niceStep(Math.max(1,cm.dist/40)),N=70,L=step*N,sub=step*10,maj=step*5;
  const ca=Math.round(V.dot(C.eye,PL.u)/maj)*maj,cb=Math.round(V.dot(C.eye,PL.v)/maj)*maj;
  const buckets=[[],[],[],[],[],[]],major=[[],[],[],[],[],[]];
  const at=(a,b)=>planePt(PL,a,b);
  const push=(a1,b1,a2,b2,isMajor)=>{
    const d=Math.hypot((a1+a2)/2-ca,(b1+b2)/2-cb)/L;if(d>=1)return;
    const al=Math.pow(1-d,.9),k=Math.min(5,Math.floor(al*6));
    (isMajor?major:buckets)[k].push([at(a1,b1),at(a2,b2)]);
  };
  for(let i=-N;i<=N;i++){
    const m=i%5===0,v=cb+i*step,u=ca+i*step;
    for(let q=-L;q<L;q+=sub){push(ca+q,v,ca+q+sub,v,m);push(u,cb+q,u,cb+q+sub,m)}
  }
  [[buckets,.2,.9],[major,.36,1]].forEach(([arr,base,w])=>{
    arr.forEach((list,k)=>{
      if(!list.length)return;
      g.beginPath();let any=false;
      list.forEach(sg=>{if(seg3(g,C,sg[0],sg[1]))any=true});
      if(any){g.strokeStyle=`rgba(150,162,196,${base*((k+1)/6)})`;g.lineWidth=w;g.stroke()}
    });
  });
}
function axisLine(g,C,A,B,rgb,a0,a1,dash){
  const c=clipSeg(toCam(A,C),toCam(B,C));if(!c)return;
  const p=scr(c[0],C),q=scr(c[1],C);
  const gr=g.createLinearGradient(p[0],p[1],q[0],q[1]);
  gr.addColorStop(0,`rgba(${rgb},${a0})`);gr.addColorStop(1,`rgba(${rgb},${a1})`);
  g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);
  g.setLineDash(dash||[]);g.lineWidth=1.1;g.strokeStyle=gr;g.stroke();g.setLineDash([]);
}
function drawAxes(g,C,cm){
  const step=niceStep(Math.max(1,cm.dist/40)),L=step*60;
  axisLine(g,C,[0,0,0],[L,0,0],'221,112,112',.85,.2);
  axisLine(g,C,[0,0,0],[0,L,0],'108,196,140',.85,.2);
  axisLine(g,C,[0,0,0],[0,0,L],'118,146,255',.9,.2);
}
const PLCOL={XY:'76,125,255',XZ:'63,185,122',YZ:'229,72,77'};
function pickSize(cm){return cm.dist*.085}
function drawPickSquares(g,C,cm){
  const sz=pickSize(cm);
  Object.keys(PLANES).forEach(k=>{
    const PL=PLANES[k],q=[[0,0],[sz,0],[sz,sz],[0,sz]].map(p=>planePt(PL,p[0],p[1]));
    if(poly3(g,C,q)){g.fillStyle=`rgba(${PLCOL[k]},.38)`;g.fill();g.strokeStyle=`rgb(${PLCOL[k]})`;g.lineWidth=1.6;g.stroke()}
  });
}
function hitPickSquare(x,y,C,cm){
  const R=rayAt(x,y,C),sz=pickSize(cm);let best=null,bt=1e9;
  Object.keys(PLANES).forEach(k=>{
    const PL=PLANES[k],den=V.dot(PL.n,R.d);if(Math.abs(den)<1e-5)return;
    const t=-V.dot(PL.n,R.o)/den;if(t<=0)return;
    const P=V.add(R.o,V.mul(R.d,t)),a=V.dot(P,PL.u),b=V.dot(P,PL.v),m=sz*.15;
    if(a>=-m&&a<=sz+m&&b>=-m&&b<=sz+m&&t<bt){bt=t;best=k}
  });
  return best;
}
function shapeLabel(sh){
  switch(sh.type){
  case 'line':return `${fc(Math.hypot(sh.x2-sh.x1,sh.y2-sh.y1))} cm`;
  case 'arc':{const i=arcInfo(sh);return i?`R ${fc(i.r)} cm`:''}
  case 'circle':return `Ø ${fc(sh.r*2)} cm`;
  case 'rect':return `${fc(Math.abs(sh.w))} × ${fc(Math.abs(sh.h))} cm`;
  case 'ellipse':return `${fc(sh.rx*2)} × ${fc(sh.ry*2)} cm`;
  case 'polygon':return `${sh.n} lados · R ${fc(sh.r)}  cm`;
  case 'slot':return `${fc(Math.hypot(sh.x2-sh.x1,sh.y2-sh.y1))} × ${fc(sh.w)} cm`;
  }
  return '';
}
function drawShape(g,C,sk,sh,o){
  const PL=PLANES[sk.plane],sm=sample(sh,o.res||96);
  if(sm.pts.length<2)return;
  const P3=sm.pts.map(p=>planePt(PL,p[0],p[1]));
  const col=o.ghost?'#bfe9fb':sh.constr?'#8f99b8':o.sel?'#5fd6ff':o.active?'#2aa6d0':'#5d86e6';
  g.lineJoin='round';g.lineWidth=o.sel||o.active?2.2:1.7;g.strokeStyle=col;
  if(sh.constr||o.ghost)g.setLineDash(sh.constr?[2,5]:[5,4]);
  if(sm.closed&&sh.holes&&sh.holes.length){
    const rings=[P3,...sh.holes.map(h=>h.map(p=>planePt(PL,p[0],p[1])))];
    g.beginPath();let any=false;
    rings.forEach(r=>{const cl=clipPoly(r.map(p=>toCam(p,C)));if(cl.length>=3){any=true;cl.forEach((c,i)=>{const s2=scr(c,C);i?g.lineTo(s2[0],s2[1]):g.moveTo(s2[0],s2[1])});g.closePath()}});
    if(any){if(!sh.constr){g.fillStyle=o.sel?'rgba(42,166,208,.22)':'rgba(42,166,208,.12)';g.fill('evenodd')}g.stroke()}
  }else if(sm.closed){
    if(poly3(g,C,P3)){
      if(!sh.constr){g.fillStyle=o.active||o.ghost||o.sel?(o.sel?'rgba(42,166,208,.22)':'rgba(42,166,208,.10)'):'rgba(70,115,255,.14)';g.fill()}
      g.stroke();
    }
  }else{
    g.beginPath();let any=false;
    for(let i=0;i<P3.length-1;i++)if(seg3(g,C,P3[i],P3[i+1]))any=true;
    if(any)g.stroke();
  }
  g.setLineDash([]);
  if(sh.type==='polygon'&&(o.sel||o.ghost)){
    const nn=Math.max(3,sh.n|0),rr=sh.circ?sh.r*Math.cos(PI/nn):sh.r,cp=[];
    for(let i=0;i<72;i++){const t=i/72*TAU;cp.push(planePt(PL,sh.cx+Math.cos(t)*rr,sh.cy+Math.sin(t)*rr))}
    g.save();g.setLineDash([3,5]);g.lineWidth=1;g.strokeStyle='rgba(143,176,255,.7)';
    if(poly3(g,C,cp))g.stroke();g.restore();
  }
  if((o.active||o.sel||o.ghost)&&!DIMMED.includes(sh.type)){
    const lab=shapeLabel(sh);
    if(lab){
      let mn=[1e9,1e9],mx=[-1e9,-1e9];
      sm.pts.forEach(p=>{mn=[Math.min(mn[0],p[0]),Math.min(mn[1],p[1])];mx=[Math.max(mx[0],p[0]),Math.max(mx[1],p[1])]});
      const mid=!sm.closed?sm.pts[sm.pts.length>>1]:[(mn[0]+mx[0])/2,(mn[1]+mx[1])/2];
      const pc=toCam(planePt(PL,mid[0],mid[1]),C);
      if(pc[2]>NEAR){const s=scr(pc,C);g.fillStyle='#c4cff2';g.font='600 10px -apple-system,Roboto,sans-serif';g.textAlign='center';g.fillText(lab,s[0],s[1]+(sm.closed?3:-8))}
    }
  }
}
const DIMMED=['rect','line','circle','ellipse','polygon','slot','arc'];
let dimHits=[];
function drawHandles(g,C,sk,sh){
  const PL=PLANES[sk.plane];
  handlesOf(sh).forEach(h=>{
    const pc=toCam(planePt(PL,h.p[0],h.p[1]),C);if(pc[2]<NEAR)return;
    const s2=scr(pc,C);
    g.beginPath();g.arc(s2[0],s2[1],4.6,0,TAU);g.fillStyle='#0b1117';g.fill();g.lineWidth=1.7;g.strokeStyle='#e8f7ff';g.stroke();
  });
}
function centerOf(sh){
  switch(sh.type){
  case 'rect':return [sh.x+sh.w/2,sh.y+sh.h/2];
  case 'circle':case 'ellipse':case 'polygon':return [sh.cx,sh.cy];
  case 'slot':return [(sh.x1+sh.x2)/2,(sh.y1+sh.y2)/2];
  }
  return null;
}
function drawGuides(g,C,sk,sh){
  const c=centerOf(sh);if(!c)return;
  const PL=PLANES[sk.plane],L=cam.dist*30;
  g.save();g.lineWidth=1;g.strokeStyle='rgba(176,112,255,.85)';
  g.beginPath();seg3(g,C,planePt(PL,c[0]-L,c[1]),planePt(PL,c[0]+L,c[1]));seg3(g,C,planePt(PL,c[0],c[1]-L),planePt(PL,c[0],c[1]+L));g.stroke();
  const pc=toCam(planePt(PL,c[0],c[1]),C);
  if(pc[2]>NEAR){const p=scr(pc,C);
    g.beginPath();g.arc(p[0],p[1],9,0,TAU);g.fillStyle='rgba(26,155,208,.35)';g.fill();
    g.beginPath();g.arc(p[0],p[1],5,0,TAU);g.fillStyle='#1ea5da';g.fill();g.strokeStyle='#bfeaff';g.lineWidth=1.2;g.stroke()}
  g.restore();
}
function chip(g,cx,cy,text,locked,vertical,reg,unit){
  g.save();
  g.font='700 12.5px -apple-system,Roboto,sans-serif';
  const tw=g.measureText(text).width,hasDel=!!(reg&&reg.del),w=tw+14+34+(hasDel?18:0),h=22;
  g.translate(cx,cy);if(vertical)g.rotate(-PI/2);
  g.fillStyle='#f2f3f6';g.beginPath();
  if(g.roundRect)g.roundRect(-w/2,-h/2,w,h,7);else g.rect(-w/2,-h/2,w,h);
  g.fill();
  const lx=-w/2+11;
  g.strokeStyle='#14151a';g.fillStyle='#14151a';g.lineWidth=1.6;
  g.fillRect(lx-4,-1,8,6.5);
  g.beginPath();g.arc(lx,-1,3.4,PI,locked?0:PI*1.78);g.stroke();
  g.textAlign='left';g.textBaseline='middle';g.font='700 12.5px -apple-system,Roboto,sans-serif';
  g.fillText(text,-w/2+22,.5);
  g.font='600 9px -apple-system,Roboto,sans-serif';g.fillStyle='#4b4e58';g.fillText(unit||'cm',-w/2+22+tw+3,2.5);
  if(hasDel){g.strokeStyle='#8a8d99';g.lineWidth=1.6;const xx=w/2-11;g.beginPath();g.moveTo(xx-3.5,-3.5);g.lineTo(xx+3.5,3.5);g.moveTo(xx+3.5,-3.5);g.lineTo(xx-3.5,3.5);g.stroke()}
  g.restore();
  if(reg){
    const bw=vertical?h:w,bh=vertical?w:h;
    const lock=vertical?[cx-h/2,cy+w/2-24,h,24]:[cx-w/2,cy-h/2,24,h];
    const delR=hasDel?(vertical?[cx-h/2,cy-w/2,h,20]:[cx+w/2-20,cy-h/2,20,h]):null;
    dimHits.push(Object.assign({rect:[cx-bw/2,cy-bh/2,bw,bh],lock,delRect:delR},reg));
  }
}
function dimLine(g,C,PL,sp,locked,reg){
  const A=sp.A,B=sp.B;
  const pa=toCam(planePt(PL,A[0],A[1]),C),pb=toCam(planePt(PL,B[0],B[1]),C);
  if(pa[2]<NEAR||pb[2]<NEAR)return;
  const sa=scr(pa,C),sb=scr(pb,C);
  g.save();g.strokeStyle='rgba(235,238,248,.8)';g.fillStyle='rgba(235,238,248,.9)';g.lineWidth=1;g.setLineDash([6,5]);
  [[sp.Ae,A],[sp.Be,B]].forEach(([e,p])=>{
    if(!e)return;const q=toCam(planePt(PL,e[0],e[1]),C),r2=toCam(planePt(PL,p[0],p[1]),C);
    if(q[2]<NEAR||r2[2]<NEAR)return;const s1=scr(q,C),s2=scr(r2,C);g.beginPath();g.moveTo(s1[0],s1[1]);g.lineTo(s2[0],s2[1]);g.stroke();
  });
  g.beginPath();g.moveTo(sa[0],sa[1]);g.lineTo(sb[0],sb[1]);g.stroke();g.setLineDash([]);
  const dx=sb[0]-sa[0],dy=sb[1]-sa[1],L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L;
  const arrow=(p,dir)=>{const ax=ux*dir,ay=uy*dir;g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(p[0]-ax*9+ay*3.6,p[1]-ay*9-ax*3.6);g.lineTo(p[0]-ax*9-ay*3.6,p[1]-ay*9+ax*3.6);g.closePath();g.fill()};
  arrow(sa,-1);arrow(sb,1);
  g.restore();
  chip(g,(sa[0]+sb[0])/2,(sa[1]+sb[1])/2,sp.label,locked,sp.vertical,reg);
}
function drawSpec(g,C,PL,sp,locked,reg){
  if(sp.chipAt){
    const pc=toCam(planePt(PL,sp.chipAt[0],sp.chipAt[1]),C);
    if(pc[2]>NEAR){const p=scr(pc,C);chip(g,p[0],p[1]+(sp.dy??-26),sp.label,locked,false,reg,sp.unit)}
  }else dimLine(g,C,PL,sp,locked,reg);
}
function shapeDims(sh,off){
  const out=[];
  const len2=()=>Math.hypot(sh.x2-sh.x1,sh.y2-sh.y1);
  const setLen=v=>{const l=len2()||1,k=Math.max(.01,v)/l;sh.x2=sh.x1+(sh.x2-sh.x1)*k;sh.y2=sh.y1+(sh.y2-sh.y1)*k};
  switch(sh.type){
  case 'rect':{
    const x1=sh.x,x2=sh.x+sh.w,y1=sh.y,y2=sh.y+sh.h;
    out.push({key:'w',A:[x1,y2+off],B:[x2,y2+off],Ae:[x1,y2],Be:[x2,y2],A0:[x1,y2],n:[0,1],label:fc(sh.w),get:()=>sh.w,set:v=>{sh.w=Math.max(.5,v)},vertical:false});
    out.push({key:'h',A:[x2+off,y1],B:[x2+off,y2],Ae:[x2,y1],Be:[x2,y2],A0:[x2,y1],n:[1,0],label:fc(sh.h),get:()=>sh.h,set:v=>{sh.h=Math.max(.5,v)},vertical:true});break}
  case 'line':{
    const dx=sh.x2-sh.x1,dy=sh.y2-sh.y1,l=Math.hypot(dx,dy)||1,n=[-dy/l,dx/l];
    out.push({key:'len',A:[sh.x1+n[0]*off,sh.y1+n[1]*off],B:[sh.x2+n[0]*off,sh.y2+n[1]*off],Ae:[sh.x1,sh.y1],Be:[sh.x2,sh.y2],A0:[sh.x1,sh.y1],n,label:fc(l),get:len2,set:setLen});break}
  case 'circle':
    out.push({key:'r',A:[sh.cx-sh.r,sh.cy+off],B:[sh.cx+sh.r,sh.cy+off],Ae:Math.abs(off)>.01?[sh.cx-sh.r,sh.cy]:null,Be:Math.abs(off)>.01?[sh.cx+sh.r,sh.cy]:null,A0:[sh.cx-sh.r,sh.cy],n:[0,1],label:'Ø '+fc(sh.r*2),get:()=>sh.r*2,set:v=>{sh.r=Math.max(.25,v/2)}});break;
  case 'ellipse':
    if(Math.abs(Math.sin(sh.rot||0))<1e-6&&Math.abs(Math.cos(sh.rot||0))>.999){
      const x1=sh.cx-sh.rx,x2=sh.cx+sh.rx,y1=sh.cy-sh.ry,y2=sh.cy+sh.ry;
      out.push({key:'rx',A:[x1,y2+off],B:[x2,y2+off],Ae:[x1,sh.cy],Be:[x2,sh.cy],A0:[x1,y2],n:[0,1],label:fc(sh.rx*2),get:()=>sh.rx*2,set:v=>{sh.rx=Math.max(.25,v/2)},vertical:false});
      out.push({key:'ry',A:[x2+off,y1],B:[x2+off,y2],Ae:[sh.cx,y1],Be:[sh.cx,y2],A0:[x2,y1],n:[1,0],label:fc(sh.ry*2),get:()=>sh.ry*2,set:v=>{sh.ry=Math.max(.25,v/2)},vertical:true});
    }break;
  case 'polygon':{
    const circ=!!sh.circ,nn=Math.max(3,sh.n|0),len=circ?polyApo(sh):sh.r,a=(sh.rot||0)+(circ?PI/nn:0);
    const vx=sh.cx+Math.cos(a)*len,vy=sh.cy+Math.sin(a)*len,n=[-Math.sin(a),Math.cos(a)];
    out.push({key:'r',A:[sh.cx+n[0]*off,sh.cy+n[1]*off],B:[vx+n[0]*off,vy+n[1]*off],Ae:[sh.cx,sh.cy],Be:[vx,vy],A0:[sh.cx,sh.cy],n,label:(circ?'A ':'R ')+fc(len),
      get:()=>circ?polyApo(sh):sh.r,
      set:v=>{if(circ)sh.r=Math.max(.25,v)/Math.cos(PI/Math.max(3,sh.n|0));else sh.r=Math.max(.25,v)}});
    out.push({key:'n',chipAt:[sh.cx,sh.cy],dy:26,unit:'lados',A0:[sh.cx,sh.cy],n:[0,1],label:String(sh.n),get:()=>sh.n,set:v=>polySetN(sh,v)});break}
  case 'slot':{
    const dx=sh.x2-sh.x1,dy=sh.y2-sh.y1,l=Math.hypot(dx,dy)||1,u=[dx/l,dy/l],n=[-u[1],u[0]],r=sh.w/2;
    out.push({key:'len',A:[sh.x1+n[0]*(off+r),sh.y1+n[1]*(off+r)],B:[sh.x2+n[0]*(off+r),sh.y2+n[1]*(off+r)],Ae:[sh.x1,sh.y1],Be:[sh.x2,sh.y2],A0:[sh.x1+n[0]*r,sh.y1+n[1]*r],n,label:fc(l),get:len2,set:setLen});
    const s0=[-u[0]*(off+r),-u[1]*(off+r)];
    out.push({key:'w',A:[sh.x1+n[0]*r+s0[0],sh.y1+n[1]*r+s0[1]],B:[sh.x1-n[0]*r+s0[0],sh.y1-n[1]*r+s0[1]],Ae:[sh.x1+n[0]*r,sh.y1+n[1]*r],Be:[sh.x1-n[0]*r,sh.y1-n[1]*r],A0:[sh.x1+n[0]*r-u[0]*r,sh.y1+n[1]*r-u[1]*r],n:[-u[0],-u[1]],label:fc(sh.w),get:()=>sh.w,set:v=>{sh.w=Math.max(.5,v)},vertical:false});break}
  case 'arc':{
    const i=arcInfo(sh);if(!i)break;
    if(sh.tan){
      out.push({key:'r',chipAt:[sh.xm,sh.ym],A0:[sh.xm,sh.ym],n:[0,1],label:'R '+fc(i.r),get:()=>{const q=arcInfo(sh);return q?q.r:0},set:v=>{const q=arcInfo(sh);if(q)tanArcSet(sh,Math.max(.1,v),Math.abs(q.sweep))}});
      out.push({key:'ang',chipAt:[sh.xm,sh.ym],dy:26,unit:'°',A0:[sh.xm,sh.ym],n:[0,1],label:String(Math.round(Math.abs(i.sweep)*1800/PI)/10),get:()=>{const q=arcInfo(sh);return q?Math.abs(q.sweep)*180/PI:0},set:v=>{const q=arcInfo(sh);if(q)tanArcSet(sh,q.r,clamp(v,1,359)*PI/180)}});
      break;
    }
    out.push({key:'r',chipAt:[sh.xm,sh.ym],A0:[sh.xm,sh.ym],n:[0,1],label:'R '+fc(i.r),get:()=>{const q=arcInfo(sh);return q?q.r:0},set:v=>{
      const m2=[(sh.x1+sh.x2)/2,(sh.y1+sh.y2)/2],h=Math.hypot(sh.x2-sh.x1,sh.y2-sh.y1)/2,r=Math.max(h+.01,v),sg=r-Math.sqrt(r*r-h*h);
      let nx=sh.xm-m2[0],ny=sh.ym-m2[1];const l=Math.hypot(nx,ny)||1;sh.xm=m2[0]+nx/l*sg;sh.ym=m2[1]+ny/l*sg}});break}
  }
  return out;
}
function refPoint(sk,r){const s=sk.shapes.find(x=>x.id===r[0]);if(!s)return null;
  if(r[1]==='L'){ // pie de la perpendicular desde el punto [r[2],r[3]] sobre la recta
    const p=refPoint(sk,[r[2],r[3]]);if(!p||s.type!=='line')return null;
    const dx=s.x2-s.x1,dy=s.y2-s.y1,t=((p[0]-s.x1)*dx+(p[1]-s.y1)*dy)/(dx*dx+dy*dy||1);
    return [s.x1+dx*t,s.y1+dy*t];
  }
  const kp=keyPointsOf(s);return kp[r[1]]||null}
function setPairDist(sk,d,v){
  const a=refPoint(sk,d.r1),b=refPoint(sk,d.r2),s2=sk.shapes.find(x=>x.id===d.r2[0]);if(!a||!b||!s2)return;
  const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=[(b[0]-a[0])/l,(b[1]-a[1])/l],nv=Math.max(.01,v);
  if(d.r1[0]===d.r2[0]&&s2.type==='rect'){
    // dos puntos del mismo rectángulo: redimensionar, no trasladar
    const k=nv/l,kx=Math.abs(b[0]-a[0])>1e-6?k:1,ky=Math.abs(b[1]-a[1])>1e-6?k:1;
    replaceShape(sk,mapShape(s2,(x,y)=>[a[0]+(x-a[0])*kx,a[1]+(y-a[1])*ky],{aa:true}));return;
  }
  const dx=a[0]+u[0]*nv-b[0],dy=a[1]+u[1]*nv-b[1];
  replaceShape(sk,mapShape(s2,(x,y)=>[x+dx,y+dy],{aa:true}));
}
function dimSpecOf(sk,d){
  if(d.k==='pair'){
    const a=refPoint(sk,d.r1),b=refPoint(sk,d.r2);if(!a||!b)return null;
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,n=[-dy/l,dx/l],o=d.off||0;
    return {key:'pair',A:[a[0]+n[0]*o,a[1]+n[1]*o],B:[b[0]+n[0]*o,b[1]+n[1]*o],Ae:a,Be:b,A0:a,n,label:fc(l),
      get:()=>{const a2=refPoint(sk,d.r1),b2=refPoint(sk,d.r2);return a2&&b2?Math.hypot(b2[0]-a2[0],b2[1]-a2[1]):0},set:v=>setPairDist(sk,d,v),vertical:false};
  }
  const sh=sk.shapes.find(s=>s.id===d.sid);if(!sh||sh.hidden)return null;
  return shapeDims(sh,d.off||0).find(x=>x.key===d.key)||null;
}
function drawPersistentDims(g,C,sk){
  const PL=PLANES[sk.plane];
  (sk.dims||[]).forEach(d=>{
    const sp=dimSpecOf(sk,d);if(!sp)return;
    const sh=d.k==='pair'?null:sk.shapes.find(s=>s.id===d.sid);
    const locked=d.k==='pair'?!!d.lk:!!(sh&&sh.lk&&sh.lk[d.key]);
    const reg={sid:d.k==='pair'?d.r2[0]:d.sid,edit:{get:sp.get,set:sp.set},d,spec:sp,unit:(sp.unit==='°'||sp.unit==='lados')?sp.unit:'mm',
      toggle:()=>{if(d.k==='pair')d.lk=!d.lk;else{sh.lk=sh.lk||{};sh.lk[d.key]=!sh.lk[d.key]}checkpoint();refresh()},
      del:()=>{sk.dims=sk.dims.filter(x=>x!==d);checkpoint();refresh()}};
    drawSpec(g,C,PL,sp,locked,reg);
  });
}
function drawAutoDims(g,C,sk,sh,editable){
  const PL=PLANES[sk.plane],off=36*cam.dist/C.focal;
  shapeDims(sh,off).forEach(sp=>{
    if(editable&&(sk.dims||[]).some(d=>d.k!=='pair'&&d.sid===sh.id&&d.key===sp.key))return;
    const reg=editable?{sid:sh.id,unit:(sp.unit==='°'||sp.unit==='lados')?sp.unit:'mm',edit:{get:sp.get,set:sp.set},toggle:()=>{sh.lk=sh.lk||{};sh.lk[sp.key]=!sh.lk[sp.key];checkpoint();refresh()}}:null;
    drawSpec(g,C,PL,sp,!!(sh.lk&&sh.lk[sp.key]),reg);
  });
}
function dimHitAt(x,y){
  const inR=r=>r&&x>=r[0]&&x<=r[0]+r[2]&&y>=r[1]&&y<=r[1]+r[3];
  for(let i=dimHits.length-1;i>=0;i--){const h=dimHits[i];if(inR(h.rect))return {h,onLock:inR(h.lock),onDel:inR(h.delRect)}}
  return null;
}
function shade(n,C,sel){
  const k=.28+.62*Math.max(0,V.dot(n,LIGHT))+.18*Math.max(0,V.dot(n,V.mul(C.f,-1)));
  const base=sel?[112,150,255]:[160,170,192];
  return `rgb(${Math.min(255,base[0]*k|0)},${Math.min(255,base[1]*k|0)},${Math.min(255,base[2]*k|0)})`;
}
function drawBody(g,C,geo,o){
  g.lineJoin='round';
  const edge=o.sel?'#4a74ff':(o.wire?'#9fb2e8':'#171922'),ew=o.sel?1.7:1.1;
  const faceDraw=f=>{
    const holey=f.kind==='cap'&&f.lens.length>1;
    if(holey){
      let off=0,any=false;g.beginPath();
      f.lens.forEach(n=>{
        const cl=clipPoly(f.pts.slice(off,off+n).map(p=>toCam(p,C)));off+=n;
        if(cl.length>=3){any=true;cl.forEach((c,i)=>{const s2=scr(c,C);i?g.lineTo(s2[0],s2[1]):g.moveTo(s2[0],s2[1])});g.closePath()}
      });
      if(!any)return;
    }else if(!poly3(g,C,f.pts))return;
    if(!o.wire){g.fillStyle=shade(f.n,C,o.sel);holey?g.fill('evenodd'):g.fill()}
    if(f.kind==='side'){
      if(!o.wire){g.lineWidth=.8;g.strokeStyle=g.fillStyle;g.stroke()}
      g.lineWidth=ew;g.strokeStyle=edge;
      if(f.sharpPrev){g.beginPath();if(seg3(g,C,f.pts[0],f.pts[3]))g.stroke()}
      if(f.sharpNext){g.beginPath();if(seg3(g,C,f.pts[1],f.pts[2]))g.stroke()}
    }else{g.lineWidth=ew;g.strokeStyle=edge;g.stroke()}
  };
  const caps=geo.faces.filter(f=>f.kind==='cap');
  for(const f of geo.faces){
    if(V.dot(f.n,V.sub(C.eye,f.fc))<=0)continue;
    if(f.kind==='side'&&f.hole){
      const cap=caps.find(c=>V.dot(c.n,V.sub(C.eye,c.fc))>0);
      if(!cap)continue;
      let off=0;for(let k=0;k<f.ri;k++)off+=cap.lens[k];
      const ring=cap.pts.slice(off,off+cap.lens[f.ri]);
      const cl=clipPoly(ring.map(p=>toCam(p,C)));
      if(cl.length<3)continue;
      g.save();g.beginPath();
      cl.forEach((c,i)=>{const s2=scr(c,C);i?g.lineTo(s2[0],s2[1]):g.moveTo(s2[0],s2[1])});
      g.closePath();g.clip();
      faceDraw(f);
      g.restore();
    }else faceDraw(f);
  }
}
function snapGlyph(g,x,y,kind){
  g.save();g.lineWidth=2;g.strokeStyle='#ffd54a';g.fillStyle='rgba(20,22,28,.9)';
  g.beginPath();
  if(kind==='center'){g.arc(x,y,6,0,TAU);g.fill();g.stroke();
    g.beginPath();g.moveTo(x-3,y);g.lineTo(x+3,y);g.moveTo(x,y-3);g.lineTo(x,y+3);g.stroke();}
  else if(kind==='mid'){g.moveTo(x,y-7);g.lineTo(x+7,y+5);g.lineTo(x-7,y+5);g.closePath();g.fill();g.stroke();}
  else if(kind==='origin'){g.arc(x,y,6,0,TAU);g.fill();g.stroke();g.beginPath();g.arc(x,y,2,0,TAU);g.stroke();}
  else if(kind==='curve'){g.arc(x,y,6,0,TAU);g.fill();g.stroke();}
  else if(kind==='quad'){g.moveTo(x,y-7);g.lineTo(x+7,y);g.lineTo(x,y+7);g.lineTo(x-7,y);g.closePath();g.fill();g.stroke();}
  else{g.rect(x-5.5,y-5.5,11,11);g.fill();g.stroke();}
  g.restore();
}
function drawInferMarker(g,C,o){
  if(!snapMark||!o.sk)return;
  const pc=toCam(planePt(PLANES[o.sk.plane],snapMark[0],snapMark[1]),C);
  if(pc[2]<=NEAR)return;
  const sp=scr(pc,C);
  if(snapGuides){g.save();g.setLineDash([2,7]);g.lineWidth=1;g.strokeStyle='rgba(255,213,74,.34)';
    if(snapGuides.x!=null){g.beginPath();g.moveTo(sp[0],0);g.lineTo(sp[0],H);g.stroke()}
    if(snapGuides.y!=null){g.beginPath();g.moveTo(0,sp[1]);g.lineTo(W,sp[1]);g.stroke()}g.restore()}
  if(T.mode==='draw'&&PC.on){g.save();g.setLineDash([4,4]);g.strokeStyle='rgba(255,213,74,.55)';g.lineWidth=1;
    g.beginPath();g.moveTo(sp[0],sp[1]);g.lineTo(PC.x,PC.y);g.stroke();g.restore()}
  snapGlyph(g,sp[0],sp[1],snapKind||'end');
  if(snapEnt)strokeEnt(g,C,o.sk,snapEnt,'rgba(255,213,74,.62)',2.4);
  if(snapLabel){g.save();g.font='600 10px -apple-system,Roboto,sans-serif';const tw=g.measureText(snapLabel).width+14,bx=sp[0]+12,by=sp[1]-27;
    g.fillStyle='rgba(18,20,26,.94)';g.strokeStyle='rgba(255,213,74,.85)';g.lineWidth=1;g.beginPath();g.rect(bx,by,tw,18);g.fill();g.stroke();
    g.fillStyle='#ffe082';g.textAlign='left';g.textBaseline='middle';g.fillText(snapLabel,bx+7,by+9.5);g.restore()}
}
function drawCursor(g,C,o){
  const active=PM.on||(T.mode==='draw'&&T.touch&&T.fromArm);
  if(!active)return;
  if(!PC.on&&T.mode!=='draw')return;
  const x=PC.x,y=PC.y,fx=PC.fx,fy=PC.fy;
  g.save();
  /* línea guía dedo -> cursor */
  if(PM.on){
    g.setLineDash([2,3]);g.strokeStyle='rgba(255,255,255,.22)';g.lineWidth=1;
    g.beginPath();g.moveTo(x,y);g.lineTo(fx,fy);g.stroke();g.setLineDash([]);
    g.beginPath();g.arc(fx,fy,11,0,TAU);g.strokeStyle='rgba(255,255,255,.16)';g.stroke();
    g.beginPath();g.arc(fx,fy,4,0,TAU);g.fillStyle='rgba(255,255,255,.25)';g.fill();
  }
  /* cruz con separación central, estilo Onshape */
  const arm=14,gap=5;
  g.strokeStyle='rgba(8,10,14,.75)';g.lineWidth=3.6;
  [[x-arm,y,x-gap,y],[x+gap,y,x+arm,y],[x,y-arm,x,y-gap],[x,y+gap,x,y+arm]].forEach(q=>{g.beginPath();g.moveTo(q[0],q[1]);g.lineTo(q[2],q[3]);g.stroke()});
  g.strokeStyle='#fff';g.lineWidth=1.7;
  [[x-arm,y,x-gap,y],[x+gap,y,x+arm,y],[x,y-arm,x,y-gap],[x,y+gap,x,y+arm]].forEach(q=>{g.beginPath();g.moveTo(q[0],q[1]);g.lineTo(q[2],q[3]);g.stroke()});
  g.beginPath();g.arc(x,y,1.5,0,TAU);g.fillStyle='rgba(255,255,255,.95)';g.fill();
  g.restore();
}
function renderScene(g,W,H,C,st,o){
  if(o.layer==='front')g.clearRect(0,0,W,H);
  else{
    const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#24262e');gr.addColorStop(.55,'#14151a');gr.addColorStop(1,'#0c0d10');
    g.fillStyle=gr;g.fillRect(0,0,W,H);
    if(o.grid)drawGrid(g,C,o.gridPlane||'XY',o.cam);
    if(o.axis)drawAxes(g,C,o.cam);
    if(o.pick)drawPickSquares(g,C,o.cam);
    if(o.layer==='back')return;
  }
  const allSels=(o.sels&&o.sels.length)?o.sels:(o.sel?[o.sel]:[]);
  const selLoopMembers=new Set(),selLoops=[];
  allSels.forEach(sItem=>{
    if(sItem.k==='shape'){
      const ssk=st.sketches.find(s=>s.id===sItem.sk);
      const ssh=ssk&&ssk.shapes.find(s=>s.id===sItem.id);
      if(ssk&&ssh){
        selLoopMembers.add(ssh.id);
        if(ssh.type==='line'||ssh.type==='arc'){
          const lp=findLoop(ssk,ssh,sItem.tap);
          if(lp){
            lp.members.forEach(m=>selLoopMembers.add(m.id));
            selLoops.push({pts:lp.pts,sk:ssk});
          }
        }
      }
    }
  });
  const isSel=sh=>allSels.some(sItem=>sItem.k==='shape'&&(sItem.id===sh.id||selLoopMembers.has(sh.id)));
st.sketches.forEach(sk=>{
    if(sk.visible===false||sk.id===o.activeSk||o.isolate)return;
    sk.shapes.forEach(sh=>{if(!sh.hidden)drawShape(g,C,sk,sh,{sel:isSel(sh)})});
  });
  drawSolids(g,C,o);
  const bs=st.bodies.filter(b=>b.visible!==false&&!o.isolate).map(b=>({b,geo:bodyGeo(b)}))
    .sort((p,q)=>V.len(V.sub(q.geo.center,C.eye))-V.len(V.sub(p.geo.center,C.eye)));
  bs.forEach(x=>drawBody(g,C,x.geo,{sel:allSels.some(sItem=>sItem.k==='body'&&sItem.id===x.b.id),wire:o.wire}));
  selLoops.forEach(sl=>{
    const PLc=PLANES[sl.sk.plane];g.save();g.beginPath();let ok=true;
    sl.pts.forEach((p,i)=>{const pc=toCam(planePt(PLc,p[0],p[1]),C);if(pc[2]<NEAR){ok=false;return}const q=scr(pc,C);if(i===0)g.moveTo(q[0],q[1]);else g.lineTo(q[0],q[1])});
    g.closePath();if(ok){g.fillStyle='rgba(42,166,208,.22)';g.fill();g.strokeStyle='#5fd6ff';g.lineWidth=2.2;g.stroke()}g.restore();
  });
  if(o.activeSk){
    const sk=st.sketches.find(s=>s.id===o.activeSk);
    if(sk){
      if(o.sel&&o.sel.k==='shape'&&o.sel.sk===sk.id){const gsh=sk.shapes.find(s=>s.id===o.sel.id);if(gsh&&!gsh.hidden)drawGuides(g,C,sk,gsh)}
      sk.shapes.forEach(sh=>{if(!sh.hidden)drawShape(g,C,sk,sh,{active:true,sel:isSel(sh)})});
      drawPersistentDims(g,C,sk);
      if(cref.length)drawCrefMarks(g,C,sk);
      drawConsBadges(g,C,sk,o.sel&&o.sel.k==='shape'?o.sel.id:null,o.consAll);
      if(o.tanNote&&o.draft){
        const dn=o.draft,ex=dn.x2,ey=dn.y2;
        if(ex!==undefined){const pc=toCam(planePt(PLANES[sk.plane],ex,ey),C);if(pc[2]>NEAR){const s4=scr(pc,C);g.font='700 11px -apple-system,Roboto,sans-serif';const tw2=g.measureText(o.tanNote).width;g.fillStyle='rgba(176,112,255,.95)';g.beginPath();if(g.roundRect)g.roundRect(s4[0]+12,s4[1]-30,tw2+14,20,6);else g.rect(s4[0]+12,s4[1]-30,tw2+14,20);g.fill();g.fillStyle='#fff';g.textAlign='left';g.fillText(o.tanNote,s4[0]+19,s4[1]-16)}}
      }
      if(o.off)drawOffView(g,C,sk,o);
      if(o.filGhost){
        if(o.filGhost.shape)drawShape(g,C,sk,o.filGhost.shape,{ghost:true});
        const pc=toCam(planePt(PLANES[sk.plane],o.filGhost.P[0],o.filGhost.P[1]),C);
        if(pc[2]>NEAR){const q=scr(pc,C);g.save();g.beginPath();g.arc(q[0],q[1],10,0,TAU);g.strokeStyle='#59c987';g.lineWidth=2;g.stroke();g.restore()}
      }
      if(o.draft){drawShape(g,C,sk,o.draft,{ghost:true});if(DIMMED.includes(o.draft.type)&&o.dimsOn)drawAutoDims(g,C,sk,o.draft,false)}
      if(o.sel&&o.sel.k==='shape'&&o.sel.sk===sk.id){const dsh=sk.shapes.find(s=>s.id===o.sel.id);if(dsh&&!dsh.hidden&&!o.draft)drawAutoDims(g,C,sk,dsh,true)}
      if(o.mt&&o.mt.length){
        const PLm=PLANES[sk.plane];
        if(o.mtCur){const gh=mtGhost(o.splT,o.mt,o.mtCur);if(gh)drawShape(g,C,sk,gh,{ghost:true})}
        const ghost=o.mt.length>=2?{type:'spline',pts:o.mt.slice(),closed:false}:null;
        o.mt.forEach(p=>{const pc=toCam(planePt(PLm,p[0],p[1]),C);if(pc[2]>NEAR){const s3=scr(pc,C);g.beginPath();g.arc(s3[0],s3[1],4,0,TAU);g.fillStyle='#fff';g.fill()}});
        if(o.mt.length>=2){g.setLineDash([5,4]);g.strokeStyle='#bfe9fb';g.lineWidth=1.4;g.beginPath();for(let i=0;i<o.mt.length-1;i++)seg3(g,C,planePt(PLm,o.mt[i][0],o.mt[i][1]),planePt(PLm,o.mt[i+1][0],o.mt[i+1][1]));g.stroke();g.setLineDash([])}
      }
      if(o.spl&&o.spl.length){
        const PLs=PLANES[sk.plane];
        drawShape(g,C,sk,{type:o.splT==='bspline'?'bspline':'spline',pts:o.spl.concat(o.splCur?[o.splCur]:[]),closed:false},{ghost:true});
        o.spl.forEach(p=>{const pc=toCam(planePt(PLs,p[0],p[1]),C);if(pc[2]>NEAR){const s=scr(pc,C);g.beginPath();g.arc(s[0],s[1],3.5,0,TAU);g.fillStyle='#fff';g.fill()}});
      }
      if(o.handles&&o.sel&&o.sel.k==='shape'&&o.sel.sk===sk.id){const sh=sk.shapes.find(s=>s.id===o.sel.id);if(sh&&!sh.hidden)drawHandles(g,C,sk,sh)}
      if(o.arm){
        const pc=toCam(planePt(PLANES[sk.plane],o.arm[0],o.arm[1]),C);
        if(pc[2]>NEAR){const s5=scr(pc,C);
          g.beginPath();g.arc(s5[0],s5[1],8,0,TAU);g.fillStyle='rgba(89,201,135,.25)';g.fill();
          g.strokeStyle='#59c987';g.lineWidth=1.4;g.stroke();
          g.beginPath();g.arc(s5[0],s5[1],2,0,TAU);g.fillStyle='#59c987';g.fill();
        }
      }
      if(o.snap){
        const pc=toCam(planePt(PLANES[sk.plane],o.snap[0],o.snap[1]),C);
        if(pc[2]>NEAR){const s=scr(pc,C);g.strokeStyle='#b574ff';g.lineWidth=2;g.beginPath();g.moveTo(s[0]-7,s[1]-7);g.lineTo(s[0]+7,s[1]+7);g.moveTo(s[0]+7,s[1]-7);g.lineTo(s[0]-7,s[1]+7);g.stroke()}
      }
    }
  }
  if(!o.thumb)drawM3Overlay(g,C,o);
}
/* ---------- state ---------- */
