# Changelog

## v130 · 1 de enero de 2027

- OpenCascade y Three.js se cargan desde `vendor/` (con CDN de respaldo).
- Corregido: STL, OBJ y GLB no incluían los sólidos extruidos.
- Prueba automática del 3D en `tests/test_3d.py`.

## v129 · 1 de enero de 2027

- Cota de punto a línea (sirve para separar líneas paralelas).
- Pruebas automáticas de cotas en `tests/test_cotas.py`.

## v128 · 1 de enero de 2027

- Cota: tocar el centro de una línea acota su largo (antes iniciaba una cota entre puntos).
- Cota entre dos esquinas del mismo rectángulo.
- Eliminado código muerto que llamaba a una función inexistente (symCopy).
- Corregido el número de versión visible.
- Aviso cuando el navegador no puede guardar el proyecto.

## v127 · 1 de enero de 2027

- Boceto: al seleccionar un contorno con esquinas redondeadas ya no aparece un nodo por cada punto del arco. Solo se muestran los extremos de cada arco y los vértices reales.
- Lo mismo aplica a los puntos de imán (snap) del contorno.

## v126 · 1 de enero de 2027

- Miniatura y vista de respaldo Canvas: las aristas ocultas detrás del sólido ya no se dibujan. Se usa un buffer de profundidad, así el cuerpo se ve macizo y no como una jaula de alambre.

## v125 · 1 de enero de 2027

- La miniatura del proyecto se actualiza sola 1,2 segundos después de cada cambio (extruir, borrar, mover, deshacer) y al cerrar o ocultar la página.

## v124 · 1 de enero de 2027

- La detección de aristas suaves ahora funciona aunque OpenCascade devuelva las líneas rectas con muchos puntos. Antes esas aristas se quedaban dibujadas como rayas, también en la miniatura.

## v123 · 1 de enero de 2027

- Los filetes hechos en el boceto ya se extruyen como arcos exactos: el programa reconoce los puntos que muestrean un círculo y los convierte en un arco verdadero.
- Detección de aristas suaves más robusta: se basa en los triángulos vecinos de cada arista y no en la clasificación de caras planas.

## v122 · 1 de enero de 2027

- Las miniaturas de la pantalla de inicio ahora muestran los sólidos del proyecto, con sus esquinas redondeadas.
- La miniatura se actualiza al volver al inicio y cuando la página pasa a segundo plano.
- La tarjeta del proyecto cuenta los cuerpos reales y usa singular o plural.

## v121 · 1 de enero de 2027

- El botón de cubo (Alambre) ahora funciona en la vista 3D: oculta las caras y muestra solo las aristas, incluidas las ocultas. Al volver a tocarlo regresa la vista sólida.

## v120 · 1 de enero de 2027

- Geometría exacta en las extrusiones: arcos, rectángulos con esquinas redondeadas, ranuras y elipses generan superficies curvas reales y no facetas.
- Los contornos cerrados formados por líneas y arcos también se extruyen con arcos exactos.
- Mallado más fino y normales suavizadas entre facetas casi tangentes, para que las curvas se vean lisas.
- Las aristas de facetas casi coplanares ya no se dibujan como rayas.

## v119 · 1 de enero de 2027

- Ya no se crea un proyecto de ejemplo al recargar cuando borras todos los proyectos.
- El botón ＋ de la pantalla vacía ahora abre la ventana para crear un proyecto.

## v118 · 31 de diciembre de 2026

- Extrude con interfaz estilo Shapr3D: píldora de modo, columna Listo/Cancelar, chip de valor con insignia de resultado y segunda flecha para la inclinación.
- Apariencia de sólidos estilo Shapr3D: color de cuerpo claro y mate, iluminación suave de estudio y aristas oscuras finas.
- Vista previa de Restar con el resultado ya cortado y la herramienta en rojo translúcido; Unir muestra el resultado fusionado; Nuevo e Intersecar usan azul translúcido.
- Avisos bajo las opciones de Extrude cuando la opción no coincide con la operación.

## v117 · 31 de diciembre de 2026

- Nuevo gestor de elementos (Items) estilo Shapr3D en `js/07-items.js`: filtros, carpetas, selección múltiple, visibilidad, renombrar, zoom, duplicar, mover y eliminar.
- El ícono de capas abre y cierra el panel Items.
- Las carpetas se guardan con el proyecto y entran en deshacer/rehacer.
- Eliminada la pestaña de tabla junto al ícono de capas.
- Extrude con resultado automático (Auto).

## v115 · 30 de diciembre de 2026

### Kernel 3D

- Corregida la detección del archivo WASM de OpenCascade.
- Añadida carga con respaldo para builds ESM y UMD.
- Los mensajes de inicialización y error del kernel ahora son visibles dentro del editor 3D.
- Añadidas comprobaciones al desplazar caras y al extruir.
- Protegida la lectura de estadísticas cuando la selección está desactualizada.
- Los fallos al guardar B-Rep y al aplicar operaciones muestran un aviso visible.

### Organización

- Separado el CSS en `css/styles.css`.
- Dividido el JavaScript en seis archivos por responsabilidad.
- Añadidos README, arquitectura y este changelog.
- Verificada la sintaxis de todos los módulos con `node --check`.

## v114

- Versión base con boceto 2D, restricciones, extrusión, OpenCascade y visor 3D.
