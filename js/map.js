/* ============================================================
   map.js — ГИС-планшет «Кропива»
   Offscreen-подложка 800×800, слои, сетка, пеленги,
   пометки, свои подразделения, палетка, линейка
   ============================================================ */

import { GameState, formatClock } from './main.js';

/* ---------- DOM-элементы ---------- */
let canvas, ctx, overlay, octx;
let offHybrid, offSat, offTopo; // offscreen-подложки слоёв
let currentLayer = 'hybrid';

/* ---------- Состояние взаимодействия ---------- */
let mouse = { x: 0, y: 0, inside: false };
let lastMark = null;         // последняя метка для линейки
let dragState = null;        // {type, ...} для палетки
let paletteActive = false;
let palettePos = { x: 400, y: 400 };
let paletteAngle = 0;        // поворот палетки
let paletteDrag = null;
let paletteRotDrag = null;

/* ---------- Константы ---------- */
const SIZE = 800;
const GRID = 100;
const COLS = 8;
const ROWS = 8;
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initMap() {
  canvas = document.getElementById('map-canvas');
  ctx = canvas.getContext('2d');
  overlay = document.getElementById('map-overlay');
  octx = overlay.getContext('2d');

  // Создаём offscreen-подложки трёх слоёв
  offHybrid = buildHybridLayer();
  offSat = buildSatLayer();
  offTopo = buildTopoLayer();

  // Переключатель слоёв
  document.querySelectorAll('.layer-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentLayer = btn.dataset.layer;
      document.querySelectorAll('.layer-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Кнопка палетки
  document.getElementById('btn-palette').addEventListener('click', (e) => {
    paletteActive = !paletteActive;
    e.currentTarget.classList.toggle('active', paletteActive);
    if (paletteActive) {
      palettePos = { x: 400, y: 400 };
      paletteAngle = 0;
    }
  });

  // Мышь на overlay (он перехватывает события карты)
  overlay.style.pointerEvents = 'auto';
  overlay.addEventListener('mousemove', onMouseMove);
  overlay.addEventListener('mouseenter', () => { mouse.inside = true; });
  overlay.addEventListener('mouseleave', () => { mouse.inside = false; });
  overlay.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  overlay.addEventListener('click', onClick);
  overlay.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    // Правая кнопка — поставить ручную пометку
    placeMark();
  });
}

/* ============================================================
   ПОСТРОЕНИЕ ПОДЛОЖЕК
   ============================================================ */

