# CAD Personal

Aplicación web de CAD personal para bocetos 2D y modelado 3D. Funciona sin instalación, sin servidor y guarda los proyectos en el almacenamiento local del navegador.

## Estado actual

- Boceto 2D con líneas, arcos, círculos, rectángulos, elipses, polígonos, ranuras, splines y texto.
- Cotas, restricciones, recorte, extensión, filete, chaflán, equidistancia, espejo, patrón y transformaciones.
- Modelado 3D con extrusión, operaciones booleanas, desplazamiento de caras y kernel OpenCascade B-Rep.
- Visor WebGL con Three.js y respaldo automático en Canvas 2D.
- Exportación a STL, OBJ, GLB, PNG y proyecto JSON.
- Interfaz táctil inspirada en Shapr3D.

## Estructura del repositorio

```
.
├── index.html
├── css/
│   └── styles.css
├── js/
│   ├── 01-core.js
│   ├── 02-state-view.js
│   ├── 03-sketch.js
│   ├── 04-sketch-tools.js
│   ├── 05-kernel.js
│   ├── 06-main.js
│   └── 07-items.js
├── docs/
│   └── ARQUITECTURA.md
├── CHANGELOG.md
└── README.md
```

Los scripts son clásicos y se cargan en orden con `defer`. Comparten el mismo ámbito global, por lo que **el orden de los archivos es obligatorio**.

## Cómo ejecutarlo

No necesita compilación ni dependencias instaladas.

1. Descarga o clona el repositorio.
2. Abre `index.html` en un navegador moderno.
3. Para el motor 3D, permite la descarga de OpenCascade y Three.js desde el CDN.

También puedes servirlo con cualquier servidor estático:

```bash
python3 -m http.server 8080
```

Y abrir `http://localhost:8080`.

## Publicarlo en GitHub Pages

1. Sube todos los archivos manteniendo la estructura de carpetas.
2. En GitHub entra en **Settings → Pages**.
3. En **Build and deployment** elige **Deploy from a branch**.
4. Selecciona la rama `main` y la carpeta `/ (root)`.
5. Guarda y espera a que GitHub publique el sitio.

## Datos y respaldo

Los proyectos se guardan en `localStorage` con la clave `cadPersonal.v4`. Desde **Ajustes → Copia de seguridad** puedes exportar todos los proyectos a JSON. Haz una copia antes de borrar datos del navegador o cambiar de dispositivo.

## Dependencias externas

- [OpenCascade.js](https://opencascade.js.org/) para geometría B-Rep.
- [Three.js](https://threejs.org/) para el visor WebGL.

Ambas se cargan desde CDN. Sin conexión, el boceto 2D sigue funcionando, pero el modelado 3D y el visor WebGL pueden no estar disponibles.

## Desarrollo

Antes de modificar código:

1. Lee `docs/ARQUITECTURA.md`.
2. Respeta el orden de los scripts en `index.html`.
3. Comprueba la sintaxis de cada archivo con `node --check js/archivo.js`.
4. Prueba crear un proyecto, dibujar, extruir y recargar la página para verificar la persistencia.

## Licencia

Uso personal. Añade una licencia si vas a publicar el proyecto como código abierto.
