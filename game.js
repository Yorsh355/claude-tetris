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
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeBtn = document.getElementById('theme-toggle');

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let combo, maxComboThisGame;

// ---- Tema (claro/oscuro) ----
// El tema es preferencia de UI: no se resetea en init(). El atributo data-theme lo fija
// un script inline en <head> (guardado en localStorage > prefers-color-scheme > oscuro).
let gridColor;

function isLight() {
  return document.documentElement.dataset.theme === 'light';
}

function applyTheme(theme, persist) {
  document.documentElement.dataset.theme = theme;
  if (persist) {
    try { localStorage.setItem('theme', theme); } catch (e) { /* almacenamiento no disponible */ }
  }
  gridColor = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim();
  themeBtn.setAttribute('aria-pressed', String(isLight()));
  themeBtn.textContent = isLight() ? '☾ Modo oscuro' : '☀ Modo claro';
  // Con pausa o game over el bucle está cancelado: redibujar explícitamente
  if (current) draw();
  if (next) drawNext();
}

// ---- Records ----
// Persistidos en localStorage (clave `tetrisRecords`); no se resetean en init().
// { top: [{name, score, lines, level, date}] (máx 5, desc), bestCombo, maxLines }
const RECORDS_KEY = 'tetrisRecords';
const TOP_SIZE = 5;
const NAME_MAX = 12;
const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-btn');
const nameForm = document.getElementById('name-form');
const nameInput = document.getElementById('name-input');
const newRecordMsg = document.getElementById('new-record-msg');
let records = loadRecords();
let pendingRecord = null; // { score, lines, level } de la partida que entra en el top y aún no se guarda

function emptyRecords() {
  return { top: [], bestCombo: 0, maxLines: 0 };
}

function isCount(n) {
  return typeof n === 'number' && isFinite(n) && n >= 0;
}

function loadRecords() {
  try {
    const raw = JSON.parse(localStorage.getItem(RECORDS_KEY));
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.top)) return emptyRecords();
    const top = raw.top
      .filter(e => e && typeof e.name === 'string' && isCount(e.score) && e.score > 0)
      .map(e => ({
        name: e.name.slice(0, NAME_MAX),
        score: e.score,
        lines: isCount(e.lines) ? e.lines : 0,
        level: isCount(e.level) ? e.level : 1,
        date: typeof e.date === 'string' ? e.date : '',
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, TOP_SIZE);
    return { top, bestCombo: isCount(raw.bestCombo) ? raw.bestCombo : 0, maxLines: isCount(raw.maxLines) ? raw.maxLines : 0 };
  } catch (e) {
    return emptyRecords();
  }
}

function saveRecords() {
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) { /* almacenamiento no disponible */ }
}

// Piezas seguidas que limpian ≥1 línea; se llama al fijar cada pieza
function trackCombo(cleared) {
  combo = cleared ? combo + 1 : 0;
  if (combo > maxComboThisGame) maxComboThisGame = combo;
}

// Posición (0-based) que ocuparía la puntuación en el top, o -1 si no entra
function recordRank(sc) {
  if (sc <= 0) return -1;
  const i = records.top.findIndex(e => sc > e.score);
  if (i !== -1) return i;
  return records.top.length < TOP_SIZE ? records.top.length : -1;
}

function renderRecords(root, highlight, pending) {
  const list = root.querySelector('.records-list');
  list.textContent = '';
  const rows = records.top.map(e => ({ name: e.name, score: e.score, lines: e.lines }));
  if (pending) rows.splice(highlight, 0, { name: 'Tú', score: pending.score, lines: pending.lines });
  if (!rows.length) {
    const li = document.createElement('li');
    li.className = 'records-empty';
    li.textContent = 'Sin récords todavía';
    list.appendChild(li);
  }
  rows.slice(0, TOP_SIZE).forEach((e, i) => {
    const li = document.createElement('li');
    if (i === highlight) li.classList.add('highlight');
    const name = document.createElement('span');
    name.className = 'rec-name';
    name.textContent = e.name;
    const sc = document.createElement('span');
    sc.className = 'rec-score';
    sc.textContent = `${e.score.toLocaleString()} · ${e.lines}L`;
    li.append(name, sc);
    list.appendChild(li);
  });
  root.querySelector('.rec-combo').textContent = records.bestCombo;
  root.querySelector('.rec-lines').textContent = records.maxLines;
}

function refreshRecords(highlight, pending) {
  renderRecords(document.getElementById('start-records'), -1, null);
  renderRecords(document.getElementById('over-records'), highlight ?? -1, pending || null);
}

function showStartScreen() {
  refreshRecords(-1, null);
  startScreen.classList.remove('hidden');
}

