'use strict';
const $ = id => document.getElementById(id);

const defaults = () => ({
  phase: 0,
  mode: 0,
  seconds: 0,
  shift: 1,
  trust: 75,
  mortarAmmo: 20,
  groups: Array.of(
    { x: 0.27, y: 0.34, hp: 100, ammo: 100 },
    { x: 0.56, y: 0.45, hp: 100, ammo: 100 },
    { x: 0.35, y: 0.72, hp: 100, ammo: 100 },
    { x: 0.64, y: 0.77, hp: 100, ammo: 100 }
  ),
  marks: new Array(0),
  battery: 150,
  jobs: Array.of(0, 0, 0),
  sim: null
});

let state = defaults();
try {
  const saved = JSON.parse(localStorage.getItem('knp-sim-v2'));
  if (saved && Array.isArray(saved.groups) && saved.groups.length === 4) {
    state = { ...state, ...saved };
  }
} catch {}

let paused = false;
let speed = 1;
let zoom = 1;
let sound = false;
let audioCtx = null;
let drag = null;
let markKind = 'target';

if (!Array.isArray(state.jobs) || state.jobs.length !== 3) state.jobs = Array.of(0, 0, 0);
if (!Array.isArray(state.marks)) state.marks = new Array(0);

const save = () => {
  try {
    const copy = { ...state, sim: null };
    localStorage.setItem('knp-sim-v2', JSON.stringify(copy));
  } catch {}
};

const terrain = $('terrain');
const ctx = terrain.getContext('2d');
const view = $('view');
const v = view.getContext('2d');

const clock = () => {
  const m = 330 + Math.floor(state.seconds / 60);
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};

function render() {
  $('clock').textContent = clock();
  $('battery').textContent = Math.ceil(state.battery) + ' с';
  const mines = state.sim ? state.sim.mortarAmmo : state.mortarAmmo;
  $('trustBadge').textContent = 'Смена #' + state.shift + ' · Доверие: ' + state.trust + '% · Мин: ' + mines;
  $('phase').textContent = Array.of('Совещание на КНП', 'Управление боем (эфир)', 'Разбор полётов · Смена #' + state.shift)[state.phase];
  $('next').textContent = Array.of('Начать смену', 'Завершить смену', 'Следующая смена')[state.phase];
  if (state.sim) $('weatherInfo').textContent = state.sim.weather;

  const content = $('content');
  content.replaceChildren();
  const card = (title, body) => {
    const el = document.createElement('div');
    el.className = 'card';
    const b = document.createElement('b');
    b.textContent = title;
    el.append(b, document.createTextNode(body));
    content.append(el);
  };

  if (state.phase === 0) {
    const select = document.createElement('select');
    Array.of('Оборона узла дорог E5', 'Атака: штурм узла E5').forEach((s, i) => select.add(new Option(s, i)));
    select.value = state.mode;
    select.onchange = () => { state.mode = Number(select.value); save(); };
    content.append(select);
    card('1 · Оператор БПЛА', 'В эфире возможны помехи РЭБ. Держите в запасе смену частоты и батарею.');
    card('2 · Связист / Миномёт', 'В наличии ' + state.mortarAmmo + ' мин. Без пристрелки по дрону разброс большой.');
    card('3 · Старшина / Рота', 'Перетащите отделения на планшете на выгодные рубежи перед началом.');
  } else if (state.phase === 1) {
    if (!state.sim) {
      state.sim = SimEngine.createBattleState(state);
      SimEngine.pushRadio(state.sim, clock(), 'КНП Роты', state.mode === 1 ? 'Выдвигаемся на штурм узла E5!' : 'Заняли оборону на рубеже E5, слушаем эфир.');
    }
    CommsUI.renderControls(content, state, save, render);
  } else {
    drawMap();
    renderReview(card);
    return;
  }

  $('mapHint').textContent = state.phase === 0 ? 'Перетащите отделения на позиции · клик — метка' : 'Клик по планшету — метка · наведение — линейка от метки';
  drawMap();
  drawView();
}

function point(e) {
  const r = terrain.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width * 800 + 800 * (zoom - 1) / 2) / zoom / 800,
    y: ((e.clientY - r.top) / r.height * 800 + 800 * (zoom - 1) / 2) / zoom / 800
  };
}

terrain.onpointerdown = e => {
  const p = point(e);
  const i = state.phase === 0 ? state.groups.findIndex(g => Math.hypot(g.x - p.x, g.y - p.y) < 0.045 / zoom) : -1;
  drag = { i, p };
  terrain.setPointerCapture(e.pointerId);
};

