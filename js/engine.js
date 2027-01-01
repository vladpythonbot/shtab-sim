/* ============================================================
   engine.js — ядро C2: отделения, приказы, миномёт, фазы
   ============================================================ */

import { GameState, saveFatigue } from './main.js';
import { addBearing, addCrater, addMark } from './map.js';
import { pushRadio } from './comms.js';
import { playOrderConfirm, playMortarFar, playSquelch } from './sound.js';

/* ---------- Состояние миномёта ---------- */
const mortarState = {
  target: null,
  correction: { x: 0, y: 0 },
  sighting: false,
  salvoPending: false,
  sightTimer: 0,
  salvoTimer: 0,
  salvoCount: 0,
  salvoIndex: 0,
  salvoBase: null,
  crewBusy: 0
};

/* ---------- Вспомогательные ---------- */
function dist(ax, ay, bx, by) {
  return Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2);
}

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initEngine() {
  renderSquadList();
  updateMortarTarget();
}

/* ============================================================
   ВЫБОР ОТДЕЛЕНИЯ
   ============================================================ */
export function setSelectedSquad(id) {
  GameState.selectedSquad = id;
  renderSquadList();
}

export function getSelectedSquad() {
  return GameState.squads.find(s => s.id === GameState.selectedSquad) || null;
}

export function onSquadSelect(fn) {
  // hook для внешних модулей
}

/* ============================================================
   РЕНДЕР СПИСКА ОТДЕЛЕНИЙ В КОНСОЛИ
   ============================================================ */
function renderSquadList() {
  const list = document.getElementById('squad-list');
  if (!list) return;
  list.innerHTML = '';

  GameState.squads.forEach(sq => {
    const item = document.createElement('div');
    item.className = 'squad-item' + (sq.id === GameState.selectedSquad ? ' selected' : '');
    item.dataset.squad = sq.id;

    const hpClass = sq.hp > 40 ? '' : 'low';
    const orgClass = sq.org > 30 ? '' : 'low';

    const fireActive = sq.mode === 'fire' ? 'active-fire' : '';
    const ambushActive = sq.mode === 'ambush' ? 'active-ambush' : '';

    let statusLine = '';
    if (sq.orderPending) statusLine = `⏳ Приказ выполняется...`;
    else if (!sq.link) statusLine = '⚠ СВЯЗЬ ПОТЕРЯНА';
    else if (sq.evacRequested && !sq.evacSent) statusLine = '🩸 ЗАПРОС 300 — нужна эвакуация';
    else if (sq.digging) statusLine = '🪏 Окапывается...';
    else if (sq.org < 20) statusLine = '⚠ ПОТЕРЯ УПРАВЛЯЕМОСТИ';

    item.innerHTML = `
      <div class="sq-head">
        <span class="sq-name">${sq.name}</span>
        <span class="sq-callsign">${sq.callsign}</span>
      </div>
      <div class="sq-bars">
        <div class="sq-bar">
          <div class="sq-bar-label">БОЕСПОСОБНОСТЬ ${Math.round(sq.hp)}%</div>
          <div class="sq-bar-track"><div class="sq-bar-fill hp-fill ${hpClass}" style="width:${sq.hp}%"></div></div>
        </div>
        <div class="sq-bar">
          <div class="sq-bar-label">ОРГАНИЗАЦИЯ ${Math.round(sq.org)}%</div>
          <div class="sq-bar-track"><div class="sq-bar-fill org-fill ${orgClass}" style="width:${sq.org}%"></div></div>
        </div>
      </div>
      <div class="sq-modes">
        <button class="sq-mode-btn ${fireActive}" data-squad="${sq.id}" data-mode="fire">ОГОНЬ</button>
        <button class="sq-mode-btn ${ambushActive}" data-squad="${sq.id}" data-mode="ambush">ЗАСАДА</button>
      </div>
      <div class="sq-orders">
        <button class="sq-order-btn" data-squad="${sq.id}" data-action="digin">ОКОПАТЬСЯ</button>
        <button class="sq-order-btn" data-squad="${sq.id}" data-action="smoke">ДЫМ</button>
      </div>
      ${statusLine ? `<div class="sq-status-line">${statusLine}</div>` : ''}
    `;
    list.appendChild(item);
  });
}

