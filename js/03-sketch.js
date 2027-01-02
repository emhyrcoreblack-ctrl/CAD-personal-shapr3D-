/* CAD Personal v115 · Geometría de boceto, calculadora, edición y restricciones */
function keyPointsOf(s){
  switch(s.type){
  case 'line':return [[s.x1,s.y1],[s.x2,s.y2],[(s.x1+s.x2)/2,(s.y1+s.y2)/2]];
  case 'arc':{const i=arcInfo(s);return [[s.x1,s.y1],[s.x2,s.y2]].concat(i?[[i.cx,i.cy]]:[])}
  case 'circle':return [[s.cx,s.cy],[s.cx+s.r,s.cy],[s.cx-s.r,s.cy],[s.cx,s.cy+s.r],[s.cx,s.cy-s.r]];
  case 'rect':return [[s.x,s.y],[s.x+s.w,s.y],[s.x+s.w,s.y+s.h],[s.x,s.y+s.h],[s.x+s.w/2,s.y+s.h/2]];
  case 'ellipse':return [[s.cx,s.cy]];
  case 'polygon':return [[s.cx,s.cy]].concat(sample(s).pts);
  case 'slot':return [[s.x1,s.y1],[s.x2,s.y2]];
  case 'spline':case 'bspline':case 'poly':return s.pts.map(p=>p.slice());
  }
  return [];
}
/* puntos clave con tipo, para el cursor estilo Onshape */
function typedPoints(s){
  const out=[];
  const add=(p,kind,label)=>out.push({p,kind,label});
  switch(s.type){
  case 'line':add([s.x1,s.y1],'end','Extremo');add([s.x2,s.y2],'end','Extremo');
    add([(s.x1+s.x2)/2,(s.y1+s.y2)/2],'mid','Punto medio');break;
  case 'arc':{const i=arcInfo(s);add([s.x1,s.y1],'end','Extremo');add([s.x2,s.y2],'end','Extremo');
    if(i)add([i.cx,i.cy],'center','Centro');break}
  case 'circle':add([s.cx,s.cy],'center','Centro');
    [[s.cx+s.r,s.cy],[s.cx-s.r,s.cy],[s.cx,s.cy+s.r],[s.cx,s.cy-s.r]].forEach(p=>add(p,'quad','Cuadrante'));break;
  case 'rect':[[s.x,s.y],[s.x+s.w,s.y],[s.x+s.w,s.y+s.h],[s.x,s.y+s.h]].forEach(p=>add(p,'end','Vértice'));
    add([s.x+s.w/2,s.y+s.h/2],'center','Centro');break;
  case 'ellipse':add([s.cx,s.cy],'center','Centro');
    [[s.cx+s.rx,s.cy],[s.cx-s.rx,s.cy],[s.cx,s.cy+s.ry],[s.cx,s.cy-s.ry]].forEach(p=>add(p,'quad','Cuadrante'));break;
  case 'polygon':{add([s.cx,s.cy],'center','Centro');const vp=sample(s,48).pts;vp.forEach((p,i)=>{add(p,'end','Vértice');const q=vp[(i+1)%vp.length];add([(p[0]+q[0])/2,(p[1]+q[1])/2],'mid','Punto medio')});break}
  case 'slot':add([s.x1,s.y1],'end','Extremo');add([s.x2,s.y2],'end','Extremo');
    add([(s.x1+s.x2)/2,(s.y1+s.y2)/2],'mid','Punto medio');break;
  case 'spline':case 'bspline':case 'poly':{const sk2=s.type==='poly'?polyArcInner(s.pts):null;s.pts.forEach((p,i)=>{if(sk2&&sk2.has(i))return;add(p,'end','Punto')});break}
  }
  return out;
}
const INFER={
  tolPx:15,last:null,lastAt:0,
  key(c){return `${c.kind}|${c.ent?c.ent.id:''}|${c.p[0].toFixed(5)},${c.p[1].toFixed(5)}`},
  prio(k){return ({origin:0,end:1,vertex:1,inter:2,center:3,mid:4,quad:5,curve:8,align:11}[k]??9)},
  points(a,b,o){
    const out=[],push=(p,kind,label,ent)=>out.push({p,kind,label,ent}),rr=18*mmpp();
    push([0,0],'origin','Origen',null);
    planeSketches().forEach(s0=>s0.shapes.forEach(sh=>{
      if(sh.hidden||sh.id===o.skip||!nearBox(sh,a,b,rr))return;
      typedPoints(sh).forEach(tp=>push(tp.p,tp.kind,tp.label,sh));
    }));
    planeSketches().forEach(s0=>{
      const ls=s0.shapes.filter(sh=>!sh.hidden&&sh.id!==o.skip&&sh.type==='line'&&
        Math.min(sh.x1,sh.x2)-rr<=a&&Math.max(sh.x1,sh.x2)+rr>=a&&
        Math.min(sh.y1,sh.y2)-rr<=b&&Math.max(sh.y1,sh.y2)+rr>=b);
      for(let i=0;i<ls.length;i++)for(let j=i+1;j<ls.length;j++){
        const p=ls[i],q=ls[j],ax=p.x2-p.x1,ay=p.y2-p.y1,bx=q.x2-q.x1,by=q.y2-q.y1,den=ax*by-ay*bx;
        if(Math.abs(den)<1e-9)continue;
        const t=((q.x1-p.x1)*by-(q.y1-p.y1)*bx)/den,u=((q.x1-p.x1)*ay-(q.y1-p.y1)*ax)/den;
        if(t>=-.002&&t<=1.002&&u>=-.002&&u<=1.002)push([p.x1+ax*t,p.y1+ay*t],'inter','Intersección',p);
      }
    });
    return out;
  },
  curves(a,b,o){
    let best=null,bd=8*mmpp(),rr=18*mmpp();
    planeSketches().forEach(s0=>s0.shapes.forEach(sh=>{
      if(sh.hidden||sh.id===o.skip||!nearBox(sh,a,b,rr))return;
      const sm=sample(sh,96),n=sm.pts.length;let bp=null,dd=1e18;
      for(let i=0;i<(sm.closed?n:n-1);i++){
        const p=sm.pts[i],q=sm.pts[(i+1)%n],dx=q[0]-p[0],dy=q[1]-p[1],l2=dx*dx+dy*dy;
        const t=l2?clamp(((a-p[0])*dx+(b-p[1])*dy)/l2,0,1):0;
        const x=p[0]+t*dx,y=p[1]+t*dy,d=Math.hypot(x-a,y-b);
        if(d<dd){dd=d;bp=[x,y]}
      }
      if(bp&&dd<bd){bd=dd;best={p:bp,kind:'curve',ent:sh,label:sh.type==='line'?'Sobre línea':sh.type==='arc'?'Sobre arco':sh.type==='circle'?'Sobre círculo':'Sobre curva'}}
    }));
    return best;
  },
  align(a,b,o){
    if(o.from)return null;
    const at=8*mmpp();let qx=null,qy=null;
    const rr=18*mmpp();
    planeSketches().forEach(s0=>s0.shapes.forEach(sh=>{if(sh.hidden||sh.id===o.skip||!nearBox(sh,a,b,rr))return;
      typedPoints(sh).forEach(tp=>{
        if(Math.abs(tp.p[0]-a)<=at&&Math.abs(tp.p[1]-b)>at*.55)qx=tp.p[0];
        if(Math.abs(tp.p[1]-b)<=at&&Math.abs(tp.p[0]-a)>at*.55)qy=tp.p[1];
      })}));
    if(qx===null&&qy===null)return null;
    const p=[qx!==null?qx:a,qy!==null?qy:b];
    return {p,kind:'align',label:qx!==null&&qy!==null?'Alineado':qx!==null?'Alineado vertical':'Alineado horizontal',guides:{x:qx,y:qy}};
  },
  relation(a,b,o){
    if(!o.from||sub!=='line')return null;
    const fx=o.from[0],fy=o.from[1],dx=a-fx,dy=b-fy,L=Math.hypot(dx,dy);if(L<2)return null;
    if(o.tanDir){const T0=o.tanDir.T,dt=dx*T0[0]+dy*T0[1],cr=Math.abs(dx*T0[1]-dy*T0[0])/L;
      if(dt>0&&cr<.07)return {p:[fx+T0[0]*dt,fy+T0[1]*dt],kind:'tan',label:o.tanDir.kind==='arc'?'Tangente':'Colineal',note:o.tanDir.kind==='arc'?'Tangente':'Colineal'}}
    const ang=Math.atan2(dy,dx);
    if(Math.abs(Math.sin(ang))<.055)return {p:[a,fy],kind:'h',label:'Horizontal',hv:'h'};
    if(Math.abs(Math.cos(ang))<.055)return {p:[fx,b],kind:'v',label:'Vertical',hv:'v'};
    let best=null,bd=.06;
    planeSketches().forEach(s0=>s0.shapes.forEach(sh=>{if(sh.hidden||sh.id===o.skip||sh.type!=='line')return;
      const th=Math.atan2(sh.y2-sh.y1,sh.x2-sh.x1),dif=a0=>Math.abs(((ang-a0+Math.PI*3)%(Math.PI*2))-Math.PI);
      const dp=dif(th);if(dp<bd){bd=dp;best={ang:th,t:'par',ref:sh.id,name:'Paralela'}}
      const dq=dif(th+Math.PI/2);if(dq<bd){bd=dq;best={ang:th+Math.PI/2,t:'perp',ref:sh.id,name:'Perpendicular'}}
    }));
    if(best){const ux=Math.cos(best.ang),uy=Math.sin(best.ang),dt=dx*ux+dy*uy;
      return {p:[fx+ux*dt,fy+uy*dt],kind:best.t,label:best.name,rel:{t:best.t,ref:best.ref}}}
    return null;
  },
  query(a,b,sk,o={}){
    tanNote=null;lastHV=null;snapLabel=null;snapKind=null;snapEnt=null;lastRel=null;snapGuides=null;
    if(inferOff){snapMark=null;return [snapV(a),snapV(b)]}
    const tol=this.tolPx*mmpp(),cands=this.points(a,b,o);
    const cv=this.curves(a,b,o);if(cv)cands.push(cv);
    const al=this.align(a,b,o);if(al)cands.push(al);
    let best=null,bs=1e9;const now=Date.now();
    cands.forEach(c=>{const d=Math.hypot(c.p[0]-a,c.p[1]-b);if(d>tol)return;
      let score=d+this.prio(c.kind)*1.35*mmpp();
      if(this.last&&now-this.lastAt<900&&this.last===this.key(c))score*=.7;
      if(score<bs){bs=score;best=c}});
    if(best){this.last=this.key(best);this.lastAt=now;snapMark=best.p.slice();snapLabel=best.label;snapKind=best.kind;snapEnt=best.ent||null;if(best.guides)snapGuides=best.guides;return snapMark.slice()}
    const rel=this.relation(a,b,o);
    if(rel){snapMark=rel.p.slice();snapLabel=rel.label;snapKind=rel.kind;if(rel.hv)lastHV=rel.hv;if(rel.note)tanNote=rel.note;if(rel.rel)lastRel=rel.rel;return snapMark.slice()}
    snapMark=null;this.last=null;return [snapV(a),snapV(b)];
  }
};
function snapPt(a,b,sk,o={}){try{return INFER.query(a,b,sk,o)}catch(e){console.error(e);snapMark=null;snapLabel=null;snapKind=null;snapEnt=null;return [snapV(a),snapV(b)]}}
function handlesOf(sh){
  const H=[],P=(p,set)=>H.push({p,set});
  switch(sh.type){
  case 'line':P([sh.x1,sh.y1],(s,o,a,b)=>{s.x1=a;s.y1=b});P([sh.x2,sh.y2],(s,o,a,b)=>{s.x2=a;s.y2=b});break;
  case 'arc':
    if(sh.tan){
      P([sh.x2,sh.y2],(s,o,a,b)=>{const n=tanArcFrom({P:o.tan.P,T:o.tan.T},[a,b],s.id);if(n&&n.type==='arc'){s.x1=n.x1;s.y1=n.y1;s.xm=n.xm;s.ym=n.ym;s.x2=n.x2;s.y2=n.y2;s.tan=n.tan}});
    }else{P([sh.x1,sh.y1],(s,o,a,b)=>{s.x1=a;s.y1=b});P([sh.xm,sh.ym],(s,o,a,b)=>{s.xm=a;s.ym=b});P([sh.x2,sh.y2],(s,o,a,b)=>{s.x2=a;s.y2=b})}
    break;
  case 'circle':P([sh.cx+sh.r,sh.cy],(s,o,a,b)=>{s.r=Math.max(.5,Math.hypot(a-s.cx,b-s.cy))});break;
  case 'rect':{
    [[sh.x,sh.y],[sh.x+sh.w,sh.y],[sh.x+sh.w,sh.y+sh.h],[sh.x,sh.y+sh.h]].forEach((q,k)=>P(q,(s,o,a,b)=>{
      const op=[[o.x+o.w,o.y+o.h],[o.x,o.y+o.h],[o.x,o.y],[o.x+o.w,o.y]][k];
      s.x=Math.min(a,op[0]);s.y=Math.min(b,op[1]);s.w=Math.max(.5,Math.abs(a-op[0]));s.h=Math.max(.5,Math.abs(b-op[1]));
    }));break;}
  case 'ellipse':{const c=Math.cos(sh.rot||0),sn=Math.sin(sh.rot||0);
    P([sh.cx+sh.rx*c,sh.cy+sh.rx*sn],(s,o,a,b)=>{s.rx=Math.max(.5,Math.hypot(a-s.cx,b-s.cy));s.rot=Math.atan2(b-s.cy,a-s.cx)});
    P([sh.cx-sh.ry*sn,sh.cy+sh.ry*c],(s,o,a,b)=>{s.ry=Math.max(.5,Math.hypot(a-s.cx,b-s.cy))});break;}
  case 'polygon':{
    const nn=Math.max(3,sh.n|0);
    if(sh.circ)P([sh.cx+Math.cos((sh.rot||0)+PI/nn)*polyApo(sh),sh.cy+Math.sin((sh.rot||0)+PI/nn)*polyApo(sh)],(s,o,a,b)=>{const m=Math.max(3,s.n|0);s.r=Math.max(.5,Math.hypot(a-s.cx,b-s.cy))/Math.cos(PI/m);s.rot=Math.atan2(b-s.cy,a-s.cx)-PI/m});
    else P([sh.cx+Math.cos(sh.rot||0)*sh.r,sh.cy+Math.sin(sh.rot||0)*sh.r],(s,o,a,b)=>{s.r=Math.max(.5,Math.hypot(a-s.cx,b-s.cy));s.rot=Math.atan2(b-s.cy,a-s.cx)});
    break}
  case 'slot':P([sh.x1,sh.y1],(s,o,a,b)=>{s.x1=a;s.y1=b});P([sh.x2,sh.y2],(s,o,a,b)=>{s.x2=a;s.y2=b});break;
  case 'spline':case 'bspline':case 'poly':{const hid=sh.type==='poly'?polyArcInner(sh.pts):null;sh.pts.forEach((q,k)=>{if(hid&&hid.has(k))return;P(q.slice(),(s,o,a,b)=>{s.pts[k]=[a,b]})});break}
  }
  return H;
}
function enforceLocks(s,o,hi){
  const lk=s.lk||{};
  if(s.type==='rect'){
    if(lk.w){s.x=o.x;s.w=o.w}
    if(lk.h){s.y=o.y;s.h=o.h}
  }else if(s.type==='circle'){if(lk.r)s.r=o.r}
  else if(s.type==='line'&&lk.len){
    const L=Math.hypot(o.x2-o.x1,o.y2-o.y1),mv=hi===0?[s.x1,s.y1]:[s.x2,s.y2],fx=hi===0?[o.x2,o.y2]:[o.x1,o.y1];
    const d=norm2([mv[0]-fx[0],mv[1]-fx[1]]),np=[fx[0]+d[0]*L,fx[1]+d[1]*L];
    if(hi===0){s.x1=np[0];s.y1=np[1]}else{s.x2=np[0];s.y2=np[1]}
  }
}
/* ---------- calculadora (estilo Shapr3D) ---------- */
function calcEval(src){
  let t=String(src).replace(/×|x|X|\*/g,'*').replace(/÷/g,'/').replace(/−|–/g,'-').replace(/,/g,'.').replace(/°/g,'deg');
  let i=0;
  const ws=()=>{while(t[i]===' ')i++};
  const unit=()=>{ws();const m=/^(mm|cm|deg|m)/.exec(t.slice(i));if(m){i+=m[1].length;return {mm:.1,cm:1,m:100,deg:1}[m[1]]}return 1};
  function atom(){
    ws();
    if(t[i]==='('){i++;const v=expr();ws();if(t[i]!==')')throw 0;i++;return v*unit()}
    const m=/^(\d+(\.\d*)?|\.\d+)/.exec(t.slice(i));if(!m)throw 0;i+=m[0].length;return parseFloat(m[0])*unit();
  }
  function factor(){ws();if(t[i]==='-'){i++;return -factor()}if(t[i]==='+'){i++;return factor()}return atom()}
  function term(){let v=factor();for(;;){ws();if(t[i]==='*'){i++;v*=factor()}else if(t[i]==='/'){i++;const d=factor();if(d===0)throw 0;v/=d}else return v}}
  function expr(){let v=term();for(;;){ws();if(t[i]==='+'){i++;v+=term()}else if(t[i]==='-'){i++;v-=term()}else return v}}
  try{const v=expr();ws();if(i<t.length||!Number.isFinite(v))return NaN;return v}catch(e){return NaN}
}
let calcSt=null;
const KB_ICON='<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/></svg>';
function closeCalc(ok){
  const c=$('#calc');if(!calcSt)return;
  const st=calcSt;calcSt=null;c.classList.remove('on');c.innerHTML='';
  if(!ok&&st.o.onCancel)st.o.onCancel();
}
function openCalc(o){
  const c=$('#calc');
  const conv=o.unit==='mm'?10:1;
  const num=Number.isFinite(o.value)?+(o.value/conv).toFixed(4):0;
  calcSt={o,conv,expr:String(num),fresh:true};
  const kb=(k,l)=>`<button class="cb2" data-c="${k}">${l}</button>`;
  c.innerHTML=`<div class="cfw" id="cfw"><input id="cfield" class="fresh" readonly inputmode="none" value="${calcSt.expr}"><button class="ckb" data-c="kb" title="Teclado">${KB_ICON}</button></div>
  <div class="cun">${['(',')','mm','cm','m','deg'].map(u=>`<button class="cb2 un" data-c="u:${u}">${u}</button>`).join('')}</div>
  <div class="cgr">${kb('7','7')}${kb('8','8')}${kb('9','9')}${kb('/','÷')}${kb('bs','⌫')}
  ${kb('4','4')}${kb('5','5')}${kb('6','6')}${kb('*','×')}<button class="cb2 ok" data-c="ok"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></button>
  ${kb('1','1')}${kb('2','2')}${kb('3','3')}${kb('-','−')}
  ${kb('neg','±')}${kb('0','0')}${kb('.','.')}${kb('+','+')}</div>`;
  const E=$('#editor').getBoundingClientRect();
  let a=o.anchor;
  if(a&&a.getBoundingClientRect){const r=a.getBoundingClientRect();a={x:r.left-E.left,y:r.top-E.top,w:r.width,h:r.height}}
  a=a||{x:E.width/2-40,y:E.height/3,w:80,h:24};
  const cw=236,ch=250;
  let left=clamp(a.x+a.w/2-cw/2,6,E.width-cw-6),top=a.y+a.h+10;
  if(top+ch>E.height-6)top=a.y-ch-10;
  if(top<56)top=Math.max(56,Math.min(E.height-ch-6,a.y+a.h+10));
  c.style.left=left+'px';c.style.top=top+'px';c.classList.add('on');
  const fld=$('#cfield');
  const sync=()=>{fld.value=calcSt.expr;fld.classList.toggle('fresh',calcSt.fresh)};
  c.onclick=e=>{
    const b=e.target.closest('[data-c]');if(!b)return;e.stopPropagation();
    const k=b.dataset.c,st=calcSt;if(!st)return;
    if(k==='ok'){
      let v=calcEval(st.expr);
      if(Number.isFinite(v))v*=st.conv;
      if(Number.isFinite(v)&&st.o.int)v=Math.round(v);
      if(Number.isFinite(v)&&st.o.min!=null)v=Math.max(st.o.min,v);
      if(!Number.isFinite(v)){const w=$('#cfw');w.classList.remove('bad');void w.offsetWidth;w.classList.add('bad');return}
      const cb=st.o.onOk;calcSt=null;c.classList.remove('on');c.innerHTML='';cb&&cb(v);return;
    }
    if(k==='kb'){fld.readOnly=false;fld.inputMode='decimal';st.fresh=false;sync();fld.focus();return}
    if(k==='bs'){st.expr=st.fresh?'':st.expr.slice(0,-1);st.fresh=false;sync();return}
    if(k==='neg'){
      if(/^-?[\d.]+$/.test(st.expr))st.expr=st.expr.startsWith('-')?st.expr.slice(1):'-'+st.expr;
      else st.expr=st.expr.startsWith('-(')&&st.expr.endsWith(')')?st.expr.slice(2,-1):'-('+st.expr+')';
      st.fresh=false;sync();return;
    }
    if(k.startsWith('u:')){const u=k.slice(2);st.expr=st.fresh&&(u==='('||u===')')?u:st.expr+(/^[()]$/.test(u)?u:' '+u);st.fresh=false;sync();return}
    if(/^[0-9.]$/.test(k)){st.expr=st.fresh?k:st.expr+k;st.fresh=false;sync();return}
    st.expr=(st.fresh&&st.expr===''?'':st.expr)+(k==='*'?' × ':k==='/'?' ÷ ':k==='-'?' − ':' + ');st.fresh=false;sync();
  };
  fld.oninput=()=>{calcSt.expr=fld.value;calcSt.fresh=false};
  fld.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();c.querySelector('[data-c=ok]').click()}else if(e.key==='Escape')closeCalc(false)};
}
document.addEventListener('touchstart',e=>{if(calcSt&&!e.target.closest('#calc'))closeCalc(false)},true);
document.addEventListener('mousedown',e=>{if(calcSt&&!e.target.closest('#calc'))closeCalc(false)},true);
function editDim(h){
  openCalc({anchor:{x:h.rect[0],y:h.rect[1],w:h.rect[2],h:h.rect[3]},value:h.edit.get(),unit:h.unit||'mm',onOk:v=>{h.edit.set(v);solveFor(h.sid);checkpoint();refresh()}});
}
function hitHandle(x,y,C){
  const sh=selShape();if(!sh)return null;
  const PL=PLANES[activeSk().plane];let best=null,bd=20;
  handlesOf(sh).forEach((h,i)=>{
    const pc=toCam(planePt(PL,h.p[0],h.p[1]),C);if(pc[2]<NEAR)return;
    const s=scr(pc,C),d=Math.hypot(s[0]-x,s[1]-y);if(d<bd){bd=d;best=i}
  });
  return best===null?null:{i:best,sh};
}
function mapShape(sh,fp,o={}){
  const s=JSON.parse(JSON.stringify(sh)),P=(a,b)=>fp(a,b);
  const ang=(r)=>o.refl!=null?2*o.refl-r:r+(o.rot||0);
  switch(s.type){
  case 'line':case 'slot':[s.x1,s.y1]=P(s.x1,s.y1);[s.x2,s.y2]=P(s.x2,s.y2);break;
  case 'arc':{
    if(s.tan){const p0=P(s.tan.P[0],s.tan.P[1]),p1=P(s.tan.P[0]+s.tan.T[0],s.tan.P[1]+s.tan.T[1]),t2=norm2([p1[0]-p0[0],p1[1]-p0[1]]);
      const refl=(o.refl!=null)?-1:1;s.tan={P:p0,T:t2,sg:s.tan.sg*refl}}
    [s.x1,s.y1]=P(s.x1,s.y1);[s.xm,s.ym]=P(s.xm,s.ym);[s.x2,s.y2]=P(s.x2,s.y2);break}
  case 'circle':[s.cx,s.cy]=P(s.cx,s.cy);break;
  case 'ellipse':case 'polygon':[s.cx,s.cy]=P(s.cx,s.cy);s.rot=ang(s.rot||0);break;
  case 'spline':case 'bspline':case 'poly':s.pts=s.pts.map(p=>P(p[0],p[1]));if(s.holes)s.holes=s.holes.map(h=>h.map(p=>P(p[0],p[1])));break;
  case 'rect':
    if(o.aa){
      const c1=P(s.x,s.y),c2=P(s.x+s.w,s.y+s.h);
      s.x=Math.min(c1[0],c2[0]);s.y=Math.min(c1[1],c2[1]);s.w=Math.abs(c2[0]-c1[0]);s.h=Math.abs(c2[1]-c1[1]);
    }else{
      const pts=sample(s,32).pts.map(p=>P(p[0],p[1]));
      return {id:s.id,type:'poly',pts,constr:s.constr};
    }
    break;
  }
  return s;
}
function replaceShape(sk,ns){const i=sk.shapes.findIndex(s=>s.id===ns.id);if(i>=0)sk.shapes[i]=ns}
let tanCtx=null,tanNote=null;
let armPt=null;
function armClear(){armPt=null}
function endTangents(sk,skip){
  const out=[];
  sk.shapes.forEach(s=>{
    if(s.hidden||s.constr||s.id===skip)return;
    if(s.type==='line'){
      const d=norm2([s.x2-s.x1,s.y2-s.y1]);
      out.push({P:[s.x2,s.y2],T:d,ref:s.id,end:2,kind:'line'});
      out.push({P:[s.x1,s.y1],T:[-d[0],-d[1]],ref:s.id,end:1,kind:'line'});
    }else if(s.type==='arc'){
      const i=arcInfo(s);if(!i)return;
      const sg=Math.sign(i.sweep)||1,a1=i.a0+i.sweep;
      out.push({P:[s.x2,s.y2],T:[-Math.sin(a1)*sg,Math.cos(a1)*sg],ref:s.id,end:2,kind:'arc'});
      out.push({P:[s.x1,s.y1],T:[Math.sin(i.a0)*sg,-Math.cos(i.a0)*sg],ref:s.id,end:1,kind:'arc'});
    }
  });
  return out;
}
function findTanStart(sk,a,b){
  const tol=18*mmpp();let best=null,bd=tol;
  endTangents(sk).forEach(e=>{const d=Math.hypot(e.P[0]-a,e.P[1]-b);if(d<bd){bd=d;best=e}});
  return best;
}
function tanArcFrom(ctx,Q,id){
  const P=ctx.P,T=ctx.T,dv=[Q[0]-P[0],Q[1]-P[1]],L=Math.hypot(dv[0],dv[1]);
  if(L<1e-6)return null;
  const nL=[-T[1],T[0]],s2=dv[0]*nL[0]+dv[1]*nL[1];
  if(Math.abs(s2)<1e-4*L||L*L/(2*Math.abs(s2))>1e5)return {id,type:'line',x1:P[0],y1:P[1],x2:Q[0],y2:Q[1]};
  const r=L*L/(2*Math.abs(s2)),sg=s2>0?1:-1,C=[P[0]+nL[0]*sg*r,P[1]+nL[1]*sg*r];
  const aP=Math.atan2(P[1]-C[1],P[0]-C[0]),aQ=Math.atan2(Q[1]-C[1],Q[0]-C[0]);
  const sweep=sg>0?nrm2(aQ-aP):-nrm2(aP-aQ),pt=an=>[C[0]+Math.cos(an)*r,C[1]+Math.sin(an)*r],M=pt(aP+sweep/2);
  return {id,type:'arc',x1:P[0],y1:P[1],xm:M[0],ym:M[1],x2:Q[0],y2:Q[1],tan:{P:[P[0],P[1]],T:[T[0],T[1]],sg}};
}
function tanArcSet(sh,r,sweepAbs){
  const t=sh.tan,P=t.P,T=t.T,sg=t.sg,nL=[-T[1],T[0]];
  const C=[P[0]+nL[0]*sg*r,P[1]+nL[1]*sg*r],aP=Math.atan2(P[1]-C[1],P[0]-C[0]),sw=sg*sweepAbs;
  const pt=an=>[C[0]+Math.cos(an)*r,C[1]+Math.sin(an)*r],M=pt(aP+sw/2),E=pt(aP+sw);
  sh.x1=P[0];sh.y1=P[1];sh.xm=M[0];sh.ym=M[1];sh.x2=E[0];sh.y2=E[1];
}
function makeDraft(t,a0,b0,a,b){
  const id='draft';
  switch(t){
  case 'line':return {id,type:'line',x1:a0,y1:b0,x2:a,y2:b};
  case 'arc':{const dx=a-a0,dy=b-b0,L=Math.hypot(dx,dy)||1,bu=.25*L;
    return {id,type:'arc',x1:a0,y1:b0,x2:a,y2:b,xm:(a0+a)/2-dy/L*bu,ym:(b0+b)/2+dx/L*bu}}
  case 'arct':return tanCtx?tanArcFrom(tanCtx,[a,b],id):null;
  case 'circle':return {id,type:'circle',cx:a0,cy:b0,r:Math.hypot(a-a0,b-b0)};
  case 'ellipsea':{const rx=Math.hypot(a-a0,b-b0);return {id,type:'ellipse',cx:a0,cy:b0,rx,ry:rx*.6,rot:Math.atan2(b-b0,a-a0)}}
  case 'slotc':return {id,type:'slot',x1:2*a0-a,y1:2*b0-b,x2:a,y2:b,w:opts.slotW};
  case 'rect':return {id,type:'rect',x:Math.min(a0,a),y:Math.min(b0,b),w:Math.abs(a-a0),h:Math.abs(b-b0)};
  case 'rectc':return {id,type:'rect',x:a0-Math.abs(a-a0),y:b0-Math.abs(b-b0),w:2*Math.abs(a-a0),h:2*Math.abs(b-b0)};
  case 'ellipse':return {id,type:'ellipse',cx:a0,cy:b0,rx:Math.abs(a-a0),ry:Math.abs(b-b0),rot:0};
  case 'polygon':return {id,type:'polygon',cx:a0,cy:b0,r:Math.hypot(a-a0,b-b0),n:opts.polyN,rot:Math.atan2(b-b0,a-a0)};
  case 'polygonc':{const nn=Math.max(3,opts.polyN|0);return {id,type:'polygon',circ:true,cx:a0,cy:b0,r:Math.hypot(a-a0,b-b0)/Math.cos(PI/nn),n:nn,rot:Math.atan2(b-b0,a-a0)-PI/nn}}
  case 'slot':return {id,type:'slot',x1:a0,y1:b0,x2:a,y2:b,w:opts.slotW};
  }
}
function draftOk(d){
  if(!d)return false;
  switch(d.type){
  case 'line':case 'arc':case 'slot':return Math.hypot(d.x2-d.x1,d.y2-d.y1)>=1;
  case 'circle':case 'polygon':return d.r>=1;
  case 'rect':return d.w>=1&&d.h>=1;
  case 'ellipse':return d.rx>=1&&d.ry>=1;
  }
  return false;
}

