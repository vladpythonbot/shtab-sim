/* ============================================================
   uav.js — парк БПЛА, зум, FLIR, РЭБ-деградация, сбросы
   Враг виден ТОЛЬКО внутри радиуса камеры активного дрона
   ============================================================ */

import { GameState } from './main.js';
import { pushRadio } from './comms.js';
import { addCrater, addMark } from './map.js';
import { playClick, playSquelch } from './sound.js';

/* ---------- DOM ---------- */
let canvas, ctx;

/* ---------- Парк БПЛА ---------- */
const UAVS = [
  {
    id: 'uav1',
    name: 'БОРТ-1 (РАЗВЕДЧИК)',
    type: 'recon',
    zoom: 1,
    maxZoom: 4,
    flir: false,
    battery: 160,
    maxBattery: 160,
    x: 400, y: 400,
    heading: 45,
    jammed: false,
    jamTimer: 0,
    jamSpotTimer: 0,
    jamSpot: null,
    active: false,
    pylons: []
  },
  {
    id: 'uav2',
    name: 'БОРТ-2 (УДАРНЫЙ)',
    type: 'strike',
    zoom: 1,
    maxZoom: 2,
    flir: false,
    battery: 120,
    maxBattery: 120,
    x: 400, y: 400,
    heading: 90,
    jammed: false,
    jamTimer: 0,
    jamSpotTimer: 0,
    jamSpot: null,
    active: false,
    pylons: 2
  }
];

let activeUAVIndex = 0;

/* ---------- Радиус камеры (зависит от зума) ---------- */
function cameraRadius(uav) {
  return 220 / uav.zoom;
}

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initUAV() {
  canvas = document.getElementById('uav-canvas');
  ctx = canvas.getContext('2d');

  // Выбор борта
  document.querySelectorAll('.uav-select').forEach(btn => {
    btn.addEventListener('click', () => {
      switchUAV(parseInt(btn.dataset.uav, 10));
    });
  });

  // Кнопки управления
  document.getElementById('uav-zoom-btn').addEventListener('click', () => setUAVZoom());
  document.getElementById('uav-flir-btn').addEventListener('click', () => toggleFLIR());
  document.getElementById('uav-freq-btn').addEventListener('click', () => changeFreq());
  document.getElementById('uav-drop-btn').addEventListener('click', () => dropPayload());

  // Клик по экрану — перемещение прицела камеры
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const worldX = (cx / rect.width) * canvas.width;
    const worldY = (cy / rect.height) * canvas.height;
    const uav = UAVS[activeUAVIndex];
    const r = cameraRadius(uav);
    const mx = uav.x + (worldX / canvas.width - 0.5) * r * 2;
    const my = uav.y + (worldY / canvas.height - 0.5) * r * 2;
    uav.x = Math.max(0, Math.min(800, mx));
    uav.y = Math.max(0, Math.min(800, my));
    updateUAVReadout();
    playClick();
  });
}

/* ============================================================
   ПЕРЕКЛЮЧЕНИЕ БОРТА
   ============================================================ */
export function switchUAV(index) {
  activeUAVIndex = index;
  UAVS.forEach((u, i) => { u.active = i === index; });
  document.querySelectorAll('.uav-select').forEach((b, i) => {
    b.classList.toggle('active', i === index);
  });
  pushRadio('ОПЕРАТОР БПЛА', `Активен: ${UAVS[index].name}.`, 'important');
  updateUAVReadout();
  playClick();
}

/* ============================================================
   ЗУМ
   ============================================================ */
export function setUAVZoom() {
  const uav = UAVS[activeUAVIndex];
  if (uav.type === 'recon') {
    uav.zoom = uav.zoom === 1 ? 2 : (uav.zoom === 2 ? 4 : 1);
  } else {
    uav.zoom = uav.zoom === 1 ? 2 : 1;
  }
  document.getElementById('uav-zoom').textContent = `ЗУМ ${uav.zoom}x`;
  playClick();
}

/* ============================================================
   FLIR (тепловизор)
   ============================================================ */
export function toggleFLIR() {
  const uav = UAVS[activeUAVIndex];
  uav.flir = !uav.flir;
  document.getElementById('uav-mode').textContent = uav.flir ? 'FLIR WHITE-HOT' : 'ДНЕВНОЙ';
  playClick();
}

/* ============================================================
   СМЕНА ЧАСТОТЫ (против РЭБ)
   ============================================================ */
export function changeFreq() {
  const uav = UAVS[activeUAVIndex];
  if (uav.jammed) {
    if (Math.random() < 0.6) {
      uav.jammed = false;
      uav.jamTimer = 0;
      uav.jamSpot = null;
      pushRadio('ОПЕРАТОР БПЛА', 'Смена частоты: сигнал восстановлен.', 'important');
      playSquelch();
    } else {
      pushRadio('ОПЕРАТОР БПЛА', 'Смена частоты: помеха остаётся.', 'alert');
      playSquelch();
    }
  } else {
    pushRadio('ОПЕРАТОР БПЛА', 'Смена частоты выполнена (профилактически).', 'important');
    playSquelch();
  }
  playClick();
}