/* ============================================================
   ПРИКАЗЫ ОТДЕЛЕНИЯМ
   ============================================================ */

/* Задержка C2: 4–9 секунд, зависит от подавления и связи */
function computeC2Delay(sq) {
  let base = 4 + Math.random() * 5;
  base += sq.suppression * 4;
  if (!sq.link) base *= 2.5;
  return base;
}

export function issueOrder(squadId, target) {
  const sq = GameState.squads.find(s => s.id === squadId);
  if (!sq) return;

  if (!sq.link) {
    pushRadio('КНП', `${sq.callsign}, приказ не проходит — связи нет!`, 'alert');
    return;
  }

  const delay = computeC2Delay(sq);
  sq.orderPending = {
    type: 'move',
    target: { x: target.x, y: target.y },
    timer: delay,
    total: delay
  };

  pushRadio('КНП', `${sq.callsign}, выдвинуться на метку X:${Math.round(target.x)} Y:${Math.round(target.y)}. Приём.`, 'order');
  playSquelch();
  renderSquadList();
}

export function setSquadMode(squadId, mode) {
  const sq = GameState.squads.find(s => s.id === squadId);
  if (!sq) return;
  sq.mode = mode;
  const txt = mode === 'fire' ? 'ОГОНЬ' : 'ЗАСАДА (не стрелять без приказа)';
  pushRadio('КНП', `${sq.callsign}, режим: ${txt}.`, 'order');
  playSquelch();
  renderSquadList();
}

export function orderDigIn(squadId) {
  const sq = GameState.squads.find(s => s.id === squadId);
  if (!sq) return;
  if (sq.digging || sq.dugIn >= 1) return;

  const delay = computeC2Delay(sq);
  sq.orderPending = {
    type: 'digin',
    timer: delay,
    total: delay,
    afterTimer: 14 // само окапывание 14с
  };
  pushRadio('КНП', `${sq.callsign}, окапываться. 14 секунд.`, 'order');
  playSquelch();
  renderSquadList();
}

export function orderSmoke(squadId) {
  const sq = GameState.squads.find(s => s.id === squadId);
  if (!sq) return;
  sq.smoke = true;
  sq.smokeTimer = 20;
  pushRadio('КНП', `${sq.callsign}, дым на себя!`, 'order');
  addMark(sq.x, sq.y, 'smoke', 'ДЫМ');
  playSquelch();
  renderSquadList();
}

/* ============================================================
   МИНОМЁТ
   ============================================================ */
function updateMortarTarget() {
  const el = document.getElementById('mortar-target');
  if (!el) return;
  if (GameState.mortarTarget) {
    el.textContent = `X:${Math.round(GameState.mortarTarget.x)} Y:${Math.round(GameState.mortarTarget.y)}`;
  } else {
    el.textContent = '— (клик по карте)';
  }
}

export function applyCorrection(dir) {
  if (!GameState.mortarTarget) {
    pushRadio('КНП', 'Цель не задана. Кликните по карте.', 'alert');
    return;
  }
  const step = 25;
  if (dir === 'left') mortarState.correction.x -= step;
  else if (dir === 'right') mortarState.correction.x += step;
  else if (dir === 'far') mortarState.correction.y -= step;
  else if (dir === 'near') mortarState.correction.y += step;

  pushRadio('КНП', `Корректура: ΔX=${mortarState.correction.x} ΔY=${mortarState.correction.y}`, 'important');
  playSquelch();
}