/* ---------- intersecciones, recorte, filete, offset ---------- */
function curveOf(s){
  if(s.type==='line')return {k:'l',x1:s.x1,y1:s.y1,x2:s.x2,y2:s.y2};
  if(s.type==='circle')return {k:'c',cx:s.cx,cy:s.cy,r:s.r};
  if(s.type==='arc'){const i=arcInfo(s);return i?{k:'a',...i}:null}
  return null;
}
function inArc(c,ang){const sg=Math.sign(c.sweep)||1;return nrm2((ang-c.a0)*sg)<=Math.abs(c.sweep)+1e-9}
function intersect(c1,c2){
  const out=[];
  if(c1.k==='l'&&c2.k==='l'){
    const d1x=c1.x2-c1.x1,d1y=c1.y2-c1.y1,d2x=c2.x2-c2.x1,d2y=c2.y2-c2.y1,den=d1x*d2y-d1y*d2x;
    if(Math.abs(den)<1e-12)return out;
    const t=((c2.x1-c1.x1)*d2y-(c2.y1-c1.y1)*d2x)/den,u=((c2.x1-c1.x1)*d1y-(c2.y1-c1.y1)*d1x)/den;
    if(t>=-1e-9&&t<=1+1e-9&&u>=-1e-9&&u<=1+1e-9)out.push([c1.x1+d1x*t,c1.y1+d1y*t]);
    return out;
  }
  if(c1.k==='l'||c2.k==='l'){
    const L=c1.k==='l'?c1:c2,K=c1.k==='l'?c2:c1;
    const dx=L.x2-L.x1,dy=L.y2-L.y1,fx=L.x1-K.cx,fy=L.y1-K.cy;
    const A=dx*dx+dy*dy,B=2*(fx*dx+fy*dy),Cc=fx*fx+fy*fy-K.r*K.r,disc=B*B-4*A*Cc;
    if(A<1e-12||disc<0)return out;
    const sq=Math.sqrt(disc);
    [(-B-sq)/(2*A),(-B+sq)/(2*A)].forEach((t,i)=>{
      if(i===1&&sq<1e-9)return;
      if(t>=-1e-9&&t<=1+1e-9){const p=[L.x1+dx*t,L.y1+dy*t];if(K.k!=='a'||inArc(K,Math.atan2(p[1]-K.cy,p[0]-K.cx)))out.push(p)}
    });
    return out;
  }
  const dx=c2.cx-c1.cx,dy=c2.cy-c1.cy,d=Math.hypot(dx,dy);
  if(d<1e-9||d>c1.r+c2.r||d<Math.abs(c1.r-c2.r))return out;
  const a=(c1.r*c1.r-c2.r*c2.r+d*d)/(2*d),h=Math.sqrt(Math.max(0,c1.r*c1.r-a*a)),mx=c1.cx+dx*a/d,my=c1.cy+dy*a/d;
  [[mx+h*dy/d,my-h*dx/d],[mx-h*dy/d,my+h*dx/d]].forEach((p,i)=>{
    if(i===1&&h<1e-9)return;
    const o1=c1.k!=='a'||inArc(c1,Math.atan2(p[1]-c1.cy,p[0]-c1.cx)),o2=c2.k!=='a'||inArc(c2,Math.atan2(p[1]-c2.cy,p[0]-c2.cx));
    if(o1&&o2)out.push(p);
  });
  return out;
}
function paramOf(c,p){
  if(c.k==='l'){const dx=c.x2-c.x1,dy=c.y2-c.y1;return ((p[0]-c.x1)*dx+(p[1]-c.y1)*dy)/(dx*dx+dy*dy)}
  const ang=Math.atan2(p[1]-c.cy,p[0]-c.cx);
  if(c.k==='c')return nrm2(ang);
  const sg=Math.sign(c.sweep)||1;return nrm2((ang-c.a0)*sg)/Math.abs(c.sweep);
}
function arcFromU(i,u0,u1){
  const a=u=>i.a0+i.sweep*u,pt=u=>[i.cx+Math.cos(a(u))*i.r,i.cy+Math.sin(a(u))*i.r];
  const p0=pt(u0),pm=pt((u0+u1)/2),p1=pt(u1);
  return {id:uid(),type:'arc',x1:p0[0],y1:p0[1],xm:pm[0],ym:pm[1],x2:p1[0],y2:p1[1]};
}
function explode(s){
  const L=(x1,y1,x2,y2)=>({id:uid(),type:'line',x1,y1,x2,y2});
  const A3=(cx,cy,r,d0,d1)=>{const a0=d0*PI/180,a1=d1*PI/180,am=(a0+a1)/2;return {id:uid(),type:'arc',x1:cx+r*Math.cos(a0),y1:cy+r*Math.sin(a0),xm:cx+r*Math.cos(am),ym:cy+r*Math.sin(am),x2:cx+r*Math.cos(a1),y2:cy+r*Math.sin(a1)}};
  if(s.type==='rect'){
    const x=s.x,y=s.y,w=s.w,h=s.h,r=Math.min(s.rad||0,w/2,h/2);
    if(r<=0)return [L(x,y,x+w,y),L(x+w,y,x+w,y+h),L(x+w,y+h,x,y+h),L(x,y+h,x,y)];
    return [L(x+r,y,x+w-r,y),A3(x+w-r,y+r,r,-90,0),L(x+w,y+r,x+w,y+h-r),A3(x+w-r,y+h-r,r,0,90),L(x+w-r,y+h,x+r,y+h),A3(x+r,y+h-r,r,90,180),L(x,y+h-r,x,y+r),A3(x+r,y+r,r,180,270)];
  }
  if(s.type==='polygon'||s.type==='poly'){const p=sample(s).pts;return p.map((q,i)=>{const w=p[(i+1)%p.length];return L(q[0],q[1],w[0],w[1])})}
  if(s.type==='slot'){
    const th=Math.atan2(s.y2-s.y1,s.x2-s.x1),r=s.w/2,nx=-Math.sin(th)*r,ny=Math.cos(th)*r,d=th*180/PI;
    return [L(s.x1+nx,s.y1+ny,s.x2+nx,s.y2+ny),A3(s.x2,s.y2,r,d+90,d-90),L(s.x2-nx,s.y2-ny,s.x1-nx,s.y1-ny),A3(s.x1,s.y1,r,d-90,d-270)];
  }
  return null;
}
function trimAt(a,b,quiet){
  const sk=activeSk();if(!sk)return false;
  const tol=16*mmpp();let best=null,bd=tol;
  sk.shapes.forEach(s=>{if(s.hidden||s.constr)return;const sm=sample(s,64),d=distPoly(sm.pts,sm.closed,a,b);if(d<bd){bd=d;best=s}});
  if(!best){if(!quiet)toast('Toca un tramo del boceto');return false}
  if(['rect','polygon','poly','slot'].includes(best.type)){
    const parts=explode(best);sk.shapes=sk.shapes.filter(s=>s!==best);sk.shapes.push(...parts);
    let b2=null,d2=1e9;parts.forEach(p=>{const sm=sample(p,64),d=distPoly(sm.pts,false,a,b);if(d<d2){d2=d;b2=p}});best=b2;
  }
  if(!['line','arc','circle'].includes(best.type)){if(!quiet)toast('Esta forma no se puede recortar');return false}
  const target=curveOf(best);if(!target)return false;
  const others=sk.shapes.filter(s=>s!==best&&!s.hidden&&!s.constr).map(curveOf).filter(Boolean);
  const ps=[];others.forEach(c=>intersect(target,c).forEach(p=>ps.push(paramOf(target,p))));
  const tp=paramOf(target,[a,b]),eps=1e-6;
  let out=[];
  if(target.k==='c'){
    const u=[...new Set(ps.map(v=>+v.toFixed(7)))].sort((x,y)=>x-y);
    if(u.length>=2){
      let lo=null,hi=null;
      u.forEach(v=>{if(v<=tp)lo=v});u.forEach(v=>{if(v>tp&&hi===null)hi=v});
      if(lo===null)lo=u[u.length-1];if(hi===null)hi=u[0];
      const sw=nrm2(lo-hi);
      if(sw>1e-6){
        const info={cx:target.cx,cy:target.cy,r:target.r,a0:hi,sweep:sw};
        out=[arcFromU(info,0,1)];
      }
    }
  }else{
    let lo=null,hi=null;
    ps.forEach(v=>{if(v<tp-eps&&(lo===null||v>lo))lo=v;if(v>tp+eps&&(hi===null||v<hi))hi=v});
    const pieces=[];
    if(lo!==null&&lo>eps)pieces.push([0,Math.min(lo,1)]);
    if(hi!==null&&hi<1-eps)pieces.push([Math.max(hi,0),1]);
    if(target.k==='l'){
      const px=u=>[target.x1+(target.x2-target.x1)*u,target.y1+(target.y2-target.y1)*u];
      pieces.forEach(([u0,u1])=>{const p0=px(u0),p1=px(u1);out.push({id:uid(),type:'line',x1:p0[0],y1:p0[1],x2:p1[0],y2:p1[1]})});
    }else pieces.forEach(([u0,u1])=>out.push(arcFromU(target,u0,u1)));
  }
  sk.shapes=sk.shapes.filter(s=>s!==best);sk.shapes.push(...out);
  if(sel&&sel.id===best.id)sel=null;
  solveSketch(sk,[]);
  if(!quiet){checkpoint();refresh()}
  return true;
}
function dropCoin(sk,l,end){const key=end===1?'a':'b';sk.cons=(sk.cons||[]).filter(c=>!(c.t==='coin'&&((c.a[0]===l.id&&c.a[1]===key)||(c.b[0]===l.id&&c.b[1]===key))))}
function addCoin(sk,ida,ka,idb,kb){(sk.cons=sk.cons||[]).push({t:'coin',a:[ida,ka],b:[idb,kb],id:uid()})}
function chamferPts(pts,idxs,d){
  const n=pts.length,out=[];let clamped=false;
  for(let i=0;i<n;i++){
    const p=pts[i];
    if(!idxs.has(i)){out.push(p.slice());continue}
    const pv=pts[(i-1+n)%n],nx=pts[(i+1)%n],lp=Math.hypot(pv[0]-p[0],pv[1]-p[1]),ln=Math.hypot(nx[0]-p[0],nx[1]-p[1]);
    if(lp<1e-6||ln<1e-6){out.push(p.slice());continue}
    const lim=Math.min(lp,ln)/(idxs.has((i-1+n)%n)||idxs.has((i+1)%n)?2:1)-1e-3,dd=Math.min(d,lim);
    if(dd<d)clamped=true;
    if(dd<=0){out.push(p.slice());continue}
    out.push([p[0]+(pv[0]-p[0])/lp*dd,p[1]+(pv[1]-p[1])/lp*dd],[p[0]+(nx[0]-p[0])/ln*dd,p[1]+(nx[1]-p[1])/ln*dd]);
  }
  return {pts:out,clamped};
}
function filletPts(pts,idxs,r){
  const n=pts.length,out=[];let clamped=false;
  for(let i=0;i<n;i++){
    const P=pts[i];
    if(!idxs.has(i)){out.push(P.slice());continue}
    const pv=pts[(i-1+n)%n],nx=pts[(i+1)%n],lp=Math.hypot(pv[0]-P[0],pv[1]-P[1]),ln=Math.hypot(nx[0]-P[0],nx[1]-P[1]);
    if(lp<1e-6||ln<1e-6){out.push(P.slice());continue}
    const u1=[(pv[0]-P[0])/lp,(pv[1]-P[1])/lp],u2=[(nx[0]-P[0])/ln,(nx[1]-P[1])/ln];
    const th=Math.acos(clamp(u1[0]*u2[0]+u1[1]*u2[1],-1,1));
    if(th<.05||th>PI-.05){out.push(P.slice());continue}
    const lim=Math.min(lp,ln)/(idxs.has((i-1+n)%n)||idxs.has((i+1)%n)?2:1)-1e-3;
    let rr=r,t=rr/Math.tan(th/2);
    if(t>lim){t=lim;rr=t*Math.tan(th/2);clamped=true}
    if(t<=0){out.push(P.slice());continue}
    const T1=[P[0]+u1[0]*t,P[1]+u1[1]*t],T2=[P[0]+u2[0]*t,P[1]+u2[1]*t];
    const bis=norm2([u1[0]+u2[0],u1[1]+u2[1]]),dc=rr/Math.sin(th/2),Cc=[P[0]+bis[0]*dc,P[1]+bis[1]*dc];
    const a1=Math.atan2(T1[1]-Cc[1],T1[0]-Cc[0]),a2=Math.atan2(T2[1]-Cc[1],T2[0]-Cc[0]);
    let da=a2-a1;da=Math.atan2(Math.sin(da),Math.cos(da));
    const seg=Math.max(6,Math.ceil(Math.abs(da)/(PI/24)));
    for(let k=0;k<=seg;k++){const an=a1+da*k/seg;out.push([Cc[0]+Math.cos(an)*rr,Cc[1]+Math.sin(an)*rr])}
  }
  return {pts:out,clamped};
}
function ringOfShape(s){return s.type==='rect'?[[s.x,s.y],[s.x+s.w,s.y],[s.x+s.w,s.y+s.h],[s.x,s.y+s.h]]:(s.type==='poly'&&!s.txt?s.pts:null)}
function filTarget(a,b){
  const sk=activeSk();if(!sk)return null;
  const tol=16*mmpp();let best=null,bd=tol*1.5;
  sk.shapes.forEach(s=>{
    if(s.hidden||s.constr)return;const rg=ringOfShape(s);if(!rg)return;
    rg.forEach((p,i)=>{const dd=Math.hypot(p[0]-a,p[1]-b);if(dd<bd){bd=dd;best={t:'v',s,i,rg,P:p}}});
  });
  if(best){if(best.s.type==='rect'&&(best.s.rad||0)>0)return {t:'rect',s:best.s,P:best.P};return best}
  for(const s of sk.shapes){
    if(s.type==='rect'&&!s.hidden&&!s.constr){const sm=sample(s,32);if(distPoly(sm.pts,true,a,b)<tol)return {t:'rect',s,P:[a,b]}}
  }
  const lines=sk.shapes.filter(s=>s.type==='line'&&!s.hidden&&!s.constr);
  let P=null,bd2=tol*1.5;
  lines.forEach(l=>[[l.x1,l.y1],[l.x2,l.y2]].forEach(p=>{const d=Math.hypot(p[0]-a,p[1]-b);if(d<bd2){bd2=d;P=p}}));
  if(!P)return null;
  const tc=[];
  lines.forEach(l=>{if(Math.hypot(l.x1-P[0],l.y1-P[1])<.05)tc.push({l,e:1});else if(Math.hypot(l.x2-P[0],l.y2-P[1])<.05)tc.push({l,e:2})});
  if(tc.length!==2)return {err:'La esquina necesita exactamente dos líneas',P};
  return {t:'lines',P,tc};
}
function linesGeom(tg,kind,r){
  const P=tg.P,tc=tg.tc;
  const far=t=>t.e===1?[t.l.x2,t.l.y2]:[t.l.x1,t.l.y1],fa=far(tc[0]),fb=far(tc[1]);
  const la=Math.hypot(fa[0]-P[0],fa[1]-P[1]),lb=Math.hypot(fb[0]-P[0],fb[1]-P[1]);
  const u1=[(fa[0]-P[0])/la,(fa[1]-P[1])/la],u2=[(fb[0]-P[0])/lb,(fb[1]-P[1])/lb];
  const th=Math.acos(clamp(u1[0]*u2[0]+u1[1]*u2[1],-1,1));
  if(th<.05||th>PI-.05)return {err:'Las líneas son paralelas'};
  if(kind==='chamfer'){
    if(r>=la||r>=lb)return {err:'Distancia demasiado grande'};
    return {T1:[P[0]+u1[0]*r,P[1]+u1[1]*r],T2:[P[0]+u2[0]*r,P[1]+u2[1]*r]};
  }
  const t=r/Math.tan(th/2);
  if(t>=la||t>=lb)return {err:'Radio demasiado grande'};
  const T1=[P[0]+u1[0]*t,P[1]+u1[1]*t],T2=[P[0]+u2[0]*t,P[1]+u2[1]*t];
  const bis=norm2([u1[0]+u2[0],u1[1]+u2[1]]),dc=r/Math.sin(th/2),Cc=[P[0]+bis[0]*dc,P[1]+bis[1]*dc];
  const mv=norm2([P[0]-Cc[0],P[1]-Cc[1]]),M=[Cc[0]+mv[0]*r,Cc[1]+mv[1]*r];
  return {T1,T2,M};
}
function filGhost(tg,kind,r){
  if(!tg||tg.err)return null;
  if(tg.t==='v'||(tg.t==='rect'&&kind==='chamfer')){
    const rg=tg.rg||ringOfShape(tg.s),idx=tg.t==='v'?new Set([tg.i]):new Set([0,1,2,3]);
    const res=kind==='fillet'?filletPts(rg,idx,r):chamferPts(rg,idx,r);
    return res.pts.length===rg.length?null:{type:'poly',pts:res.pts};
  }
  if(tg.t==='rect'){const s=tg.s;return Object.assign({},s,{holes:undefined,rad:Math.min(r,Math.min(Math.abs(s.w),Math.abs(s.h))/2)})}
  const g2=linesGeom(tg,kind,r);if(g2.err)return null;
  return kind==='chamfer'?{type:'line',x1:g2.T1[0],y1:g2.T1[1],x2:g2.T2[0],y2:g2.T2[1]}:{type:'arc',x1:g2.T1[0],y1:g2.T1[1],xm:g2.M[0],ym:g2.M[1],x2:g2.T2[0],y2:g2.T2[1]};
}
function filApply(tg,kind,r){
  const sk=activeSk();if(!sk||!tg)return;
  const nm=kind==='fillet'?'Filete':'Chaflán';
  if(tg.err){toast(tg.err);return}
  if(tg.t==='v'||(tg.t==='rect'&&kind==='chamfer')){
    const s=tg.s,rg=tg.rg||ringOfShape(s),idx=tg.t==='v'?new Set([tg.i]):new Set([0,1,2,3]);
    const res=kind==='fillet'?filletPts(rg,idx,r):chamferPts(rg,idx,r);
    if(res.pts.length===rg.length){toast(kind==='fillet'?'Radio demasiado grande':'Distancia demasiado grande');return}
    if(s.type==='rect'){delete s.x;delete s.y;delete s.w;delete s.h;delete s.rad;s.type='poly'}
    s.pts=res.pts;checkpoint();refresh();toast(res.clamped?nm+' creado (valor ajustado)':nm+' creado');return;
  }
  if(tg.t==='rect'){
    const s=tg.s;s.rad=Math.min(r,Math.min(Math.abs(s.w),Math.abs(s.h))/2);checkpoint();refresh();toast('Esquinas redondeadas');return;
  }
  const g2=linesGeom(tg,kind,r);if(g2.err){toast(g2.err);return}
  const tc=tg.tc;
  const setE=(tt,q)=>{if(tt.e===1){tt.l.x1=q[0];tt.l.y1=q[1]}else{tt.l.x2=q[0];tt.l.y2=q[1]}};
  tc.forEach(tt=>dropCoin(sk,tt.l,tt.e));
  setE(tc[0],g2.T1);setE(tc[1],g2.T2);
  const nsh=kind==='chamfer'?{id:uid(),type:'line',x1:g2.T1[0],y1:g2.T1[1],x2:g2.T2[0],y2:g2.T2[1]}:{id:uid(),type:'arc',x1:g2.T1[0],y1:g2.T1[1],xm:g2.M[0],ym:g2.M[1],x2:g2.T2[0],y2:g2.T2[1]};
  sk.shapes.push(nsh);
  addCoin(sk,tc[0].l.id,tc[0].e===1?'a':'b',nsh.id,'a');
  addCoin(sk,tc[1].l.id,tc[1].e===1?'a':'b',nsh.id,'b');
  checkpoint();refresh();toast(nm+' creado');
}
function tapCorner(kind,a,b){
  const sk=activeSk();if(!sk)return;
  const tg=filTarget(a,b);
  if(!tg){toast('Toca una esquina entre dos líneas o un rectángulo');return}
  if(tg.err){toast(tg.err);return}
  const key=kind==='fillet'?'filR':'chaD';
  filPend={tg,kind};
  const C=getCam(cam,W,H),pc=toCam(planePt(PLANES[sk.plane],tg.P[0],tg.P[1]),C),s=scr(pc,C);
  openCalc({anchor:{x:s[0]-40,y:s[1]-12,w:80,h:24},value:opts[key],unit:'mm',min:.1,
    onOk:v=>{opts[key]=v;filPend=null;filApply(tg,kind,v)},
    onCancel:()=>{filPend=null;draw()}});
  draw();
}
function tapChamfer(a,b){tapCorner('chamfer',a,b)}
function tapFillet(a,b){tapCorner('fillet',a,b)}
function offsetShape(s,d){
  const n=JSON.parse(JSON.stringify(s));
  switch(s.type){
  case 'line':{const L=Math.hypot(s.x2-s.x1,s.y2-s.y1)||1,nx=-(s.y2-s.y1)/L*d,ny=(s.x2-s.x1)/L*d;n.x1+=nx;n.x2+=nx;n.y1+=ny;n.y2+=ny;return n}
  case 'circle':n.r=s.r+d;return n.r>.1?n:null;
  case 'arc':{const i=arcInfo(s);if(!i||i.r+d<=.1)return null;const k=(i.r+d)/i.r,sc=(x,y)=>[i.cx+(x-i.cx)*k,i.cy+(y-i.cy)*k];
    [n.x1,n.y1]=sc(s.x1,s.y1);[n.xm,n.ym]=sc(s.xm,s.ym);[n.x2,n.y2]=sc(s.x2,s.y2);delete n.tan;return n}
  case 'rect':n.x-=d;n.y-=d;n.w+=2*d;n.h+=2*d;if(n.rad)n.rad=Math.max(0,n.rad+d);return n.w>.5&&n.h>.5?n:null;
  case 'ellipse':n.rx+=d;n.ry+=d;return n.rx>.1&&n.ry>.1?n:null;
  case 'polygon':n.r+=d/Math.cos(PI/s.n);return n.r>.1?n:null;
  case 'slot':n.w+=2*d;return n.w>.1?n:null;
  case 'poly':case 'spline':case 'bspline':{
    if(s.type!=='poly'&&!s.closed)return null;
    const pts=s.type==='poly'?s.pts:sample(s,48).pts,m=pts.length,ccw=polyArea(pts)>0,out=[];
    for(let i=0;i<m;i++){
      const p=pts[(i-1+m)%m],q=pts[i],r=pts[(i+1)%m];
      const e1=norm2([q[0]-p[0],q[1]-p[1]]),e2=norm2([r[0]-q[0],r[1]-q[1]]);
      const n1=[-e1[1],e1[0]],n2=[-e2[1],e2[0]],bs=norm2([n1[0]+n2[0],n1[1]+n2[1]]);
      const k=d/Math.max(.3,bs[0]*n1[0]+bs[1]*n1[1]),sg=ccw?-1:1;
      out.push([q[0]+sg*bs[0]*k,q[1]+sg*bs[1]*k]);
    }
    return {type:'poly',pts:out};}
  }
  return null;
}
function opTargets(){
  const sk=activeSk();if(!sk)return [];
  if(opts.all)return sk.shapes.filter(s=>!s.hidden);
  const s=selShape();return s?[s]:[];
}
function pushNew(list){const sk=activeSk();list.forEach(s=>{s.id=uid();sk.shapes.push(s)})}
function applyOffset(){
  const t=opTargets();if(!t.length)return toast('Selecciona una forma');
  const out=t.map(s=>offsetShape(s,opts.offD)).filter(Boolean);
  if(!out.length)return toast('Esta forma no admite offset');
  pushNew(out);checkpoint();refresh();toast('Offset creado');
}
function applyMirror(axis){
  const t=opTargets();if(!t.length)return toast('Selecciona una forma');
  const fp=axis==='u'?(a,b)=>[a,-b]:(a,b)=>[-a,b];
  pushNew(t.map(s=>mapShape(s,fp,{aa:true,refl:axis==='u'?0:PI/2})));
  checkpoint();refresh();toast('Espejo aplicado');
}
function applyPattern(kind){
  const t=opTargets();if(!t.length)return toast('Selecciona una forma');
  const n=Math.max(2,opts.patN|0),n2=Math.max(1,opts.patN2|0),out=[];
  if(kind==='lin'){
    for(let i=0;i<n;i++)for(let j=0;j<n2;j++){
      if(i===0&&j===0)continue;
      const dx=opts.patDx*i+opts.patDx2*j,dy=opts.patDy*i+opts.patDy2*j;
      t.forEach(s=>out.push(mapShape(s,(a,b)=>[a+dx,b+dy],{aa:true})));
    }
  }else{
    for(let i=1;i<n;i++)t.forEach(s=>{
      const an=TAU*i/n,c=Math.cos(an),sn=Math.sin(an),cx=opts.patCx,cy=opts.patCy;
      out.push(mapShape(s,(a,b)=>[cx+(a-cx)*c-(b-cy)*sn,cy+(a-cx)*sn+(b-cy)*c],{rot:an,aa:Math.abs(Math.sin(2*an))<1e-6}));
    });
  }
  pushNew(out);checkpoint();refresh();toast(`Patrón: ${out.length} copias`);
}
function applyXform(){
  const t=opTargets(),sk=activeSk();if(!t.length)return toast('Selecciona una forma');
  const an=opts.xRot*PI/180;
  let mn=[1e9,1e9],mx=[-1e9,-1e9];
  t.forEach(s=>sample(s,32).pts.forEach(p=>{mn=[Math.min(mn[0],p[0]),Math.min(mn[1],p[1])];mx=[Math.max(mx[0],p[0]),Math.max(mx[1],p[1])]}));
  const cx=(mn[0]+mx[0])/2,cy=(mn[1]+mx[1])/2,c=Math.cos(an),sn=Math.sin(an);
  const fp=(a,b)=>[cx+(a-cx)*c-(b-cy)*sn+opts.xDx,cy+(a-cx)*sn+(b-cy)*c+opts.xDy];
  const aa=Math.abs(Math.sin(2*an))<1e-6;
  if(opts.copy)pushNew(t.map(s=>mapShape(s,fp,{rot:an,aa})));
  else t.forEach(s=>replaceShape(sk,mapShape(s,fp,{rot:an,aa})));
  if(!opts.copy)solveSketch(sk,t.map(s=>s.id));
  opts.xDx=0;opts.xDy=0;opts.xRot=0;checkpoint();refresh();toast('Transformación aplicada');
}
function toggleConstr(){
  const s=selShape();if(!s)return toast('Selecciona una forma');
  s.constr=!s.constr;checkpoint();refresh();toast(s.constr?'Línea de construcción':'Forma normal');
}
function finishSpline(closed){
  const sk=activeSk();
  if(spl.length<2){toast('Necesitas al menos 2 puntos');return}
  if(closed&&spl.length<3){toast('Para cerrar necesitas 3 puntos');return}
  const sh={id:uid(),type:sub==='bspline'?'bspline':'spline',pts:spl.map(p=>p.slice()),closed:!!closed};
  sk.shapes.push(sh);sel={k:'shape',sk:sk.id,id:sh.id};spl=[];checkpoint();refresh();
}
let dimStart=null;
function pairLocked(sk,sid){return (sk.dims||[]).some(d=>d.k==='pair'&&d.lk&&(d.r1[0]===sid||d.r2[0]===sid))}
function keyFor(sh,a,b){
  switch(sh.type){
  case 'line':return 'len';
  case 'arc':case 'circle':case 'polygon':return 'r';
  case 'rect':{const dh=Math.min(Math.abs(b-sh.y),Math.abs(b-(sh.y+sh.h))),dv=Math.min(Math.abs(a-sh.x),Math.abs(a-(sh.x+sh.w)));return dh<dv?'w':'h'}
  case 'ellipse':return Math.abs(a-sh.cx)/sh.rx>Math.abs(b-sh.cy)/sh.ry?'rx':'ry';
  case 'slot':{const dx=sh.x2-sh.x1,dy=sh.y2-sh.y1,l2=dx*dx+dy*dy||1,t=((a-sh.x1)*dx+(b-sh.y1)*dy)/l2;return t>0&&t<1?'len':'w'}
  }
  return null;
}
function addDimAt(a,b){
  const sk=activeSk();if(!sk)return;
  sk.dims=sk.dims||[];
  const tol=14*mmpp();
  let kp=null,bd=tol;
  sk.shapes.forEach(s=>{if(s.hidden)return;const pts=s.type==='circle'?[[s.cx,s.cy]]:keyPointsOf(s);pts.forEach((p,i)=>{if(!dimStart&&s.type==='line'&&i===2)return;const d=Math.hypot(p[0]-a,p[1]-b);if(d<bd){bd=d;kp={sid:s.id,idx:i,p}}})});
  if(dimStart){
    if(!kp){ // punto a línea (también separa líneas paralelas)
      const ln=sk.shapes.find(s=>!s.hidden&&s.type==='line'&&s.id!==dimStart.sid&&distSeg(a,b,[s.x1,s.y1],[s.x2,s.y2])<tol*1.4);
      if(ln){
        const d={id:uid(),k:'pair',r1:[dimStart.sid,dimStart.idx],r2:[ln.id,'L',dimStart.sid,dimStart.idx],off:0};
        dimStart=null;snapMark=null;sk.dims.push(d);checkpoint();refresh();
        setTimeout(()=>{const h=dimHits.find(x=>x.d===d);if(h)editDim(h)},80);return;
      }
    }
    const same=kp&&kp.sid===dimStart.sid;
    if(!kp||(same&&(kp.idx===dimStart.idx||sk.shapes.find(s=>s.id===kp.sid).type!=='rect'))){toast('Toca otro punto');return}
    const first=dimStart,A=first.p,B=kp.p;dimStart=null;snapMark=null;
    if(Math.hypot(B[0]-A[0],B[1]-A[1])<.01){toast('Los puntos coinciden');return}
    const d={id:uid(),k:'pair',r1:[first.sid,first.idx],r2:[kp.sid,kp.idx],off:36*mmpp()};
    sk.dims.push(d);checkpoint();refresh();
    setTimeout(()=>{const h=dimHits.find(x=>x.d===d);if(h)editDim(h)},80);
    return;
  }
  if(kp){dimStart=kp;snapMark=kp.p;toast('Toca el segundo punto');draw();return}
  let best=null,dd=tol*1.4;
  sk.shapes.forEach(s=>{if(s.hidden||s.constr)return;const sm=sample(s,64),d=distPoly(sm.pts,sm.closed,a,b);if(d<dd){dd=d;best=s}});
  if(!best){toast('Toca una forma o un punto');return}
  const key=keyFor(best,a,b);
  if(!key||!shapeDims(best,1).some(x=>x.key===key)){toast('Esta forma no admite esa cota');return}
  let ex=sk.dims.find(d=>d.k!=='pair'&&d.sid===best.id&&d.key===key);
  if(!ex){ex={id:uid(),k:'shape',sid:best.id,key,off:36*mmpp()};sk.dims.push(ex);checkpoint();refresh()}
  setTimeout(()=>{const h=dimHits.find(x=>x.d===ex);if(h)editDim(h)},80);
}
function createFromMT(t,p){
  const sk=activeSk();let sh=null;
  if(t==='arc3'){
    sh={type:'arc',x1:p[0][0],y1:p[0][1],x2:p[1][0],y2:p[1][1],xm:p[2][0],ym:p[2][1]};
    if(!arcInfo(sh)){toast('Los tres puntos están alineados');return}
  }else if(t==='circle3'){
    const i=arcInfo({x1:p[0][0],y1:p[0][1],xm:p[1][0],ym:p[1][1],x2:p[2][0],y2:p[2][1]});
    if(!i){toast('Los tres puntos están alineados');return}
    sh={type:'circle',cx:i.cx,cy:i.cy,r:i.r};
  }else if(t==='rect3'){
    const dx=p[1][0]-p[0][0],dy=p[1][1]-p[0][1],L=Math.hypot(dx,dy);
    if(L<1){toast('Lado demasiado corto');return}
    const n=[-dy/L,dx/L],w=(p[2][0]-p[0][0])*n[0]+(p[2][1]-p[0][1])*n[1];
    if(Math.abs(w)<1){toast('Ancho inválido');return}
    sh={type:'poly',pts:[p[0],p[1],[p[1][0]+n[0]*w,p[1][1]+n[1]*w],[p[0][0]+n[0]*w,p[0][1]+n[1]*w]]};
  }
  if(!sh)return;
  sh.id=uid();sk.shapes.push(sh);sel={k:'shape',sk:sk.id,id:sh.id};checkpoint();refresh();
}
function dpSimplify(pts,tol){
  if(pts.length<3)return pts;
  const a=pts[0],b=pts[pts.length-1];let md=0,mi=0;
  for(let i=1;i<pts.length-1;i++){const d=distSeg(pts[i][0],pts[i][1],a,b);if(d>md){md=d;mi=i}}
  if(md>tol){const l=dpSimplify(pts.slice(0,mi+1),tol),r=dpSimplify(pts.slice(mi),tol);return l.slice(0,-1).concat(r)}
  return [a,b];
}
function simplifyClosed(pts,tol){
  if(pts.length<8)return pts;
  let fi=0,fd=0;for(let i=1;i<pts.length;i++){const d=Math.hypot(pts[i][0]-pts[0][0],pts[i][1]-pts[0][1]);if(d>fd){fd=d;fi=i}}
  const A=dpSimplify(pts.slice(0,fi+1),tol),B=dpSimplify(pts.slice(fi).concat([pts[0]]),tol);
  return A.slice(0,-1).concat(B.slice(0,-1));
}
function textToShapes(str,hmm,bold,align){
  const FS=150,pad=24,font=`${bold?'700':'400'} ${FS}px -apple-system,Roboto,"Segoe UI",Arial,sans-serif`;
  const c=document.createElement('canvas'),g2=c.getContext('2d');
  g2.font=font;const tw=Math.ceil(g2.measureText(str).width);
  c.width=tw+pad*2;c.height=Math.ceil(FS*1.6)+pad*2;
  g2.font=font;g2.fillStyle='#000';g2.textBaseline='alphabetic';
  const base=Math.round(pad+FS*1.15);g2.fillText(str,pad,base);
  const Wd=c.width,Ht=c.height,img=g2.getImageData(0,0,Wd,Ht).data;
  const val=(x,y)=>(x<0||y<0||x>=Wd||y>=Ht)?0:(img[(y*Wd+x)*4+3]>127?1:0);
  const adj=new Map(),key=(x,y)=>x+','+y,link=(p,q)=>{const kp=key(...p),kq=key(...q);if(!adj.has(kp))adj.set(kp,[]);if(!adj.has(kq))adj.set(kq,[]);adj.get(kp).push(kq);adj.get(kq).push(kp)};
  for(let y=-1;y<Ht;y++)for(let x=-1;x<Wd;x++){
    const tl=val(x,y),tr=val(x+1,y),br=val(x+1,y+1),bl=val(x,y+1),ci=tl*8+tr*4+br*2+bl;
    if(ci===0||ci===15)continue;
    const T=[2*x+1,2*y],R=[2*x+2,2*y+1],B=[2*x+1,2*y+2],L=[2*x,2*y+1];
    const S={1:[[L,B]],2:[[B,R]],3:[[L,R]],4:[[T,R]],5:[[T,L],[B,R]],6:[[T,B]],7:[[T,L]],8:[[T,L]],9:[[T,B]],10:[[T,R],[L,B]],11:[[T,R]],12:[[L,R]],13:[[B,R]],14:[[L,B]]}[ci];
    S.forEach(([p,q])=>link(p,q));
  }
  const used=new Set(),loops=[];
  for(const [k0] of adj){
    if(used.has(k0))continue;
    const loop=[];let prev=null,cur=k0;
    for(let g3=0;g3<2000000;g3++){
      used.add(cur);const [X,Y]=cur.split(',').map(Number);loop.push([X/2,Y/2]);
      const nb=adj.get(cur);let nx=null;
      for(const n of nb){if(n!==prev&&!used.has(n)){nx=n;break}}
      if(nx===null)break;prev=cur;cur=nx;
    }
    if(loop.length>=4)loops.push(loop);
  }
  const k=hmm/FS,off=align==='c'?-tw/2*k:align==='r'?-tw*k:0;
  const conv=l=>l.map(p=>[(p[0]-pad)*k+off,(base-p[1])*k]);
  let rings=loops.map(l=>conv(simplifyClosed(l,.9)));
  rings=rings.filter(r=>r.length>=3&&Math.abs(polyArea(r))>1e-4);
  const info=rings.map((r,i)=>({r,a:Math.abs(polyArea(r)),i}));
  info.sort((p,q)=>q.a-p.a);
  info.forEach(it=>{
    let depth=0,parent=null;
    info.forEach(o=>{if(o!==it&&o.a>it.a&&pip(it.r[0][0],it.r[0][1],o.r)){depth++;if(!parent||o.a<parent.a)parent=o}});
    it.depth=depth;it.parent=parent;
  });
  const out=[];
  info.filter(it=>it.depth%2===0).forEach(it=>{
    const holes=info.filter(h=>h.depth%2===1&&h.parent===it).map(h=>h.r);
    out.push({type:'poly',pts:it.r,holes,txt:true});
  });
  return out;
}
function createText(str,x,y){
  const sk=activeSk();str=(str||'').trim();if(!str)return;
  const polys=textToShapes(str,opts.textH,opts.textBold,opts.textAlign);
  if(!polys.length){toast('No se pudo crear el texto');return}
  polys.forEach(p=>{p.id=uid();p.pts=p.pts.map(q=>[q[0]+x,q[1]+y]);p.holes=p.holes.map(h=>h.map(q=>[q[0]+x,q[1]+y]));sk.shapes.push(p)});
  sel={k:'shape',sk:sk.id,id:polys[0].id};checkpoint();refresh();toast(`Texto creado: ${polys.length} contorno(s)`);
}
function projectBody(b){
  const sk=activeSk();if(!b){toast('Toca un cuerpo para proyectarlo');return}
  const Q=PLANES[sk.plane],P=PLANES[b.plane],geo=bodyGeo(b,96);
  const to2=p=>[V.dot(p,Q.u),V.dot(p,Q.v)];
  let sh;
  if(Math.abs(V.dot(Q.n,P.n))>.99){
    const cap=geo.faces[0];let off=0;
    const rings=cap.lens.map(n=>{const r=cap.pts.slice(off,off+n).map(to2);off+=n;return r});
    sh={type:'poly',pts:rings[0],holes:rings.slice(1),prj:true};
  }else{
    let mn=[1e9,1e9],mx=[-1e9,-1e9];
    geo.all.forEach(p=>{const q=to2(p);mn=[Math.min(mn[0],q[0]),Math.min(mn[1],q[1])];mx=[Math.max(mx[0],q[0]),Math.max(mx[1],q[1])]});
    sh={type:'rect',x:mn[0],y:mn[1],w:mx[0]-mn[0],h:mx[1]-mn[1],prj:true};
  }
  sh.id=uid();sk.shapes.push(sh);sel={k:'shape',sk:sk.id,id:sh.id};checkpoint();refresh();toast('Contorno proyectado');
}
function tapExtend(a,b){
  const sk=activeSk(),tol=24*mmpp();let best=null,bd=tol;
  sk.shapes.forEach(s=>{
    if(s.hidden||s.constr||(s.type!=='line'&&s.type!=='arc'))return;
    [[s.x1,s.y1,1],[s.x2,s.y2,2]].forEach(([x,y,e])=>{const d=Math.hypot(x-a,y-b);if(d<bd){bd=d;best={s,e}}});
  });
  if(!best){toast('Toca el extremo de una línea o arco');return}
  const others=sk.shapes.filter(o=>o!==best.s&&!o.hidden&&!o.constr).map(curveOf).filter(Boolean),s0=best.s;
  if(s0.type==='line'){
    const P=best.e===1?[s0.x1,s0.y1]:[s0.x2,s0.y2],Q=best.e===1?[s0.x2,s0.y2]:[s0.x1,s0.y1];
    const dir=norm2([P[0]-Q[0],P[1]-Q[1]]),ray={k:'l',x1:P[0],y1:P[1],x2:P[0]+dir[0]*1e5,y2:P[1]+dir[1]*1e5};
    let hit=null,hd=1e18;
    others.forEach(c=>intersect(ray,c).forEach(p=>{const d=Math.hypot(p[0]-P[0],p[1]-P[1]);if(d>1e-4&&d<hd){hd=d;hit=p}}));
    if(!hit){toast('No hay nada con qué intersectar');return}
    if(best.e===1){s0.x1=hit[0];s0.y1=hit[1]}else{s0.x2=hit[0];s0.y2=hit[1]}
  }else{
    const i=arcInfo(s0);if(!i)return;
    const sg=Math.sign(i.sweep)||1,endAng=best.e===2?i.a0+i.sweep:i.a0,dirS=best.e===2?sg:-sg,circ={k:'c',cx:i.cx,cy:i.cy,r:i.r};
    let bd2=1e9;
    others.forEach(c=>intersect(circ,c).forEach(p=>{const an=Math.atan2(p[1]-i.cy,p[0]-i.cx),dl=nrm2((an-endAng)*dirS);if(dl>1e-4&&dl<bd2)bd2=dl}));
    if(bd2>=1e9){toast('No hay nada con qué intersectar');return}
    const nI={cx:i.cx,cy:i.cy,r:i.r,a0:best.e===1?i.a0-sg*bd2:i.a0,sweep:i.sweep+sg*bd2};
    const na=arcFromU(nI,0,1);Object.assign(s0,{x1:na.x1,y1:na.y1,xm:na.xm,ym:na.ym,x2:na.x2,y2:na.y2});
    if(best.e===1)delete s0.tan;else if(s0.tan){const q=arcInfo(s0);if(q)tanArcSet(s0,q.r,Math.abs(q.sweep))}
  }
  solveSketch(sk,[s0.id]);checkpoint();refresh();toast('Extendido');
}
function deleteAt(a,b,quiet){
  const sk=activeSk();if(!sk)return false;
  const tol=14*mmpp();let best=null,bd=tol;
  sk.shapes.forEach(s=>{
    if(s.hidden)return;const sm=sample(s,64);
    let d=distPoly(sm.pts,sm.closed,a,b);
    if(sm.closed&&!s.constr&&pip(a,b,sm.pts))d=Math.min(d,tol*.5);
    if(d<bd){bd=d;best=s}
  });
  if(!best){if(!quiet)toast('Toca una forma para borrarla');return false}
  sk.shapes=sk.shapes.filter(s=>s!==best);
  sk.dims=(sk.dims||[]).filter(d=>d.k==='pair'?(d.r1[0]!==best.id&&d.r2[0]!==best.id):d.sid!==best.id);
  if(sel&&sel.id===best.id)sel=null;
  if(!quiet){checkpoint();refresh()}
  return true;
}
function scaleShape(sh,sx,sy,cx,cy){
  const as=Math.abs(sx),at=Math.abs(sy),uni=Math.abs(as-at)<1e-9,fp=(a,b)=>[cx+(a-cx)*sx,cy+(b-cy)*sy];
  const poly=()=>({id:sh.id,type:'poly',pts:sample(sh,96).pts.map(q=>fp(q[0],q[1])),constr:sh.constr});
  switch(sh.type){
  case 'line':case 'arc':case 'spline':case 'bspline':case 'poly':return mapShape(sh,fp,{aa:true});
  case 'rect':{const n=mapShape(sh,fp,{aa:true});if(n.rad)n.rad*=Math.min(as,at);return n}
  case 'circle':{
    if(uni){const n=mapShape(sh,fp,{aa:true});n.r=sh.r*as;return n}
    const c=fp(sh.cx,sh.cy);return {id:sh.id,type:'ellipse',cx:c[0],cy:c[1],rx:sh.r*as,ry:sh.r*at,rot:0,constr:sh.constr};
  }
  case 'ellipse':{
    const axis=Math.abs(Math.sin(sh.rot||0))<1e-6;
    if(uni||axis){const n=mapShape(sh,fp,{aa:true});n.rx*=as;n.ry*=at;return n}
    return poly();
  }
  case 'polygon':if(uni){const n=mapShape(sh,fp,{aa:true});n.r*=as;return n}return poly();
  case 'slot':if(uni){const n=mapShape(sh,fp,{aa:true});n.w*=as;return n}return poly();
  }
  return mapShape(sh,fp,{aa:true});
}
function applyScale(){
  const t=opTargets(),sk=activeSk();if(!t.length)return toast('Selecciona una forma');
  const sx=opts.scX,sy=opts.scUni?opts.scX:opts.scY;
  if(!sx||!sy)return toast('La escala no puede ser 0');
  let mn=[1e9,1e9],mx=[-1e9,-1e9];
  t.forEach(s=>sample(s,32).pts.forEach(p=>{mn=[Math.min(mn[0],p[0]),Math.min(mn[1],p[1])];mx=[Math.max(mx[0],p[0]),Math.max(mx[1],p[1])]}));
  const cx=(mn[0]+mx[0])/2,cy=(mn[1]+mx[1])/2;
  if(opts.copy)pushNew(t.map(s=>scaleShape(s,sx,sy,cx,cy)));
  else{t.forEach(s=>replaceShape(sk,scaleShape(s,sx,sy,cx,cy)));solveSketch(sk,t.map(s=>s.id))}
  checkpoint();refresh();toast('Escala aplicada');
}
function doTapTool(x,y){
  const sk=activeSk();let pp=ptOnPlane(x,y);if(!sk||!pp)return;
  if(isK(sub)&&sub!=='k_sym')miss(pp[0],pp[1],true);
  if(armPt){pp=armPt.slice();armPt=null}
  if(sub==='spline'||sub==='bspline'){
    const [a,b]=snapPt(pp[0],pp[1],sk);
    if(spl.length>=3&&Math.hypot(a-spl[0][0],b-spl[0][1])<12*mmpp()){finishSpline(true);return}
    spl.push([a,b]);snapMark=null;draw();return;
  }
  if(MT_NEED[sub]){
    const [a,b]=snapPt(pp[0],pp[1],sk);mt.push([a,b]);snapMark=null;
    if(mt.length===MT_NEED[sub]){const pts=mt;mt=[];createFromMT(sub,pts)}
    else{
      const nx={arc3:['Toca el segundo extremo','Toca un punto sobre el arco'],circle3:['Toca el segundo punto','Toca el tercer punto'],rect3:['Toca el otro extremo del lado','Toca para fijar el ancho']}[sub][mt.length-1];
      hint(nx,2200);draw();
    }
    return;
  }
  if(sub==='offset'){offTap(x,y,pp[0],pp[1]);return}
  if(isK(sub)){kTap(pp[0],pp[1]);return}
  if(sub==='cons'){
    const r=refAt(pp[0],pp[1]);if(!r){toast('Toca un punto o una forma');return}
    if(cref.some(q=>q.sid===r.sid&&q.k===r.k))return;
    cref.push(r);
    if(cref.length>=2&&!consOptions().length){toast('No hay restricciones aplicables entre esos elementos');cref=[]}
    refresh();return;
  }
  if(sub==='text'){const [a,b]=snapPt(pp[0],pp[1],sk);modal('Texto','Escribe el texto que quieres convertir en perfil.','','Insertar',v=>createText(v,a,b));return}
  if(sub==='extend')tapExtend(pp[0],pp[1]);
  else if(sub==='fillet')tapFillet(pp[0],pp[1]);
  else if(sub==='chamfer')tapChamfer(pp[0],pp[1]);
  else if(sub==='dim')addDimAt(pp[0],pp[1]);
}