/* --- Гибридный слой: поля, посадки, балка, дороги, постройки --- */
function buildHybridLayer() {
  const c = document.createElement('canvas');
  c.width = SIZE; c.height = SIZE;
  const g = c.getContext('2d');

  // Базовый фон — поля
  g.fillStyle = '#2a3a24';
  g.fillRect(0, 0, SIZE, SIZE);

  // Текстура вспашки — диагональные полосы
  for (let y = 0; y < SIZE; y += 8) {
    for (let x = 0; x < SIZE; x += 8) {
      const n = (Math.sin(x * 0.1) + Math.cos(y * 0.13)) * 0.5;
      const shade = 30 + Math.floor(n * 14);
      g.fillStyle = `rgb(${shade + 10}, ${shade + 22}, ${shade + 8})`;
      g.fillRect(x, y, 8, 8);
    }
  }

  // Пятна полей разных оттенков
  const fields = [
    { x: 0, y: 0, w: 300, h: 220, col: 'rgba(58,72,40,0.55)' },
    { x: 320, y: 20, w: 260, h: 240, col: 'rgba(72,88,48,0.45)' },
    { x: 600, y: 0, w: 200, h: 300, col: 'rgba(48,60,34,0.55)' },
    { x: 40, y: 300, w: 240, h: 280, col: 'rgba(64,80,44,0.45)' },
    { x: 320, y: 320, w: 220, h: 240, col: 'rgba(56,70,38,0.5)' },
    { x: 580, y: 340, w: 220, h: 260, col: 'rgba(70,86,46,0.4)' },
    { x: 0, y: 600, w: 360, h: 200, col: 'rgba(52,66,36,0.5)' },
    { x: 380, y: 600, w: 420, h: 200, col: 'rgba(66,82,44,0.4)' }
  ];
  fields.forEach(f => {
    g.fillStyle = f.col;
    g.fillRect(f.x, f.y, f.w, f.h);
  });

  // Балка с ручьём (извилистая тёмная полоса)
  g.strokeStyle = '#1a2a34';
  g.lineWidth = 18;
  g.beginPath();
  g.moveTo(120, 800);
  g.bezierCurveTo(180, 620, 260, 520, 340, 440);
  g.bezierCurveTo(420, 360, 460, 300, 520, 220);
  g.stroke();
  // Ручьей — тонкая голубая линия
  g.strokeStyle = '#2a5a7a';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(120, 800);
  g.bezierCurveTo(180, 620, 260, 520, 340, 440);
  g.bezierCurveTo(420, 360, 460, 300, 520, 220);
  g.stroke();

  // Лесополосы (посадки) с тенями
  const posadki = [
    { x: 0, y: 240, w: 260, h: 18 },
    { x: 320, y: 280, w: 280, h: 16 },
    { x: 560, y: 60, w: 18, h: 280 },
    { x: 80, y: 400, w: 18, h: 240 },
    { x: 380, y: 500, w: 260, h: 16 },
    { x: 640, y: 440, w: 16, h: 260 },
    { x: 200, y: 640, w: 200, h: 14 },
    { x: 20, y: 120, w: 16, h: 200 }
  ];
  posadki.forEach(p => {
    // Тень
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(p.x + 4, p.y + 4, p.w, p.h);
    // Тело посадки
    g.fillStyle = '#1e3a1a';
    g.fillRect(p.x, p.y, p.w, p.h);
    // Кроны
    g.fillStyle = '#2f5a24';
    for (let i = 0; i < Math.max(p.w, p.h); i += 10) {
      if (p.w > p.h) {
        g.beginPath();
        g.arc(p.x + i, p.y + p.h / 2, 6, 0, Math.PI * 2);
        g.fill();
      } else {
        g.beginPath();
        g.arc(p.x + p.w / 2, p.y + i, 6, 0, Math.PI * 2);
        g.fill();
      }
    }
  });

  // Асфальтовая дорога (главная) — через перекрёсток E5
  g.strokeStyle = '#3a3a3a';
  g.lineWidth = 16;
  g.beginPath();
  g.moveTo(0, 440);
  g.lineTo(800, 440);
  g.stroke();
  g.strokeStyle = '#555';
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(0, 440);
  g.lineTo(800, 440);
  g.stroke();
  // Разметка
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 1;
  g.setLineDash([12, 12]);
  g.beginPath();
  g.moveTo(0, 440);
  g.lineTo(800, 440);
  g.stroke();
  g.setLineDash([]);

  // Вторая асфальтовая дорога (вертикальная) через E5
  g.strokeStyle = '#3a3a3a';
  g.lineWidth = 14;
  g.beginPath();
  g.moveTo(440, 0);
  g.lineTo(440, 800);
  g.stroke();
  g.strokeStyle = '#555';
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(440, 0);
  g.lineTo(440, 800);
  g.stroke();

  // Грунтовые дороги (тонкие)
  g.strokeStyle = '#6a5a3a';
  g.lineWidth = 3;
  g.setLineDash([6, 6]);
  g.beginPath();
  g.moveTo(80, 100); g.lineTo(300, 240); g.lineTo(440, 440);
  g.stroke();
  g.beginPath();
  g.moveTo(700, 200); g.lineTo(560, 380); g.lineTo(440, 440);
  g.stroke();
  g.beginPath();
  g.moveTo(440, 440); g.lineTo(320, 600); g.lineTo(200, 760);
  g.stroke();
  g.setLineDash([]);

  // Постройки (хутор в F4)
  const houses = [
    { x: 560, y: 480, w: 26, h: 20 },
    { x: 600, y: 470, w: 20, h: 24 },
    { x: 590, y: 510, w: 22, h: 18 },
    { x: 640, y: 500, w: 18, h: 16 }
  ];
  houses.forEach(h => {
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(h.x + 3, h.y + 3, h.w, h.h);
    g.fillStyle = '#7a6a4a';
    g.fillRect(h.x, h.y, h.w, h.h);
    g.strokeStyle = '#4a3a2a';
    g.lineWidth = 1;
    g.strokeRect(h.x, h.y, h.w, h.h);
    // Крыша
    g.fillStyle = '#8a4a2a';
    g.beginPath();
    g.moveTo(h.x, h.y);
    g.lineTo(h.x + h.w / 2, h.y - 6);
    g.lineTo(h.x + h.w, h.y);
    g.closePath();
    g.fill();
  });

  // Отметка перекрёстка E5
  g.fillStyle = 'rgba(56,189,248,0.15)';
  g.fillRect(400, 400, 100, 100);

  return c;
}