export function mortarSight() {
  if (GameState.ammo.of < 1) {
    pushRadio('КНП', 'ОФ мин нет!', 'alert');
    return;
  }
  if (!GameState.mortarTarget) {
    pushRadio('КНП', 'Цель не задана!', 'alert');
    return;
  }
  if (mortarState.sighting || mortarState.salvoPending) return;

  mortarState.sighting = true;
  mortarState.sightTimer = 3; // полёт мины
  mortarState.crewBusy = 3;
  GameState.ammo.of -= 1;

  const tx = GameState.mortarTarget.x + mortarState.correction.x;
  const ty = GameState.mortarTarget.y + mortarState.correction.y;
  mortarState.lastFire = { x: tx, y: ty };

  pushRadio('КНП', 'Миномёт: пристрелочный, 1 мина. Выстрел!', 'order');
  playMortarFar();
  renderSquadList();
}

export function mortarSalvo() {
  if (GameState.ammo.of < 4) {
    pushRadio('КНП', 'Недостаточно ОФ мин для беглого (нужно 4)!', 'alert');
    return;
  }
  if (!GameState.mortarTarget) {
    pushRadio('КНП', 'Цель не задана!', 'alert');
    return;
  }
  if (mortarState.salvoPending || mortarState.sighting) return;

  mortarState.salvoPending = true;
  mortarState.salvoCount = 4;
  mortarState.salvoIndex = 0;
  mortarState.salvoTimer = 2;
  mortarState.salvoBase = {
    x: GameState.mortarTarget.x + mortarState.correction.x,
    y: GameState.mortarTarget.y + mortarState.correction.y
  };
  GameState.ammo.of -= 4;

  pushRadio('КНП', 'Миномёт: беглый, 4 мины. Огонь!', 'order');
  playMortarFar();
}

/* ---------- Ветер: снос траектории ---------- */
function windShift() {
  const wind = GameState.wind;
  const speed = wind.speed;
  // Направление ветра -> вектор сноса
  const dirs = {
    'С':  { dx: 0, dy: 1 },
    'СВ': { dx: -0.7, dy: 0.7 },
    'В':  { dx: -1, dy: 0 },
    'ЮВ': { dx: -0.7, dy: -0.7 },
    'Ю':  { dx: 0, dy: -1 },
    'ЮЗ': { dx: 0.7, dy: -0.7 },
    'З':  { dx: 1, dy: 0 },
    'СЗ': { dx: 0.7, dy: 0.7 }
  };
  const d = dirs[wind.dir] || { dx: 0, dy: 0 };
  const k = speed / 4; // 4 м/с -> эталон
  return { dx: d.dx * 25 * k, dy: d.dy * 25 * k };
}

/* ---------- Проверка Danger Close ---------- */
function checkDangerClose(x, y) {
  for (const sq of GameState.squads) {
    const d = dist(x, y, sq.x, sq.y);
    if (d < 60) {
      GameState.trust -= 8;
      sq.hp = Math.max(0, sq.hp - 15);
      sq.org = Math.max(0, sq.org - 20);
      pushRadio('КНП', `⚠⚠ DANGER CLOSE! ${sq.callsign} под огнём!`, 'alert');
      return true;
    }
  }
  return false;
}

/* ============================================================
   ЭВАКУАЦИЯ 300-х
   ============================================================ */
export function sendEvac(squadId) {
  const sq = GameState.squads.find(s => s.id === squadId);
  if (!sq || !sq.evacRequested || sq.evacSent) return;

  sq.evacSent = true;
  GameState.crews.evac.busy = 20;
  pushRadio('КНП', `Старшина, группа эвакуации на позицию ${sq.callsign}!`, 'order');
  addMark(sq.x, sq.y, 'evac', 'ЭВАК');
  playSquelch();
}

/* ============================================================
   ТУМБЛЕРЫ
   ============================================================ */
export function toggleBattery() {
  GameState.crews.radio.busy = Math.max(0, GameState.crews.radio.busy - 50);
  GameState.squads.forEach(sq => { if (!sq.link) sq.relinkTimer = 5; });
}