/* ============================================================
   СБРОС ПО ЦЕЛИ (только Борт-2)
   ============================================================ */
export function dropPayload() {
  const uav = UAVS[activeUAVIndex];
  if (uav.type !== 'strike' || uav.pylons <= 0) {
    pushRadio('ОПЕРАТОР БПЛА', 'Сброс невозможен: нет подвесов или борт не ударный.', 'alert');
    return;
  }
  uav.pylons--;
  document.getElementById('tele-pylons').textContent = uav.pylons;

  const tx = uav.x, ty = uav.y;
  addCrater(tx, ty);
  pushRadio('ОПЕРАТОР БПЛА', `Сброс ВОГ по X:${Math.round(tx)} Y:${Math.round(ty)}!`, 'order');

  GameState.enemy.forEach(e => {
    if (!e.active) return;
    const d = Math.sqrt((e.x - tx) ** 2 + (e.y - ty) ** 2);
    if (d < 35) {
      e.active = false;
      GameState.trust += 2;
      GameState.lineE5 = Math.min(100, GameState.lineE5 + 4);
      pushRadio('ОПЕРАТОР БПЛА', 'Цель поражена сбросом!', 'important');
    }
  });

  playClick();
}

/* ============================================================
   ОБНОВЛЕНИЕ (каждый шаг движка)
   ============================================================ */
export function updateUAV(dt) {
  UAVS.forEach(uav => {
    if (uav.active && uav.battery > 0) {
      uav.battery -= dt;
      if (uav.battery <= 0) {
        uav.battery = 0;
        pushRadio('ОПЕРАТОР БПЛА', `${uav.name}: батарея разряжена.`, 'alert');
      }
    }

    if (uav.jammed) {
      uav.jamTimer += dt;
      if (uav.jamTimer >= 2.5) {
        uav.jamTimer = 0;
        uav.jamSpot = {
          x: uav.x + (Math.random() - 0.5) * cameraRadius(uav),
          y: uav.y + (Math.random() - 0.5) * cameraRadius(uav),
          r: 20 + Math.random() * 30,
          alpha: 0.3 + Math.random() * 0.3
        };
      }
    }

    if (!uav.jammed && uav.active && uav.battery > 0) {
      if (Math.random() < dt * 0.02) {
        uav.jammed = true;
        uav.jamTimer = 0;
        pushRadio('ОПЕРАТОР БПЛА', `⚠ ${uav.name}: РЭБ противника! Сигнал глушится!`, 'alert');
      }
    }

    if (uav.active && !uav.jammed && uav.battery > 0) {
      const r = cameraRadius(uav);
      GameState.enemy.forEach(e => {
        if (!e.active) return;
        const d = Math.sqrt((e.x - uav.x) ** 2 + (e.y - uav.y) ** 2);
        if (d < r) {
          e.detected = true;
          e.lastSeen = GameState.time;
        } else if (e.detected && GameState.time - e.lastSeen > 8) {
          e.detected = false;
        }
      });
    }
  });

  updateUAVReadout();
}

/* ============================================================
   РЕНДЕР
   ============================================================ */
