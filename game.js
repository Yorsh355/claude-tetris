'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - azul pálido
  '#ffb74d', // L - orange
  '#b0bec5', // N - tuerca, gris metálico
];

// Paleta más saturada para fondo claro (mismo orden/índices 1–8)
const COLORS_LIGHT = [
  null,
  '#00acc1', // I
  '#f9a825', // O
  '#8e24aa', // T
  '#43a047', // S
  '#e53935', // Z
  '#1e88e5', // J
  '#fb8c00', // L
  '#607d8b', // N
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[8,8,8],[8,0,8],[8,8,8]],                  // N - tuerca (centro hueco)
];

const NUT = 8;

const LINE_SCORES = [0, 100, 300, 500, 800];

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const panels = {
  start: document.getElementById('panel-start'),
  pause: document.getElementById('panel-pause'),
  gameover: document.getElementById('panel-gameover'),
};
const playBtn = document.getElementById('play-btn');
const resetRecordsBtn = document.getElementById('reset-records-btn');
const recordsStartEl = document.getElementById('records-start');
const recordsOverEl = document.getElementById('records-over');
const resumeBtn = document.getElementById('resume-btn');
const restartBtn = document.getElementById('restart-btn');
const controlsBtn = document.getElementById('controls-btn');
const pauseControlsEl = document.getElementById('pause-controls');
const startLevelSelect = document.getElementById('start-level');
const goScoreEl = document.getElementById('go-score');
const newRecordEl = document.getElementById('new-record');
const nameInput = document.getElementById('name-input');
const saveRecordBtn = document.getElementById('save-record-btn');
const againBtn = document.getElementById('again-btn');
const themeBtn = document.getElementById('theme-toggle');
const skinSelect = document.getElementById('skin-select');

// state: 'start' | 'playing' | 'paused' | 'over'
let board, current, next, score, lines, level, state, lastTime, dropAccum, dropInterval, animId;
let combo, maxCombo;
let gameStartLevel = 1; // nivel inicial fijado al arrancar la partida en curso

// Preferencias de UI/ajustes: NO se resetean en init()
let startLevel = 1;
let resumeGuardUntil = 0;       // ms (performance.now) hasta el que se ignoran teclas de juego tras reanudar
let ignoreRepeatUntilKeyup = false;

const RESUME_GUARD_MS = 150;
const MAX_NAME = 12;

function speedFor(lv) {
  return Math.max(100, 1000 - (lv - 1) * 90);
}

function lsGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
function lsSet(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* almacenamiento no disponible */ }
}

// ---- Tema (claro/oscuro) ----
// El tema es preferencia de UI: no se resetea en init(). El atributo data-theme lo fija
// un script inline en <head> (guardado en localStorage > prefers-color-scheme > oscuro).
let gridColor;

function isLight() {
  return document.documentElement.dataset.theme === 'light';
}

function refreshGridColor() {
  gridColor = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim();
}

// Redibuja tablero y vista previa (con el bucle parado nadie lo hace)
function redrawAll() {
  if (board) draw();
  if (next) drawNext();
}

function applyTheme(theme, persist) {
  document.documentElement.dataset.theme = theme;
  if (persist) lsSet('theme', theme);
  refreshGridColor();
  themeBtn.setAttribute('aria-pressed', String(isLight()));
  themeBtn.textContent = isLight() ? '☾ Modo oscuro' : '☀ Modo claro';
  redrawAll();
}

// ---- Skins ----
// Cada skin: label, paletas (índices 1–8 como COLORS) y drawBlock(ctx, px, py, size, color).
// Preferencia de UI (localStorage 'skin'): no se resetea en init().
function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

const NEON_COLORS = [null, '#00e5ff', '#ffee00', '#d500f9', '#00ff6a', '#ff1744', '#2979ff', '#ff9100', '#cfd8dc'];
const PASTEL_COLORS = [null, '#a8e6ef', '#fff1a8', '#d7b8f0', '#b8e6bd', '#f7b6b6', '#b3d1f7', '#fcd4a3', '#cfd8dc'];
const PASTEL_COLORS_LIGHT = [null, '#7fd0dc', '#f5dc7a', '#bb92dd', '#8fd197', '#ee9494', '#8db8ee', '#f6b878', '#aab6bd'];