/* ---------- restricciones persistentes + solucionador ---------- */
let cref=[],consHits=[];
function ptGet(sh,k){
  switch(sh.type){
  case 'line':case 'slot':return k==='a'?[sh.x1,sh.y1]:[sh.x2,sh.y2];
  case 'arc':if(k==='c'){const i=arcInfo(sh);return i?[i.cx,i.cy]:null}return k==='a'?[sh.x1,sh.y1]:[sh.x2,sh.y2];
  case 'circle':case 'ellipse':case 'polygon':return [sh.cx,sh.cy];
  }
  return null;
}
function ptSet(sh,k,p){
  switch(sh.type){
  case 'line':case 'slot':if(k==='a'){sh.x1=p[0];sh.y1=p[1]}else{sh.x2=p[0];sh.y2=p[1]}return true;
  case 'arc':{
    if(k==='c'){const i=arcInfo(sh);if(!i)return false;const dx=p[0]-i.cx,dy=p[1]-i.cy;sh.x1+=dx;sh.y1+=dy;sh.xm+=dx;sh.ym+=dy;sh.x2+=dx;sh.y2+=dy;if(sh.tan){sh.tan.P=[sh.x1,sh.y1]}return true}
    if(sh.tan&&k==='a')return false;
    if(sh.tan&&k==='b'){const n=tanArcFrom({P:sh.tan.P,T:sh.tan.T},p,sh.id);if(n&&n.type==='arc'){sh.xm=n.xm;sh.ym=n.ym;sh.x2=n.x2;sh.y2=n.y2;sh.tan=n.tan;return true}return false}
    if(k==='a'){sh.x1=p[0];sh.y1=p[1]}else{sh.x2=p[0];sh.y2=p[1]}return true}
  case 'circle':case 'ellipse':case 'polygon':sh.cx=p[0];sh.cy=p[1];return true;
  }
  return false;
}
function endTan(sh,end){
  if(sh.type==='line'){const d=norm2([sh.x2-sh.x1,sh.y2-sh.y1]);return end===2?{P:[sh.x2,sh.y2],T:d}:{P:[sh.x1,sh.y1],T:[-d[0],-d[1]]}}
  if(sh.type==='arc'){
    const i=arcInfo(sh);if(!i)return null;const sg=Math.sign(i.sweep)||1,a1=i.a0+i.sweep;
    return end===2?{P:[sh.x2,sh.y2],T:[-Math.sin(a1)*sg,Math.cos(a1)*sg]}:{P:[sh.x1,sh.y1],T:[Math.sin(i.a0)*sg,-Math.cos(i.a0)*sg]};
  }
  return null;
}
function setLineLen(s,len,keepEnd){
  const d=norm2([s.x2-s.x1,s.y2-s.y1]);
  if(keepEnd==='b'){s.x1=s.x2-d[0]*len;s.y1=s.y2-d[1]*len}else{s.x2=s.x1+d[0]*len;s.y2=s.y1+d[1]*len}
}
function setLineDir(s,dir,keepEnd){
  const L=Math.hypot(s.x2-s.x1,s.y2-s.y1);
  if(keepEnd==='b'){s.x1=s.x2-dir[0]*L;s.y1=s.y2-dir[1]*L}else{s.x2=s.x1+dir[0]*L;s.y2=s.y1+dir[1]*L}
}
function applyCon(sk,c,drv,byId,hd){
  switch(c.t){
  case 'coin':{
    const sa=byId(c.a[0]),sb=byId(c.b[0]);if(!sa||!sb)return 0;
    const A=ptGet(sa,c.a[1]),B=ptGet(sb,c.b[1]);if(!A||!B)return 0;
    const e=Math.hypot(A[0]-B[0],A[1]-B[1]);if(e<1e-9)return 0;
    const aD=drv.has(sa.id),bD=drv.has(sb.id);
    if(bD&&!aD){if(!ptSet(sa,c.a[1],B))ptSet(sb,c.b[1],A)}
    else if(aD&&!bD){if(!ptSet(sb,c.b[1],A))ptSet(sa,c.a[1],B)}
    else if(!ptSet(sb,c.b[1],A))ptSet(sa,c.a[1],B);
    return e;}
  case 'hor':case 'ver':{
    const s2=byId(c.s);if(!s2||s2.type!=='line')return 0;
    const h=c.t==='hor',e=h?Math.abs(s2.y2-s2.y1):Math.abs(s2.x2-s2.x1);if(e<1e-9)return 0;
    const moveA=drv.has(s2.id)&&hd&&hd.sid===s2.id&&hd.idx===0;
    if(h){if(moveA)s2.y1=s2.y2;else s2.y2=s2.y1}else{if(moveA)s2.x1=s2.x2;else s2.x2=s2.x1}
    return e;}
  case 'tan':{
    const arc=byId(c.arc),ref=byId(c.ref);if(!arc||!ref||arc.type!=='arc')return 0;
    const et=endTan(ref,c.end);if(!et)return 0;
    const i=arcInfo(arc);if(!i)return 0;
    const err=Math.hypot(arc.x1-et.P[0],arc.y1-et.P[1])+(arc.tan?Math.hypot(arc.tan.T[0]-et.T[0],arc.tan.T[1]-et.T[1]):1);
    if(err<1e-9)return 0;
    const nL=[-et.T[1],et.T[0]];
    let sg=arc.tan?arc.tan.sg:Math.sign(((i.cx-arc.x1)*nL[0]+(i.cy-arc.y1)*nL[1]))||1;
    arc.tan={P:[et.P[0],et.P[1]],T:et.T,sg};
    tanArcSet(arc,i.r,Math.abs(i.sweep));
    return err;}
  case 'tanl':{
    const ln=byId(c.line),ref=byId(c.ref);if(!ln||!ref||ln.type!=='line')return 0;
    const et=endTan(ref,c.end);if(!et)return 0;
    const dx=ln.x2-ln.x1,dy=ln.y2-ln.y1;let len=c.len||Math.hypot(dx,dy);
    if(drv.has(ln.id)){len=Math.max(.1,dx*et.T[0]+dy*et.T[1]);c.len=len}
    const nx=et.P[0]+et.T[0]*len,ny=et.P[1]+et.T[1]*len;
    const err=Math.hypot(ln.x1-et.P[0],ln.y1-et.P[1])+Math.hypot(ln.x2-nx,ln.y2-ny);
    if(err<1e-9)return 0;
    ln.x1=et.P[0];ln.y1=et.P[1];ln.x2=nx;ln.y2=ny;return err;}
  case 'tanc':{
    const a=byId(c.a),b=byId(c.b);if(!a||!b)return 0;
    const swap=drv.has(b.id)&&!drv.has(a.id),S=swap?b:a,R=swap?a:b;
    const cr=q=>{if(q.type==='circle')return {x:q.cx,y:q.cy,r:q.r};const i=q.type==='arc'?arcInfo(q):null;return i?{x:i.cx,y:i.cy,r:i.r}:null};
    const move=(q,dx,dy)=>{if(q.type==='circle'){q.cx+=dx;q.cy+=dy}else{q.x1+=dx;q.y1+=dy;q.x2+=dx;q.y2+=dy;if(q.type==='arc'){q.xm+=dx;q.ym+=dy}}};
    let dx=0,dy=0;
    if(S.type==='line'||R.type==='line'){
      const l=S.type==='line'?S:R,o=cr(l===S?R:S);if(!o)return 0;
      const d=norm2([l.x2-l.x1,l.y2-l.y1]),n=[-d[1],d[0]],h=(o.x-l.x1)*n[0]+(o.y-l.y1)*n[1];
      const k=(h<0?-o.r:o.r)-h;
      if(l===R){dx=-n[0]*k;dy=-n[1]*k}else{dx=n[0]*k;dy=n[1]*k}
    }else{
      const A=cr(S),B=cr(R);if(!A||!B)return 0;
      let u=[B.x-A.x,B.y-A.y];const L=Math.hypot(u[0],u[1]);u=L<1e-9?[1,0]:[u[0]/L,u[1]/L];
      const want=c.int?Math.abs(A.r-B.r):A.r+B.r;
      dx=u[0]*(want-L);dy=u[1]*(want-L);
    }
    const e=Math.hypot(dx,dy);if(e<1e-9)return 0;move(R,dx,dy);return e;}
  case 'par':case 'perp':{
    const a=byId(c.a),b=byId(c.b);if(!a||!b||a.type!=='line'||b.type!=='line')return 0;
    const swap=drv.has(b.id)&&!drv.has(a.id),S=swap?b:a,R=swap?a:b;
    const dS=norm2([S.x2-S.x1,S.y2-S.y1]),dR=norm2([R.x2-R.x1,R.y2-R.y1]);
    let want=c.t==='par'?dS:[-dS[1],dS[0]];
    if(want[0]*dR[0]+want[1]*dR[1]<0)want=[-want[0],-want[1]];
    const err=Math.hypot(want[0]-dR[0],want[1]-dR[1]);if(err<1e-9)return 0;
    setLineDir(R,want,'a');return err;}
  case 'eq':{
    const a=byId(c.a),b=byId(c.b);if(!a||!b)return 0;
    const swap=drv.has(b.id)&&!drv.has(a.id),S=swap?b:a,R=swap?a:b;
    if(S.type==='line'&&R.type==='line'){
      const lS=Math.hypot(S.x2-S.x1,S.y2-S.y1),lR=Math.hypot(R.x2-R.x1,R.y2-R.y1),e=Math.abs(lS-lR);if(e<1e-9)return 0;setLineLen(R,lS,'a');return e;
    }
    const rOf=q=>q.type==='circle'?q.r:(arcInfo(q)||{r:0}).r;
    const rS=rOf(S),rR=rOf(R),e=Math.abs(rS-rR);if(e<1e-9||rS<=0)return 0;
    if(R.type==='circle')R.r=rS;
    else if(R.type==='arc'){const i=arcInfo(R);if(R.tan)tanArcSet(R,rS,Math.abs(i.sweep));else{const k=rS/i.r,sc=(x,y)=>[i.cx+(x-i.cx)*k,i.cy+(y-i.cy)*k];[R.x1,R.y1]=sc(R.x1,R.y1);[R.xm,R.ym]=sc(R.xm,R.ym);[R.x2,R.y2]=sc(R.x2,R.y2)}}
    return e;}
  case 'mid':{
    const sp=byId(c.p[0]),ln=byId(c.l);if(!sp||!ln||ln.type!=='line')return 0;
    const P=ptGet(sp,c.p[1]);if(!P)return 0;
    const M=[(ln.x1+ln.x2)/2,(ln.y1+ln.y2)/2],e=Math.hypot(P[0]-M[0],P[1]-M[1]);if(e<1e-9)return 0;
    if(drv.has(sp.id)&&!drv.has(ln.id)){const dx=P[0]-M[0],dy=P[1]-M[1];ln.x1+=dx;ln.y1+=dy;ln.x2+=dx;ln.y2+=dy}
    else ptSet(sp,c.p[1],M);
    return e;}
  case 'sym':{
    const sa=byId(c.a[0]),sb=byId(c.b[0]),ln=byId(c.l);if(!sa||!sb||!ln||ln.type!=='line')return 0;
    const A=ptGet(sa,c.a[1]),B=ptGet(sb,c.b[1]);if(!A||!B)return 0;
    const d=norm2([ln.x2-ln.x1,ln.y2-ln.y1]);
    const refl=p=>{const vx=p[0]-ln.x1,vy=p[1]-ln.y1,t=vx*d[0]+vy*d[1];return [ln.x1+2*t*d[0]-vx,ln.y1+2*t*d[1]-vy]};
    const swap=drv.has(sb.id)&&!drv.has(sa.id),T2=swap?refl(B):refl(A),cur=swap?A:B,e=Math.hypot(cur[0]-T2[0],cur[1]-T2[1]);
    if(e<1e-9)return 0;
    if(swap)ptSet(sa,c.a[1],T2);else ptSet(sb,c.b[1],T2);
    return e;}
  case 'symS':{
    const sa=byId(c.a),sb=byId(c.b),ln=byId(c.l);if(!sa||!sb||!ln||ln.type!=='line')return 0;
    const L=Math.hypot(ln.x2-ln.x1,ln.y2-ln.y1);if(L<1e-9)return 0;
    const swap=drv.has(sb.id)&&!drv.has(sa.id),S=swap?sb:sa,R=swap?sa:sb;
    const d=[(ln.x2-ln.x1)/L,(ln.y2-ln.y1)/L];
    const fp=(x,y)=>{const vx=x-ln.x1,vy=y-ln.y1,t=vx*d[0]+vy*d[1];return [ln.x1+2*t*d[0]-vx,ln.y1+2*t*d[1]-vy]};
    const th=Math.atan2(d[1],d[0]),axisAA=Math.abs(Math.sin(2*th))<1e-9;
    let tg=mapShape(S,fp,{aa:axisAA,refl:th});
    if(tg.type!==R.type&&!(tg.type==='poly'&&R.type==='rect'))return 0;
    const a1=sample(tg,24).pts,a2=sample(R,24).pts;let e=0;
    if(a1.length===a2.length){a1.forEach((p,i)=>{e=Math.max(e,Math.hypot(p[0]-a2[i][0],p[1]-a2[i][1]))})}else e=1;
    if(e<1e-7)return 0;
    tg=Object.assign(tg,{id:R.id});if(R.constr)tg.constr=true;if(R.hidden)tg.hidden=true;
    const i=sk.shapes.findIndex(x=>x.id===R.id);if(i>=0)sk.shapes[i]=tg;
    return e;}
  case 'fix':{
    const sh=byId(c.s);if(!sh||!c.snap)return 0;
    const sn=c.snap;let diff=0;
    for(const k of Object.keys(sn)){
      if(k==='id')continue;
      if(JSON.stringify(sh[k])!==JSON.stringify(sn[k])){diff=1;sh[k]=JSON.parse(JSON.stringify(sn[k]))}
    }
    return diff?1e-9:0;}
  case 'conc':{
    const a=byId(c.a),b=byId(c.b);if(!a||!b)return 0;
    const swap=drv.has(b.id)&&!drv.has(a.id),S=swap?b:a,R=swap?a:b;
    const A=ptGet(S,'c'),B=ptGet(R,'c');if(!A||!B)return 0;
    const e=Math.hypot(A[0]-B[0],A[1]-B[1]);if(e<1e-9)return 0;ptSet(R,'c',A);return e;}
  }
  return 0;
}
function consRefs(c){
  switch(c.t){
  case 'coin':return [c.a[0],c.b[0]];
  case 'hor':case 'ver':case 'fix':return [c.s];
  case 'mid':return [c.p[0],c.l];
  case 'sym':return [c.a[0],c.b[0],c.l];
  case 'symS':return [c.a,c.b,c.l];
  case 'tan':return [c.arc,c.ref];
  case 'tanl':return [c.line,c.ref];
  default:return [c.a,c.b];
  }
}
function solveSketch(sk,drivers,hd){
  if(!sk||!sk.cons||!sk.cons.length)return;
  sk.cons=sk.cons.filter(c=>consRefs(c).every(id=>sk.shapes.some(s=>s.id===id)));
  const byId=id=>sk.shapes.find(s=>s.id===id),drv=new Set(drivers||[]);
  for(let it=0;it<60;it++){
    let mx=0;
    sk.cons.forEach(c=>{if(c.t!=='fix')mx=Math.max(mx,applyCon(sk,c,drv,byId,hd))});
    sk.cons.forEach(c=>{if(c.t==='fix')mx=Math.max(mx,applyCon(sk,c,drv,byId,hd))});
    if(mx<1e-7)break;
  }
}
function addCon(sk,c){
  sk.cons=sk.cons||[];
  const key=JSON.stringify(Object.assign({},c,{id:0}));
  if(sk.cons.some(x=>JSON.stringify(Object.assign({},x,{id:0}))===key))return false;
  c.id=uid();sk.cons.push(c);return true;
}
function findEndMatch(sk,p,excl){
  let out=null;
  sk.shapes.forEach(s=>{
    if(out||s.id===excl||s.hidden)return;
    if(s.type==='line'||s.type==='arc'){
      ['a','b'].forEach(k=>{const q=ptGet(s,k);if(!out&&q&&Math.hypot(q[0]-p[0],q[1]-p[1])<1e-6)out=[s.id,k]});
    }else if(s.type==='circle'||s.type==='ellipse'||s.type==='polygon'){
      const q=ptGet(s,'c');if(q&&Math.hypot(q[0]-p[0],q[1]-p[1])<1e-6)out=[s.id,'c'];
    }
  });
  return out;
}
function autoCons(sk,sh,ctx){
  if(!autoOn)return;
  if(sh.type==='line'||sh.type==='arc'){
    ['a','b'].forEach(k=>{
      if(sh.tan&&k==='a')return;
      if(sh.type==='line'&&k==='a'&&ctx&&ctx.tan)return;
      const m=findEndMatch(sk,ptGet(sh,k),sh.id);
      if(m)addCon(sk,{t:'coin',a:m,b:[sh.id,k]});
    });
  }
  if(sh.type==='circle'||sh.type==='ellipse'||sh.type==='polygon'){
    const m=findEndMatch(sk,[sh.cx,sh.cy],sh.id);if(m)addCon(sk,{t:'coin',a:m,b:[sh.id,'c']});
  }
  if(sh.type==='arc'&&sh.tan&&ctx&&ctx.tan)addCon(sk,{t:'tan',arc:sh.id,ref:ctx.tan.ref,end:ctx.tan.end});
  if(sh.type==='line'&&ctx&&ctx.tan)addCon(sk,{t:'tanl',line:sh.id,ref:ctx.tan.ref,end:ctx.tan.end,len:Math.hypot(sh.x2-sh.x1,sh.y2-sh.y1)});
  if(sh.type==='line'&&ctx&&ctx.hv)addCon(sk,{t:ctx.hv==='h'?'hor':'ver',s:sh.id});
  if(sh.type==='line'&&ctx&&ctx.rel)addCon(sk,{t:ctx.rel.t,a:ctx.rel.ref,b:sh.id});
}
let autoOn=true,lastHV=null;
const CGLY={tanc:'T',mid:'M',sym:'S',symS:'S',fix:'🔒',coin:'●',hor:'H',ver:'V',tan:'T',tanl:'T',par:'∥',perp:'⊥',eq:'=',conc:'◎'};
function consPos(sk,c){
  const byId=id=>sk.shapes.find(s=>s.id===id);
  const mid=s=>{if(!s)return null;if(s.type==='line')return [(s.x1+s.x2)/2,(s.y1+s.y2)/2];const sm=sample(s,16).pts;return sm[sm.length>>1]};
  switch(c.t){
  case 'coin':{const s2=byId(c.a[0]);return s2?ptGet(s2,c.a[1]):null}
  case 'hor':case 'ver':case 'fix':return mid(byId(c.s));
  case 'mid':return mid(byId(c.l));
  case 'sym':return mid(byId(c.l));
  case 'symS':return mid(byId(c.l));
  case 'tan':{const s2=byId(c.arc);return s2?[s2.x1,s2.y1]:null}
  case 'tanl':{const s2=byId(c.line);return s2?[s2.x1,s2.y1]:null}
  default:return mid(byId(c.b));
  }
}
function drawConsBadges(g,C,sk,selId,all){
  const PL=PLANES[sk.plane];
  (sk.cons||[]).forEach(c=>{
    if(!all&&!(selId&&consRefs(c).includes(selId)))return;
    const p=consPos(sk,c);if(!p)return;
    const pc=toCam(planePt(PL,p[0],p[1]),C);if(pc[2]<NEAR)return;
    const s2=scr(pc,C),x=s2[0]+12,y=s2[1]-12;
    g.beginPath();g.arc(x,y,9,0,TAU);g.fillStyle='#22242b';g.fill();g.lineWidth=1.4;g.strokeStyle=c.t==='coin'?'#ffd24a':'#8fb3ff';g.stroke();
    g.fillStyle='#f1f3fa';g.font='700 10px -apple-system,Roboto,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(CGLY[c.t]||'?',x,y+.5);g.textBaseline='alphabetic';
    consHits.push({x,y,r:11,c,sk});
  });
}
function consHitAt(x,y){
  for(let i=consHits.length-1;i>=0;i--){const h=consHits[i];if(Math.hypot(h.x-x,h.y-y)<=h.r+3)return h}
  return null;
}
function refAt(a,b){
  const sk=activeSk(),tol=16*mmpp();let best=null,bd=tol;
  sk.shapes.forEach(s=>{
    if(s.hidden||s.constr)return;
    const ks=(s.type==='line'||s.type==='arc')?['a','b']:(s.type==='circle'||s.type==='ellipse'||s.type==='polygon')?['c']:[];
    if(s.type==='arc')ks.push('c');
    ks.forEach(k=>{const q=ptGet(s,k);if(!q)return;const d=Math.hypot(q[0]-a,q[1]-b);if(d<bd){bd=d;best={sid:s.id,k}}});
  });
  if(best)return best;
  let dd=tol*1.3,sh=null;
  sk.shapes.forEach(s=>{if(s.hidden||s.constr)return;const sm=sample(s,64),d=distPoly(sm.pts,sm.closed,a,b);if(d<dd){dd=d;sh=s}});
  return sh?{sid:sh.id,k:null}:null;
}
function consOptions(){
  const sk=activeSk();if(!sk||!cref.length)return [];
  const g1=cref[0],s1=sk.shapes.find(s=>s.id===g1.sid),out=[];
  if(cref.length===1){
    if(s1&&s1.type==='line'){out.push(['Horizontal',{t:'hor',s:s1.id}],['Vertical',{t:'ver',s:s1.id}])}
    return out;
  }
  const g2=cref[1],s2=sk.shapes.find(s=>s.id===g2.sid);if(!s1||!s2||s1.id===s2.id)return out;
  if(g1.k&&g2.k)out.push(['Coincidente',{t:'coin',a:[s1.id,g1.k],b:[s2.id,g2.k]}]);
  if(s1.type==='line'&&s2.type==='line'){out.push(['Paralela',{t:'par',a:s1.id,b:s2.id}],['Perpendicular',{t:'perp',a:s1.id,b:s2.id}],['Igual longitud',{t:'eq',a:s1.id,b:s2.id}])}
  const isR=q=>q.type==='circle'||q.type==='arc';
  if(isR(s1)&&isR(s2)){out.push(['Igual radio',{t:'eq',a:s1.id,b:s2.id}],['Concéntrico',{t:'conc',a:s1.id,b:s2.id}])}
  if((s1.type==='line'||s1.type==='arc')&&(s2.type==='line'||s2.type==='arc')){
    for(const ea of [1,2])for(const eb of [1,2]){
      const A=ptGet(s1,ea===1?'a':'b'),B=ptGet(s2,eb===1?'a':'b');
      if(A&&B&&Math.hypot(A[0]-B[0],A[1]-B[1])<2){
        if(s2.type==='arc'&&eb===1){out.push(['Tangente',{t:'tan',arc:s2.id,ref:s1.id,end:ea}]);}
        else if(s2.type==='line'&&eb===1&&s1.type==='arc'){out.push(['Tangente',{t:'tanl',line:s2.id,ref:s1.id,end:ea,len:Math.hypot(s2.x2-s2.x1,s2.y2-s2.y1)}]);}
        else if(s2.type==='line'&&eb===1){out.push(['Colineal',{t:'tanl',line:s2.id,ref:s1.id,end:ea,len:Math.hypot(s2.x2-s2.x1,s2.y2-s2.y1)}]);}
      }
    }
  }
  return out;
}
function applyConOption(c){
  const sk=activeSk();
  if(addCon(sk,c)){
    const drv=c.t==='tan'?[c.ref]:c.t==='tanl'?[c.ref]:c.t==='coin'?[c.a[0]]:c.a?[c.a]:[];
    solveSketch(sk,drv);checkpoint();toast('Restricción aplicada');
  }else toast('Esa restricción ya existe');
  cref=[];refresh();
}
function toggleHV(sh,t){
  const sk=activeSk(),ex=(sk.cons||[]).find(c=>c.t===t&&c.s===sh.id);
  if(ex){sk.cons=sk.cons.filter(c=>c!==ex);toast('Restricción eliminada')}
  else{addCon(sk,{t,s:sh.id});solveSketch(sk,[]);toast(t==='hor'?'Horizontal':'Vertical')}
  checkpoint();refresh();
}