export function toggleFlare() {
  GameState.weather.illum = 20;
  // Подсветка сектора: добавляем яркий конус
  addBearing({
    x: 400, y: 400,
    angle: -Math.PI / 2,
    width: Math.PI / 2,
    life: 20,
    alert: false
  });
}

export function toggleBarrage() {
  // Залп старшего начальника — 3 разрыва в случайных точках в радиусе 200м от E5
  for (let i = 0; i < 3; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 80 + Math.random() * 160;
    const x = 440 + Math.cos(a) * r;
    const y = 440 + Math.sin(a) * r;
    addCrater(x, y);
    playMortarFar();
    // Проверка Danger Close
    checkDangerClose(x, y);
  }
  GameState.trust += 3;
}

/* ============================================================
   ОБНОВЛЕНИЕ ЯДРА (вызывается каждый шаг)
   ============================================================ */
export function updateEngine(dt) {
  // --- Таймеры расчётов КНП ---
  Object.keys(GameState.crews).forEach(k => {
    if (GameState.crews[k].busy > 0) {
      GameState.crews[k].busy = Math.max(0, GameState.crews[k].busy - dt);
    }
  });
  updateCrewUI();

  // --- Отделения ---
  GameState.squads.forEach(sq => {
    // Таймеры эвакуации
    if (sq.relinkTimer > 0) {
      sq.relinkTimer -= dt;
      if (sq.relinkTimer <= 0) {
        sq.link = true;
        pushRadio(sq.callsign, 'Связь восстановлена.', 'important');
      }
    }

    // Обработка pending order
    if (sq.orderPending) {
      sq.orderPending.timer -= dt;

      if (sq.orderPending.timer <= 0) {
        // Приказ подтверждён — начинаем выполнение
        const type = sq.orderPending.type;

        if (type === 'move') {
          const t = sq.orderPending.target;
          const dx = t.x - sq.x, dy = t.y - sq.y;
          const d = Math.sqrt(dx * dx + dy * dy);
          const speed = 12; // м/с
          if (d < 5) {
            sq.orderPending = null;
          } else {
            const step = Math.min(d, speed * dt);
            sq.x += (dx / d) * step;
            sq.y += (dy / d) * step;
            // Поворот сектора в сторону движения
            sq.sector.angle = Math.atan2(dy, dx);
          }
        } else if (type === 'digin') {
          if (sq.orderPending.afterTimer === undefined) {
            sq.orderPending.afterTimer = 14;
            sq.digging = true;
            pushRadio(sq.callsign, 'Окапываемся.', 'important');
          } else {
            sq.orderPending.afterTimer -= dt;
            sq.dugIn = Math.min(1, sq.dugIn + dt / 14);
            if (sq.orderPending.afterTimer <= 0) {
              sq.dugIn = 1;
              sq.digging = false;
              sq.orderPending = null;
              sq.org = Math.min(100, sq.org + 10);
              pushRadio(sq.callsign, 'Окоп готов.', 'important');
            }
          }
        }
      }
    }

    // Дым
    if (sq.smoke) {
      sq.smokeTimer -= dt;
      if (sq.smokeTimer <= 0) sq.smoke = false;
    }

    // Регенерация организации
    if (!sq.orderPending && !sq.digging && sq.suppression < 0.2) {
      sq.org = Math.min(100, sq.org + dt * 0.8);
    }

    // Снижение подавления
    sq.suppression = Math.max(0, sq.suppression - dt * 0.15);

    // Потеря управляемости при org < 20%
    if (sq.org < 20 && !sq.panic) {
      sq.panic = true;
      sq.smoke = true;
      sq.smokeTimer = 20;
      pushRadio(sq.callsign, '⚠ Потеря управления! Откат к посадке!', 'alert');
      // Откат к ближайшей посадке (упрощённо — сдвиг на север)
      sq.x += 30;
      sq.y -= 30;
      sq.orderPending = null;
      sq.dugIn = 0;
    }
    if (sq.org >= 30) sq.panic = false;

    // Запрос эвакуации при потерях
    if (sq.hp < 50 && sq.wounded === 0 && !sq.evacRequested) {
      sq.wounded = Math.floor((100 - sq.hp) / 15);
      if (sq.wounded > 0) {
        sq.evacRequested = true;
        pushRadio(sq.callsign, `⚠ Запрос эвакуации 300! Раненых: ${sq.wounded}.`, 'alert');
      }
    }

    // Обновление сектора — смотрит в сторону противника (если известен)
    // Упрощённо: сектор уже задан при движении

    // Постепенное снижение HP, если под огнём (подавление)
    if (sq.suppression > 0.5) {
      sq.hp = Math.max(0, sq.hp - dt * 1.5);
      sq.org = Math.max(0, sq.org - dt * 1);
    }
  });

  // --- Миномёт ---
  updateMortar(dt);

  // --- Люстра ---
  if (GameState.weather.illum > 0) {
    GameState.weather.illum -= dt;
  }

  // --- Скрытые группы противника ---
  updateEnemy(dt);

  // --- Таймеры диспетчей ---
  // (обрабатывается в dispatch.js)

  // --- Перерисовка списка отделений, если нужно ---
  if (Math.floor(GameState.time * 30) % 30 === 0) {
    renderSquadList();
  }
}

