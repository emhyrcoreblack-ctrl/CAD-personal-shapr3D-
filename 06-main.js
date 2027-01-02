/* CAD Personal v115 · Interfaz Shapr3D, enrutador de herramientas e inicialización */

/* ---- Herramienta activa estilo Shapr3D: columna Listo/Cancelar, chip de valor con insignia de resultado ---- */
(function exUiInit(){
  const st=document.createElement('style');
  st.textContent=`
#exLeft{position:absolute;left:10px;top:62px;z-index:26;display:none;flex-direction:column;gap:8px;pointer-events:auto}
#exLeft.on{display:flex}
#exLeft .xl-tool{display:flex;align-items:center;gap:10px;height:48px;padding:0 14px 0 12px;border-radius:14px;background:rgba(22,23,28,.94);border:1px solid #3c3f4c;color:#fff;box-shadow:0 4px 16px rgba(0,0,0,.35);backdrop-filter:blur(10px)}
#exLeft .xl-tool svg{width:20px;height:20px;stroke:#8fb0ff;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#exLeft .xl-tool b{display:block;font-size:12.5px;font-weight:700}
#exLeft .xl-tool small{display:block;font-size:10px;color:#9a9eb0;margin-top:1px}
#exLeft button{display:flex;align-items:center;gap:9px;height:44px;padding:0 16px;border-radius:13px;font-size:13px;font-weight:700;box-shadow:0 6px 22px rgba(0,0,0,.4);touch-action:manipulation;width:max-content}
#exLeft button svg{width:17px;height:17px;fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
#exLeft .xl-ok{background:#1d5cff;border:1px solid #4a74ff;color:#fff}
#exLeft .xl-ok svg{stroke:#fff}
#exLeft .xl-ok.dis{background:#23252e;border-color:#363945;color:#6b6e7c}
#exLeft .xl-ok.dis svg{stroke:#6b6e7c}
#exLeft .xl-x{background:rgba(28,29,36,.94);border:1px solid #363945;color:#e2e4ee}
#exLeft .xl-x svg{stroke:#ff6b6b}
#exBadge{position:absolute;z-index:27;display:none;width:34px;height:34px;border-radius:50%;background:#fff;color:#14151a;align-items:center;justify-content:center;border:0;box-shadow:0 3px 12px rgba(0,0,0,.5);pointer-events:auto;touch-action:manipulation}
#exBadge.on{display:flex}
#exBadge svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
#exBadgeMenu{position:absolute;z-index:28;display:none;flex-direction:column;gap:4px;padding:6px;border-radius:16px;background:rgba(20,21,26,.98);border:1px solid #3a3d4a;box-shadow:0 14px 40px rgba(0,0,0,.65);min-width:200px;pointer-events:auto}
#exBadgeMenu.on{display:flex}
#exBadgeMenu button{display:flex;align-items:center;gap:10px;height:42px;padding:0 12px;border-radius:11px;color:#eceef4;font-size:13px;font-weight:600;text-align:left;background:#1c1d24}
#exBadgeMenu button.on{background:#263354;border:1px solid #4a74ff}
#exBadgeMenu button svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#exBadgeMenu button small{margin-left:auto;font-size:10px;color:#9a9eb0;font-weight:500}
#exCard{max-height:calc(100% - 140px)!important}
`;
  document.head.appendChild(st);
  const host=$('#shapr-ui')||$('#editor');
  const mk=(tag,id)=>{const e=document.createElement(tag);e.id=id;host.appendChild(e);['pointerdown','touchstart','mousedown'].forEach(n=>e.addEventListener(n,ev=>ev.stopPropagation()));return e};
  const left=mk('div','exLeft'),badge=mk('button','exBadge'),menu=mk('div','exBadgeMenu');
  left.addEventListener('click',e=>{
    const b=e.target.closest('[data-eb]');if(!b||!M3.ts)return;
    e.stopPropagation();closeExMenu();
    if(b.dataset.eb==='x')tsCancel();
    else if(b.dataset.eb==='ok')tsApply();
  });
  badge.addEventListener('click',e=>{e.stopPropagation();toggleExMenu()});
  menu.addEventListener('click',e=>{
    const b=e.target.closest('[data-em]');if(!b)return;
    e.stopPropagation();closeExMenu();
    if(M3.ts)exPick('m:'+b.dataset.em,b);
  });
})();
function closeExMenu(){const m=$('#exBadgeMenu');if(m)m.classList.remove('on')}
const EX_N={auto:'Auto',new:'Nuevo cuerpo',join:'Unión',cut:'Resta',intersect:'Intersección'};
const EX_IC={new:'selbody',join:'union',cut:'subtract',intersect:'intersect',auto:'extrude'};
function exEffMode(T){return T.mode==='auto'?(T.eff||'new'):T.mode}
function toggleExMenu(){
  const m=$('#exBadgeMenu'),T=M3.ts;if(!m||!T)return;
  if(m.classList.contains('on')){m.classList.remove('on');return}
  const ic=k=>`<svg viewBox="0 0 24 24">${MI[EX_IC[k]]||''}</svg>`;
  const sub={auto:'Según cómo toca',new:'Independiente',join:'Suma material',cut:'Quita material',intersect:'Zona común'};
  m.innerHTML=['auto','new','join','cut','intersect'].map(k=>`<button class="${T.mode===k?'on':''}" data-em="${k}">${ic(k)}<span>${EX_N[k]}</span><small>${sub[k]}</small></button>`).join('');
  m.classList.add('on');
  placeExBadge();
}
function placeExBadge(){
  const bd=$('#exBadge'),menu=$('#exBadgeMenu');if(!bd)return;
  const T=M3.ts,R=M3.labelRect;
  if(!T||T.type!=='extrude'||!R){bd.classList.remove('on');if(menu)menu.classList.remove('on');return}
  const w=(typeof W==='number'&&W)||360,h=(typeof H==='number'&&H)||640;
  const x=Math.min(R.x+R.w+6,w-40),y=R.y+R.h/2-17;
  bd.style.left=x+'px';bd.style.top=y+'px';
  bd.innerHTML=`<svg viewBox="0 0 24 24">${MI[EX_IC[exEffMode(T)]]||''}</svg>`;
  bd.title='Resultado: '+(EX_N[exEffMode(T)]||'');
  bd.classList.add('on');
  if(menu&&menu.classList.contains('on')){
    menu.style.left=Math.max(8,Math.min(x-170,w-menu.offsetWidth-8))+'px';
    menu.style.top=Math.min(y+42,h-menu.offsetHeight-70)+'px';
  }
}
function renderExBar(){
  const L=$('#exLeft');if(!L)return;
  const T=M3.ts;
  if(!T){L.classList.remove('on');L.innerHTML='';closeExMenu();placeExBadge();return}
  const dis=!!T.err||!T.pv||(T.type==='extrude'&&CADK.status!=='ready');
  const icon=p=>`<svg viewBox="0 0 24 24">${p}</svg>`;
  const names={extrude:'Extrude',offset:'Offset Face'};
  const subt=T.type==='extrude'?(T.sym?'Simétrica':'Un lado'):'Distancia';
  L.innerHTML=`<div class="xl-tool">${icon(MI[T.type==='offset'?'push':'extrude'])}<span><b>${names[T.type]||'Herramienta'}</b><small>${subt}</small></span></div>`
    +`<button class="xl-ok ${dis?'dis':''}" data-eb="ok">${icon('<path d="M5 12l5 5 9-10"/>')}Listo</button>`
    +`<button class="xl-x" data-eb="x">${icon('<path d="M6 6l12 12M18 6L6 18"/>')}Cancelar</button>`;
  L.classList.add('on');
  if(T.type!=='extrude')closeExMenu();
}
function updateShaprUI(){
  const T = M3.ts;
  const pill = $('#shapr-tool-pill'), statBar = $('#shapr-stat-bar');
  const ed = $('#editor');
  if(T){
    const titles = { extrude:'Extrude', offset:'Offset Face', fillet: T.chamfer?'Chamfer':'Fillet', shell:'Shell', move:'Move / Rotate' };
    $('#shaprPillTitle').textContent = (titles[T.type] || 'Tool') + (T.type==='extrude' ? ' - '+(T.sym?'Simétrica':'Un lado') : '') + (CADK.status==='ready' ? '' : CADK.status==='error' ? ' ⚠' : ' …');
    pill.classList.add('on');
    if(ed) ed.classList.add('tool-active');
    if($('#tpill')) $('#tpill').classList.remove('on');
  } else {
    pill.classList.remove('on');
    exCardOpen=false;
    if(ed) ed.classList.remove('tool-active');
  }
  renderExCard();
  renderExBar();
  // Bottom stat bar
  const info = m3Info();
  if(info && (bodiesList().length > 0 || M3.sel.type !== 'none')){
    statBar.textContent = info;
    statBar.classList.add('on');
  } else {
    statBar.classList.remove('on');
  }
  // Toggle Items tab state and hide rail when items is open
  const itemsOpen = $('#items').classList.contains('on');
  $('#tabModeling').classList.toggle('on', itemsOpen);
  $('#editor').classList.toggle('items-open', itemsOpen);
}

