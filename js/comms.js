/* ============================================================
   comms.js — радиоэфир, доклады взводов, пеленги, осциллограф
   ============================================================ */

import { GameState, formatClock } from './main.js';
import { addBearing } from './map.js';
import { playSquelch, playClick, playOrderConfirm } from './sound.js';

/* ---------- DOM ---------- */
let radioLog, scope, sctx;

/* ---------- Осциллограф ---------- */
let scopePhase = 0;
let scopeData = [];
const SCOPE_POINTS = 120;

/* ---------- Таймеры генерации докладов ---------- */
let nextReportTimer = 8;   // первый доклад через 8с
let nextAlertTimer = 25;

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initComms() {
  radioLog = document.getElementById('radio-log');
  scope = document.getElementById('scope');
  if (scope) sctx = scope.getContext('2d');

  // Приветственное сообщение
  pushRadio('ШТАБ', 'Смена начата. Сектор E5 под вашим контролем.', 'important');
}

/* ============================================================
   ПУШ В РАДИОЭФИР
   ============================================================ */
export function pushRadio(from, text, kind = 'normal') {
  if (!radioLog) return;

  const div = document.createElement('div');
  div.className = 'radio-msg' + (kind !== 'normal' ? ` ${kind}` : '');

  const t = document.createElement('span');
  t.className = 'r-time';
  t.textContent = `[${formatClock()}]`;

  const f = document.createElement('span');
  f.className = 'r-from';
  f.textContent = `${from}:`;

  const x = document.createElement('span');
  x.className = 'r-text';
  x.textContent = ' ' + text;

  div.appendChild(t);
  div.appendChild(f);
  div.appendChild(x);
  radioLog.appendChild(div);

  // Автопрокрутка
  radioLog.scrollTop = radioLog.scrollHeight;

  // Ограничение длины ленты
  while (radioLog.children.length > 200) {
    radioLog.removeChild(radioLog.firstChild);
  }

  // Звук
  if (kind === 'alert') playSquelch();
}

/* ============================================================
   ОБНОВЛЕНИЕ (каждый шаг движка)
   ============================================================ */
export function updateComms(dt) {
  // --- Генерация обычных докладов ---
  nextReportTimer -= dt;
  if (nextReportTimer <= 0) {
    nextReportTimer = 6 + Math.random() * 8;
    generateSquadReport();
  }

  // --- Генерация тревожных докладов (обнаружение) ---
  nextAlertTimer -= dt;
  if (nextAlertTimer <= 0) {
    nextAlertTimer = 15 + Math.random() * 20;
    generateAlert();
  }

  // --- Осциллограф ---
  updateScope(dt);
}

/* ============================================================
   ГЕНЕРАЦИЯ ДОКЛАДОВ ВЗВОДОВ
   ============================================================ */
function generateSquadReport() {
  const activeSquads = GameState.squads.filter(s => s.link);
  if (activeSquads.length === 0) return;

  const sq = activeSquads[Math.floor(Math.random() * activeSquads.length)];

  // Выбор типа доклада
  const roll = Math.random();
  const landmarks = ['Ор.1 «Перекрёсток»', 'Ор.2 «Высота»', 'Ор.3 «Хутор»', 'Ор.4 «Балка»'];

  if (roll < 0.25) {
    // Доклад о наблюдении (с пеленгом)
    const targetX = 300 + Math.random() * 300;
    const targetY = 200 + Math.random() * 300;
    const angle = Math.atan2(targetY - sq.y, targetX - sq.x);
    const lm = landmarks[Math.floor(Math.random() * landmarks.length)];
    pushRadio(sq.callsign, `Наблюдаю движение в направлении ${lm}. Азимут ${String(Math.round((angle * 180 / Math.PI + 360) % 360)).padStart(3, '0')}.`, 'normal');

    addBearing({
      x: sq.x, y: sq.y,
      angle: angle,
      width: Math.PI / 10,
      life: 14,
      alert: false
    });

  } else if (roll < 0.5) {
    // Доклад о состоянии
    const hp = Math.round(sq.hp);
    const org = Math.round(sq.org);
    if (hp < 50) {
      pushRadio(sq.callsign, `Потери: боеспособность ${hp}%. Нужна поддержка.`, 'alert');
    } else if (org < 40) {
      pushRadio(sq.callsign, `Организация ${org}%. Люди вымотаны, нужна передышка.`, 'important');
    } else {
      pushRadio(sq.callsign, `Держим позицию. Боеспособность ${hp}%, организация ${org}%.`, 'normal');
    }

  } else if (roll < 0.7) {
    // Акустический доклад (звук боя)
    const lm = landmarks[Math.floor(Math.random() * landmarks.length)];
    const az = Math.floor(Math.random() * 360);
    pushRadio(sq.callsign, `Слышу шум боя со стороны ${lm}, азимут ${String(az).padStart(3, '0')}.`, 'important');

    addBearing({
      x: sq.x, y: sq.y,
      angle: az * Math.PI / 180,
      width: Math.PI / 12,
      life: 12,
      alert: true
    });

  } else if (roll < 0.85) {
    // Запрос пристрелки / корректировки
    pushRadio(sq.callsign, 'Готовы корректировать огонь. Наблюдаем район.', 'normal');

  } else {
    // Доклад о погоде/ветре
    pushRadio(sq.callsign, `Ветер ${GameState.wind.dir} ${GameState.wind.speed} м/с. Видимость нормальная.`, 'normal');
  }
}

/* ============================================================
   ГЕНЕРАЦИЯ ТРЕВОЖНЫХ ДОКЛАДОВ
   ============================================================ */