/* ============================================================
   ОБНОВЛЕНИЕ МИНОМЁТА
   ============================================================ */
function updateMortar(dt) {
  if (mortarState.sighting) {
    mortarState.sightTimer -= dt;
    if (mortarState.sightTimer <= 0) {
      mortarState.sighting = false;
      // Разрыв
      const ws = windShift();
      const ix = mortarState.lastFire.x + ws.dx;
      const iy = mortarState.lastFire.y + ws.dy;
      addCrater(ix, iy);
      checkDangerClose(ix, iy);
      pushRadio('КНП', `Разрыв: X:${Math.round(ix)} Y:${Math.round(iy)}. Корректируйте.`, 'important');
      playMortarFar();
      // Промах/попадание — оценка для доверия
      evaluateHit(ix, iy);
    }
  }

  if (mortarState.salvoPending) {
    mortarState.salvoTimer -= dt;
    if (mortarState.salvoTimer <= 0 && mortarState.salvoIndex < mortarState.salvoCount) {
      // Очередная мина
      const ws = windShift();
      const jitter = 20; // разброс беглого
      const ix = mortarState.salvoBase.x + ws.dx + (Math.random() - 0.5) * jitter;
      const iy = mortarState.salvoBase.y + ws.dy + (Math.random() - 0.5) * jitter;
      addCrater(ix, iy);
      checkDangerClose(ix, iy);
      evaluateHit(ix, iy);
      playMortarFar();

      mortarState.salvoIndex++;
      mortarState.salvoTimer = 0.8;
    }
    if (mortarState.salvoIndex >= mortarState.salvoCount) {
      mortarState.salvoPending = false;
      pushRadio('КНП', 'Беглый завершён. Наблюдайте.', 'important');
    }
  }
}

/* ---------- Оценка попадания ---------- */
function evaluateHit(x, y) {
  // Проверяем скрытые группы противника
  let hit = false;
  GameState.enemy.forEach(e => {
    if (!e.active) return;
    const d = dist(x, y, e.x, e.y);
    if (d < 40) {
      e.active = false;
      e.hp = 0;
      hit = true;
      GameState.lineE5 = Math.min(100, GameState.lineE5 + 5);
      GameState.trust += 2;
      pushRadio('КНП', 'Есть попадание! Цель поражена.', 'important');
    }
  });
  if (!hit) {
    // Небольшой износ доверия при промахах
    // (осторожно, чтобы не уйти в минус)
    GameState.trust = Math.max(0, GameState.trust - 0.2);
  }
}

/* ============================================================
   ОБНОВЛЕНИЕ ПРОТИВНИКА (скрытые маршруты)
   ============================================================ */
