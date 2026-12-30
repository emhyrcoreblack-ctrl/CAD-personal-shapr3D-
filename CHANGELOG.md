# Changelog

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