// Shapr3D 2D-Croquis Style Scrollable 3D Tools Carousel
const SHAPR_CAROUSEL_TOOLS = [
  { id:'extrude', name:'Extrude', sub:'Perfil o cara → cuerpo', icon:'extrude' },
  /* sin desarrollar: se muestran opacas */
  { id:'push', name:'Offset Face', sub:'Empujar o tirar de una cara', icon:'push', need:'Elige una cara plana' },
  { id:'revolve', name:'Revolve', svg:'<path d="M12 3v18"/><path d="M5 8c2-3 12-3 14 0M5 8c2 3 12 3 14 0"/>' },
  { id:'sweep', name:'Sweep', svg:'<path d="M5 19C5 10 19 14 19 5"/><circle cx="5" cy="19" r="2.5"/>' },
  { id:'loft', name:'Loft', svg:'<ellipse cx="12" cy="5" rx="4" ry="2"/><ellipse cx="12" cy="18" rx="8" ry="3"/><path d="M8 5L4 18M16 5l4 13"/>' },
  { id:'chamfer', name:'Chamfer', icon:'fillet' },
  { id:'fillet', name:'Fillet', icon:'fillet' },
  { id:'shell', name:'Shell', icon:'shell' },
  { id:'union', name:'Union', icon:'union' },
  { id:'subtract', name:'Subtract', icon:'subtract' },
  { id:'intersect', name:'Intersect', icon:'intersect' },
  { id:'split', name:'Split Body', svg:'<rect x="5" y="5" width="14" height="14"/><path d="M3 15l18-6"/>' },
  { id:'replace', name:'Replace Face', svg:'<path d="M4 7h13l-3-3M20 17H7l3 3"/>' },
  { id:'project', name:'Project', svg:'<path d="M12 3v11M8 10l4 4 4-4M4 20h16"/>' },
  { id:'thread', name:'Thread', svg:'<path d="M8 3v18M16 3v18M8 7l8-2M8 12l8-2M8 17l8-2"/>' },
  { id:'move', name:'Move / Rotate', icon:'move' },
  { id:'align', name:'Align', svg:'<path d="M4 3v18"/><rect x="8" y="5" width="11" height="5"/><rect x="8" y="14" width="7" height="5"/>' },
  { id:'mirror', name:'Mirror', icon:'mirror' },
  { id:'scale', name:'Scale', icon:'scale' },
  { id:'pattern', name:'Pattern', svg:'<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/>' },
  { id:'cplane', name:'Construction Plane', svg:'<path d="M3 17l5-10h13l-5 10z"/>' },
  { id:'caxis', name:'Construction Axis', svg:'<path d="M4 20L20 4" stroke-dasharray="4 3"/>' },
  { id:'prim', name:'Primitives', svg:'<circle cx="8" cy="8" r="4"/><rect x="12" y="12" width="8" height="8"/>' },
  /* herramientas de uso general, al final */
  { id:'editsk', name:'Edit Sketch', sub:'Volver al boceto', svg:'<path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/><path d="M14 7l3 3"/>', need:'Elige una forma del boceto' },
  { id:'props', name:'Properties', sub:'Medidas de la forma', svg:'<path d="M4 7h16M4 12h16M4 17h10"/>', need:'Elige una forma del boceto' },
  { id:'del', name:'Delete', sub:'Eliminar selección', icon:'del', need:'Elige algo' },
  { id:'fit', name:'Fit View', sub:'Centrar encuadre', icon:'fit' }
];