/* --- Спутниковый слой (имитация) --- */
function buildSatLayer() {
  const c = document.createElement('canvas');
  c.width = SIZE; c.height = SIZE;
  const g = c.getContext('2d');

  // Тёмная основа
  g.fillStyle = '#0a0f14';
  g.fillRect(0, 0, SIZE, SIZE);

  // Шумовые пятна
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * SIZE;
    const y = Math.random() * SIZE;
    const r = Math.random() * 6 + 2;
    const shade = 20 + Math.floor(Math.random() * 40);
    g.fillStyle = `rgba(${shade}, ${shade + 10}, ${shade - 5}, 0.5)`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  // Имитация полей — крупные блоки
  const fields = [
    { x: 0, y: 0, w: 300, h: 220, col: 'rgba(40,55,30,0.6)' },
    { x: 320, y: 20, w: 260, h: 240, col: 'rgba(55,70,40,0.5)' },
    { x: 600, y: 0, w: 200, h: 300, col: 'rgba(35,48,25,0.6)' },
    { x: 40, y: 300, w: 240, h: 280, col: 'rgba(48,62,35,0.5)' },
    { x: 320, y: 320, w: 220, h: 240, col: 'rgba(42,56,32,0.55)' },
    { x: 580, y: 340, w: 220, h: 260, col: 'rgba(52,66,38,0.45)' }
  ];
  fields.forEach(f => {
    g.fillStyle = f.col;
    g.fillRect(f.x, f.y, f.w, f.h);
  });

  // Дороги — светлые линии
  g.strokeStyle = 'rgba(120,120,110,0.6)';
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(0, 440); g.lineTo(800, 440);
  g.moveTo(440, 0); g.lineTo(440, 800);
  g.stroke();

  // Посадки — тёмные
  g.fillStyle = 'rgba(10,25,10,0.8)';
  const posadki = [
    { x: 0, y: 240, w: 260, h: 14 },
    { x: 320, y: 280, w: 280, h: 12 },
    { x: 560, y: 60, w: 14, h: 280 },
    { x: 80, y: 400, w: 14, h: 240 }
  ];
  posadki.forEach(p => g.fillRect(p.x, p.y, p.w, p.h));

  // Балка
  g.strokeStyle = 'rgba(10,20,30,0.8)';
  g.lineWidth = 14;
  g.beginPath();
  g.moveTo(120, 800);
  g.bezierCurveTo(180, 620, 260, 520, 340, 440);
  g.bezierCurveTo(420, 360, 460, 300, 520, 220);
  g.stroke();

  return c;
}