/* ---------- herramientas de restricción (estilo Shapr3D) ---------- */
const KNEED={k_par:2,k_perp:2,k_tan:2,k_coin:2,k_mid:2,k_conc:2,k_hv:1,k_eq:2,k_sym:3,k_disc:1,k_lock:1};
const isK=k=>typeof k==='string'&&k.startsWith('k_')&&k!=='k_set';
const K_POINT_TOOLS=['k_coin','k_mid'];
function refShape(a,b){
  const tol=Math.max(26,90)*mmpp();let dd=tol,sh=null,host=null;
  planeSketches().forEach(sk0=>sk0.shapes.forEach(s2=>{if(s2.hidden||s2.constr)return;const sm=sample(s2,64),d=distPoly(sm.pts,sm.closed,a,b);if(d<dd){dd=d;sh=s2;host=sk0}}));
  return sh?{sid:sh.id,k:null,sk:host.id}:null;
}
let symPhase=0,symMode='copy';
function findShapeAny(id){for(const s0 of planeSketches()){const q=s0.shapes.find(x=>x.id===id);if(q)return q}return null}
let symAxis=null,symHover=null;
function sameLine(e,ax){const t=1e-6;return e.type==='line'&&((Math.hypot(e.x1-ax.x1,e.y1-ax.y1)<t&&Math.hypot(e.x2-ax.x2,e.y2-ax.y2)<t)||(Math.hypot(e.x1-ax.x2,e.y1-ax.y2)<t&&Math.hypot(e.x2-ax.x1,e.y2-ax.y1)<t))}
function symReflectEnt(pk){
  const ax=symAxis,sk=activeSk();if(!ax||!sk)return false;
  const e=pk.ent;if(sameLine(e,ax))return false;
  const len=Math.hypot(ax.x2-ax.x1,ax.y2-ax.y1);if(len<1e-6)return false;
  const d=[(ax.x2-ax.x1)/len,(ax.y2-ax.y1)/len];
  const fp=(x,y)=>{const vx=x-ax.x1,vy=y-ax.y1,t=vx*d[0]+vy*d[1];return [ax.x1+2*t*d[0]-vx,ax.y1+2*t*d[1]-vy]};
  const th=Math.atan2(d[1],d[0]),aa=Math.abs(Math.sin(2*th))<1e-9;
  const n=mapShape(JSON.parse(JSON.stringify(e)),fp,{aa,refl:th});if(!n)return false;
  n.id=uid();delete n.hidden;sk.shapes.push(n);
  const src=findShapeAny(pk.sid),axs=ax.sid?findShapeAny(ax.sid):null;
  if(src&&axs&&axs.type==='line'&&src.type===e.type&&src.type!=='rect'&&src.type!=='polygon'&&src.type!=='slot'&&src.id!==axs.id)addCon(sk,{t:'symS',a:src.id,b:n.id,l:axs.id});
  checkpoint();return true;
}
let selHover=null;
function hoverAt(x,y){
  const C=getCam(cam,W,H);
  const ask=activeSk();
  const list=ask?[ask]:project.sketches.filter(s=>s.visible!==false);
  const m=mmpp();
  let vb=null,vd=18*m;
  let cb=null,cd=18*m;
  let rb=null,ra=1e18;
  const rr=18*m;
  list.forEach(sk=>{
    const pp=rayPlane(rayAt(x,y,C),PLANES[sk.plane]);if(!pp)return;
    const a=pp[0],b=pp[1];
    /* 1. vértice */
    const tv=(p,kind)=>{const d=Math.hypot(p[0]-a,p[1]-b);if(d<vd){vd=d;vb={kind:'vertex',p,sub:kind,sk}}};
    tv([0,0],'origin');
    sk.shapes.forEach(sh=>{if(sh.hidden||!nearBox(sh,a,b,rr))return;typedPoints(sh).forEach(t=>tv(t.p,t.kind))});
    /* 2. curva */
    sk.shapes.forEach(sh=>{if(sh.hidden||!nearBox(sh,a,b,rr))return;
      entitiesOf(sh).forEach(e=>{const sm=sample(e,64),d=distPoly(sm.pts,sm.closed,a,b);if(d<cd){cd=d;cb={kind:'curve',e,sk}}});
      if(!entitiesOf(sh).length){const sm=sample(sh,64),d=distPoly(sm.pts,sm.closed,a,b);if(d<cd){cd=d;cb={kind:'curve',e:sh,sk}}}
    });
    /* 3. región cerrada: solo si el cursor no está sobre un punto o curva */
    if(vb||cb)return;
    sk.shapes.forEach(sh=>{if(sh.hidden||sh.constr||!nearBox(sh,a,b,rr))return;
      const sm=sample(sh,64);
      if(sm.closed&&pip(a,b,sm.pts)){const A=Math.abs(polyArea(sm.pts));if(A<ra){ra=A;rb={kind:'region',pts:sm.pts,holes:sh.holes||null,sk}}}
    });

  });
  return vb||cb||rb;
}
let hovRaf=0,hovPend=null;
function queueHover(x,y){
  if(!project)return;
  hovPend=[x,y];
  try{
    const sk=activeSk();
    if(sk&&sub!=='select'){const pp=ptOnPlane(x,y);if(pp)snapPt(pp[0],pp[1],sk,armPt?{from:armPt}:{})}
    selHover=hoverAt(x,y);
    M3.hover=(!sketching&&!M3.drag&&bodiesList().length)?pickSolid(x,y,getCam(cam,W,H)):null;draw()
  }catch(e){console.error(e)}
}
function hoverTag(g,x,y,txt){
  g.save();g.font='600 10px -apple-system,Roboto,sans-serif';const w=g.measureText(txt).width+12;
  g.fillStyle='rgba(18,20,26,.94)';g.strokeStyle='rgba(255,176,60,.8)';g.lineWidth=1;
  g.beginPath();g.rect(x,y-16,w,18);g.fill();g.stroke();g.fillStyle='#ffc46b';g.textAlign='left';g.textBaseline='middle';g.fillText(txt,x+6,y-6.5);g.restore();
}
function drawHover(g,C,sk){
  const h=selHover;if(!h||!sk)return;
  const PLc=PLANES[sk.plane];
  if(h.kind==='region'){
    g.save();g.beginPath();let ok=true;
    h.pts.forEach((p,i)=>{const pc=toCam(planePt(PLc,p[0],p[1]),C);if(pc[2]<NEAR){ok=false;return}const q=scr(pc,C);if(i===0)g.moveTo(q[0],q[1]);else g.lineTo(q[0],q[1])});
    g.closePath();
    (h.holes||[]).forEach(ho=>{ho.forEach((p,i)=>{const pc=toCam(planePt(PLc,p[0],p[1]),C);if(pc[2]<NEAR)return;const q=scr(pc,C);if(i===0)g.moveTo(q[0],q[1]);else g.lineTo(q[0],q[1])});g.closePath()});
    if(ok){g.fillStyle='rgba(255,176,60,.22)';g.fill('evenodd');g.strokeStyle='rgba(255,176,60,.9)';g.lineWidth=2;g.stroke()}
    g.restore();
  }else if(h.kind==='curve'){
    strokeEnt(g,C,sk,h.e,'#ffb03c',4.5);
    const nm={line:'Línea',arc:'Arco',circle:'Círculo',ellipse:'Elipse',polygon:'Polígono',rect:'Rectángulo',slot:'Ranura',spline:'Spline',bspline:'Spline',poly:'Contorno'}[h.e.type]||'Curva';
    const sm=sample(h.e,32).pts;if(sm.length){const mp=sm[sm.length>>1],qq=scr(toCam(planePt(PLc,mp[0],mp[1]),C),C);hoverTag(g,qq[0]+14,qq[1]-14,nm)}
  }else if(h.kind==='vertex'){
    const pc=toCam(planePt(PLc,h.p[0],h.p[1]),C);if(pc[2]<NEAR)return;
    const q=scr(pc,C);
    g.save();g.beginPath();g.arc(q[0],q[1],11,0,TAU);g.fillStyle='rgba(255,176,60,.25)';g.fill();g.strokeStyle='#ffb03c';g.lineWidth=2.2;g.stroke();g.restore();
    snapGlyph(g,q[0],q[1],h.sub==='origin'?'origin':(h.sub||'end'));
    const nl={origin:'Origen',end:'Extremo',center:'Centro',mid:'Punto medio',quad:'Cuadrante'}[h.sub]||'Punto';
    hoverTag(g,q[0]+14,q[1]-14,nl);
  }
}
function symUpdateHover(x,y){
  if(sub!=='k_sym'){if(symHover){symHover=null}return}
  const pp=ptOnPlane(x,y);if(!pp){symHover=null;return}
  if(symPhase===0){const ax=pickAxis(pp[0],pp[1],34);symHover=ax?{kind:'axis',ax,e:{type:'line',x1:ax.x1,y1:ax.y1,x2:ax.x2,y2:ax.y2}}:null}
  else{const pk=pickEntity(pp[0],pp[1],30);symHover=pk&&!sameLine(pk.ent,symAxis)?{kind:'ent',pk,e:pk.ent}:null}
}
/* líneas candidatas como eje: líneas libres, aristas de formas y aristas de cuerpos del mismo plano */
function axisCandidates(){
  const out=[];
  planeSketches().forEach(sk0=>sk0.shapes.forEach(sh=>{
    if(sh.hidden)return;
    entitiesOf(sh).forEach(e=>{if(e.type==='line')out.push({x1:e.x1,y1:e.y1,x2:e.x2,y2:e.y2,sid:sh.id,sk:sk0.id})});
  }));
  const sk=activeSk();
  if(sk)project.bodies.forEach(b=>{
    if(b.visible===false||b.plane!==sk.plane)return;
    const sm=sample(b.profile,64),n=sm.pts.length;
    for(let i=0;i<(sm.closed?n:n-1);i++){
      const p=sm.pts[i],q=sm.pts[(i+1)%n];
      const px=p[0]+(b.pos?b.pos[0]:0),py=p[1];
      out.push({x1:p[0],y1:p[1],x2:q[0],y2:q[1],body:b.id});
    }
  });
  return out;
}
function pickAxis(a,b,tp){
  let best=null,bd=(tp||40)*mmpp();
  axisCandidates().forEach(e=>{const d=distSeg(a,b,[e.x1,e.y1],[e.x2,e.y2]);if(d<bd){bd=d;best=e}});
  return best;
}
function symApplyAxis(ax){
  const sk=activeSk();
  if(!ax)return false;
  const len=Math.hypot(ax.x2-ax.x1,ax.y2-ax.y1);if(len<1e-6)return false;
  const ids=cref.map(r=>r.sid).filter(id=>!ax.sid||id!==ax.sid);
  if(!ids.length){toast('Marca formas distintas al eje');return false}
  if(symMode==='link'&&ids.length===2){
    const A=findShapeAny(ids[0]),B=findShapeAny(ids[1]);
    if(A&&B&&A.type===B.type){
      let axId=ax.sid&&findShapeAny(ax.sid)&&findShapeAny(ax.sid).type==='line'?ax.sid:null;
      if(!axId){
        const nl={id:uid(),type:'line',x1:ax.x1,y1:ax.y1,x2:ax.x2,y2:ax.y2,constr:true};
        sk.shapes.push(nl);axId=nl.id;
      }
      addCon(sk,{t:'symS',a:A.id,b:B.id,l:axId});solveSketch(sk,[A.id,axId]);
      checkpoint();return true;
    }
  }
  const d=[(ax.x2-ax.x1)/len,(ax.y2-ax.y1)/len];
  const fp=(x,y)=>{const vx=x-ax.x1,vy=y-ax.y1,t=vx*d[0]+vy*d[1];return [ax.x1+2*t*d[0]-vx,ax.y1+2*t*d[1]-vy]};
  const th=Math.atan2(d[1],d[0]),aa=Math.abs(Math.sin(2*th))<1e-9;
  let last=null,made=0;
  ids.forEach(id=>{
    const S=findShapeAny(id);if(!S)return;
    const n=mapShape(S,fp,{aa,refl:th});n.id=uid();delete n.hidden;
    sk.shapes.push(n);made++;
    if(ax.sid&&findShapeAny(ax.sid)&&findShapeAny(ax.sid).type==='line')addCon(sk,{t:'symS',a:S.id,b:n.id,l:ax.sid});
    last=n;
  });
  if(!made)return false;
  if(last)sel={k:'shape',sk:sk.id,id:last.id};
  checkpoint();return true;
}
function symApply(axisId){
  const ax=findShapeAny(axisId);
  if(!ax||ax.type!=='line')return false;
  return symApplyAxis({x1:ax.x1,y1:ax.y1,x2:ax.x2,y2:ax.y2,sid:axisId});
}
function kTap(a,b){
  const sk=activeSk();
  if(sub==='k_sym'){
    const h=symHover;symHover=null;
    if(symPhase===0){
      if(h&&h.kind==='axis'){symAxis=h.ax;symPhase=1}else miss(a,b);
      refresh();return;
    }
    if(h&&h.kind==='ent'&&symReflectEnt(h.pk)){}else miss(a,b);
    refresh();return;
  }
  let r;
  if(sub==='k_sym'||sub==='k_par'||sub==='k_perp'||sub==='k_eq'||sub==='k_conc'||sub==='k_hv'||sub==='k_lock'){
    r=refShape(a,b);
    if(sub==='k_sym'&&cref.length<2){const rp=refAt(a,b);if(rp&&rp.k&&cref.length===1&&cref[0].k===null&&false)r=rp}
    if(!r)r=refAt(a,b);
  }else r=refAt(a,b);
  if(!r)return;
  if(cref.some(q=>q.sid===r.sid&&q.k===r.k))return;
  cref.push(r);
  if(cref.length>=KNEED[sub]){const refs=cref;cref=[];applyK(sub,refs)}
  draw();
}
function removeConsFor(sk,sid,k){
  const before=sk.cons?sk.cons.length:0;
  sk.cons=(sk.cons||[]).filter(c=>{
    const refs=consRefs(c);if(!refs.includes(sid))return true;
    if(c.t==='coin'){return k?!((c.a[0]===sid&&c.a[1]===k)||(c.b[0]===sid&&c.b[1]===k)):false}
    if(c.t==='tan'&&k==null||(c.t==='tan'&&k==='a'&&c.arc===sid)){const arc=sk.shapes.find(x=>x.id===c.arc);if(arc)delete arc.tan;return false}
    if(c.t==='tanl')return k?!(c.line===sid&&k==='a'):false;
    if(c.t==='tanc')return false;
    return true;
  });
  return before-sk.cons.length;
}
function applyK(t,refs){
  const sk=activeSk(),sh=refs.map(r=>sk.shapes.find(x=>x.id===r.sid));
  if(sh.some(x=>!x))return;
  let c=null,drv=[];
  const isL=q=>q.type==='line',isR=q=>q.type==='circle'||q.type==='arc';
  switch(t){
  case 'k_par':case 'k_perp':
    if(isL(sh[0])&&isL(sh[1])){c={t:t==='k_par'?'par':'perp',a:sh[0].id,b:sh[1].id};drv=[sh[0].id]}break;
  case 'k_eq':
    if((isL(sh[0])&&isL(sh[1]))||(isR(sh[0])&&isR(sh[1]))){c={t:'eq',a:sh[0].id,b:sh[1].id};drv=[sh[0].id]}break;
  case 'k_conc':
    if(isR(sh[0])&&isR(sh[1])){c={t:'conc',a:sh[0].id,b:sh[1].id};drv=[sh[0].id]}break;
  case 'k_coin':{
    const pt=(r,s2)=>r.k?r.k:(s2.type==='line'||s2.type==='arc')?null:'c';
    let k0=refs[0].k,k1=refs[1].k;
    if(!k0&&sh[0].type!=='line'&&sh[0].type!=='arc')k0='c';
    if(!k1&&sh[1].type!=='line'&&sh[1].type!=='arc')k1='c';
    if(k0&&k1){c={t:'coin',a:[sh[0].id,k0],b:[sh[1].id,k1]};drv=[sh[0].id]}
    else if(k0&&!k1&&(sh[1].type==='line'||sh[1].type==='arc')){
      const P=ptGet(sh[0],k0),A=ptGet(sh[1],'a'),B=ptGet(sh[1],'b');
      const kk=Math.hypot(P[0]-A[0],P[1]-A[1])<=Math.hypot(P[0]-B[0],P[1]-B[1])?'a':'b';
      c={t:'coin',a:[sh[0].id,k0],b:[sh[1].id,kk]};drv=[sh[0].id];
    }
    break}
  case 'k_tan':{
    const A=sh[0],B=sh[1];
    if((A.type==='line'||A.type==='arc')&&(B.type==='line'||B.type==='arc')){
      let best=null,bd=1e18;
      for(const ea of [1,2])for(const eb of [1,2]){
        const P=ptGet(A,ea===1?'a':'b'),Q=ptGet(B,eb===1?'a':'b'),d=Math.hypot(P[0]-Q[0],P[1]-Q[1]);
        if(d<bd){bd=d;best={ea,eb}}
      }
      if(best.eb===1&&B.type==='arc')c={t:'tan',arc:B.id,ref:A.id,end:best.ea};
      else if(best.eb===1&&B.type==='line')c={t:'tanl',line:B.id,ref:A.id,end:best.ea,len:Math.hypot(B.x2-B.x1,B.y2-B.y1)};
      else if(best.ea===1&&A.type==='arc')c={t:'tan',arc:A.id,ref:B.id,end:best.eb};
      else if(best.ea===1&&A.type==='line')c={t:'tanl',line:A.id,ref:B.id,end:best.eb,len:Math.hypot(A.x2-A.x1,A.y2-A.y1)};
      if(c)drv=[c.ref]
    }else if((isR(A)&&(isR(B)||isL(B)))||(isL(A)&&isR(B))){
      c={t:'tanc',a:A.id,b:B.id};drv=[A.id];
      if(isR(A)&&isR(B)){
        const cr=q=>q.type==='circle'?{x:q.cx,y:q.cy,r:q.r}:(a=>({x:a.cx,y:a.cy,r:a.r}))(arcInfo(q));
        const P=cr(A),Q=cr(B),d=Math.hypot(P.x-Q.x,P.y-Q.y);
        c.int=Math.abs(d-Math.abs(P.r-Q.r))<Math.abs(d-(P.r+Q.r));
      }
    }
    break}
  case 'k_hv':
    if(isL(sh[0])){const l=sh[0],hor=Math.abs(l.y2-l.y1)<=Math.abs(l.x2-l.x1);
      const ex=(sk.cons||[]).find(q=>(q.t==='hor'||q.t==='ver')&&q.s===l.id);
      if(ex){sk.cons=sk.cons.filter(q=>q!==ex);checkpoint();refresh();return}
      c={t:hor?'hor':'ver',s:l.id}}
    break;
  case 'k_mid':{
    let pI=refs.findIndex(r=>r.k),lI=sh.findIndex(q=>isL(q)&&!refs[sh.indexOf(q)].k);
    if(pI<0)pI=refs.findIndex((r,i)=>sh[i].type==='circle'||sh[i].type==='ellipse'||sh[i].type==='polygon');
    lI=sh.findIndex((q,i)=>i!==pI&&isL(q));
    if(pI>=0&&lI>=0){const k=refs[pI].k||'c';c={t:'mid',p:[sh[pI].id,k],l:sh[lI].id};drv=[sh[lI].id]}
    break}
  case 'k_sym':{
    const ax=sh[2];
    if(!ax||!isL(ax))break;
    const sameShape=sh[0].id===sh[1].id;
    if(sh[0].id===ax.id||sh[1].id===ax.id)break;
    if(sameShape||(refs[0].k&&refs[1].k&&sh[0].type!==sh[1].type)){
      const k0=refs[0].k||((sh[0].type==='circle'||sh[0].type==='ellipse'||sh[0].type==='polygon')?'c':null),
            k1=refs[1].k||((sh[1].type==='circle'||sh[1].type==='ellipse'||sh[1].type==='polygon')?'c':null);
      if(k0&&k1&&!(sameShape&&k0===k1)){c={t:'sym',a:[sh[0].id,k0],b:[sh[1].id,k1],l:ax.id};drv=[sh[0].id,ax.id]}
    }else if(sh[0].type===sh[1].type){
      c={t:'symS',a:sh[0].id,b:sh[1].id,l:ax.id};drv=[sh[0].id,ax.id];
    }
    break}
  case 'k_lock':{
    const ex=(sk.cons||[]).find(q=>q.t==='fix'&&q.s===sh[0].id);
    if(ex){sk.cons=sk.cons.filter(q=>q!==ex);checkpoint();refresh();return}
    c={t:'fix',s:sh[0].id,snap:JSON.parse(JSON.stringify(sh[0]))};break}
  case 'k_disc':{
    const n=removeConsFor(sk,sh[0].id,refs[0].k);
    if(n){checkpoint();refresh()}
    return}
  }
  if(!c){toast('No se puede aplicar '+(NAMES[t]||'la restricción')+' entre esos elementos',2600);return}
  if(addCon(sk,c)){solveSketch(sk,drv);checkpoint();refresh()}else toast('Esa restricción ya existe');
}
function drawCrefMarks(g,C,sk){
  const PL=PLANES[sk.plane];
  cref.forEach(r=>{
    const s2=sk.shapes.find(x=>x.id===r.sid);if(!s2)return;
    let p=r.k?ptGet(s2,r.k):null;
    if(!p){const sm=sample(s2,16).pts;p=sm[sm.length>>1]}
    const pc=toCam(planePt(PL,p[0],p[1]),C);if(pc[2]<NEAR)return;
    const q=scr(pc,C);
    g.beginPath();g.arc(q[0],q[1],9,0,TAU);g.fillStyle='rgba(255,210,74,.2)';g.fill();g.strokeStyle='#ffd24a';g.lineWidth=1.6;g.stroke();
  });
}