function openShaprToolsCarousel(){
  const c = $('#shapr-tools-carousel');
  const hasSk = !!(sel && sel.k==='shape');
  const need = {editsk:!hasSk, props:!hasSk, del:!hasSk && M3.sel.type==='none', push:M3.sel.type!=='face'};
  let h = `<div class="srow"><button class="stile on" id="btnCarouselClose"><svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg></button><button class="spill" id="spillCarouselClose"><b>Herramientas 3D</b><small>Toca para cerrar</small></button></div><div class="sdiv"></div>`;
  SHAPR_CAROUSEL_TOOLS.forEach(t => {
    const dev = !t.sub, off = dev ? 'dim' : '';
    const sub = dev ? 'En desarrollo' : need[t.id] ? t.need : t.sub;
    h += `<div class="srow"><button class="stile ${off}" data-tid="${t.id}"><svg viewBox="0 0 24 24">${t.svg || MI[t.icon]}</svg></button><button class="spill ${off}" data-tid="${t.id}"><b>${t.name}</b><small>${sub}</small></button></div>`;
  });
  c.innerHTML = h;
  c.classList.add('on');
  c.scrollTop = 0;
  $('#editor').classList.add('tools-open');
  $('#btnShaprTools').classList.add('on');
  $('#btnCarouselClose').onclick = $('#spillCarouselClose').onclick = e => { e.stopPropagation(); closeShaprToolsCarousel(); };
  const run = {
    extrude: startExtrude,
    editsk: () => editSketch(sel.sk),
    props: () => showPropsPop($('#btnShaprTools')),
    del: () => { if(M3.sel.type !== 'none') m3Delete(); else { del(); sels = []; sel = null; refresh(); } },
    fit: () => tween(fitCam(project)),
    push: startPush
  };
  c.querySelectorAll('[data-tid]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      const id = btn.dataset.tid;
      if(!run[id] || need[id]) return;
      closeShaprToolsCarousel();
      run[id]();
    };
  });
}

