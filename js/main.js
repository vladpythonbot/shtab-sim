/* ============================================================
   main.js — точка входа, игровой цикл, глобальное состояние
   ============================================================ */

import { initMap, renderMap, updateMapEffects } from './map.js';
import { initUAV, updateUAV, renderUAV, switchUAV, setUAVZoom, toggleFLIR, changeFreq, dropPayload } from './uav.js';
import {
  initEngine, updateEngine,
  issueOrder, setSquadMode, orderDigIn, orderSmoke,
  mortarSight, mortarSalvo, applyCorrection,
  setSelectedSquad, getSelectedSquad,
  toggleBattery, toggleFlare, toggleBarrage,
  startShift, endShift, nextShift,
  onSquadSelect
} from './engine.js';
import { initComms, pushRadio, updateComms } from './comms.js';
import { initSound, toggleSound, playClick, playSquelch, playMortarFar, playOrderConfirm } from './sound.js';
import { initAAR, showAAR } from './aar.js';
import { initNotebook } from './notebook.js';
import { initDispatches, updateDispatches, onDispatchResolved } from './dispatch.js';

/* ---------- Глобальное состояние игры ---------- */
export const GameState = {
  running: false,
  paused: false,
  speed: 1,
  soundOn: true,
  time: 0,              // секунды игрового времени
  clockStart: 5 * 3600 + 30 * 60, // 05:30
  shift: 1,
  phase: 'idle',        // idle | active | ended
  trust: 75,            // доверие штаба %
  lineE5: 100,          // контроль рубежа E5 %
  ammo: { of: 24, smoke: 8, illum: 6 },
  wind: { dir: 'СЗ', speed: 4 },
  weather: { illum: 0 }, // таймер люстры
  activeTab: 'map',
  selectedSquad: null,
  paletteActive: false,
  batteryUsed: false,
  flareUsed: false,
  barrageUsed: false,
  squads: [],
  crews: {
    radio: { busy: 0 },
    mortar: { busy: 0 },
    evac: { busy: 0 }
  },
  enemy: [],            // скрытые группы противника (для AAR)
  playerMarks: [],      // ручные пометки
  bearings: [],         // конусы пеленгов
  craters: [],          // воронки от мин
  dispatches: [],
  fatigue: {},          // усталость между сменами (localStorage)
  log: []
};

/* ---------- Инициализация подразделений ---------- */
function createSquads() {
  return [
    {
      id: 'sq1', name: '1-й взвод', callsign: 'БАРС',
      x: 180, y: 620, hp: 100, org: 100,
      mode: 'fire', dugIn: 0, digging: false,
      smoke: false, evacRequested: false, evacSent: false,
      wounded: 0, link: true, suppression: 0,
      route: [], sector: { angle: -Math.PI / 2, width: Math.PI / 3 },
      orderPending: null
    },
    {
      id: 'sq2', name: '2-й взвод', callsign: 'ВОЛК',
      x: 340, y: 560, hp: 100, org: 100,
      mode: 'fire', dugIn: 0, digging: false,
      smoke: false, evacRequested: false, evacSent: false,
      wounded: 0, link: true, suppression: 0,
      route: [], sector: { angle: -Math.PI / 2, width: Math.PI / 3 },
      orderPending: null
    },
    {
      id: 'sq3', name: '3-й взвод', callsign: 'СОКОЛ',
      x: 500, y: 640, hp: 100, org: 100,
      mode: 'fire', dugIn: 0, digging: false,
      smoke: false, evacRequested: false, evacSent: false,
      wounded: 0, link: true, suppression: 0,
      route: [], sector: { angle: -Math.PI / 2, width: Math.PI / 3 },
      orderPending: null
    },
    {
      id: 'sq4', name: '4-й взвод', callsign: 'ТАЙФУН',
      x: 260, y: 420, hp: 100, org: 100,
      mode: 'ambush', dugIn: 0, digging: false,
      smoke: false, evacRequested: false, evacSent: false,
      wounded: 0, link: true, suppression: 0,
      route: [], sector: { angle: -Math.PI / 2, width: Math.PI / 3 },
      orderPending: null
    }
  ];
}

/* ---------- Инициализация скрытых групп противника ---------- */
function createEnemy() {
  return [
    { id: 'e1', x: 420, y: 200, route: [{x:420,y:200},{x:380,y:340},{x:450,y:480}], speed: 8, t: 0, active: true, type: 'inf' },
    { id: 'e2', x: 600, y: 300, route: [{x:600,y:300},{x:520,y:420},{x:560,y:560}], speed: 7, t: 0, active: true, type: 'bmp' },
    { id: 'e3', x: 300, y: 160, route: [{x:300,y:160},{x:350,y:260},{x:280,y:380}], speed: 9, t: 0, active: true, type: 'inf' }
  ];
}

