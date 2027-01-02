"""Pruebas de cotas. Uso: pip install playwright && playwright install chromium && python tests/test_cotas.py"""
import pathlib
from playwright.sync_api import sync_playwright

JS = '''()=>{
const sk=activeSk(),R={};
const L=(id,a,b,c,d)=>({id,type:'line',x1:a,y1:b,x2:c,y2:d});
const reset=s=>{sk.shapes=s;sk.dims=[];sk.cons=[];dimStart=null};
const set=v=>{drawNow();const h=dimHits.find(x=>x.d===sk.dims.at(-1));h.edit.set(v);solveFor(h.sid)};
reset([L('a',0,0,30,40)]);addDimAt(15,20);set(100);R.largo=Math.hypot(sk.shapes[0].x2,sk.shapes[0].y2);
reset([{id:'r',type:'rect',x:0,y:0,w:40,h:20}]);addDimAt(20,0);set(60);R.ancho=sk.shapes[0].w;
reset([L('a',0,0,0,30),L('b',20,0,20,30)]);addDimAt(0,0);addDimAt(20,0);set(50);R.puntos=sk.shapes[1].x1;
reset([L('a',0,0,0,30),L('b',20,-5,20,35)]);addDimAt(0,0);addDimAt(20,22);set(45);R.punto_linea=sk.shapes[1].x1;
return R}'''

with sync_playwright() as p:
    g = p.chromium.launch().new_page(viewport={'width': 390, 'height': 800})
    g.goto((pathlib.Path(__file__).resolve().parents[1] / 'index.html').as_uri())
    g.wait_for_timeout(800)
    g.evaluate("()=>{newProject('prueba');startSketch(Object.keys(PLANES)[0])}")
    g.wait_for_timeout(1500)
    r = g.evaluate(JS)
    for name, want in dict(largo=100, ancho=60, puntos=50, punto_linea=45).items():
        assert abs(r[name] - want) < 1e-6, (name, r[name], want)
        print('OK', name)