function closeShaprToolsCarousel(){
  const c = $('#shapr-tools-carousel');
  c.classList.remove('on');
  $('#editor').classList.remove('tools-open');
  $('#btnShaprTools').classList.remove('on');
}
// Global click dismiss for flyout and mode popup
document.addEventListener('pointerdown', e => {
  if($('#shapr-tools-carousel').classList.contains('on') && !e.target.closest('#shapr-tools-carousel') && !e.target.closest('#btnShaprTools')){
    closeShaprToolsCarousel();
  }
}, true);

// Touch propagation guard on Shapr UI
const sui = $('#shapr-ui');
if(sui){
  ['pointerdown', 'touchstart', 'mousedown'].forEach(evName => {
    sui.addEventListener(evName, e => {
      if(e.target.closest('button, input, .fly-row, .mode-opt, .shapr-btn, .shapr-btn-sm, .shapr-tab, .shapr-icon-btn')){
        e.stopPropagation();
      }
    }, { capture: true, passive: false });
  });

// Central event delegation for maximum reliability
  sui.addEventListener('click', e => {
    const rBtn = e.target.closest('.shapr-btn, .shapr-btn-sm');
    if(rBtn && rBtn.dataset.r){
      e.stopPropagation();
      handleRailAction(rBtn.dataset.r, rBtn);
      return;
    }
  });
}

// Wire Shapr3D Top and Rail Buttons
$('#tabModeling').onclick = e => { e.stopPropagation(); $('#items').classList.toggle('on'); refresh(); };

$('#shapr-tool-pill').onclick = e => {
  e.stopPropagation();
  const T=M3.ts;
  if(T&&T.type==='extrude'){
    popup([
      {label:'Un lado',sub:T.sym?'':'✓',run:()=>exPick('s:0',$('#shapr-tool-pill'))},
      {label:'Simétrica',sub:T.sym?'✓':'',run:()=>exPick('s:1',$('#shapr-tool-pill'))},
      {label:'Más opciones…',run:()=>{exCardOpen=true;renderExCard()}}
    ],$('#shapr-tool-pill'),{below:true});
  }else{exCardOpen=!exCardOpen;renderExCard()}
};

// Unified rail click router
function handleRailAction(r, btnEl){
  if(r === 'search'){
    $('#items').classList.add('on');
    refresh();
  } else if(r === 'sketch'){
    startSketchPick();
  } else if(r === 'add'){
    popup([
      { label: 'Plano de boceto', run: startSketchPick },
      { label: 'Importar...', run: () => $('#file').click() }
    ], btnEl);
  } else if(r === 'tools'){
    const car = $('#shapr-tools-carousel');
    if(car && car.classList.contains('on')) closeShaprToolsCarousel();
    else openShaprToolsCarousel();
  }
}

$$('.shapr-rail [data-r], .shapr-bottom-rail [data-r]').forEach(b => {
  b.onclick = e => {
    e.stopPropagation();
    handleRailAction(b.dataset.r, b);
  };
});

load();renderHome('');

/* Caché de librerías pesadas (vendor/) para que abrir un proyecto sea rápido y funcione sin conexión.
   Con Wi-Fi y sin ahorro de datos se descargan en segundo plano; con datos móviles solo al usarlas. */
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('sw.js').then(()=>{
      const c=navigator.connection;
      if(!c||c.saveData||c.type!=='wifi')return;
      const go=()=>navigator.serviceWorker.ready.then(r=>{if(r.active)r.active.postMessage('precache')});
      if('requestIdleCallback' in window)requestIdleCallback(go,{timeout:10000});else setTimeout(go,5000);
    }).catch(()=>{});
  });
}
