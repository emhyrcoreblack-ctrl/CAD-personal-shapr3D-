"""Prueba 3D sin internet: extrusión y exportación. Uso: python tests/test_3d.py"""
import functools, http.server, pathlib, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
H.func.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()

with sync_playwright() as p:
    g = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader']).new_page()
    errors = []
    g.on('pageerror', lambda e: errors.append(str(e)))
    g.route('https://**', lambda r: r.abort())
    g.goto(f'http://127.0.0.1:{srv.server_port}/index.html')
    g.wait_for_timeout(1000)
    g.evaluate("()=>{newProject('p');startSketch(Object.keys(PLANES)[0])}")
    g.wait_for_timeout(1000)
    print(g.evaluate("async()=>{await initCadKernel();return CADK.status+' '+CADK.message}"))
    g.evaluate("""()=>{activeSk().shapes=[{id:'r',type:'rect',x:0,y:0,w:40,h:20},{id:'c',type:'circle',cx:20,cy:10,r:4}];
      sel={k:'shape',sk:sketching,id:'r'};sels=[sel];startExtrude()}""")
    g.wait_for_timeout(1500)
    print('vista previa:', g.evaluate("M3.ts&&{dist:M3.ts.dist,err:M3.ts.err}"))
    g.evaluate("()=>{if(!M3.ts.dist){M3.ts.dist=10;tsPreview()}}")
    g.wait_for_timeout(1500)
    g.evaluate("tsApply()")
    g.wait_for_timeout(1000)
    print('cuerpos:', g.evaluate("project.bodies.length+' / solidos '+(project.solids||[]).length"))
    print('brep y volumen:', g.evaluate("(project.solids||[]).map(s=>[!!s.brep,SB[s.id]&&SB[s.id].volume])"))
    for fn in ('exportSTL', 'exportOBJ', 'exportGLB'):
        try:
            with g.expect_download(timeout=5000) as d:
                g.evaluate(fn + '()')
            data = pathlib.Path(d.value.path()).read_bytes(); print(fn, len(data), 'bytes', 'CON NaN' if b'NaN' in data else 'sin NaN')
        except Exception as e:
            print(fn, 'FALLA', str(e)[:150])
    g.reload(); g.wait_for_timeout(1000)
    print('tras recargar:', g.evaluate("async()=>{openProject(db.projects[0].id);await initCadKernel();await new Promise(r=>setTimeout(r,2000));return (project.solids||[]).map(s=>SB[s.id]&&{vol:SB[s.id].volume,err:SB[s.id].err})}"))
    print('errores:', errors)
