# Arquitectura

## Orden de carga

Los archivos se ejecutan en este orden y comparten el ámbito global:

| Archivo | Responsabilidad |
|---|---|
| `js/01-core.js` | Utilidades matemáticas, vectores, geometría 2D, muestreo de formas y render base. |
| `js/02-state-view.js` | Estado global, almacenamiento, inicio, apertura de proyectos, cámara, cubo de vistas y picking. |
| `js/03-sketch.js` | Puntos y handles, calculadora, intersecciones, recorte, filete, offset, restricciones y solver. |
| `js/04-sketch-tools.js` | Gestos, modo boceto, barra contextual, tarjeta de propiedades, elementos, menús, exportación, inicio y ajustes. |
| `js/05-kernel.js` | OpenCascade, sólidos B-Rep, malla, selección 3D, extrusión, booleanas, WebGL y respaldo Canvas. |
| `js/07-items.js` | Gestor de elementos (Items): lista, filtros, carpetas, selección múltiple y menú contextual. Se carga después de `06-main.js`. |
| `js/06-main.js` | Interfaz Shapr3D, carrusel de herramientas, enrutador de acciones e inicialización final. |

## Estado compartido principal

- `db`: proyectos guardados en `localStorage`.
- `project`: proyecto abierto.
- `sketching`: boceto activo o `null`.
- `sel`, `sels`: selección 2D.
- `M3`: estado del modelador 3D, incluyendo `M3.sel` y `M3.ts`.
- `SB`: cuerpos 3D en memoria, indexados por id.
- `CADK`: estado del kernel OpenCascade.
- `GLV`: estado del visor Three.js.

## Reglas para seguir construyendo

1. No cambies el orden de los scripts sin revisar dependencias.
2. Las funciones nuevas deben declararse antes de la inicialización final o dentro del archivo correspondiente.
3. Todo cambio en geometría debe probarse también al recargar la página, porque los cuerpos se reconstruyen desde B-Rep.
4. Los errores del kernel deben mostrarse con `toast(mensaje, duración, true)` para que sean visibles dentro del editor 3D.
5. No guardes estado crítico solo en memoria: añádelo a `project` y a `snapshot()` si debe entrar en deshacer/rehacer.
6. Las operaciones que modifican cuerpos deben pasar por `m3Commit()` para conservar el historial.

## Flujo de extrusión

1. `startExtrude()` resuelve el perfil y los huecos.
2. `tsPreview()` genera la geometría de vista previa y las booleanas.
3. `tsApply()` confirma con `m3Commit()`.
4. `addBody()` o `replaceBody()` actualizan `project.solids` y `SB`.
5. `brepWrite()` guarda la geometría para reconstruirla al recargar.

## Persistencia 3D

Cada cuerpo guarda su B-Rep como texto dentro de `project.solids`. Al abrir un proyecto, `rebuildAll()` lee el B-Rep, valida el sólido, calcula volumen y genera la malla. Si un B-Rep falla, el cuerpo queda marcado con `b.err` y se muestra el problema en el panel de elementos.