/* ---------- equidistancia (offset) por entidad ---------- */
let offPick=null,offView=null,offArrow=null,offLabel=null,offHover=null,missMark=null;
function miss(a,b,ok){const sk=activeSk();if(!sk)return;missMark={p:[a,b],t:Date.now(),ok:!!ok};const tick=()=>{if(missMark&&Date.now()-missMark.t<600){draw();requestAnimationFrame(tick)}else{missMark=null;draw()}};requestAnimationFrame(tick)}
function entitiesOf(sh){
  switch(sh.type){
  case 'line':case 'arc':case 'circle':case 'ellipse':return [JSON.parse(JSON.stringify(sh))];
  case 'spline':case 'bspline':return [{type:sh.type,pts:sh.pts.map(p=>p.slice()),closed:!!sh.closed}];
  case 'rect':{
    const c=[[sh.x,sh.y],[sh.x+sh.w,sh.y],[sh.x+sh.w,sh.y+sh.h],[sh.x,sh.y+sh.h]];
    return c.map((p,i)=>{const q=c[(i+1)%4];return {type:'line',x1:p[0],y1:p[1],x2:q[0],y2:q[1]}});
  }
  case 'polygon':case 'poly':{
    const pts=sh.type==='poly'?sh.pts:sample(sh,sh.n||6).pts.slice(0,sh.n||6);
    if(sh.type==='poly'&&sh.txt)return [];
    return pts.map((p,i)=>{const q=pts[(i+1)%pts.length];return {type:'line',x1:p[0],y1:p[1],x2:q[0],y2:q[1]}});
  }
  case 'slot':{
    const L=Math.hypot(sh.x2-sh.x1,sh.y2-sh.y1)||1,u=[(sh.x2-sh.x1)/L,(sh.y2-sh.y1)/L],n=[-u[1],u[0]],r=sh.w/2;
    const P1=[sh.x1,sh.y1],P2=[sh.x2,sh.y2],A=(P,s2)=>[P[0]+n[0]*r*s2,P[1]+n[1]*r*s2];
    return [
      {type:'line',x1:A(P1,1)[0],y1:A(P1,1)[1],x2:A(P2,1)[0],y2:A(P2,1)[1]},
      {type:'line',x1:A(P1,-1)[0],y1:A(P1,-1)[1],x2:A(P2,-1)[0],y2:A(P2,-1)[1]},
      {type:'arc',x1:A(P2,1)[0],y1:A(P2,1)[1],xm:P2[0]+u[0]*r,ym:P2[1]+u[1]*r,x2:A(P2,-1)[0],y2:A(P2,-1)[1]},
      {type:'arc',x1:A(P1,-1)[0],y1:A(P1,-1)[1],xm:P1[0]-u[0]*r,ym:P1[1]-u[1]*r,x2:A(P1,1)[0],y2:A(P1,1)[1]}
    ];
  }
  }
  return [];
}
function offsetEnt(e,d){
  switch(e.type){
  case 'line':{
    const L=Math.hypot(e.x2-e.x1,e.y2-e.y1);if(L<1e-9)return null;
    const nx=-(e.y2-e.y1)/L*d,ny=(e.x2-e.x1)/L*d;
    return {type:'line',x1:e.x1+nx,y1:e.y1+ny,x2:e.x2+nx,y2:e.y2+ny};
  }
  case 'arc':{
    const i=arcInfo(e);if(!i||i.r+d<.05)return null;
    const k=(i.r+d)/i.r,sc=(x,y)=>[i.cx+(x-i.cx)*k,i.cy+(y-i.cy)*k],a=sc(e.x1,e.y1),m=sc(e.xm,e.ym),b=sc(e.x2,e.y2);
    return {type:'arc',x1:a[0],y1:a[1],xm:m[0],ym:m[1],x2:b[0],y2:b[1]};
  }
  case 'circle':if(e.r+d<.05)return null;return {type:'circle',cx:e.cx,cy:e.cy,r:e.r+d};
  case 'ellipse':if(e.rx+d<.05||e.ry+d<.05)return null;return {type:'ellipse',cx:e.cx,cy:e.cy,rx:e.rx+d,ry:e.ry+d,rot:e.rot||0};
  case 'spline':case 'bspline':{
    const sm=sample(e,32),P=sm.pts,n=P.length,cl=sm.closed,out=[];
    for(let i=0;i<n;i++){
      const a=P[cl?(i-1+n)%n:Math.max(0,i-1)],b=P[cl?(i+1)%n:Math.min(n-1,i+1)];
      const t=norm2([b[0]-a[0],b[1]-a[1]]);out.push([P[i][0]-t[1]*d,P[i][1]+t[0]*d]);
    }
    const step=Math.max(1,Math.floor(n/Math.max(8,Math.min(40,e.pts.length*3))));
    const pts=out.filter((_,i)=>i%step===0||i===n-1);
    return {type:'spline',pts:cl?pts.filter((_,i)=>i<pts.length):pts,closed:cl};
  }
  }
  return null;
}
function planeSketches(){
  const sk=activeSk();if(!sk)return [];
  return project.sketches.filter(s2=>s2.visible!==false&&s2.plane===sk.plane);
}
function pickEntity(a,b,tp){
  const sk=activeSk(),tol=(tp||90)*mmpp();let best=null,bd=tol;
  planeSketches().forEach(sk0=>sk0.shapes.forEach(sh=>{
    if(sh.hidden)return;
    entitiesOf(sh).forEach(e=>{
      const sm=sample(e,64),d=distPoly(sm.pts,sm.closed,a,b);
      if(d<bd){bd=d;best={sid:sh.id,ent:e,sk:sk0}}
    });
  }));
  if(!best&&!tp){
    let ar=1e18;
    planeSketches().forEach(sk0=>sk0.shapes.forEach(sh=>{
      if(sh.hidden||sh.constr)return;
      const sm=sample(sh,64);
      if(sm.closed&&pip(a,b,sm.pts)){const A=Math.abs(polyArea(sm.pts));if(A<ar){ar=A;
        let bb=null,bdd=1e18;entitiesOf(sh).forEach(e=>{const s2=sample(e,64),d=distPoly(s2.pts,s2.closed,a,b);if(d<bdd){bdd=d;bb={sid:sh.id,ent:e}}});
        if(bb)best=bb}}
    }));
  }
  return best;
}
function offClosed(shape){
  return !!shape&&!shape.txt&&(['rect','circle','ellipse','polygon','slot','poly'].includes(shape.type)||((shape.type==='spline'||shape.type==='bspline')&&shape.closed));
}
let offMode = 'loop'; // 'loop' | 'single'