terrain.onpointermove = e => {
  const p = point(e);
  hoverPos = p;
  if (drag && drag.i >= 0) {
    state.groups[drag.i] = { ...state.groups[drag.i], x: Math.max(0.05, Math.min(0.95, p.x)), y: Math.max(0.05, Math.min(0.95, p.y)) };
  }
  if (state.phase !== 2) drawMap();
};

terrain.onpointerup = e => {
  if (!drag) return;
  if (drag.i < 0 && state.phase !== 2) {
    const p = point(e);
    state.marks.push({ ...p, kind: markKind, time: clock() });
    if (state.marks.length > 8) state.marks.shift();
  }
  drag = null;
  save();
  render();
};

terrain.onpointercancel = () => { drag = null; save(); };

$('markTypeBtn').onclick = () => {
  const order = Array.of('target', 'calib', 'smoke');
  const names = { target: 'Цель', calib: 'Пристрелка', smoke: 'Дым' };
  markKind = order[(order.indexOf(markKind) + 1) % order.length];
  $('markTypeBtn').textContent = 'Метка: ' + names[markKind];
};

$('clearMarksBtn').onclick = () => {
  state.marks = new Array(0);
  save();
  render();
};

$('flirBtn').onclick = () => {
  if (!state.sim) return;
  state.sim.uav.flir = !state.sim.uav.flir;
  $('flirBtn').textContent = state.sim.uav.flir ? 'FLIR: ВКЛ' : 'FLIR: ВЫКЛ';
  drawView();
};

document.querySelectorAll('[data-zoom]').forEach(b => {
  b.onclick = () => {
    zoom = Number(b.dataset.zoom);
    $('scale').textContent = 'x' + zoom;
    drawMap();
  };
});

$('pause').onclick = () => {
  paused = !paused;
  $('pause').textContent = paused ? 'Продолжить' : 'Пауза';
};

document.addEventListener('keydown', e => {
  if (e.code === 'Space' && !Array.of('BUTTON', 'SELECT', 'INPUT').includes(document.activeElement.tagName)) {
    e.preventDefault();
    $('pause').click();
  }
});

$('speed').onclick = () => {
  speed = speed === 1 ? 2 : 1;
  $('speed').textContent = 'x' + speed;
};

$('sound').onclick = () => {
  sound = !sound;
  $('sound').textContent = sound ? 'Звук: вкл.' : 'Звук: выкл.';
  if (sound && !audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
};

$('next').onclick = () => {
  if (state.phase === 0) {
    state.sim = SimEngine.createBattleState(state);
    state.phase = 1;
  } else if (state.phase === 1) {
    if (state.sim) {
      state.groups = state.sim.blue.map(b => ({ x: b.x, y: b.y, hp: Math.max(20, Math.round(b.hp)), ammo: Math.max(30, Math.round(b.ammo)) }));
      state.mortarAmmo = Math.max(8, state.sim.mortarAmmo + 6);
    }
    state.phase = 2;
  } else {
    state = { ...defaults(), shift: state.shift + 1, trust: state.trust, mortarAmmo: state.mortarAmmo, groups: state.groups, mode: state.mode };
  }
  paused = false;
  $('pause').textContent = 'Пауза';
  save();
  render();
};

setInterval(() => {
  if (!paused && state.phase === 1 && state.sim) {
    state.seconds += speed;
    state.battery = Math.max(0, state.battery - speed);
    SimEngine.step(state, speed, clock());

    let completed = false;
    state.jobs = state.jobs.map(t => {
      if (t > 0 && t <= speed) completed = true;
      return Math.max(0, t - speed);
    });

    if (completed && sound && audioCtx) {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      g.gain.value = 0.03;
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + 0.09);
    }

    if (state.seconds >= 330) {
      $('next').click();
      return;
    }
    render();
  }
}, 1000);

function animate() {
  const wave = $('wave');
  if (wave) {
    const c = wave.getContext('2d');
    c.fillStyle = '#172019';
    c.fillRect(0, 0, 320, 30);
    c.strokeStyle = '#77bf92';
    c.beginPath();
    for (let x = 0; x < 320; x++) {
      const y = 15 + 7 * Math.sin(x * 0.14 + state.seconds * 2) + 3 * Math.sin(x * 0.39);
      x ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.stroke();
  }
  if (state.phase === 1 && !paused) drawView();
  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
render();