export function renderUAV() {
  if (!ctx) return;
  const uav = UAVS[activeUAVIndex];
  const W = canvas.width, H = canvas.height;

  if (uav.jammed) {
    ctx.fillStyle = '#050a0f';
    ctx.fillRect(0, 0, W, H);
    if (uav.jamSpot) {
      const s = uav.jamSpot;
      const g = ctx.createRadialGradient(
        ((s.x - uav.x + cameraRadius(uav)) / (cameraRadius(uav) * 2)) * W,
        ((s.y - uav.y + cameraRadius(uav)) / (cameraRadius(uav) * 2)) * H,
        0,
        ((s.x - uav.x + cameraRadius(uav)) / (cameraRadius(uav) * 2)) * W,
        ((s.y - uav.y + cameraRadius(uav)) / (cameraRadius(uav) * 2)) * H,
        s.r * uav.zoom
      );
      g.addColorStop(0, `rgba(255,255,255,${s.alpha})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 0; y < H; y += 3) {
      if (Math.random() < 0.3) ctx.fillRect(0, y, W, 1);
    }
    document.getElementById('uav-jam-overlay').classList.remove('hidden');
    document.getElementById('uav-reb-status').textContent = 'РЭБ: ГЛУШЕНИЕ';
    return;
  } else {
    document.getElementById('uav-jam-overlay').classList.add('hidden');
    document.getElementById('uav-reb-status').textContent = 'РЭБ: НЕТ';
  }

  const flir = uav.flir;
  ctx.fillStyle = flir ? '#0a1410' : '#1a2a1a';
  ctx.fillRect(0, 0, W, H);

  const r = cameraRadius(uav);
  const pxPerMeter = W / (r * 2);

  const toX = (wx) => (wx - uav.x + r) * pxPerMeter;
  const toY = (wy) => (wy - uav.y + r) * pxPerMeter;

  ctx.fillStyle = flir ? '#0f1a14' : '#22321e';
  for (let i = 0; i < 6; i++) {
    const fx = (i * 137) % 800 - (uav.x - r);
    const fy = (i * 251) % 800 - (uav.y - r);
    ctx.fillRect(toX(uav.x - r + fx), toY(uav.y - r + fy), 80 * pxPerMeter, 60 * pxPerMeter);
  }

  ctx.strokeStyle = flir ? '#2a2a2a' : '#555';
  ctx.lineWidth = 8 * pxPerMeter * 0.5;
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(440));
  ctx.lineTo(toX(800), toY(440));
  ctx.moveTo(toX(440), toY(0));
  ctx.lineTo(toX(440), toY(800));
  ctx.stroke();

  GameState.squads.forEach(sq => {
    const sx = toX(sq.x), sy = toY(sq.y);
    if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) return;
    ctx.fillStyle = flir ? '#7dff7d' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cfe3f2';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(sq.callsign, sx + 8, sy + 3);
  });

  GameState.enemy.forEach(e => {
    if (!e.active || !e.detected) return;
    const d = Math.sqrt((e.x - uav.x) ** 2 + (e.y - uav.y) ** 2);
    if (d > r) return;
    const ex = toX(e.x), ey = toY(e.y);

    if (flir) {
      const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 14);
      g.addColorStop(0, 'rgba(255,255,200,0.95)');
      g.addColorStop(0.4, 'rgba(255,180,0,0.7)');
      g.addColorStop(1, 'rgba(255,80,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ex, ey, 14, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#8a6a4a';
      ctx.fillRect(ex - 3, ey - 5, 6, 10);
      ctx.fillStyle = '#3a2a1a';
      ctx.beginPath();
      ctx.arc(ex, ey - 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(e.type === 'bmp' ? 'БМП' : 'ПЕХ', ex - 10, ey - 12);
  });

  ctx.strokeStyle = 'rgba(125,255,125,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 20, H / 2); ctx.lineTo(W / 2 - 6, H / 2);
  ctx.moveTo(W / 2 + 6, H / 2); ctx.lineTo(W / 2 + 20, H / 2);
  ctx.moveTo(W / 2, H / 2 - 20); ctx.lineTo(W / 2, H / 2 - 6);
  ctx.moveTo(W / 2, H / 2 + 6); ctx.lineTo(W / 2, H / 2 + 20);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(125,255,125,0.15)';
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(W * i / 4, 0); ctx.lineTo(W * i / 4, H);
    ctx.moveTo(0, H * i / 4); ctx.lineTo(W, H * i / 4);
    ctx.stroke();
  }
}

/* ============================================================
   ОБНОВЛЕНИЕ ТЕЛЕМЕТРИИ (OSD)
   ============================================================ */
function updateUAVReadout() {
  const uav = UAVS[activeUAVIndex];
  document.getElementById('uav-name').textContent = uav.name;
  document.getElementById('uav-mode').textContent = uav.flir ? 'FLIR WHITE-HOT' : 'ДНЕВНОЙ';
  document.getElementById('uav-zoom').textContent = `ЗУМ ${uav.zoom}x`;
  document.getElementById('uav-batt').textContent = `БАТ ${Math.max(0, Math.round(uav.battery))}с`;
  document.getElementById('uav-coords').textContent = `X:${Math.round(uav.x)} Y:${Math.round(uav.y)}`;
  document.getElementById('tele-alt').textContent = `${120 + Math.round(Math.sin(GameState.time * 0.3) * 10)} м`;
  document.getElementById('tele-hdg').textContent = `${String(uav.heading).padStart(3, '0')}°`;
  document.getElementById('tele-spd').textContent = `${14 + Math.round(Math.sin(GameState.time * 0.7) * 3)} м/с`;
  document.getElementById('tele-pylons').textContent = uav.type === 'strike' ? String(uav.pylons) : '—';
}

/* ============================================================
   ЭКСПОРТ для внешних модулей
   ============================================================ */
export function getActiveUAV() {
  return UAVS[activeUAVIndex];
}

export function getUAVS() {
  return UAVS;
}

export function resetUAVForShift() {
  UAVS.forEach(u => {
    u.battery = u.maxBattery;
    u.jammed = false;
    u.jamTimer = 0;
    u.jamSpot = null;
    if (u.type === 'strike') u.pylons = 2;
    u.zoom = 1;
    u.flir = false;
  });
  activeUAVIndex = 0;
  UAVS[0].active = true;
  UAVS[1].active = false;
  updateUAVReadout();
}