function offInside(a,b){
  let best=null,ar=1e18;
  planeSketches().forEach(sk0=>sk0.shapes.forEach(sh=>{
    if(sh.hidden||sh.constr)return;
    const sm=sample(sh,64);
    if(sm.closed&&pip(a,b,sm.pts)){const A=Math.abs(polyArea(sm.pts));if(A<ar){ar=A;best={sid:sh.id,ent:entitiesOf(sh)[0],sk:sk0}}}
  }));
  return best;
}

function offTarget(a,b){
  const sk=activeSk();if(!sk)return null;
  const pk=pickEntity(a,b,44)||offInside(a,b);if(!pk||!pk.ent)return null;
  const psk=pk.sk||sk,shape=psk.shapes.find(s=>s.id===pk.sid);
  if(!shape)return null;

  // Si estamos en modo 'loop', intentar encontrar un bucle cerrado conectado
  let loopShape = null;
  if(offMode === 'loop'){
    if(offClosed(shape)){
      loopShape = shape;
    } else if(shape.type === 'line' || shape.type === 'arc'){
      const lp = findLoop(psk, shape, [a,b]);
      if(lp && lp.pts && lp.pts.length >= 3){
        loopShape = { type: 'poly', pts: lp.pts };
      }
    }
  }

  return {
    pk, psk, shape,
    isLoop: !!loopShape,
    loopShape: loopShape,
    ent: pk.ent
  };
}

