/* ============================================================
   aar.js — разбор полётов (After Action Report)
   Снимает туман войны: рисует реальные маршруты противника
   красным пунктиром, показывает статистику смены
   ============================================================ */

import { GameState, formatClock } from './main.js';
import { playClick } from './sound.js';

/* ---------- DOM ---------- */
let modal, content, closeBtn;

/* ---------- Снимок состояния для AAR ---------- */
let aarSnapshot = null;

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initAAR() {
  modal = document.getElementById('aar-modal');
  content = document.getElementById('aar-content');
  closeBtn = document.getElementById('aar-close');
}

/* ============================================================
   ПОКАЗ AAR
   ============================================================ */
export function showAAR() {
  if (!modal || !content) return;

  // Снимаем снимок текущего состояния
  aarSnapshot = captureSnapshot();

  // Строим содержимое
  content.innerHTML = buildAARContent(aarSnapshot);

  // Показываем модал
  modal.classList.remove('hidden');

  // Рисуем маршруты противника поверх карты (временно)
  renderEnemyRoutesOnMap();

  // Звук
  playClick();
}

/* ============================================================
   СНЯТИЕ СНИМКА
   ============================================================ */
function captureSnapshot() {
  const enemyRoutes = GameState.enemy.map(e => ({
    id: e.id,
    type: e.type,
    active: e.active,
    route: e.route.map(p => ({ x: p.x, y: p.y })),
    finalX: e.x,
    finalY: e.y
  }));

  const squadStats = GameState.squads.map(s => ({
    callsign: s.callsign,
    name: s.name,
    hp: Math.round(s.hp),
    org: Math.round(s.org),
    dugIn: s.dugIn,
    evacSent: s.evacSent,
    wounded: s.wounded,
    link: s.link
  }));

  const marks = GameState.playerMarks.map(m => ({
    x: m.x, y: m.y, type: m.type, label: m.label
  }));

  const craters = GameState.craters.map(c => ({ x: c.x, y: c.y, t: c.t }));

  // Статистика по бланкам
  const dispatchSummary = getDispatchStats();

  return {
    time: GameState.time,
    clock: formatClock(),
    shift: GameState.shift,
    trust: Math.round(GameState.trust),
    lineE5: Math.round(GameState.lineE5),
    enemyRoutes,
    squadStats,
    marks,
    craters,
    dispatchSummary,
    ammoLeft: { ...GameState.ammo }
  };
}

/* ============================================================
   СТАТИСТИКА ПО БЛАНКАМ
   ============================================================ */
function getDispatchStats() {
  const list = GameState.dispatches || [];
  let done = 0, failed = 0, unresolved = 0;
  list.forEach(d => {
    if (!d.resolved) unresolved++;
    else {
      // Проверяем, было ли условие выполнено
      try {
        if (d.template && d.template.condition(GameState)) done++;
        else failed++;
      } catch (e) { failed++; }
    }
  });
  return { done, failed, unresolved, total: list.length };
}

/* ============================================================
   ПОСТРОЕНИЕ СОДЕРЖИМОГО AAR
   ============================================================ */