/* --- Топографический слой --- */
function buildTopoLayer() {
  const c = document.createElement('canvas');
  c.width = SIZE; c.height = SIZE;
  const g = c.getContext('2d');

  // Светлый фон
  g.fillStyle = '#e8e0c8';
  g.fillRect(0, 0, SIZE, SIZE);

  // Изогипсы — концентрические кривые вокруг двух высот
  const hills = [
    { cx: 250, cy: 250, base: 160, step: 22, max: 5 },   // Высота C3
    { cx: 640, cy: 620, base: 120, step: 20, max: 4 }    // Хутор F4
  ];
  hills.forEach(h => {
    for (let i = h.max; i >= 1; i--) {
      const r = h.base - i * h.step;
      if (r <= 0) continue;
      g.strokeStyle = `rgba(120, 80, 40, ${0.35 + i * 0.1})`;
      g.lineWidth = 1.5;
      g.beginPath();
      // Неровная замкнутая кривая
      for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.15) {
        const wobble = Math.sin(a * 3 + i) * 6 + Math.cos(a * 5) * 4;
        const x = h.cx + Math.cos(a) * (r + wobble);
        const y = h.cy + Math.sin(a) * (r + wobble);
        if (a === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.stroke();
    }
    // Отметка вершины
    g.fillStyle = '#8a4a1a';
    g.beginPath();
    g.arc(h.cx, h.cy, 4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5a2a0a';
    g.font = 'bold 11px monospace';
    g.fillText('▲', h.cx - 5, h.cy - 6);
  });

  // Высотные отметки
  g.fillStyle = '#5a2a0a';
  g.font = '10px monospace';
  g.fillText('142.5', 250, 245);
  g.fillText('118.0', 640, 615);

  // Балка — коричневая линия
  g.strokeStyle = '#8a6a3a';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(120, 800);
  g.bezierCurveTo(180, 620, 260, 520, 340, 440);
  g.bezierCurveTo(420, 360, 460, 300, 520, 220);
  g.stroke();
  // Ручей — синий
  g.strokeStyle = '#3a7aaa';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(120, 800);
  g.bezierCurveTo(180, 620, 260, 520, 340, 440);
  g.bezierCurveTo(420, 360, 460, 300, 520, 220);
  g.stroke();

  // Лес — зелёные пятна
  g.fillStyle = 'rgba(120,160,100,0.5)';
  const posadki = [
    { x: 0, y: 240, w: 260, h: 14 },
    { x: 320, y: 280, w: 280, h: 12 },
    { x: 560, y: 60, w: 14, h: 280 },
    { x: 80, y: 400, w: 14, h: 240 }
  ];
  posadki.forEach(p => g.fillRect(p.x, p.y, p.w, p.h));

  // Дороги — жёлтые
  g.strokeStyle = '#c8a850';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(0, 440); g.lineTo(800, 440);
  g.moveTo(440, 0); g.lineTo(440, 800);
  g.stroke();

  // Постройки — чёрные квадраты
  g.fillStyle = '#3a2a1a';
  const houses = [
    { x: 560, y: 480, w: 20, h: 16 },
    { x: 600, y: 470, w: 16, h: 20 },
    { x: 590, y: 510, w: 18, h: 14 }
  ];
  houses.forEach(h => g.fillRect(h.x, h.y, h.w, h.h));

  return c;
}

/* ============================================================
   РЕНДЕР КАРТЫ
   ============================================================ */
export function renderMap() {
  if (!ctx) return;

  // 1. Подложка выбранного слоя
  let off = offHybrid;
  if (currentLayer === 'sat') off = offSat;
  else if (currentLayer === 'topo') off = offTopo;
  ctx.drawImage(off, 0, 0);

  // 2. Сетка 100×100
  ctx.strokeStyle = 'rgba(56,189,248,0.18)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= COLS; i++) {
    ctx.beginPath();
    ctx.moveTo(i * GRID, 0);
    ctx.lineTo(i * GRID, SIZE);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * GRID);
    ctx.lineTo(SIZE, i * GRID);
    ctx.stroke();
  }

  // 3. Подписи сетки
  ctx.fillStyle = 'rgba(56,189,248,0.55)';
  ctx.font = 'bold 11px monospace';
  for (let i = 0; i < COLS; i++) {
    ctx.fillText(LETTERS[i], i * GRID + 4, 14);
    ctx.fillText(String(ROWS - i), 4, i * GRID + 14);
  }
  for (let i = 0; i < COLS; i++) {
    ctx.fillText(LETTERS[i], i * GRID + 4, SIZE - 4);
  }

  // 4. Воронки от мин
  GameState.craters.forEach(cr => {
    const age = Math.min(1, (GameState.time - cr.t) / 30);
    const alpha = 1 - age * 0.5;
    ctx.fillStyle = `rgba(20, 15, 10, ${0.7 * alpha})`;
    ctx.beginPath();
    ctx.arc(cr.x, cr.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(60, 40, 20, ${0.6 * alpha})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // 5. Конусы пеленгов (затухающие)
  GameState.bearings.forEach(b => {
    const age = GameState.time - b.t;
    const life = b.life || 12;
    const k = Math.max(0, 1 - age / life);
    if (k <= 0) return;
    const grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 260);
    const col = b.alert ? '239,68,68' : '245,158,11';
    grad.addColorStop(0, `rgba(${col}, ${0.45 * k})`);
    grad.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.arc(b.x, b.y, 260, b.angle - b.width / 2, b.angle + b.width / 2);
    ctx.closePath();
    ctx.fill();
    // Линия азимута
    ctx.strokeStyle = `rgba(${col}, ${0.6 * k})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x + Math.cos(b.angle) * 260, b.y + Math.sin(b.angle) * 260);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  // 6. Свои подразделения
  GameState.squads.forEach(sq => drawSquad(ctx, sq));

  // 7. Ручные пометки
  GameState.playerMarks.forEach(m => drawMark(ctx, m));

  // 8. Палетка
  if (paletteActive) drawPalette(ctx);

  // 9. Осциллограф связи
  drawOverlay();
}

/* ---------- Рисование подразделения ---------- */
function drawSquad(g, sq) {
  const x = sq.x, y = sq.y;

  // Дуга окопа
  if (sq.dugIn > 0) {
    g.strokeStyle = `rgba(245,158,11,${0.4 + sq.dugIn * 0.6})`;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(x, y, 18, Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();
  }

  // Сектор обзора
  g.fillStyle = 'rgba(56,189,248,0.08)';
  g.beginPath();
  g.moveTo(x, y);
  g.arc(x, y, 60, sq.sector.angle - sq.sector.width / 2, sq.sector.angle + sq.sector.width / 2);
  g.closePath();
  g.fill();

  // Маршрут (пунктир к цели)
  if (sq.orderPending && sq.orderPending.target) {
    g.strokeStyle = 'rgba(56,189,248,0.6)';
    g.lineWidth = 1.5;
    g.setLineDash([5, 5]);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(sq.orderPending.target.x, sq.orderPending.target.y);
    g.stroke();
    g.setLineDash([]);
  }

  // Знак НАТО — прямоугольник с диагоналями
  const w = 22, h = 16;
  g.fillStyle = sq.link ? 'rgba(56,189,248,0.85)' : 'rgba(107,139,166,0.5)';
  g.strokeStyle = '#0a1219';
  g.lineWidth = 1.5;
  g.fillRect(x - w / 2, y - h / 2, w, h);
  g.strokeRect(x - w / 2, y - h / 2, w, h);
  // Диагонали (пехота)
  g.beginPath();
  g.moveTo(x - w / 2, y - h / 2);
  g.lineTo(x + w / 2, y + h / 2);
  g.moveTo(x + w / 2, y - h / 2);
  g.lineTo(x - w / 2, y + h / 2);
  g.stroke();

  // Позывной
  g.fillStyle = '#cfe3f2';
  g.font = 'bold 9px monospace';
  g.textAlign = 'center';
  g.fillText(sq.callsign, x, y - h / 2 - 4);

  // Полоски HP и Organization под знаком
  const barW = 24, barH = 3;
  const bx = x - barW / 2;
  const by = y + h / 2 + 3;

  // HP
  g.fillStyle = '#0a1219';
  g.fillRect(bx, by, barW, barH);
  g.fillStyle = sq.hp > 40 ? '#22c55e' : '#ef4444';
  g.fillRect(bx, by, barW * (sq.hp / 100), barH);

  // Organization
  g.fillStyle = '#0a1219';
  g.fillRect(bx, by + barH + 1, barW, barH);
  g.fillStyle = sq.org > 30 ? '#38bdf8' : '#ef4444';
  g.fillRect(bx, by + barH + 1, barW * (sq.org / 100), barH);

  // Индикатор потери связи
  if (!sq.link) {
    g.fillStyle = '#ef4444';
    g.font = 'bold 10px monospace';
    g.fillText('✕', x + w / 2 + 6, y - h / 2);
  }

  // Индикатор эвакуации
  if (sq.evacRequested) {
    g.fillStyle = '#ef4444';
    g.font = 'bold 9px monospace';
    g.fillText('300', x, y + h / 2 + 14);
  }

  // Подавление — жёлтая рамка
  if (sq.suppression > 0.3) {
    g.strokeStyle = `rgba(245,158,11,${sq.suppression})`;
    g.lineWidth = 2;
    g.strokeRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4);
  }

  g.textAlign = 'left';
}

/* ---------- Рисование ручной пометки ---------- */
function drawMark(g, m) {
  const colors = {
    target: '#ef4444',
    sight: '#f59e0b',
    smoke: '#9ca3af',
    evac: '#22c55e'
  };
  const col = colors[m.type] || '#38bdf8';
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = 2;

  if (m.type === 'target') {
    // Перекрестие
    g.beginPath();
    g.moveTo(m.x - 10, m.y); g.lineTo(m.x + 10, m.y);
    g.moveTo(m.x, m.y - 10); g.lineTo(m.x, m.y + 10);
    g.stroke();
    g.beginPath();
    g.arc(m.x, m.y, 6, 0, Math.PI * 2);
    g.stroke();
  } else if (m.type === 'sight') {
    // Кружок с точкой
    g.beginPath();
    g.arc(m.x, m.y, 8, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(m.x, m.y, 2, 0, Math.PI * 2);
    g.fill();
  } else if (m.type === 'smoke') {
    // Облако
    g.beginPath();
    g.arc(m.x - 4, m.y, 5, 0, Math.PI * 2);
    g.arc(m.x + 4, m.y, 5, 0, Math.PI * 2);
    g.arc(m.x, m.y - 4, 5, 0, Math.PI * 2);
    g.fill();
  } else if (m.type === 'evac') {
    // Крест
    g.beginPath();
    g.moveTo(m.x - 8, m.y); g.lineTo(m.x + 8, m.y);
    g.moveTo(m.x, m.y - 8); g.lineTo(m.x, m.y + 8);
    g.stroke();
  }

  // Подпись
  g.fillStyle = col;
  g.font = 'bold 8px monospace';
  g.fillText(m.label || m.type.toUpperCase(), m.x + 10, m.y - 6);
}

/* ---------- Рисование палетки ---------- */
function drawPalette(g) {
  const cx = palettePos.x, cy = palettePos.y;

  g.save();
  g.translate(cx, cy);
  g.rotate(paletteAngle);

  // Полупрозрачный круг
  g.fillStyle = 'rgba(245,158,11,0.08)';
  g.strokeStyle = 'rgba(245,158,11,0.6)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(0, 0, 300, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Кольца дальности
  [100, 200, 300].forEach(r => {
    g.strokeStyle = 'rgba(245,158,11,0.35)';
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(245,158,11,0.6)';
    g.font = '9px monospace';
    g.fillText(`${r}м`, r - 12, -3);
  });

  // Градусная сетка (каждые 15°)
  for (let a = 0; a < 360; a += 15) {
    const rad = (a - 90) * Math.PI / 180; // 0° = север
    g.strokeStyle = 'rgba(245,158,11,0.45)';
    g.lineWidth = a % 45 === 0 ? 1.5 : 1;
    g.beginPath();
    g.moveTo(Math.cos(rad) * 40, Math.sin(rad) * 40);
    g.lineTo(Math.cos(rad) * 300, Math.sin(rad) * 300);
    g.stroke();

    // Подписи азимута
    if (a % 30 === 0) {
      g.fillStyle = 'rgba(245,158,11,0.85)';
      g.font = 'bold 10px monospace';
      const tx = Math.cos(rad) * 315;
      const ty = Math.sin(rad) * 315;
      g.save();
      g.translate(tx, ty);
      g.rotate(rad + Math.PI / 2);
      g.textAlign = 'center';
      g.fillText(String(a).padStart(3, '0'), 0, 0);
      g.restore();
    }
  }

  // Центральная точка
  g.fillStyle = 'rgba(245,158,11,0.9)';
  g.beginPath();
  g.arc(0, 0, 4, 0, Math.PI * 2);
  g.fill();

  // Линия-указатель (север)
  g.strokeStyle = 'rgba(245,158,11,0.9)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -300);
  g.stroke();
  g.fillStyle = 'rgba(245,158,11,0.9)';
  g.beginPath();
  g.moveTo(-6, -300);
  g.lineTo(0, -320);
  g.lineTo(6, -300);
  g.closePath();
  g.fill();

  g.restore();
}

/* ============================================================
   OVERLAY (линейка, подсказки)
   ============================================================ */
function drawOverlay() {
  octx.clearRect(0, 0, SIZE, SIZE);

  // Линейка от последней метки до курсора
  if (lastMark && mouse.inside) {
    const dx = mouse.x - lastMark.x;
    const dy = mouse.y - lastMark.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    let az = Math.atan2(dx, -dy) * 180 / Math.PI;
    if (az < 0) az += 360;

    octx.strokeStyle = 'rgba(56,189,248,0.8)';
    octx.lineWidth = 1.5;
    octx.setLineDash([6, 4]);
    octx.beginPath();
    octx.moveTo(lastMark.x, lastMark.y);
    octx.lineTo(mouse.x, mouse.y);
    octx.stroke();
    octx.setLineDash([]);

    // Узелки
    octx.fillStyle = 'rgba(56,189,248,0.9)';
    octx.beginPath();
    octx.arc(lastMark.x, lastMark.y, 3, 0, Math.PI * 2);
    octx.fill();

    // Чтение
    const readout = document.getElementById('ruler-readout');
    readout.classList.remove('hidden');
    document.getElementById('ruler-dist').textContent = `${Math.round(dist)} м`;
    document.getElementById('ruler-az').textContent = `${String(Math.round(az)).padStart(3, '0')}°`;
  } else {
    document.getElementById('ruler-readout').classList.add('hidden');
  }

  // Курсор-перекрестие
  if (mouse.inside && !paletteActive) {
    octx.strokeStyle = 'rgba(56,189,248,0.25)';
    octx.lineWidth = 1;
    octx.beginPath();
    octx.moveTo(mouse.x, 0); octx.lineTo(mouse.x, SIZE);
    octx.moveTo(0, mouse.y); octx.lineTo(SIZE, mouse.y);
    octx.stroke();
  }
}

/* ============================================================
   ОБРАБОТКА МЫШИ
   ============================================================ */
function getPos(e) {
  const rect = overlay.getBoundingClientRect();
  const sx = SIZE / rect.width;
  const sy = SIZE / rect.height;
  return {
    x: (e.clientX - rect.left) * sx,
    y: (e.clientY - rect.top) * sy
  };
}

function onMouseMove(e) {
  const p = getPos(e);
  mouse.x = p.x;
  mouse.y = p.y;

  // Перетаскивание палетки
  if (paletteActive && paletteDrag) {
    palettePos.x = p.x - paletteDrag.dx;
    palettePos.y = p.y - paletteDrag.dy;
    return;
  }
  // Вращение палетки
  if (paletteActive && paletteRotDrag) {
    paletteAngle = Math.atan2(p.y - palettePos.y, p.x - palettePos.x) + Math.PI / 2;
    return;
  }
}

function onMouseDown(e) {
  const p = getPos(e);

  // Палетка — если клик рядом с центром, начинаем перетаскивание
  if (paletteActive) {
    const dx = p.x - palettePos.x;
    const dy = p.y - palettePos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 20) {
      paletteDrag = { dx, dy };
      return;
    }
    // Вращение — если клик в кольце 250-320
    if (dist > 250 && dist < 330) {
      paletteRotDrag = true;
      return;
    }
  }

  // Запоминаем последнюю метку для линейки
  lastMark = { x: p.x, y: p.y };
}

function onMouseUp() {
  paletteDrag = null;
  paletteRotDrag = null;
}

function onClick(e) {
  if (paletteActive) return; // не ставим пометки при активной палетке
  // Клик по карте — установить цель для выбранного отделения или миномёта
  const p = getPos(e);
  handleMapClick(p);
}

/* ============================================================
   КЛИК ПО КАРТЕ — приказы
   ============================================================ */
function handleMapClick(p) {
  // Если выбрано отделение — отдаём приказ «Выдвинуться на метку»
  if (GameState.selectedSquad) {
    const sq = GameState.squads.find(s => s.id === GameState.selectedSquad);
    if (sq) {
      // Проверка: не слишком ли далеко
      const dx = p.x - sq.x, dy = p.y - sq.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 500) {
        // Слишком далеко — не отдаём
        return;
      }
      // Отдаём приказ через engine
      issueOrder(sq.id, { x: p.x, y: p.y });
      return;
    }
  }

  // Иначе — целимся миномётом
  GameState.mortarTarget = { x: p.x, y: p.y };
  document.getElementById('mortar-target').textContent =
    `X:${Math.round(p.x)} Y:${Math.round(p.y)}`;
}

/* ============================================================
   РУЧНЫЕ ПОМЕТКИ (правая кнопка)
   ============================================================ */
let currentMarkType = 'target';

export function setMarkType(type) {
  currentMarkType = type;
}

function placeMark() {
  if (!mouse.inside) return;
  // Циклический выбор типа пометки
  const types = ['target', 'sight', 'smoke', 'evac'];
  const idx = types.indexOf(currentMarkType);
  currentMarkType = types[(idx + 1) % types.length];

  GameState.playerMarks.push({
    x: mouse.x,
    y: mouse.y,
    type: currentMarkType,
    label: currentMarkType.toUpperCase(),
    t: GameState.time
  });
}

/* ============================================================
   ОБНОВЛЕНИЕ ЭФФЕКТОВ (устаревание пеленгов, воронок)
   ============================================================ */
export function updateMapEffects(dt) {
  // Удаляем старые пеленги
  GameState.bearings = GameState.bearings.filter(b => {
    const age = GameState.time - b.t;
    return age < (b.life || 12);
  });

  // Удаляем старые воронки (старше 60с)
  GameState.craters = GameState.craters.filter(cr => {
    return GameState.time - cr.t < 60;
  });
}

/* ============================================================
   ЭКСПОРТ для engine.js
   ============================================================ */
export function addBearing(b) {
  GameState.bearings.push({
    x: b.x, y: b.y,
    angle: b.angle,
    width: b.width || Math.PI / 8,
    t: GameState.time,
    life: b.life || 12,
    alert: b.alert || false
  });
}

export function addCrater(x, y) {
  GameState.craters.push({ x, y, t: GameState.time });
}

export function addMark(x, y, type, label) {
  GameState.playerMarks.push({
    x, y, type, label: label || type.toUpperCase(), t: GameState.time
  });
}

export function getPalette() {
  return { active: paletteActive, pos: palettePos, angle: paletteAngle };
}