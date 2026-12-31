/* CAD Personal v115 · Interfaz Shapr3D, enrutador de herramientas e inicialización */
function updateShaprUI(){
  const T = M3.ts;
  const pill = $('#shapr-tool-pill'), statBar = $('#shapr-stat-bar');
  const ed = $('#editor');
  if(T){
    const titles = { extrude:'Extrude', offset:'Offset Face', fillet: T.chamfer?'Chamfer':'Fillet', shell:'Shell', move:'Move / Rotate' };
    $('#shaprPillTitle').textContent = (titles[T.type] || 'Tool') + (CADK.status==='ready' ? '' : CADK.status==='error' ? ' ⚠' : ' …');
    pill.classList.add('on');
    if(ed) ed.classList.add('tool-active');
    if($('#tpill')) $('#tpill').classList.remove('on');
  } else {
    pill.classList.remove('on');
    exCardOpen=false;
    if(ed) ed.classList.remove('tool-active');
  }
  renderExCard();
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
  $('#tabItems').classList.toggle('on', itemsOpen);
  $('#tabModeling').classList.toggle('on', !itemsOpen);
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
$('#tabModeling').onclick = () => { $('#items').classList.remove('on'); refresh(); };
$('#tabItems').onclick = () => { $('#items').classList.toggle('on'); refresh(); };

$('#shapr-tool-pill').onclick = e => { e.stopPropagation(); exCardOpen=!exCardOpen; renderExCard(); };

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