function offGeom(p,d){
  if(p.isLoop) return offsetShape(p.loopShape, d);
  return offsetEnt(p.ent, d);
}

function offMake(p){
  const sk=project.sketches.find(s=>s.id===p.sk);if(!sk)return false;
  const c=offGeom(p,p.dist*p.sgn);if(!c)return false;
  delete c.lk;delete c.hidden;delete c.constr;delete c.holes;
  const ex=p.outId&&sk.shapes.find(s=>s.id===p.outId);
  if(ex){
    Object.keys(ex).forEach(k=>{if(k!=='id')delete ex[k]});
    c.id=ex.id;Object.assign(ex,c);
  } else {
    c.id=uid();sk.shapes.push(c);p.outId=c.id;
  }
  return true;
}

function offHitArrow(sx,sy){
  const v=offArrow;if(!v)return false;
  const dx=v.x-v.x0,dy=v.y-v.y0,l2=dx*dx+dy*dy||1,t=clamp(((sx-v.x0)*dx+(sy-v.y0)*dy)/l2,0,1);
  return Math.hypot(sx-(v.x0+t*dx),sy-(v.y0+t*dy))<30;
}

function offHitLabel(sx,sy){
  const l=offLabel;return !!l&&sx>=l.x-8&&sx<=l.x+l.w+8&&sy>=l.y-8&&sy<=l.y+l.h+8;
}

