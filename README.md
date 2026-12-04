# Tetris

Implementación del clásico **Tetris** en JavaScript vanilla, usando HTML5 Canvas y CSS. Sin dependencias externas, sin frameworks, sin proceso de build: solo abrir y jugar.

![Tech](https://img.shields.io/badge/HTML5-Canvas-orange)
![Tech](https://img.shields.io/badge/CSS3-blueviolet)
![Tech](https://img.shields.io/badge/JavaScript-Vanilla-yellow)

---

## Tabla de contenidos

- [Tetris](#tetris)
  - [Tabla de contenidos](#tabla-de-contenidos)
  - [Qué hace el proyecto](#qué-hace-el-proyecto)
  - [Cómo ejecutar el juego](#cómo-ejecutar-el-juego)
    - [Opción 1: abrir el archivo directamente](#opción-1-abrir-el-archivo-directamente)
    - [Opción 2: servidor local (recomendado)](#opción-2-servidor-local-recomendado)
  - [Controles](#controles)
  - [Cómo funciona](#cómo-funciona)
    - [1. `index.html`](#1-indexhtml)
    - [2. `style.css`](#2-stylecss)
    - [3. `game.js`](#3-gamejs)
    - [Flujo del juego](#flujo-del-juego)
  - [Tecnologías](#tecnologías)
  - [Estructura del proyecto](#estructura-del-proyecto)
  - [Personalización](#personalización)
  - [Licencia](#licencia)

---

## Qué hace el proyecto

Es una versión jugable del Tetris clásico con todas las mecánicas que esperarías:

- Tablero de **10 × 20** celdas.
- Las **7 piezas estándar** (I, O, T, S, Z, J, L) con colores diferenciados.
- Pieza reto **Tuerca**: anillo de 3 × 3 con el centro vacío (marcado con un aro mientras cae). Al fijarse deja un hueco encerrado que complica completar líneas. Sale con la misma probabilidad que las demás (1/8).
- **Rotación** con _wall kicks_ básicos (pequeños desplazamientos para que la pieza pueda rotar pegada a la pared).
- **Soft drop** (bajada acelerada) y **hard drop** (caída instantánea).
- **Pieza fantasma** (_ghost piece_): muestra dónde aterrizará la pieza actual.
- **Vista previa** de la siguiente pieza.
- **Sistema de puntuación** clásico de Tetris (100 / 300 / 500 / 800 multiplicado por nivel).
- **Niveles** que aumentan cada 10 líneas y aceleran la caída.
- **Pantalla de inicio** con botón **Jugar** y la tabla de records. El juego no arranca hasta pulsarlo.
- **Menú de pausa** (`P` o `Esc`): **Reanudar**, **Reiniciar** (sin recargar), **Ver controles** y **Nivel inicial** (1–10, se aplica al reiniciar o en la próxima partida). Mientras el menú está abierto se bloquean los controles de juego, y al reanudar se ignoran las teclas ~150 ms (y las repeticiones de una tecla mantenida) para evitar movimientos accidentales.
- **Tabla de records local**: top 5 con nombre (hasta 12 caracteres, "Anónimo" si se deja vacío), más **mejor combo** (piezas consecutivas que limpian ≥ 1 línea) y **líneas máximas**. Se muestra en la pantalla de inicio y en el Game Over (con la fila nueva resaltada); botón **Borrar records** en el inicio.
- **Skins**: Retro (por defecto), Neon (fondo negro y _glow_ con `shadowBlur`), Pastel (colores suaves y esquinas redondeadas) y Pixel art (textura por bloque). Se cambian con el selector junto al botón de tema, sin recargar.
- **Game Over** con opción de guardar record y jugar de nuevo.
- **Tema claro / oscuro** con botón en pantalla. Por defecto es oscuro, respeta `prefers-color-scheme` y recuerda la elección en `localStorage` (clave `theme`).

Claves de `localStorage`: `theme`, `skin`, `startLevel`, `tetrisRecords` (`{ scores:[{name,score,lines,level}], bestCombo, maxLines }`) y `lastName`.

---

## Cómo ejecutar el juego

No hay nada que instalar ni compilar. Tienes dos opciones:

### Opción 1: abrir el archivo directamente

```bash
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

### Opción 2: servidor local (recomendado)

Cualquier servidor estático funciona. Algunos ejemplos:

```bash
# Con Python 3
python3 -m http.server 8000

# Con Node.js (npx)
npx serve .

# Con PHP
php -S localhost:8000
```

Después abre `http://localhost:8000` en el navegador.

---

## Controles

| Tecla     | Acción                            |
| --------- | --------------------------------- |
| `←` / `→` | Mover la pieza horizontalmente    |
| `↑` o `X` | Rotar la pieza en sentido horario |
| `↓`       | Soft drop (bajar más rápido)      |
| `Espacio` | Hard drop (caída instantánea)     |
| `P` / `Esc` | Pausar (abre el menú) / reanudar |

Con el menú abierto el resto de teclas se ignoran. El botón **Modo claro / Modo oscuro** y el selector de **Skin** (solo con ratón o toque, sin atajo de teclado) cambian la apariencia.

---

## Cómo funciona

El juego se compone de tres archivos que cooperan:

### 1. `index.html`

Define la estructura visual:

- Un `<canvas id="board">` de **300 × 600** píxeles donde se renderiza el tablero.
- Un panel lateral con `SCORE`, `LINES`, `LEVEL`, vista de la siguiente pieza y la lista de controles.
- Un overlay con tres paneles (`#panel-start`, `#panel-pause`, `#panel-gameover`); solo uno visible a la vez.

### 2. `style.css`

Aporta el aspecto visual con estética _dark / retro arcade_ (con tema claro alternativo mediante variables CSS y `data-theme`, y ajustes por skin con `data-skin`): fondo oscuro, tipografía monoespaciada para los marcadores y _backdrop blur_ en los overlays.

### 3. `game.js`

Contiene toda la lógica del juego. A grandes rasgos:

- **Modelo del tablero**: una matriz `ROWS × COLS` donde cada celda guarda `0` (vacía) o un índice de color (1–8) que identifica la pieza.
- **Piezas**: definidas como matrices cuadradas. Para rotar se calcula la transposición + reverso de filas (`rotateCW`).
- **Detección de colisiones** (`collide`): comprueba que ninguna celda de la pieza salga del tablero ni se solape con bloques ya fijados.
- **Wall kicks** (`tryRotate`): si la rotación choca, intenta desplazar la pieza ±1 y ±2 columnas antes de descartar el giro.
- **Game loop** (`loop`): basado en `requestAnimationFrame`, acumula el tiempo transcurrido y baja la pieza una fila cuando se supera `dropInterval`.
- **Limpieza de líneas** (`clearLines`): recorre el tablero de abajo hacia arriba; cada fila completa se elimina y se inserta una vacía en la cima.
- **Puntuación**: usa la tabla clásica `[0, 100, 300, 500, 800]` multiplicada por el nivel actual; el hard drop suma 2 puntos por celda recorrida y el soft drop 1 punto por fila.
- **Nivel y velocidad**: `level = max(nivelInicial, ⌊líneas / 10⌋ + 1)`; la velocidad de caída es `max(100, 1000 − (level − 1) × 90)` milisegundos (también al arrancar con nivel inicial > 1).
- **Estado** (`state`): `'start' | 'playing' | 'paused' | 'over'`. `init()` reinicia la partida; las preferencias (tema, skin, nivel inicial) no se resetean.
- **Skins** (`SKINS`): cada una con paletas y su propia función `drawBlock`; `drawBlock` genérico delega en la skin activa.
- **Records** (`loadRecords`, `renderRecords`, `endGame`): lectura validada (JSON corrupto → vacío); los nombres se pintan con `textContent`.
- **Ghost piece** (`ghostY`): proyecta la posición final de la pieza actual hacia abajo y la dibuja con `globalAlpha = 0.2`.

### Flujo del juego

```
carga → tablero vacío + panel de inicio → botón Jugar
init()
  ├─ createBoard()                  → matriz vacía
  ├─ next = randomPiece()
  ├─ spawn()                        → mueve next a current y genera nueva next
  └─ requestAnimationFrame(loop)
        ↓
   loop(timestamp)
     ├─ acumula dt
     ├─ si dt ≥ dropInterval → baja la pieza o llama a lockPiece()
     ├─ draw()  (grid + tablero + ghost + pieza actual)
     └─ requestAnimationFrame(loop)

   keydown → mover / rotar / soft-drop / hard-drop / pausa (Esc o P → menú)
```

Cuando una pieza recién generada ya colisiona al aparecer (`spawn`), se dispara `endGame()` y se muestra el panel de **Game Over** (con formulario de nombre si la puntuación entra en el top 5).

---

## Tecnologías

- **HTML5** — marcado y dos elementos `<canvas>` (tablero y vista previa).
- **CSS3** — _flexbox_, variables de color, `backdrop-filter` y `box-shadow`.
- **JavaScript (ES6+) vanilla** — `const`/`let`, _arrow functions_, _spread operator_, `Array.from`, _template literals_…
- **Canvas 2D API** — para todo el renderizado del juego.
- **`requestAnimationFrame`** — para el bucle de juego sincronizado con el navegador.

**Sin dependencias.** No hay `package.json`, ni bundler, ni transpilador.

---

## Estructura del proyecto

```
03-tetris/
├── index.html      # Estructura del DOM y canvas
├── style.css       # Estilos del juego (temas dark y light, skins)
├── game.js         # Lógica: juego, estados, menú de pausa, records y skins (~700 líneas)
└── README.md
```

---

## Personalización

Algunos parámetros fáciles de tunear en `game.js`:

| Constante      | Significado                              | Por defecto           |
| -------------- | ---------------------------------------- | --------------------- |
| `COLS`         | Columnas del tablero                     | `10`                  |
| `ROWS`         | Filas del tablero                        | `20`                  |
| `BLOCK`        | Tamaño en píxeles de cada celda          | `30`                  |
| `SKINS`        | Skins (paletas + función de dibujo)      | retro, neon, pastel, pixel |
| `COLORS`       | Paleta de piezas Retro (tema oscuro)     | 8 colores             |
| `COLORS_LIGHT` | Paleta de piezas (tema claro)            | 8 colores             |
| `LINE_SCORES`  | Puntos por 1, 2, 3 o 4 líneas eliminadas | `[0,100,300,500,800]` |
| `dropInterval` | Velocidad de caída en ms (según nivel)   | `1000` (nivel 1)      |

> Si cambias `COLS`, `ROWS` o `BLOCK`, recuerda ajustar también `width` y `height` del `<canvas id="board">` en `index.html` para que coincida (`COLS × BLOCK` × `ROWS × BLOCK`).

---

## Licencia

Proyecto de uso libre con fines educativos y de práctica.