/* ---------- Загрузка усталости из localStorage ---------- */
function loadFatigue() {
  try {
    const raw = localStorage.getItem('rotacom_fatigue');
    if (raw) GameState.fatigue = JSON.parse(raw);
  } catch (e) { /* ignore */ }
}
function saveFatigue() {
  try {
    localStorage.setItem('rotacom_fatigue', JSON.stringify(GameState.fatigue));
  } catch (e) { /* ignore */ }
}

/* ---------- Форматирование тактических часов ---------- */
export function formatClock() {
  const total = GameState.clockStart + Math.floor(GameState.time);
  const h = Math.floor(total / 3600) % 24;
  const m = Math.floor((total % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/* ---------- Обновление верхней панели ---------- */
function updateTopbar() {
  document.getElementById('stat-line').textContent = `${Math.round(GameState.lineE5)}%`;
  document.getElementById('stat-trust').textContent = `${Math.round(GameState.trust)}%`;
  document.getElementById('ammo-of').textContent = GameState.ammo.of;
  document.getElementById('ammo-sm').textContent = GameState.ammo.smoke;
  document.getElementById('ammo-il').textContent = GameState.ammo.illum;
  document.getElementById('clock').textContent = formatClock();

  // Индикатор связи — по средней связи отделений
  const linked = GameState.squads.filter(s => s.link).length;
  const total = GameState.squads.length || 1;
  const ratio = linked / total;
  const el = document.getElementById('link-indicator');
  const txt = document.getElementById('link-text');
  el.classList.remove('link-ok', 'link-warn', 'link-lost');
  if (ratio >= 0.75) {
    el.classList.add('link-ok');
    txt.textContent = 'СВЯЗЬ: УСТОЙЧИВАЯ';
  } else if (ratio >= 0.4) {
    el.classList.add('link-warn');
    txt.textContent = 'СВЯЗЬ: НЕУСТОЙЧИВАЯ';
  } else {
    el.classList.add('link-lost');
    txt.textContent = 'СВЯЗЬ: ПОТЕРЯНА';
  }
}

/* ---------- Переключение вкладок ---------- */
function switchTab(tab) {
  GameState.activeTab = tab;
  document.getElementById('view-map').classList.toggle('active', tab === 'map');
  document.getElementById('view-uav').classList.toggle('active', tab === 'uav');
  document.getElementById('tab-map').classList.toggle('active', tab === 'map');
  document.getElementById('tab-uav').classList.toggle('active', tab === 'uav');
  playClick();
}

/* ---------- Игровой цикл ---------- */
let lastFrame = 0;
let accumulator = 0;
const STEP = 1000 / 30; // 30 Гц логики

function gameLoop(ts) {
  requestAnimationFrame(gameLoop);
  if (!lastFrame) lastFrame = ts;
  const dt = Math.min(ts - lastFrame, 250);
  lastFrame = ts;

  if (!GameState.running || GameState.paused) {
    // даже на паузе рендерим карту, чтобы не было артефактов
    renderMap();
    if (GameState.activeTab === 'uav') renderUAV();
    return;
  }

  accumulator += dt * GameState.speed;
  while (accumulator >= STEP) {
    const stepSec = STEP / 1000;
    GameState.time += stepSec;
    updateEngine(stepSec);
    updateComms(stepSec);
    updateMapEffects(stepSec);
    updateUAV(stepSec);
    updateDispatches(stepSec);
    accumulator -= STEP;
  }

  renderMap();
  if (GameState.activeTab === 'uav') renderUAV();
  updateTopbar();
}

/* ---------- Привязка UI-событий ---------- */
function bindUI() {
  // Вкладки
  document.getElementById('tab-map').addEventListener('click', () => switchTab('map'));
  document.getElementById('tab-uav').addEventListener('click', () => switchTab('uav'));

  // Пауза / скорость / звук
  document.getElementById('btn-pause').addEventListener('click', () => {
    GameState.paused = !GameState.paused;
    document.getElementById('btn-pause').classList.toggle('active', GameState.paused);
    playClick();
  });
  document.getElementById('btn-speed').addEventListener('click', () => {
    GameState.speed = GameState.speed === 1 ? 2 : 1;
    document.getElementById('btn-speed').textContent = `СКОРОСТЬ x${GameState.speed}`;
    playClick();
  });
  document.getElementById('btn-sound').addEventListener('click', () => {
    GameState.soundOn = !GameState.soundOn;
    toggleSound(GameState.soundOn);
    document.getElementById('btn-sound').textContent = `ЗВУК: ${GameState.soundOn ? 'ВКЛ' : 'ВЫКЛ'}`;
    playClick();
  });

  // Аварийные тумблеры
  document.getElementById('toggle-battery').addEventListener('click', (e) => {
    if (GameState.batteryUsed) return;
    toggleBattery();
    GameState.batteryUsed = true;
    e.currentTarget.classList.add('used');
    pushRadio('КНП', 'Резерв АКБ подключён, +50с связи.', 'important');
    playOrderConfirm();
  });
  document.getElementById('toggle-flare').addEventListener('click', (e) => {
    if (GameState.flareUsed) return;
    toggleFlare();
    GameState.flareUsed = true;
    e.currentTarget.classList.add('used');
    pushRadio('КНП', 'Осветительная люстра по сектору — 20с.', 'important');
    playOrderConfirm();
  });
  document.getElementById('toggle-barrage').addEventListener('click', (e) => {
    if (GameState.barrageUsed) return;
    toggleBarrage();
    GameState.barrageUsed = true;
    e.currentTarget.classList.add('used');
    pushRadio('КНП', 'Залп старшего начальника — запрос принят.', 'important');
    playOrderConfirm();
  });

  // Фазы смены
  document.getElementById('btn-phase').addEventListener('click', () => {
    if (GameState.phase === 'idle') {
      GameState.phase = 'active';
      GameState.running = true;
      startShift();
      document.getElementById('btn-phase').textContent = 'ЗАВЕРШИТЬ СМЕНУ';
      pushRadio('КНП', 'Смена начата. Доложить обстановку.', 'important');
    } else if (GameState.phase === 'active') {
      GameState.phase = 'ended';
      GameState.running = false;
      endShift();
      document.getElementById('btn-phase').textContent = 'СЛЕДУЮЩАЯ СМЕНА';
      pushRadio('КНП', 'Смена завершена. Ожидание приказа.', 'important');
      showAAR();
    } else if (GameState.phase === 'ended') {
      nextShift();
      GameState.phase = 'active';
      GameState.running = true;
      document.getElementById('btn-phase').textContent = 'ЗАВЕРШИТЬ СМЕНУ';
      pushRadio('КНП', 'Новая смена. Вперёд, командир.', 'important');
    }
    playClick();
  });

  // Горячие клавиши
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Tab') {
      e.preventDefault();
      switchTab(GameState.activeTab === 'map' ? 'uav' : 'map');
    } else if (e.code === 'Space') {
      e.preventDefault();
      document.getElementById('btn-pause').click();
    } else if (e.code === 'KeyN') {
      document.getElementById('notebook').classList.toggle('collapsed');
    }
  });

  // AAR закрытие
  document.getElementById('aar-close').addEventListener('click', () => {
    document.getElementById('aar-modal').classList.add('hidden');
    playClick();
  });

  // Выбор отделения
  document.getElementById('squad-list').addEventListener('click', (e) => {
    const item = e.target.closest('.squad-item');
    if (!item) return;
    const id = item.dataset.squad;
    setSelectedSquad(id);
  });

  // Кнопки приказов/режимов внутри консоли
  document.getElementById('squad-list').addEventListener('click', (e) => {
    const modeBtn = e.target.closest('.sq-mode-btn');
    if (modeBtn) {
      const id = modeBtn.dataset.squad;
      const mode = modeBtn.dataset.mode;
      setSquadMode(id, mode);
      e.stopPropagation();
      return;
    }
    const orderBtn = e.target.closest('.sq-order-btn');
    if (orderBtn) {
      const id = orderBtn.dataset.squad;
      const action = orderBtn.dataset.action;
      if (action === 'digin') orderDigIn(id);
      else if (action === 'smoke') orderSmoke(id);
      e.stopPropagation();
      return;
    }
  });

  // Миномёт
  document.querySelectorAll('.m-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      applyCorrection(btn.dataset.corr);
      playClick();
    });
  });
  document.getElementById('mortar-sight').addEventListener('click', () => {
    mortarSight();
    playClick();
  });
  document.getElementById('mortar-salvo').addEventListener('click', () => {
    mortarSalvo();
    playClick();
  });
}

/* ---------- Точка входа ---------- */
function boot() {
  // Подготовка состояния
  loadFatigue();
  GameState.squads = createSquads();
  GameState.enemy = createEnemy();

  // Инициализация модулей
  initMap();
  initUAV();
  initComms();
  initSound();
  initAAR();
  initNotebook();
  initDispatches();
  initEngine();
  bindUI();

  // Применение усталости к новым сменам
  GameState.squads.forEach(s => {
    const f = GameState.fatigue[s.id] || 0;
    s.org = Math.max(30, s.org - f);
  });

  // Первичный рендер
  renderMap();
  updateTopbar();

  // Запуск цикла
  requestAnimationFrame(gameLoop);
  pushRadio('КНП', 'АРМ готов к работе. Ожидание ввода командира.', 'important');
}

document.addEventListener('DOMContentLoaded', boot);

/* ---------- Экспорты для других модулей ---------- */
export { saveFatigue, switchTab, updateTopbar };