function buildAARContent(snap) {
  const lines = [];

  // --- Заголовок смены ---
  lines.push(`<div class="aar-line"><b>Смена №${snap.shift}</b> · Завершена в ${snap.clock} · Длительность: ${Math.floor(snap.time / 60)} мин ${Math.floor(snap.time % 60)} с</div>`);

  // --- Итоговые показатели ---
  const trustClass = snap.trust >= 75 ? 'aar-good' : (snap.trust >= 50 ? 'aar-warn' : 'aar-bad');
  const lineClass = snap.lineE5 >= 85 ? 'aar-good' : (snap.lineE5 >= 70 ? 'aar-warn' : 'aar-bad');

  lines.push(`<div class="aar-line">Доверие штаба: <b class="${trustClass}">${snap.trust}%</b></div>`);
  lines.push(`<div class="aar-line">Контроль рубежа E5: <b class="${lineClass}">${snap.lineE5}%</b></div>`);

  // --- Отделения ---
  lines.push(`<div class="aar-line" style="margin-top:10px; color:#38bdf8;"><b>ПОДРАЗДЕЛЕНИЯ:</b></div>`);
  snap.squadStats.forEach(s => {
    const hpCls = s.hp >= 70 ? 'aar-good' : (s.hp >= 40 ? 'aar-warn' : 'aar-bad');
    const orgCls = s.org >= 60 ? 'aar-good' : (s.org >= 30 ? 'aar-warn' : 'aar-bad');
    let extra = '';
    if (s.evacSent) extra = ` · <span class="aar-good">эвакуация проведена</span>`;
    else if (s.wounded > 0) extra = ` · <span class="aar-bad">раненых ${s.wounded}</span>`;
    if (!s.link) extra += ` · <span class="aar-bad">потеря связи</span>`;
    if (s.dugIn >= 0.9) extra += ` · <span class="aar-good">окопан</span>`;
    lines.push(
      `<div class="aar-line">${s.callsign} (${s.name}): ` +
      `Боеспособность <b class="${hpCls}">${s.hp}%</b>, ` +
      `Организация <b class="${orgCls}">${s.org}%</b>${extra}</div>`
    );
  });

  // --- Противник ---
  const killed = snap.enemyRoutes.filter(e => !e.active).length;
  const escaped = snap.enemyRoutes.filter(e => e.active).length;
  lines.push(`<div class="aar-line" style="margin-top:10px; color:#38bdf8;"><b>ПРОТИВНИК:</b></div>`);
  lines.push(`<div class="aar-line">Групп обнаружено/ликвидировано: <b class="aar-good">${killed}</b> · Остались активны: <b class="aar-bad">${escaped}</b></div>`);
  lines.push(`<div class="aar-line">Маршруты противника отображены на планшете <span style="color:#ef4444;">красным пунктиром</span> для сверки с вашими метками.</div>`);

  // --- Бланки БЧР ---
  if (snap.dispatchSummary.total > 0) {
    lines.push(`<div class="aar-line" style="margin-top:10px; color:#38bdf8;"><b>БЧР ИЗ ШТАБА:</b></div>`);
    lines.push(
      `<div class="aar-line">Выполнено: <b class="aar-good">${snap.dispatchSummary.done}</b> · ` +
      `Провалено: <b class="aar-bad">${snap.dispatchSummary.failed}</b> · ` +
      `Не отработано: <b class="aar-warn">${snap.dispatchSummary.unresolved}</b></div>`
    );
  }

  // --- Боеприпасы ---
  lines.push(`<div class="aar-line" style="margin-top:10px; color:#38bdf8;"><b>ОСТАТОК БК:</b></div>`);
  lines.push(`<div class="aar-line">ОФ: ${snap.ammoLeft.of} · Дым: ${snap.ammoLeft.smoke} · Осв: ${snap.ammoLeft.illum}</div>`);

  // --- Оценка командира ---
  lines.push(`<div class="aar-line" style="margin-top:10px; color:#38bdf8;"><b>ИТОГОВАЯ ОЦЕНКА:</b></div>`);
  const verdict = evaluateVerdict(snap);
  lines.push(`<div class="aar-line"><b class="${verdict.cls}">${verdict.text}</b></div>`);

  return lines.join('');
}

/* ============================================================
   ИТОГОВАЯ ОЦЕНКА
   ============================================================ */
function evaluateVerdict(snap) {
  let score = 0;
  score += snap.trust * 0.4;
  score += snap.lineE5 * 0.4;

  snap.squadStats.forEach(s => {
    score += s.hp * 0.1;
    score += s.org * 0.05;
    if (s.evacSent) score += 5;
  });

  score += snap.dispatchSummary.done * 4;
  score -= snap.dispatchSummary.failed * 3;
  score -= snap.dispatchSummary.unresolved * 2;

  if (score >= 80) return { text: 'ОТЛИЧНО. Рота удержала рубеж, штаб доволен.', cls: 'aar-good' };
  if (score >= 60) return { text: 'ХОРОШО. Задача выполнена с потерями.', cls: 'aar-good' };
  if (score >= 40) return { text: 'УДОВЛЕТВОРИТЕЛЬНО. Рубеж под контролем, но есть замечания.', cls: 'aar-warn' };
  if (score >= 20) return { text: 'СЛАБО. Штаб выражает озабоченность.', cls: 'aar-warn' };
  return { text: 'НЕУДОВЛЕТВОРИТЕЛЬНО. Требуется разбор действий командира.', cls: 'aar-bad' };
}