const SKINS = {
  retro: {
    label: 'Retro',
    colors: COLORS,
    colorsLight: COLORS_LIGHT,
    drawBlock(c, px, py, size, color) {
      c.fillStyle = color;
      c.fillRect(px + 1, py + 1, size - 2, size - 2);
      c.fillStyle = isLight() ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.12)';
      c.fillRect(px + 1, py + 1, size - 2, 4);
    },
  },
  neon: {
    label: 'Neon',
    colors: NEON_COLORS,
    colorsLight: NEON_COLORS, // el canvas es negro en ambos temas
    drawBlock(c, px, py, size, color) {
      c.shadowColor = color;
      c.shadowBlur = 12;
      c.fillStyle = color;
      c.fillRect(px + 2, py + 2, size - 4, size - 4);
      c.shadowBlur = 0;
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(px + 2, py + 2, size - 4, 3);
    },
  },
  pastel: {
    label: 'Pastel',
    colors: PASTEL_COLORS,
    colorsLight: PASTEL_COLORS_LIGHT,
    drawBlock(c, px, py, size, color) {
      c.fillStyle = color;
      roundRectPath(c, px + 1, py + 1, size - 2, size - 2, 6);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.4)';
      roundRectPath(c, px + 5, py + 4, size - 10, 5, 2.5);
      c.fill();
    },
  },
  pixel: {
    label: 'Pixel art',
    colors: COLORS,
    colorsLight: COLORS_LIGHT,
    drawBlock(c, px, py, size, color) {
      const s = size - 2, x0 = px + 1, y0 = py + 1;
      const u = Math.max(4, Math.floor(s / 6));
      const n = Math.ceil(s / u);
      c.fillStyle = color;
      c.fillRect(x0, y0, s, s);
      // textura determinista de sub-cuadros con luz y sombra
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const v = (i * 3 + j * 5 + i * j) % 7;
          if (v > 1) continue;
          c.fillStyle = v === 0 ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.22)';
          c.fillRect(x0 + i * u, y0 + j * u, Math.min(u, s - i * u), Math.min(u, s - j * u));
        }
      }
      c.strokeStyle = 'rgba(0,0,0,0.45)';
      c.lineWidth = 1;
      c.strokeRect(x0 + 0.5, y0 + 0.5, s - 1, s - 1);
    },
  },
};

let currentSkin = 'retro';

function palette() {
  const sk = SKINS[currentSkin];
  return isLight() ? sk.colorsLight : sk.colors;
}

function applySkin(name, persist) {
  if (!SKINS[name]) name = 'retro';
  currentSkin = name;
  document.documentElement.dataset.skin = name;
  if (persist) lsSet('skin', name);
  skinSelect.value = name;
  refreshGridColor();
  redrawAll();
}

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * (PIECES.length - 1)) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  // Combo: piezas consecutivas que limpian al menos una línea
  if (cleared) {
    combo++;
    if (combo > maxCombo) maxCombo = combo;
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.max(gameStartLevel, Math.floor(lines / 10) + 1);
    dropInterval = speedFor(level);
    updateHUD();
  } else {
    combo = 0;
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  context.globalAlpha = alpha ?? 1;
  SKINS[currentSkin].drawBlock(context, x * size, y * size, size, palette()[colorIndex]);
  context.globalAlpha = 1;
}

