/* CAD Personal v116 · Gestor de elementos (Items) estilo Shapr3D */
const IT={filter:'all',multi:new Set(),lp:false,lastRev:'',openFolders:null};
(function itStyle(){
  const st=document.createElement('style');
  st.textContent=`
#pop{z-index:35}
#items .ilist{touch-action:pan-y;-webkit-overflow-scrolling:touch;gap:4px}
#items .ir{padding:5px 6px;gap:6px;min-height:46px}
#items .ir .nm{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:12px}
#items .ir .nm small{overflow:hidden;text-overflow:ellipsis}
#items .ib{width:30px;height:30px;flex:0 0 30px;display:grid;place-items:center;border-radius:8px;color:#a8a8b2;background:transparent}
#items .ib:active{background:#2a2c35}
#items .ib svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#items .ib.off{opacity:.3}
#items .ir .t{width:20px;display:grid;place-items:center;flex:0 0 20px}
#items .ir .t svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#items .ir.hid .nm{opacity:.45}
#items .ir.fold{background:#1a1b21}
#items .ir.fold .chev{width:22px;flex:0 0 22px;color:#9da1b0;font-size:12px;text-align:center}
#items .ir.ghost{opacity:.85}
#items .ih .fl2{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#fff;background:transparent;padding:4px 6px;border-radius:8px}
#items .ih .fl2:active{background:#2a2c35}
#items .isec{font-size:9px;letter-spacing:.5px;color:var(--muted);padding:8px 4px 2px}
#ifoot{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 2px 0;border-top:1px solid #25262d;margin-top:6px}
#ifoot .fb{height:32px;padding:0 11px;border-radius:10px;background:#1f2128;border:1px solid #2f323d;color:#e9eaf0;font-size:11.5px;font-weight:600;display:flex;align-items:center;gap:6px}
#ifoot .fb svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
#ifoot .fb:active{background:#2c3a66}
#ifoot .fb.dng{color:#ff8d8d;border-color:rgba(255,107,107,.35)}
#ifoot .cnt{font-size:11px;color:#9da1b0;margin-right:auto;padding-left:2px}
#ifoot .sp{flex:1}
`;
  document.head.appendChild(st);
})();
const ITI={
  eye:'<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:'<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/>',
  more:'<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  body:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12L4 7.5M12 12v9"/>',
  sketch:'<path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/><path d="M14 7l3 3"/>',
  plane:'<path d="M3 17l5-10h13l-5 10z"/>',
  axis:'<path d="M4 20L20 4"/><circle cx="4" cy="20" r="1.4"/>',
  folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  del:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'
};
const itSvg=(p)=>`<svg viewBox="0 0 24 24">${p}</svg>`;
const itFmt=v=>(Math.round(v*100)/100).toLocaleString('en-US');
function itFolders(){project.folders=project.folders||[];return project.folders}
function itFind(key){
  const t=key[0],id=key.slice(2);
  if(t==='b'){const o=bodiesList().find(x=>x.id===id);return o?{key,type:'body',obj:o}:null}
  if(t==='s'){const o=(project.sketches||[]).find(x=>x.id===id);return o?{key,type:'sketch',obj:o}:null}
  if(t==='f'){const o=itFolders().find(x=>x.id===id);return o?{key,type:'folder',obj:o}:null}
  return null;
}
function itItems(){
  const o=[];
  bodiesList().forEach(b=>o.push({key:'b:'+b.id,type:'body',obj:b}));
  (project.sketches||[]).forEach(s=>o.push({key:'s:'+s.id,type:'sketch',obj:s}));
  return o;
}
function itVisible(it){return it.obj.visible!==false}
function itSelected(it){
  if(it.type==='body'){const S=M3.sel;return S.type==='body'&&S.bodies.includes(it.obj.id)}
  if(it.type==='sketch')return sketching===it.obj.id||(!!sel&&sel.k==='shape'&&sel.sk===it.obj.id);
  return false;
}
function itPrune(){
  const ok=new Set(itItems().map(i=>i.key));
  itFolders().forEach(f=>ok.add('f:'+f.id));
  [...IT.multi].forEach(k=>{if(!ok.has(k))IT.multi.delete(k)});
  const fid=new Set(itFolders().map(f=>f.id));
  itItems().forEach(i=>{if(i.obj.folder&&!fid.has(i.obj.folder))delete i.obj.folder});
}
function itRowHTML(it,depth){
  const o=it.obj,on=itSelected(it),vis=itVisible(it),chk=IT.multi.has(it.key);
  let name=esc(o.name),sub='',ico=ITI.body,col='';
  if(it.type==='body'){
    const e=SB[o.id];
    sub=e?itFmt(e.volume/1000)+' cm³ · '+e.mesh.faces.length+' caras':esc(o.err||'sin reconstruir');
    col=`style="color:${o.color||'#9db0d6'}"`;
  }else{
    ico=ITI.sketch;
    sub=o.shapes.length+' forma'+(o.shapes.length===1?'':'s')+' · '+(PLANES[o.plane]?PLANES[o.plane].name:o.plane);
  }
  return `<div class="ir ${on||chk?'on':''} ${vis?'':'hid'}" data-ik="${it.key}" style="margin-left:${depth*14}px">
    <button class="chk ${chk?'on':''}" data-ichk="${it.key}" aria-label="Seleccionar"></button>
    <span class="t" ${col}>${itSvg(ico)}</span>
    <div class="nm">${name}<small>${sub}</small></div>
    <button class="ib ${vis?'':'off'}" data-ieye="${it.key}" aria-label="Visibilidad">${itSvg(vis?ITI.eye:ITI.eyeoff)}</button>
    <button class="ib" data-imore="${it.key}" aria-label="Más">${itSvg(ITI.more)}</button>
  </div>`;
}
function itFolderHTML(f,kids){
  const any=kids.some(itVisible),chk=IT.multi.has('f:'+f.id);
  const open=f.open!==false;
  return `<div class="ir fold ${chk?'on':''}" data-ik="f:${f.id}">
    <span class="chev" data-ifold="${f.id}">${open?'▾':'▸'}</span>
    <span class="t" style="color:#e0b34a">${itSvg(ITI.folder)}</span>
    <div class="nm">${esc(f.name)}<small>${kids.length} elemento${kids.length===1?'':'s'}</small></div>
    <button class="ib ${any||!kids.length?'':'off'}" data-ieye="f:${f.id}" aria-label="Visibilidad">${itSvg(any||!kids.length?ITI.eye:ITI.eyeoff)}</button>
    <button class="ib" data-imore="f:${f.id}" aria-label="Más">${itSvg(ITI.more)}</button>
  </div>`;
}
const IT_FILTERS=[['all','Todos los elementos'],['body','Cuerpos'],['sketch','Bocetos'],['plane','Planos y ejes']];
function renderItems(){
  const panel=$('#items');
  if(!project||!panel||!panel.classList.contains('on'))return;
  itPrune();
  const hd=panel.querySelector('.ih span');
  if(hd){
    const lab=(IT_FILTERS.find(f=>f[0]===IT.filter)||IT_FILTERS[0])[1];
    hd.className='fl2';hd.innerHTML=lab+' ▾';
    if(!hd._b){hd._b=1;hd.onclick=e=>{e.stopPropagation();popup(IT_FILTERS.map(([k,l])=>({label:l,sub:IT.filter===k?'✓':'',run:()=>{IT.filter=k;renderItems()}})),hd,{below:true})}}
  }
  const F=IT.filter,items=itItems().filter(i=>F==='all'||F===i.type);
  let h='';
  if(F==='all'||F==='body'||F==='sketch'){
    const folders=itFolders();
    folders.forEach(f=>{
      const kids=items.filter(i=>i.obj.folder===f.id);
      if(F!=='all'&&!kids.length)return;
      h+=itFolderHTML(f,kids);
      if(f.open!==false)kids.forEach(k=>{h+=itRowHTML(k,1)});
    });
    const root=items.filter(i=>!i.obj.folder);
    const bs=root.filter(i=>i.type==='body'),ss=root.filter(i=>i.type==='sketch');
    if(bs.length){h+='<div class="isec">CUERPOS</div>';bs.forEach(i=>{h+=itRowHTML(i,0)})}
    if(ss.length){h+='<div class="isec">BOCETOS</div>';ss.forEach(i=>{h+=itRowHTML(i,0)})}
  }
  if(F==='all'||F==='plane'){
    h+='<div class="isec">PLANOS Y EJES</div>';
    Object.keys(PLANES).forEach(k=>{
      h+=`<div class="ir" data-iplane="${k}"><span class="t">${itSvg(ITI.plane)}</span><div class="nm">${esc(PLANES[k].name)}<small>Toca para dibujar un boceto</small></div></div>`;
    });
    h+=`<div class="ir ${showAxis?'':'hid'}" data-iaxis="1"><span class="t">${itSvg(ITI.axis)}</span><div class="nm">Ejes<small>Origen X · Y · Z</small></div><button class="ib ${showAxis?'':'off'}" data-iaxeye="1">${itSvg(showAxis?ITI.eye:ITI.eyeoff)}</button></div>`;
    h+=`<div class="ir ${showGrid?'':'hid'}" data-igrid="1"><span class="t">${itSvg('<rect x="4" y="4" width="16" height="16"/><path d="M4 12h16M12 4v16"/>')}</span><div class="nm">Rejilla<small>Cuadrícula de referencia</small></div><button class="ib ${showGrid?'':'off'}" data-igreye="1">${itSvg(showGrid?ITI.eye:ITI.eyeoff)}</button></div>`;
  }
  if(!items.length&&F!=='plane'&&!itFolders().length)h='<div class="isec">Aún no hay elementos. Crea un boceto y extrúyelo.</div>'+h;
  const list=$('#ilist');
  const keep=list.scrollTop;
  list.innerHTML=h;list.scrollTop=keep;
  const n=IT.multi.size;
  let foot=$('#ifoot');
  if(!foot){panel.insertAdjacentHTML('beforeend','<div id="ifoot"></div>');foot=$('#ifoot')}
  foot.innerHTML=n
    ?`<span class="cnt">${n} seleccionado${n===1?'':'s'}</span><button class="fb" data-ifa="hide">${itSvg(ITI.eyeoff)}Ocultar</button><button class="fb" data-ifa="folder">${itSvg(ITI.folder)}Carpeta</button><button class="fb dng" data-ifa="del">${itSvg(ITI.del)}</button><button class="fb" data-ifa="none">✕</button>`
    :`<button class="fb" data-ifa="newfolder">${itSvg(ITI.plus)}Carpeta</button><span class="sp"></span><button class="fb" data-ifa="vis">${itSvg(ITI.more)}</button>`;
  const cur=itItems().filter(itSelected).map(i=>i.key).join(',');
  if(cur&&cur!==IT.lastRev){const r=list.querySelector('.ir.on:not(.fold)');if(r&&r.scrollIntoView)r.scrollIntoView({block:'nearest'})}
  IT.lastRev=cur;
}
function itTargets(key){
  const keys=(IT.multi.size>1&&IT.multi.has(key))||(IT.multi.size&&!key)?[...IT.multi]:[key];
  return keys.map(itFind).filter(Boolean);
}
function itExpand(list){
  const out=[];
  list.forEach(it=>{
    if(it.type==='folder')itItems().filter(i=>i.obj.folder===it.obj.id).forEach(i=>out.push(i));
    else out.push(it);
  });
  return out.filter((x,i,a)=>a.findIndex(y=>y.key===x.key)===i);
}
function itAfter(msg){checkpoint();refresh();if(msg)toast(msg,1800,true)}
function itSelect(it,add){
  M3.sel={type:'none',bodies:[],faces:[],edges:[]};sel=null;sels=[];
  if(it.type==='body'){m3SelBody(it.obj.id,false)}
  else if(it.type==='sketch'){
    if(sketching&&sketching!==it.obj.id)exitSketch(true);
    const s=it.obj,sh=s.shapes.find(x=>!x.hidden)||s.shapes[0];
    if(sh){sel={k:'shape',sk:s.id,id:sh.id};sels=[sel]}
  }
  refresh();
}
function itSyncMulti(){
  const bodies=[...IT.multi].map(itFind).filter(it=>it&&it.type==='body').map(it=>it.obj.id);
  sel=null;sels=[];
  M3.sel=bodies.length?{type:'body',bodies,faces:[],edges:[]}:{type:'none',bodies:[],faces:[],edges:[]};
}
function itToggleVis(list){
  const its=itExpand(list);if(!its.length)return;
  const anyVis=its.some(itVisible);
  its.forEach(i=>{i.obj.visible=!anyVis});
  itAfter();
}
function itDelete(list){
  const its=itExpand(list);
  const folders=list.filter(i=>i.type==='folder');
  if(!its.length&&!folders.length)return;
  its.forEach(i=>{
    if(i.type==='body')removeBody(i.obj.id);
    else{if(sketching===i.obj.id)exitSketch(true);project.sketches=project.sketches.filter(s=>s.id!==i.obj.id)}
  });
  const ids=new Set(folders.map(f=>f.obj.id));
  project.folders=itFolders().filter(f=>!ids.has(f.id));
  IT.multi.clear();M3.sel={type:'none',bodies:[],faces:[],edges:[]};sel=null;sels=[];
  itAfter(its.length+' elemento'+(its.length===1?'':'s')+' eliminado'+(its.length===1?'':'s'));
}
function itRename(it){
  const o=it.obj;
  modal(it.type==='folder'?'Renombrar carpeta':'Renombrar elemento','Escribe el nuevo nombre.',o.name,'Guardar',n=>{if(n.trim()){o.name=n.trim();itAfter()}});
}
function itNewFolder(list){
  modal('Nueva carpeta','Asigna un nombre a la carpeta.','Carpeta '+(itFolders().length+1),'Crear',n=>{
    const f={id:uid(),name:n.trim()||'Carpeta',open:true};
    itFolders().push(f);
    if(list&&list.length)itExpand(list).forEach(i=>{i.obj.folder=f.id});
    IT.multi.clear();itAfter();
  });
}
function itMoveTo(list,anchor){
  const its=itExpand(list);if(!its.length)return;
  const opts=[{label:'Sin carpeta',run:()=>{its.forEach(i=>delete i.obj.folder);IT.multi.clear();itAfter()}}];
  itFolders().forEach(f=>opts.push({label:f.name,run:()=>{its.forEach(i=>{i.obj.folder=f.id});f.open=true;IT.multi.clear();itAfter()}}));
  opts.push({label:'＋ Nueva carpeta…',run:()=>itNewFolder(its)});
  popup(opts,anchor,{below:true});
}
function itZoom(list){
  const pts=[];
  itExpand(list).forEach(i=>{
    if(i.type==='body'){const e=SB[i.obj.id];if(e&&e.mesh)e.mesh.bboxPts.forEach(q=>pts.push(q))}
    else i.obj.shapes.forEach(sh=>sample(sh,32).pts.forEach(q=>pts.push(planePt(PLANES[i.obj.plane],q[0],q[1]))));
  });
  if(!pts.length)return toast('No hay nada que encuadrar',2000,true);
  const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
  pts.forEach(p=>{for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],p[k]);mx[k]=Math.max(mx[k],p[k])}});
  const c=V.mul(V.add(mn,mx),.5),r=Math.max(5,V.len(V.sub(mx,mn))/2);
  const focal=Math.max(W,H)*1.1,half=Math.min(W,H)/2;
  tween({t:c,dist:Math.max(60,r*focal/half*1.3)});
}
function itDuplicate(it){
  const b=it.obj;if(!b.brep)return toast('Este cuerpo no se puede duplicar',2500,true);
  if(!needKernel(()=>itDuplicate(it)))return;
  m3Commit('No se pudo duplicar',()=>{
    const made=addBody(brepRead(b.brep),b.name+' copia',b.color);
    made.forEach(m=>{if(b.folder)m.folder=b.folder});
    M3.sel={type:'body',bodies:made.map(m=>m.id),faces:[],edges:[]};
  });
}
function itMenu(key,anchor){
  const it=itFind(key);if(!it)return;
  const multi=IT.multi.size>1&&IT.multi.has(key);
  const L=itTargets(key),opts=[];
  if(!multi){
    opts.push({label:'Renombrar',run:()=>itRename(it)});
    if(it.type==='sketch')opts.push({label:'Editar boceto',run:()=>{editSketch(it.obj.id)}});
    if(it.type!=='folder')opts.push({label:'Zoom a selección',run:()=>itZoom(L)});
    if(it.type==='body')opts.push({label:'Duplicar',run:()=>itDuplicate(it)});
  }else opts.push({label:'Zoom a selección',run:()=>itZoom(L)});
  opts.push({label:L.some(x=>itExpand([x]).some(itVisible))?'Ocultar':'Mostrar',run:()=>itToggleVis(L)});
  if(it.type!=='folder'||multi)opts.push({label:'Mover a carpeta…',run:()=>setTimeout(()=>itMoveTo(L,anchor),30)});
  opts.push({label:it.type==='folder'&&!multi?'Eliminar carpeta y contenido':'Eliminar',run:()=>itDelete(L)});
  if(it.type==='folder'&&!multi)opts.splice(opts.length-1,0,{label:'Disolver carpeta (conservar elementos)',run:()=>{itExpand([it]).forEach(i=>delete i.obj.folder);project.folders=itFolders().filter(f=>f.id!==it.obj.id);itAfter()}});
  popup(opts,anchor,{below:true});
}
function itVisMenu(anchor){
  popup([
    {label:'Mostrar elementos ocultos',run:()=>{itItems().forEach(i=>{i.obj.visible=true});itAfter()}},
    {label:'Invertir visibilidad',run:()=>{itItems().forEach(i=>{i.obj.visible=i.obj.visible===false});itAfter()}},
    {label:'Seleccionar todo',run:()=>{itItems().filter(i=>IT.filter==='all'||i.type===IT.filter).forEach(i=>IT.multi.add(i.key));itSyncMulti();refresh()}}
  ],anchor,{below:true});
}
(function itBind(){
  const list=$('#ilist');
  let timer=0,sx=0,sy=0;
  const clr=()=>{clearTimeout(timer);timer=0};
  list.addEventListener('pointerdown',e=>{
    const row=e.target.closest('[data-ik]');if(!row||e.target.closest('button'))return;
    sx=e.clientX;sy=e.clientY;clr();
    timer=setTimeout(()=>{timer=0;IT.lp=true;const m=row.querySelector('[data-imore]');itMenu(row.dataset.ik,m||row)},520);
  });
  list.addEventListener('pointermove',e=>{if(timer&&Math.hypot(e.clientX-sx,e.clientY-sy)>8)clr()});
  ['pointerup','pointercancel','pointerleave'].forEach(n=>list.addEventListener(n,clr));
  list.addEventListener('scroll',clr,{passive:true});
  list.addEventListener('click',e=>{
    if(IT.lp){IT.lp=false;return}
    e.stopPropagation();
    const t=e.target;
    let b;
    if((b=t.closest('[data-ichk]'))){
      const k=b.dataset.ichk;if(IT.multi.has(k))IT.multi.delete(k);else IT.multi.add(k);
      itSyncMulti();refresh();return;
    }
    if((b=t.closest('[data-ieye]'))){const it=itFind(b.dataset.ieye);if(it)itToggleVis([it]);return}
    if((b=t.closest('[data-imore]'))){itMenu(b.dataset.imore,b);return}
    if((b=t.closest('[data-iaxeye],[data-iaxis]'))){showAxis=!showAxis;refresh();return}
    if((b=t.closest('[data-igreye],[data-igrid]'))){showGrid=!showGrid;$('#bGrid').classList.toggle('on',showGrid);refresh();return}
    if((b=t.closest('[data-iplane]'))){
      if(sketching)return toast('Sal del boceto actual primero',2000,true);
      $('#items').classList.remove('on');startSketch(b.dataset.iplane);return;
    }
    if((b=t.closest('[data-ifold]'))){const f=itFolders().find(x=>x.id===b.dataset.ifold);if(f){f.open=f.open===false;checkpoint();renderItems()}return}
    const row=t.closest('[data-ik]');
    if(row){
      const it=itFind(row.dataset.ik);if(!it)return;
      if(it.type==='folder'){it.obj.open=it.obj.open===false;checkpoint();renderItems();return}
      IT.multi.clear();itSelect(it);
    }
  });
  $('#items').addEventListener('click',e=>{
    const b=e.target.closest('[data-ifa]');if(!b)return;
    e.stopPropagation();
    const a=b.dataset.ifa,L=[...IT.multi].map(itFind).filter(Boolean);
    if(a==='newfolder')itNewFolder(null);
    else if(a==='vis')itVisMenu(b);
    else if(a==='none'){IT.multi.clear();itSyncMulti();refresh()}
    else if(a==='hide')itToggleVis(L);
    else if(a==='folder')itMoveTo(L,b);
    else if(a==='del')itDelete(L);
  });
})();