function updateEnemy(dt) {
  GameState.enemy.forEach(e => {
    if (!e.active) return;
    if (e.route.length === 0) {
      e.active = false;
      return;
    }
    e.t += dt * e.speed;
    const segLen = dist(e.route[0].x, e.route[0].y, e.route[1].x, e.route[1].y);
    if (e.t >= segLen) {
      e.t -= segLen;
      e.route.shift();
      if (e.route.length < 2) { e.active = false; return; }
    }
    const a = e.route[0], b = e.route[1];
    const k = e.t / segLen;
    e.x = a.x + (b.x - a.x) * k;
    e.y = a.y + (b.y - a.y) * k;

    // Проверка: если враг близко к отделению — подавление
    GameState.squads.forEach(sq => {
      const d = dist(e.x, e.y, sq.x, sq.y);
      if (d < 120) {
        sq.suppression = Math.min(1, sq.suppression + dt * 0.3);
        // Атака
        sq.hp = Math.max(0, sq.hp - dt * 0.8);
        sq.org = Math.max(0, sq.org - dt * 0.6);
      }
    });
  });
}

/* ============================================================
   ОБНОВЛЕНИЕ UI РАСЧЁТОВ
   ============================================================ */
function updateCrewUI() {
  document.querySelectorAll('.crew-item').forEach(el => {
    const key = el.dataset.crew;
    const st = GameState.crews[key];
    const status = el.querySelector('.crew-status');
    if (!status) return;
    if (st.busy > 0) {
      status.className = 'crew-status busy';
      status.textContent = `ЗАНЯТ ${Math.ceil(st.busy)}с`;
    } else {
      status.className = 'crew-status ready';
      status.textContent = 'ГОТОВ';
    }
  });
}

/* ============================================================
   ФАЗЫ СМЕНЫ
   ============================================================ */
export function startShift() {
  GameState.squads.forEach(sq => {
    sq.link = true;
    sq.orderPending = null;
    sq.dugIn = 0;
    sq.digging = false;
    sq.smoke = false;
    sq.evacRequested = false;
    sq.evacSent = false;
    sq.wounded = 0;
    sq.panic = false;
    sq.suppression = 0;
  });

  GameState.ammo.of = 24;
  GameState.ammo.smoke = 8;
  GameState.ammo.illum = 6;
  GameState.batteryUsed = false;
  GameState.flareUsed = false;
  GameState.barrageUsed = false;

  document.querySelectorAll('.bb-toggle').forEach(b => b.classList.remove('used'));
  renderSquadList();
}

export function endShift() {
  // Рассчитываем итоги, сохраняем усталость
  GameState.squads.forEach(sq => {
    // Усталость = накопленное снижение организации
    GameState.fatigue[sq.id] = Math.min(40, (GameState.fatigue[sq.id] || 0) + Math.round((100 - sq.org) * 0.3));
  });
  saveFatigue();

  // Восстановление эвакуированных
  GameState.squads.forEach(sq => {
    if (sq.evacSent) {
      GameState.trust += 5;
      sq.hp = Math.min(100, sq.hp + 20);
    }
  });

  // Штраф за неотработанные диспетчи
  if (GameState.dispatches) {
    GameState.dispatches.forEach(d => {
      if (!d.resolved) {
        GameState.trust = Math.max(0, GameState.trust - 5);
      }
    });
  }
}

export function nextShift() {
  GameState.shift += 1;
  startShift();

  // Небольшое восстановление HP
  GameState.squads.forEach(sq => {
    sq.hp = Math.min(100, sq.hp + 10);
  });

  // Восстановление доверия
  GameState.trust = Math.min(100, GameState.trust + 5);
}

/* ============================================================
   ЭКСПОРТ для dispatch.js
   ============================================================ */
export function markDispatchResolved(id, ok) {
  if (!GameState.dispatches) return;
  const d = GameState.dispatches.find(x => x.id === id);
  if (!d) return;
  d.resolved = true;
  if (ok) GameState.trust = Math.min(100, GameState.trust + 4);
  else GameState.trust = Math.max(0, GameState.trust - 3);
}