// Aro sobre el hueco central de la tuerca; (x, y) es la celda del hueco.
// Solo decora piezas en juego y vista previa: en el tablero el hueco es una celda vacía.
function drawNutHole(context, x, y, size, alpha) {
  const color = palette()[NUT];
  context.globalAlpha = alpha ?? 1;
  context.strokeStyle = color;
  context.lineWidth = 3;
  if (currentSkin === 'neon') {
    context.shadowColor = color;
    context.shadowBlur = 10;
  }
  context.beginPath();
  context.arc((x + 0.5) * size, (y + 0.5) * size, size * 0.35, 0, Math.PI * 2);
  context.stroke();
  context.shadowBlur = 0;
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  if (!board) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // Sin pieza (pantalla de inicio) o en game over (la pieza actual no cabe y se
  // superpondría a las fijas): solo tablero
  if (!current || state === 'over') return;

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);
  if (current.type === NUT) drawNutHole(ctx, current.x + 1, gy + 1, BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
  if (current.type === NUT) drawNutHole(ctx, current.x + 1, current.y + 1, BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
  if (next.type === NUT) drawNutHole(nextCtx, offX + 1, offY + 1, NB);
}

// ---- Records ----
const RECORDS_KEY = 'tetrisRecords';
const MAX_SCORES = 5;

function emptyRecords() {
  return { scores: [], bestCombo: 0, maxLines: 0 };
}

function loadRecords() {
  try {
    const d = JSON.parse(localStorage.getItem(RECORDS_KEY));
    if (!d || typeof d !== 'object' || !Array.isArray(d.scores)) return emptyRecords();
    const scores = d.scores
      .filter(r => r && typeof r.name === 'string' && Number.isFinite(r.score))
      .map(r => ({
        name: r.name.slice(0, MAX_NAME),
        score: r.score,
        lines: Number.isFinite(r.lines) ? r.lines : 0,
        level: Number.isFinite(r.level) ? r.level : 1,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_SCORES);
    return {
      scores,
      bestCombo: Number.isFinite(d.bestCombo) ? d.bestCombo : 0,
      maxLines: Number.isFinite(d.maxLines) ? d.maxLines : 0,
    };
  } catch (e) {
    return emptyRecords();
  }
}

function saveRecords(rec) {
  lsSet(RECORDS_KEY, JSON.stringify(rec));
}

function el(tag, text, className) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text; // nunca innerHTML: los nombres son entrada del usuario
  if (className) n.className = className;
  return n;
}

function renderRecords(container, highlightIdx) {
  const rec = loadRecords();
  container.replaceChildren();
  container.appendChild(el('h3', 'MEJORES PUNTUACIONES'));
  if (!rec.scores.length) {
    container.appendChild(el('p', 'Aún no hay records', 'records-empty'));
  } else {
    const table = el('table', undefined, 'records-table');
    rec.scores.forEach((r, i) => {
      const tr = el('tr', undefined, i === highlightIdx ? 'highlight' : '');
      tr.appendChild(el('td', String(i + 1)));
      tr.appendChild(el('td', r.name, 'rec-name'));
      tr.appendChild(el('td', r.score.toLocaleString(), 'rec-score'));
      tr.appendChild(el('td', `${r.lines} L`, 'rec-lines'));
      table.appendChild(tr);
    });
    container.appendChild(table);
  }
  const extra = el('div', undefined, 'records-extra');
  extra.appendChild(el('span', `Mejor combo: ${rec.bestCombo}`));
  extra.appendChild(el('span', `Máx. líneas: ${rec.maxLines}`));
  container.appendChild(extra);
}

// ---- Overlay / paneles ----
function showPanel(name) {
  for (const key in panels) panels[key].classList.toggle('hidden', key !== name);
  overlay.classList.remove('hidden');
  if (name === 'start') renderRecords(recordsStartEl, -1);
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

function endGame() {
  state = 'over';
  cancelAnimationFrame(animId);
  draw(); // muestra el tablero final, incluida la última pieza fijada

  const rec = loadRecords();
  rec.bestCombo = Math.max(rec.bestCombo, maxCombo);
  rec.maxLines = Math.max(rec.maxLines, lines);
  saveRecords(rec);

  goScoreEl.textContent = `Puntuación: ${score.toLocaleString()} · Líneas: ${lines} · Combo: ${maxCombo}`;
  const qualifies = score > 0 &&
    (rec.scores.length < MAX_SCORES || score > rec.scores[rec.scores.length - 1].score);
  newRecordEl.classList.toggle('hidden', !qualifies);
  if (qualifies) {
    nameInput.value = (lsGet('lastName') || '').slice(0, MAX_NAME);
    saveRecordBtn.disabled = false;
  }
  renderRecords(recordsOverEl, -1);
  showPanel('gameover');
  if (qualifies) { nameInput.focus(); nameInput.select(); }
}

function saveCurrentRecord() {
  if (saveRecordBtn.disabled) return;
  saveRecordBtn.disabled = true;
  const name = nameInput.value.trim().slice(0, MAX_NAME) || 'Anónimo';
  lsSet('lastName', name);
  const rec = loadRecords();
  const entry = { name, score, lines, level };
  rec.scores.push(entry);
  rec.scores.sort((a, b) => b.score - a.score); // estable: a igual puntuación queda detrás
  rec.scores = rec.scores.slice(0, MAX_SCORES);
  saveRecords(rec);
  newRecordEl.classList.add('hidden');
  renderRecords(recordsOverEl, rec.scores.findIndex(r => r === entry));
  nameInput.blur();
}

function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  cancelAnimationFrame(animId);
  startLevelSelect.value = String(startLevel);
  pauseControlsEl.classList.add('hidden');
  controlsBtn.setAttribute('aria-expanded', 'false');
  showPanel('pause');
}

function resumeGame() {
  if (state !== 'paused') return;
  state = 'playing';
  hideOverlay();
  // Evita movimientos accidentales al volver: teclas de juego ignoradas un instante
  // y repeticiones de una tecla mantenida durante la pausa
  resumeGuardUntil = performance.now() + RESUME_GUARD_MS;
  ignoreRepeatUntilKeyup = true;
  lastTime = performance.now();
  animId = requestAnimationFrame(loop);
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  // endGame() puede haberse llamado en este mismo frame: su cancelAnimationFrame no
  // detiene el frame en ejecución, así que no hay que programar el siguiente
  if (state === 'playing') animId = requestAnimationFrame(loop);
}

// Reinicia el estado de partida (no las preferencias: tema, skin, startLevel) y arranca el bucle
function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  gameStartLevel = startLevel;
  level = gameStartLevel;
  combo = 0;
  maxCombo = 0;
  state = 'playing';
  dropInterval = speedFor(level);
  dropAccum = 0;
  lastTime = performance.now();
  resumeGuardUntil = 0;
  ignoreRepeatUntilKeyup = false;
  next = randomPiece();
  spawn();
  updateHUD();
  hideOverlay();
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'KeyX', 'Space'];

document.addEventListener('keydown', e => {
  const tag = e.target && e.target.tagName;
  const inTextField = tag === 'INPUT' || tag === 'TEXTAREA';
  const inField = inTextField || tag === 'SELECT' || tag === 'BUTTON';

  if (e.code === 'Escape' && tag === 'SELECT') return; // Esc cierra el desplegable
  if (e.code === 'Escape' || (e.code === 'KeyP' && !inTextField)) {
    if (state === 'playing' || state === 'paused') {
      e.preventDefault();
      if (e.repeat) return;
      if (state === 'playing') pauseGame(); else resumeGame();
    }
    return;
  }
  // Con menú abierto (start/paused/over) se ignora todo lo demás
  if (state !== 'playing' || inField) return;
  if (!GAME_KEYS.includes(e.code)) return;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (performance.now() < resumeGuardUntil) return;
  if (ignoreRepeatUntilKeyup) {
    if (e.repeat) return;
    ignoreRepeatUntilKeyup = false;
  }
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      hardDrop();
      break;
  }
  updateHUD();
});

