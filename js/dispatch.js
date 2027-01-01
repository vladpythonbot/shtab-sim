/* ============================================================
   dispatch.js — входящие бумажные бланки БЧР из штаба
   Появляются раз в 60–90 секунд, можно перетаскивать,
   штамповать «ВЫПОЛНЕНО» / «НЕВОЗМОЖНО»
   ============================================================ */

import { GameState } from './main.js';
import { pushRadio } from './comms.js';
import { playClick, playOrderConfirm, playAlertBeep } from './sound.js';

/* ---------- DOM ---------- */
let stack;

/* ---------- Состояние ---------- */
let nextDispatchTimer = 45; // первый бланк через 45с
let dispatchCounter = 0;

/* ---------- Шаблоны бланков ---------- */
const DISPATCH_TEMPLATES = [
  {
    id: 'smoke_e5',
    title: 'БЧР №{n} · ШТАБ БАТАЛЬОНА',
    text: 'Поставить дымовую завесу в квадрате E5 для прикрытия переброски 2-го взвода.',
    condition: (gs) => {
      return gs.squads.some(s => s.smoke && s.x >= 400 && s.x <= 500 && s.y >= 400 && s.y <= 500);
    },
    reward: 5,
    penalty: -3
  },
  {
    id: 'recon_g3',
    title: 'БЧР №{n} · ШТАБ БАТАЛЬОНА',
    text: 'Провести доразведку квадрата G3 с БПЛА. Подтвердить отсутствие/наличие противника.',
    condition: (gs) => {
      return gs.uavVisitedG3 === true;
    },
    reward: 6,
    penalty: -4
  },
  {
    id: 'dig_in',
    title: 'БЧР №{n} · ШТАБ БАТАЛЬОНА',
    text: 'Обеспечить окапывание не менее двух отделений на рубеже E5.',
    condition: (gs) => {
      return gs.squads.filter(s => s.dugIn >= 0.9).length >= 2;
    },
    reward: 5,
    penalty: -3
  },
  {
    id: 'evac_300',
    title: 'БЧР №{n} · ШТАБ БАТАЛЬОНА',
    text: 'Организовать эвакуацию раненых (300) из подразделений на передовой.',
    condition: (gs) => {
      return gs.squads.some(s => s.evacSent);
    },
    reward: 7,
    penalty: -4
  },
  {
    id: 'repel_attack',
    title: 'БЧР №{n} · ШТАБ БАТАЛЬОНА',
    text: 'Не допустить снижения контроля рубежа E5 ниже 70%. Доложить о результате.',
    condition: (gs) => {
      return gs.lineE5 >= 70;
    },
    reward: 4,
    penalty: -5
  },
  {
    id: 'mortar_suppress',
    title: 'БЧР №{n} · ШТАБ БАТАЛЬОНА',
    text: 'Подавить выявленную группу противника миномётным огнём (не менее 4 мин).',
    condition: (gs) => {
      const recent = gs.craters.filter(c => gs.time - c.t < 90);
      return recent.length >= 4;
    },
    reward: 6,
    penalty: -3
  },
  {
    id: 'hold_line',
    title: 'БЧР №{n} · ШТАБ БАТАЛЬОНА',
    text: 'Удержать рубеж E5 до конца смены. Не допустить прорыва.',
    condition: (gs) => {
      return gs.lineE5 >= 85;
    },
    reward: 8,
    penalty: -5
  }
];

/* ---------- Активные бланки ---------- */
const activeDispatches = [];

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initDispatches() {
  stack = document.getElementById('dispatch-stack');
  if (!stack) return;

  activeDispatches.length = 0;
  dispatchCounter = 0;
  nextDispatchTimer = 45;
}

/* ============================================================
   ОБНОВЛЕНИЕ (каждый шаг движка)
   ============================================================ */
export function updateDispatches(dt) {
  if (GameState.phase === 'active' && GameState.running) {
    nextDispatchTimer -= dt;
    if (nextDispatchTimer <= 0 && activeDispatches.length < 3) {
      spawnDispatch();
      nextDispatchTimer = 60 + Math.random() * 30;
    }
  }

  activeDispatches.forEach(d => {
    if (d.resolved) return;
    const done = d.template.condition(GameState);
    const el = document.getElementById(d.domId);
    if (el) {
      el.classList.toggle('ready', done);
    }
  });
}

/* ============================================================
   СОЗДАНИЕ БЛАНКА
   ============================================================ */