function offEditDist(){
  const p=offPick,l=offLabel;if(!p||!l)return;
  openCalc({anchor:{x:l.x,y:l.y,w:l.w,h:l.h},value:p.dist,unit:'mm',min:.1,onOk:v=>{
    if(offPick!==p)return;
    p.dist=Math.max(.1,Math.abs(v));if(v<0)p.sgn*=-1;
    if(!offMake(p))toast('No se puede acercar tanto');
    checkpoint();refresh();
  }});
}

function offTap(sx,sy,a,b){
  const sk=activeSk();if(!sk)return;
  if(offPick){
    if(offHitLabel(sx,sy)){offEditDist();return}
    if(offHitArrow(sx,sy)){
      offPick.sgn*=-1;
      if(!offMake(offPick))offPick.sgn*=-1;
      else{checkpoint();refresh()}
      return;
    }
  }
  const t=offTarget(a,b);
  if(!t){
    if(offPick){offPick=null;refresh()}
    else{miss(a,b);toast('Toca un trazo del boceto')}
    return;
  }
  if(offPick&&(t.pk.sid===offPick.sid||t.pk.sid===offPick.outId)){
    offPick=null;refresh();toast('Equidistancia fijada. Toca otro trazo para continuar',1600);
    return;
  }
  const p={
    sk:sk.id,
    sid:t.pk.sid,
    isLoop:t.isLoop,
    loopShape:t.isLoop?JSON.parse(JSON.stringify(t.loopShape)):null,
    ent:t.ent,
    dist:5, // 0.5 cm = 5 mm por defecto
    sgn:1,
    tap:[a,b],
    outId:null
  };
  const dd=c=>{if(!c)return 1e18;const sm=sample(c,48);return distPoly(sm.pts,sm.closed,a,b)};
  p.sgn=dd(offGeom(p,p.dist))<=dd(offGeom(p,-p.dist))?1:-1;
  if(!offMake(p)){toast('No se puede crear la equidistancia');return}
  offPick=p;checkpoint();refresh();
}

function nearOnPoly(pts,closed,a,b){
  let best=pts[0],bd=1e18;const n=pts.length;
  for(let i=0;i<(closed?n:n-1);i++){
    const p=pts[i],q=pts[(i+1)%n],dx=q[0]-p[0],dy=q[1]-p[1],l2=dx*dx+dy*dy,t=l2?clamp(((a-p[0])*dx+(b-p[1])*dy)/l2,0,1):0;
    const x=p[0]+t*dx,y=p[1]+t*dy,d=Math.hypot(x-a,y-b);
    if(d<bd){bd=d;best=[x,y]}
  }
  return best;
}

function computeOffView(){
  offView=null;
  if(sub!=='offset'||!offPick)return;
  const p=offPick,sk=project.sketches.find(s=>s.id===p.sk),out=sk&&sk.shapes.find(s=>s.id===p.outId);
  if(!out){offPick=null;return}
  const se=sample(p.isLoop?p.loopShape:p.ent,64),so=sample(out,64);
  const P=nearOnPoly(se.pts,se.closed,p.tap[0],p.tap[1]),Q=nearOnPoly(so.pts,so.closed,P[0],P[1]);
  const qd=Math.hypot(Q[0]-P[0],Q[1]-P[1]);
  offView={P,Q,u:qd>1e-9?norm2([Q[0]-P[0],Q[1]-P[1]]):[0,1],copy:out,dist:p.dist};
}
function strokeEnt(g,C,sk,e,color,w,dash){
  const sm=sample(e,64),PL=PLANES[sk.plane];
  g.save();g.strokeStyle=color;g.lineWidth=w;g.setLineDash(dash||[]);g.lineJoin='round';g.lineCap='round';
  g.beginPath();let started=false;
  sm.pts.forEach(p=>{const pc=toCam(planePt(PL,p[0],p[1]),C);if(pc[2]<NEAR){started=false;return}const q=scr(pc,C);if(!started){g.moveTo(q[0],q[1]);started=true}else g.lineTo(q[0],q[1])});
  if(sm.closed&&sm.pts.length){const p=sm.pts[0],pc=toCam(planePt(PL,p[0],p[1]),C);if(pc[2]>=NEAR){const q=scr(pc,C);g.lineTo(q[0],q[1])}}
  g.stroke();g.restore();
}
function drawOffView(g,C,sk,o){
  const v=o.off;if(!v)return;
  // Trazo de copia resaltado en azul claro profesional
  strokeEnt(g,C,sk,v.copy,'#40c4ff',2.6);

  const PL=PLANES[sk.plane],p0=toCam(planePt(PL,v.P[0],v.P[1]),C),p1=toCam(planePt(PL,v.P[0]+v.u[0],v.P[1]+v.u[1]),C);
  if(p0[2]<NEAR||p1[2]<NEAR)return;
  const a=scr(p0,C),b=scr(p1,C),dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L;
  const nx=-uy,ny=ux; // Vector perpendicular en pantalla

  // Longitud de la flecha Shapr3D
  const arrowLen = 36;
  const tipX = a[0] + ux * arrowLen, tipY = a[1] + uy * arrowLen;
  const headLen = 11, headW = 5.5;
  const baseHeadX = tipX - ux * headLen, baseHeadY = tipY - uy * headLen;

  g.save();

  // 1. Línea guía/vástago estilo cota Shapr3D (punteada fina con terminación limpia)
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = 1.4;
  g.setLineDash([3, 2.5]);
  g.beginPath();
  g.moveTo(a[0], a[1]);
  g.lineTo(baseHeadX, baseHeadY);
  g.stroke();
  g.setLineDash([]);

  // Pequeño nodo/punto de anclaje en el origen del trazo original
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(a[0], a[1], 2.5, 0, TAU);
  g.fill();

  // 2. Cabezal de la flecha estilo Shapr3D (aguda, minimalista, con relleno sólido y sombra para destacar)
  g.shadowColor = 'rgba(0,0,0,0.45)';
  g.shadowBlur = 6;
  g.shadowOffsetY = 1.5;

  g.fillStyle = '#ffffff';
  g.strokeStyle = '#181920';
  g.lineWidth = 1.2;
  g.lineJoin = 'round';

  g.beginPath();
  g.moveTo(tipX, tipY);
  g.lineTo(baseHeadX + nx * headW, baseHeadY + ny * headW);
  g.lineTo(baseHeadX + ux * 2, baseHeadY + uy * 2); // Ligera hendidura trasera aeronáutica
  g.lineTo(baseHeadX - nx * headW, baseHeadY - ny * headW);
  g.closePath();
  g.fill();
  g.stroke();

  g.restore();

  // Registrar hit-target de la flecha centrado en la punta
  offArrow = { x0: a[0], y0: a[1], x: tipX, y: tipY };

  // 3. Etiqueta de valor de cota flotante estilo Shapr3D
  const txt = fc(v.dist) + ' cm';
  g.save();
  g.font = '600 12px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
  const tw = g.measureText(txt).width;
  const padX = 10, padY = 5;
  const lw = tw + padX * 2, lh = 22;

  // Posicionar la etiqueta ligeramente ladeada respecto a la flecha
  const offsetSide = 22;
  let cx = (a[0] + tipX) / 2 + nx * offsetSide;
  let cy = (a[1] + tipY) / 2 + ny * offsetSide;

  // Asegurar que no se salga de los márgenes útiles de la pantalla
  cx = clamp(cx, lw/2 + 60, W - lw/2 - 12);
  cy = clamp(cy, lh/2 + 80, H - lh/2 - 70);

  // Fondo de píldora oscura translúcida con borde fino estilo iOS/Shapr3D
  g.shadowColor = 'rgba(0,0,0,0.4)';
  g.shadowBlur = 8;
  g.shadowOffsetY = 2;

  g.fillStyle = 'rgba(24,25,30,0.92)';
  g.beginPath();
  if(g.roundRect) g.roundRect(cx - lw/2, cy - lh/2, lw, lh, 6);
  else g.rect(cx - lw/2, cy - lh/2, lw, lh);
  g.fill();

  g.shadowColor = 'transparent';
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  g.lineWidth = 1;
  g.stroke();

  // Texto nítido
  g.fillStyle = '#ffffff';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillText(txt, cx, cy + 0.5);

  g.restore();

  offLabel = { x: cx - lw/2, y: cy - lh/2, w: lw, h: lh };
}

/* ---------- gestos ---------- */