document.addEventListener('keyup', e => {
  if (GAME_KEYS.includes(e.code)) ignoreRepeatUntilKeyup = false;
});

// Botones: blur() para que Espacio no los reactive
function onClick(btn, fn) {
  btn.addEventListener('click', () => { btn.blur(); fn(); });
}

onClick(playBtn, init);
onClick(againBtn, init);
onClick(restartBtn, init);
onClick(resumeBtn, resumeGame);
onClick(controlsBtn, () => {
  const hidden = pauseControlsEl.classList.toggle('hidden');
  controlsBtn.setAttribute('aria-expanded', String(!hidden));
});
onClick(resetRecordsBtn, () => {
  if (!confirm('¿Borrar todos los records?')) return;
  try { localStorage.removeItem(RECORDS_KEY); } catch (e) {}
  renderRecords(recordsStartEl, -1);
});
onClick(saveRecordBtn, saveCurrentRecord);
nameInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); saveCurrentRecord(); }
});

startLevelSelect.addEventListener('change', () => {
  const n = parseInt(startLevelSelect.value, 10);
  startLevel = n >= 1 && n <= 10 ? n : 1;
  lsSet('startLevel', String(startLevel));
  startLevelSelect.blur();
});

themeBtn.addEventListener('click', () => {
  applyTheme(isLight() ? 'dark' : 'light', true);
  themeBtn.blur(); // evita que Espacio vuelva a activar el botón
});

skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value, true);
  skinSelect.blur();
});

// Si el usuario no ha elegido tema, seguir los cambios del sistema
window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => {
  if (!lsGet('theme')) applyTheme(e.matches ? 'light' : 'dark', false);
});

// ---- Arranque: tablero vacío + pantalla de inicio (el bucle empieza con Jugar) ----
for (const k in SKINS) {
  const opt = document.createElement('option');
  opt.value = k;
  opt.textContent = SKINS[k].label;
  skinSelect.appendChild(opt);
}
const savedLevel = parseInt(lsGet('startLevel'), 10);
startLevel = savedLevel >= 1 && savedLevel <= 10 ? savedLevel : 1;
startLevelSelect.value = String(startLevel);

board = createBoard();
state = 'start';
applyTheme(isLight() ? 'light' : 'dark', false);
const savedSkin = lsGet('skin');
applySkin(SKINS[savedSkin] ? savedSkin : 'retro', false);
showPanel('start');