function generateAlert() {
  const activeSquads = GameState.squads.filter(s => s.link && s.hp > 20);
  if (activeSquads.length === 0) return;

  const sq = activeSquads[Math.floor(Math.random() * activeSquads.length)];

  // Вероятность контакта — зависит от близости врага
  let nearestEnemyDist = 9999;
  let nearestEnemy = null;
  GameState.enemy.forEach(e => {
    if (!e.active) return;
    const d = Math.sqrt((e.x - sq.x) ** 2 + (e.y - sq.y) ** 2);
    if (d < nearestEnemyDist) {
      nearestEnemyDist = d;
      nearestEnemy = e;
    }
  });

  if (nearestEnemy && nearestEnemyDist < 250) {
    // Реальный контакт
    const angle = Math.atan2(nearestEnemy.y - sq.y, nearestEnemy.x - sq.x);
    const az = String(Math.round((angle * 180 / Math.PI + 360) % 360)).padStart(3, '0');

    pushRadio(sq.callsign, `⚠ КОНТАКТ! Противник на удалении ${Math.round(nearestEnemyDist)} м, азимут ${az}!`, 'alert');

    addBearing({
      x: sq.x, y: sq.y,
      angle: angle,
      width: Math.PI / 12,
      life: 10,
      alert: true
    });

    // Подавление
    sq.suppression = Math.min(1, sq.suppression + 0.4);
  } else {
    // Ложная тревога
    const lm = ['Ор.1 «Перекрёсток»', 'Ор.2 «Высота»', 'Ор.3 «Хутор»', 'Ор.4 «Балка»'];
    const l = lm[Math.floor(Math.random() * lm.length)];
    pushRadio(sq.callsign, `Возможно движение у ${l}. Уточняем.`, 'important');
  }
}

/* ============================================================
   ОСЦИЛЛОГРАФ
   ============================================================ */
function updateScope(dt) {
  if (!sctx) return;

  // Частота сигнала зависит от состояния связи
  const linked = GameState.squads.filter(s => s.link).length;
  const ratio = linked / (GameState.squads.length || 1);

  // Фаза
  scopePhase += dt * (2 + ratio * 6);

  // Новое значение
  const base = Math.sin(scopePhase) * (0.4 + ratio * 0.5);
  const noise = (Math.random() - 0.5) * (0.2 + (1 - ratio) * 0.5);
  const val = Math.max(-1, Math.min(1, base + noise));

  scopeData.push(val);
  if (scopeData.length > SCOPE_POINTS) scopeData.shift();

  // Рисуем
  const W = scope.width, H = scope.height;
  sctx.fillStyle = '#050a0f';
  sctx.fillRect(0, 0, W, H);

  // Сетка
  sctx.strokeStyle = 'rgba(56,189,248,0.15)';
  sctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    sctx.beginPath();
    sctx.moveTo(0, H * i / 4);
    sctx.lineTo(W, H * i / 4);
    sctx.stroke();
  }

  // Линия сигнала
  sctx.strokeStyle = ratio > 0.7 ? '#38bdf8' : (ratio > 0.4 ? '#f59e0b' : '#ef4444');
  sctx.lineWidth = 1.5;
  sctx.beginPath();
  for (let i = 0; i < scopeData.length; i++) {
    const x = (i / SCOPE_POINTS) * W;
    const y = H / 2 - scopeData[i] * (H / 2 - 4);
    if (i === 0) sctx.moveTo(x, y);
    else sctx.lineTo(x, y);
  }
  sctx.stroke();

  // Точка на конце
  if (scopeData.length > 0) {
    const last = scopeData[scopeData.length - 1];
    sctx.fillStyle = '#38bdf8';
    sctx.beginPath();
    sctx.arc(W - 2, H / 2 - last * (H / 2 - 4), 2, 0, Math.PI * 2);
    sctx.fill();
  }
}

/* ============================================================
   ЭКСПОРТ для внешних модулей
   ============================================================ */
export function reportEnemyContact(squad, enemy) {
  const angle = Math.atan2(enemy.y - squad.y, enemy.x - squad.x);
  const d = Math.sqrt((enemy.x - squad.x) ** 2 + (enemy.y - squad.y) ** 2);
  const az = String(Math.round((angle * 180 / Math.PI + 360) % 360)).padStart(3, '0');
  pushRadio(squad.callsign, `Контакт! Дистанция ${Math.round(d)} м, азимут ${az}.`, 'alert');
  addBearing({
    x: squad.x, y: squad.y,
    angle: angle,
    width: Math.PI / 12,
    life: 12,
    alert: true
  });
}

export function reportSquadStatus(squad) {
  pushRadio(squad.callsign, `Боеспособность ${Math.round(squad.hp)}%, организация ${Math.round(squad.org)}%.`, 'normal');
}

export function reportOrderConfirm(squad) {
  pushRadio(squad.callsign, 'Приказ принят, выполняю.', 'order');
  playOrderConfirm();
}

export function reportOrderFail(squad, reason) {
  pushRadio(squad.callsign, `Приказ не выполнен: ${reason}.`, 'alert');
}

export function reportEvacDone(squad, count) {
  pushRadio('СТАРШИНА', `Эвакуировано раненых: ${count}. ${squad.callsign} продолжает бой.`, 'important');
}

export function reportFriendlyFire(squad) {
  pushRadio('ШТАБ', `⚠ Огонь по своим! ${squad.callsign} под ударом. Доверие снижено.`, 'alert');
}

export function reportDispatchComplete(text) {
  pushRadio('ШТАБ', `БЧР выполнено: ${text}. Спасибо, командир.`, 'important');
}

export function reportDispatchFail(text) {
  pushRadio('ШТАБ', `БЧР не выполнено: ${text}. Отчёт принят.`, 'alert');
}

export function clearRadio() {
  if (radioLog) radioLog.innerHTML = '';
}