function spawnDispatch() {
  const available = DISPATCH_TEMPLATES.filter(t =>
    !activeDispatches.some(d => d.template.id === t.id && !d.resolved)
  );
  if (available.length === 0) return;

  const tpl = available[Math.floor(Math.random() * available.length)];
  dispatchCounter++;

  const domId = `dispatch-${dispatchCounter}`;
  const dispatch = {
    id: `d${dispatchCounter}`,
    domId,
    template: tpl,
    resolved: false,
    createdAt: GameState.time,
    expired: false
  };
  activeDispatches.push(dispatch);
  GameState.dispatches = activeDispatches;

  const el = document.createElement('div');
  el.className = 'dispatch';
  el.id = domId;
  el.dataset.dispatchId = dispatch.id;

  const title = tpl.title.replace('{n}', String(dispatchCounter));
  el.innerHTML = `
    <div class="dispatch-seal">ШТАБ<br>БАТ</div>
    <h5>${title}</h5>
    <p>${tpl.text}</p>
    <div class="dispatch-actions">
      <button class="btn-done" data-action="done">ВЫПОЛНЕНО</button>
      <button class="btn-fail" data-action="fail">НЕВОЗМОЖНО</button>
    </div>
  `;

  enableDrag(el);

  el.querySelector('.btn-done').addEventListener('click', (e) => {
    e.stopPropagation();
    resolveDispatch(dispatch, true);
  });
  el.querySelector('.btn-fail').addEventListener('click', (e) => {
    e.stopPropagation();
    resolveDispatch(dispatch, false);
  });

  stack.appendChild(el);

  pushRadio('ШТАБ', `Входящий БЧР №${dispatchCounter}: ${tpl.text}`, 'important');
  playAlertBeep();
}

/* ============================================================
   РАЗРЕШЕНИЕ БЛАНКА
   ============================================================ */
function resolveDispatch(dispatch, claimedDone) {
  if (dispatch.resolved) return;
  dispatch.resolved = true;

  const el = document.getElementById(dispatch.domId);
  if (!el) return;

  const actuallyDone = dispatch.template.condition(GameState);

  if (claimedDone && actuallyDone) {
    el.classList.add('stamped-done');
    el.style.borderColor = '#3a8a3a';
    el.style.background = '#e0f0dc';
    GameState.trust = Math.min(100, GameState.trust + dispatch.template.reward);
    pushRadio('ШТАБ', `БЧР №${dispatchCounter} принято как выполненное. Доверие +${dispatch.template.reward}.`, 'important');
    playOrderConfirm();
  } else if (claimedDone && !actuallyDone) {
    el.classList.add('stamped-fail');
    el.style.borderColor = '#8a3a3a';
    el.style.background = '#f0dcd6';
    GameState.trust = Math.max(0, GameState.trust - Math.abs(dispatch.template.penalty) * 2);
    pushRadio('ШТАБ', `⚠ БЧР №${dispatchCounter}: условие не выполнено! Доверие снижено.`, 'alert');
    playAlertBeep();
  } else if (!claimedDone) {
    el.classList.add('stamped-fail');
    el.style.borderColor = '#8a6a3a';
    el.style.background = '#f0eadc';
    GameState.trust = Math.max(0, GameState.trust - Math.abs(dispatch.template.penalty));
    pushRadio('ШТАБ', `БЧР №${dispatchCounter} отклонено. Доверие −${Math.abs(dispatch.template.penalty)}.`, 'alert');
    playAlertBeep();
  }

  el.querySelectorAll('.dispatch-actions button').forEach(b => {
    b.disabled = true;
    b.style.opacity = '0.4';
  });

  setTimeout(() => {
    if (el.parentNode) {
      el.style.transition = 'opacity 0.6s, transform 0.6s';
      el.style.opacity = '0';
      el.style.transform = 'translateX(300px)';
      setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
        const idx = activeDispatches.findIndex(d => d.id === dispatch.id);
        if (idx >= 0) activeDispatches.splice(idx, 1);
      }, 650);
    }
  }, 5000);

  playClick();
}

/* ============================================================
   ПЕРЕТАСКИВАНИЕ БЛАНКА
   ============================================================ */
function enableDrag(el) {
  let dragging = false;
  let offsetX = 0, offsetY = 0;

  el.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) return;
    dragging = true;
    const rect = el.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    el.style.position = 'fixed';
    el.style.left = rect.left + 'px';
    el.style.top = rect.top + 'px';
    el.style.width = rect.width + 'px';
    el.style.zIndex = 999;
    el.style.cursor = 'grabbing';
    e.preventDefault();
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    el.style.left = (e.clientX - offsetX) + 'px';
    el.style.top = (e.clientY - offsetY) + 'px';
  });

  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    el.style.cursor = 'grab';
  });
}

/* ============================================================
   ПРОВЕРКА УСЛОВИЙ ДЛЯ ВНЕШНИХ МОДУЛЕЙ
   ============================================================ */
export function notifyUAVVisitG3() {
  GameState.uavVisitedG3 = true;
}

export function resetDispatchState() {
  activeDispatches.length = 0;
  dispatchCounter = 0;
  nextDispatchTimer = 45;
  GameState.uavVisitedG3 = false;
  if (stack) stack.innerHTML = '';
}

/* ============================================================
   ПРОВЕРКА ЗАВЕРШЕНИЯ ВСЕХ БЛАНКОВ (для AAR)
   ============================================================ */
export function getDispatchSummary() {
  let done = 0, failed = 0, unresolved = 0;
  activeDispatches.forEach(d => {
    if (!d.resolved) unresolved++;
    else if (d.template.condition(GameState)) done++;
    else failed++;
  });
  return { done, failed, unresolved };
}
export function onDispatchResolved() { /* заглушка для main.js */ }