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

- **Estado**: variables globales (`board`, `current`, `next`, `score`, `dropInterval`, `animId`, etc.). `init()` reinicia la partida (arranca el bucle) y sirve para Jugar, Reiniciar y Jugar de nuevo: cualquier estado nuevo de partida debe resetearse ahí. Las preferencias de UI (`theme`, `skin`, `startLevel`) NO se resetean en `init()`. Al cargar NO se llama a `init()`: se dibuja el tablero vacío y se muestra el panel de inicio (`draw()` debe funcionar sin `current`).
- **Estados**: `state = 'start' | 'playing' | 'paused' | 'over'` (no hay `paused`/`gameOver`). Gravedad/teclas solo en `'playing'`.
- **Codificación de colores**: el índice 1–8 es a la vez tipo de pieza, valor de celda en `PIECES[n]` y en `board`, e índice en `COLORS`. `0` = vacío. Añadir una pieza exige tocar `PIECES`, `COLORS` y `COLORS_LIGHT` (`randomPiece()` usa `PIECES.length`). La tuerca (`NUT` = 8) tiene centro hueco; su aro (`drawNutHole()`) solo se dibuja en pieza actual, ghost y vista previa.
- **Ciclo de pieza**: `lockPiece()` → `merge()` → `clearLines()` → `spawn()`; `spawn()` llama a `endGame()` si la nueva pieza colisiona. Se entra desde tres sitios: gravedad en `loop()`, `softDrop()` y `hardDrop()`.
- **Bucle**: `requestAnimationFrame` con acumulador `dropAccum`. Pausa y game over cancelan `animId`; `resumeGame()` reasigna `lastTime` para no acumular el tiempo pausado. Nivel: `level = max(startLevel, ⌊lines/10⌋+1)`, `speedFor(level)` calcula `dropInterval`.
- **Teclado**: con overlay visible `keydown` solo atiende `P`/`Esc` (alternan pausa solo en `playing`/`paused`); ignora teclas de juego si el foco está en input/select/button. Tras reanudar, `resumeGuardUntil` (~150 ms) e `ignoreRepeatUntilKeyup` filtran teclas. Los botones hacen `blur()` tras click.
- **Skins**: `SKINS = {retro, neon, pastel, pixel}` con `{label, colors, colorsLight, drawBlock(ctx, px, py, size, color)}`; `drawBlock()`/`drawNutHole()` usan `palette()` y la skin activa (`currentSkin`, `data-skin` en `<html>`, `applySkin()`; script inline en `<head>` lo aplica antes de pintar). Las skins deben resetear `shadowBlur = 0` tras dibujar. Neon fija el fondo negro y `--grid` por CSS.
- **Records**: `localStorage 'tetrisRecords'` (`{scores:[{name,score,lines,level}], bestCombo, maxLines}`, top 5). `loadRecords()` valida (JSON corrupto → vacío); `renderRecords(container, highlightIdx)` pinta con `textContent` (nunca `innerHTML`). Combo (`combo`/`maxCombo`) se calcula en `clearLines()`. `endGame()` actualiza `bestCombo`/`maxLines` y muestra el formulario de nombre si entra en el top.
- **Render**: `draw()` redibuja el tablero entero cada frame (grid → celdas fijas → ghost → pieza actual). `drawNext()` solo se llama desde `spawn()`.
- **HUD**: no se actualiza en `draw()`; requiere `updateHUD()` explícito tras cambiar `score`, `lines` o `level`.
- **Overlay**: un único `#overlay` con tres paneles (`#panel-start`, `#panel-pause`, `#panel-gameover`, clase `hidden`); `showPanel(name)` muestra uno y `hideOverlay()` lo oculta.

## Acoplamientos entre archivos

- Cambiar `COLS`, `ROWS` o `BLOCK` obliga a ajustar `width`/`height` de `<canvas id="board">` en `index.html` (`COLS × BLOCK`, `ROWS × BLOCK`).
- `drawNext()` asume rejilla de 4×4 celdas de 30 px = `#next-canvas` 120×120.
- Controles documentados en cuatro sitios: listener `keydown` en `game.js`, lista lateral y lista del panel de pausa en `index.html`, tabla en `README.md`.
- Claves `localStorage` (`theme`, `skin`, `startLevel`, `tetrisRecords`, `lastName`) se documentan en `README.md`; el selector de skins se rellena desde `SKINS` y la lista de skins válidas se repite en el script inline de `<head>` (regex).
- `README.md` describe mecánicas y constantes (puntuación, fórmula de velocidad): actualizarlo si cambian.