function onGameOverRecords() {
  // Estadísticas globales se actualizan siempre, entre o no en el top
  records.maxLines = Math.max(records.maxLines, lines);
  records.bestCombo = Math.max(records.bestCombo, maxComboThisGame);
  saveRecords();
  const rank = recordRank(score);
  if (rank === -1) {
    pendingRecord = null;
    nameForm.classList.add('hidden');
    newRecordMsg.classList.add('hidden');
    refreshRecords(-1, null);
    return;
  }
  pendingRecord = { score, lines, level };
  refreshRecords(rank, pendingRecord);
  newRecordMsg.textContent = `¡Entras en el top 5! Puesto ${rank + 1}`;
  newRecordMsg.classList.remove('hidden');
  nameForm.classList.remove('hidden');
  nameInput.value = 'Jugador';
  // Con retardo: evita que el autorepeat de Espacio/flechas del juego caiga en el input
  setTimeout(() => { if (pendingRecord) { nameInput.focus(); nameInput.select(); } }, 300);
}

function commitPendingRecord() {
  if (!pendingRecord) return;
  const p = pendingRecord;
  pendingRecord = null;
  const name = nameInput.value.trim().slice(0, NAME_MAX) || 'Jugador';
  const rank = recordRank(p.score);
  if (rank !== -1) {
    records.top.splice(rank, 0, { name, score: p.score, lines: p.lines, level: p.level, date: new Date().toISOString() });
    records.top.length = Math.min(records.top.length, TOP_SIZE);
    saveRecords();
  }
  nameForm.classList.add('hidden');
  nameInput.blur();
  refreshRecords(rank, null);
}

// Bloquea las teclas de juego en pantalla de inicio o mientras se escribe el nombre.
// No se hace preventDefault: el input debe recibir Espacio, flechas, etc.
function inputBlocked(e) {
  return !startScreen.classList.contains('hidden') || e.target === nameInput;
}

startBtn.addEventListener('click', () => {
  startScreen.classList.add('hidden');
  startBtn.blur();
  init();
});

nameForm.addEventListener('submit', e => {
  e.preventDefault();
  if (!pendingRecord) return;
  const rank = recordRank(pendingRecord.score);
  commitPendingRecord();
  newRecordMsg.textContent = `¡Guardado! Puesto ${rank + 1}`;
});

document.querySelectorAll('.reset-records-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const ok = confirm('¿Borrar todos los records?');
    btn.blur();
    if (!ok) return;
    // Un récord pendiente de la partida actual también se descarta
    pendingRecord = null;
    nameForm.classList.add('hidden');
    newRecordMsg.classList.add('hidden');
    records = emptyRecords();
    saveRecords();
    refreshRecords(-1, null);
  });
});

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
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
  return cleared;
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
  trackCombo(clearLines());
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
  const color = (isLight() ? COLORS_LIGHT : COLORS)[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = isLight() ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

// Aro sobre el hueco central de la tuerca; (x, y) es la celda del hueco.
// Solo decora piezas en juego y vista previa: en el tablero el hueco es una celda vacía.
function drawNutHole(context, x, y, size, alpha) {
  context.globalAlpha = alpha ?? 1;
  context.strokeStyle = (isLight() ? COLORS_LIGHT : COLORS)[NUT];
  context.lineWidth = 3;
  context.beginPath();
  context.arc((x + 0.5) * size, (y + 0.5) * size, size * 0.35, 0, Math.PI * 2);
  context.stroke();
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
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // En game over la pieza actual no cabe: dibujarla la superpondría a las fijas
  if (gameOver) return;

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

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  draw(); // muestra el tablero final, incluida la última pieza fijada
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('is-pause');
  overlay.classList.remove('hidden');
  onGameOverRecords();
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.add('is-pause'); // oculta la UI de records (.go-only)
    overlay.classList.remove('hidden');
  }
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
  if (!gameOver) animId = requestAnimationFrame(loop);
}

function init() {
  commitPendingRecord(); // guarda el récord pendiente si se reinicia sin pulsar Guardar
  board = createBoard();
  combo = 0;
  maxComboThisGame = 0;
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (inputBlocked(e)) return;
  if (e.code === 'KeyP') { togglePause(); return; }
  if (paused || gameOver) return;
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
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

themeBtn.addEventListener('click', () => {
  applyTheme(isLight() ? 'dark' : 'light', true);
  themeBtn.blur(); // evita que Espacio vuelva a activar el botón
});

// Si el usuario no ha elegido tema, seguir los cambios del sistema
window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => {
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch (err) {}
  if (!saved) applyTheme(e.matches ? 'light' : 'dark', false);
});

applyTheme(isLight() ? 'light' : 'dark', false);

// Arranque: se prepara una partida pero el bucle no corre hasta pulsar «Jugar»
init();
cancelAnimationFrame(animId);
showStartScreen();
