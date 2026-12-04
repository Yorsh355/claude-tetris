# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Tetris en JavaScript vanilla + Canvas 2D. Sin dependencias, `package.json`, build, linter ni tests. Mantenerlo así salvo petición explícita. UI y README en español.

## Comandos

```powershell
start index.html               # abrir directo
python -m http.server 8000     # o: npx serve .   → http://localhost:8000
node --check game.js           # solo sintaxis
```

Verificación de cambios: manual en navegador.

## Arquitectura (`game.js`)

Script clásico (no módulo) cargado al final de `<body>`; termina llamando a `init()`.

- **Estado**: variables globales (`board`, `current`, `next`, `score`, `dropInterval`, `animId`, etc.). `init()` reinicia todo y sirve también para el botón de reinicio: cualquier estado nuevo debe resetearse ahí.
- **Codificación de colores**: el índice 1–8 es a la vez tipo de pieza, valor de celda en `PIECES[n]` y en `board`, e índice en `COLORS`. `0` = vacío. Añadir una pieza exige tocar `PIECES`, `COLORS` y `COLORS_LIGHT` (`randomPiece()` usa `PIECES.length`). La tuerca (`NUT` = 8) tiene centro hueco; su aro (`drawNutHole()`) solo se dibuja en pieza actual, ghost y vista previa.
- **Ciclo de pieza**: `lockPiece()` → `merge()` → `clearLines()` → `spawn()`; `spawn()` llama a `endGame()` si la nueva pieza colisiona. Se entra desde tres sitios: gravedad en `loop()`, `softDrop()` y `hardDrop()`.
- **Bucle**: `requestAnimationFrame` con acumulador `dropAccum`. Pausa y game over cancelan `animId`; al reanudar hay que reasignar `lastTime` para no acumular el tiempo pausado.
- **Render**: `draw()` redibuja el tablero entero cada frame (grid → celdas fijas → ghost → pieza actual). `drawNext()` solo se llama desde `spawn()`.
- **HUD**: no se actualiza en `draw()`; requiere `updateHUD()` explícito tras cambiar `score`, `lines` o `level`.
- **Overlay**: `#overlay` solo para GAME OVER; la pausa usa `#pause-menu` propio (bloque `// ---- Menú de pausa ----`, clase `hidden`). `startLevel` es preferencia UI (localStorage) y no se resetea en `init()`.

## Acoplamientos entre archivos

- Cambiar `COLS`, `ROWS` o `BLOCK` obliga a ajustar `width`/`height` de `<canvas id="board">` en `index.html` (`COLS × BLOCK`, `ROWS × BLOCK`).
- `drawNext()` asume rejilla de 4×4 celdas de 30 px = `#next-canvas` 120×120.
- Controles documentados en tres sitios: listener `keydown` en `game.js`, lista en `index.html`, tabla en `README.md`.
- `README.md` describe mecánicas y constantes (puntuación, fórmula de velocidad): actualizarlo si cambian.