/* ============================================================
   ОТРИСОВКА МАРШРУТОВ ПРОТИВНИКА НА КАРТЕ
   ============================================================ */
function renderEnemyRoutesOnMap() {
  const overlay = document.getElementById('map-overlay');
  if (!overlay) return;
  const octx = overlay.getContext('2d');

  // Рисуем поверх текущего overlay
  octx.save();

  // Маршруты противника — красный пунктир
  if (aarSnapshot && aarSnapshot.enemyRoutes) {
    aarSnapshot.enemyRoutes.forEach(e => {
      if (e.route.length < 2) return;

      octx.strokeStyle = e.active ? 'rgba(239,68,68,0.9)' : 'rgba(239,68,68,0.5)';
      octx.lineWidth = 2.5;
      octx.setLineDash([8, 6]);
      octx.beginPath();
      octx.moveTo(e.route[0].x, e.route[0].y);
      for (let i = 1; i < e.route.length; i++) {
        octx.lineTo(e.route[i].x, e.route[i].y);
      }
      octx.stroke();
      octx.setLineDash([]);

      // Конечная точка
      const last = e.route[e.route.length - 1];
      octx.fillStyle = e.active ? '#ef4444' : 'rgba(239,68,68,0.5)';
      octx.beginPath();
      octx.arc(last.x, last.y, 6, 0, Math.PI * 2);
      octx.fill();

      // Подпись
      octx.fillStyle = '#ef4444';
      octx.font = 'bold 10px monospace';
      octx.fillText(e.type === 'bmp' ? 'БМП' : 'ПЕХ', last.x + 8, last.y + 3);

      // Начальная точка — кружок
      const start = e.route[0];
      octx.strokeStyle = 'rgba(239,68,68,0.7)';
      octx.lineWidth = 1.5;
      octx.beginPath();
      octx.arc(start.x, start.y, 4, 0, Math.PI * 2);
      octx.stroke();
    });
  }

  // Подписи меток игрока (для сверки)
  if (aarSnapshot && aarSnapshot.marks) {
    aarSnapshot.marks.forEach(m => {
      const colors = { target: '#ef4444', sight: '#f59e0b', smoke: '#9ca3af', evac: '#22c55e' };
      octx.strokeStyle = colors[m.type] || '#38bdf8';
      octx.lineWidth = 1.5;
      octx.beginPath();
      octx.arc(m.x, m.y, 12, 0, Math.PI * 2);
      octx.stroke();
    });
  }

  octx.restore();
}

/* ============================================================
   ЗАКРЫТИЕ AAR
   ============================================================ */
export function closeAAR() {
  if (modal) modal.classList.add('hidden');
  clearEnemyRoutesFromMap();
}

function clearEnemyRoutesFromMap() {
  const overlay = document.getElementById('map-overlay');
  if (!overlay) return;
  // Очищаем overlay — но он перерисовывается каждый кадр в map.js,
  // поэтому просто сбрасываем снимок
  aarSnapshot = null;
}

/* ============================================================
   ХУК: нажатие на кнопку закрытия AAR
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('aar-close');
  if (btn) {
    btn.addEventListener('click', () => {
      closeAAR();
      playClick();
    });
  }
});

/* ============================================================
   ЭКСПОРТ для внешних модулей
   ============================================================ */
export function getAARSnapshot() {
  return aarSnapshot;
}

export function isAARVisible() {
  return modal && !modal.classList.contains('hidden');
}