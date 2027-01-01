/* ============================================================
   notebook.js — полевой блокнот командира
   Вкладки: Позывные, Стрельба, РЭБ, Заметки
   Сворачивается/разворачивается кликом или клавишей N
   Заметки сохраняются в localStorage между сменами
   ============================================================ */

import { GameState } from './main.js';
import { playClick } from './sound.js';

/* ---------- DOM ---------- */
let notebook, pages, spine;
let currentPage = 0;
const PAGE_COUNT = 4;

/* ---------- Ключ localStorage для заметок ---------- */
const NOTES_KEY = 'rotacom_notebook_notes';

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initNotebook() {
  notebook = document.getElementById('notebook');
  pages = document.getElementById('notebook-pages');
  spine = document.getElementById('notebook-spine');

  if (!notebook || !pages || !spine) return;

  // Клик по корешку — свернуть/развернуть
  spine.addEventListener('click', () => {
    notebook.classList.toggle('collapsed');
    playClick();
  });

  // Клик по вкладкам
  document.querySelectorAll('.nb-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const page = parseInt(tab.dataset.page, 10);
      switchPage(page);
      playClick();
    });
  });

  // Загрузка заметок из localStorage
  loadNotes();

  // Сохранение заметок при вводе (с дебаунсом)
  const notesEl = document.getElementById('nb-notes');
  if (notesEl) {
    let saveTimer = null;
    notesEl.addEventListener('input', () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => saveNotes(notesEl.value), 400);
    });
  }

  // Горячая клавиша N — уже обрабатывается в main.js, но продублируем
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyN' && !isInputFocused()) {
      notebook.classList.toggle('collapsed');
    }
  });
}

/* ============================================================
   ПЕРЕКЛЮЧЕНИЕ СТРАНИЦ
   ============================================================ */
function switchPage(page) {
  if (page < 0 || page >= PAGE_COUNT) return;
  currentPage = page;

  // Вкладки
  document.querySelectorAll('.nb-tab').forEach(tab => {
    tab.classList.toggle('active', parseInt(tab.dataset.page, 10) === page);
  });

  // Страницы
  document.querySelectorAll('.nb-page').forEach(p => {
    p.classList.toggle('active', parseInt(p.dataset.page, 10) === page);
  });
}

/* ============================================================
   ЗАМЕТКИ — сохранение/загрузка
   ============================================================ */
function saveNotes(text) {
  try {
    localStorage.setItem(NOTES_KEY, text);
  } catch (e) { /* ignore */ }
}

function loadNotes() {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    const el = document.getElementById('nb-notes');
    if (el && raw !== null) {
      el.value = raw;
    }
  } catch (e) { /* ignore */ }
}

/* ============================================================
   ВСПОМОГАТЕЛЬНОЕ
   ============================================================ */
function isInputFocused() {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
}

/* ============================================================
   ЭКСПОРТ для внешних модулей
   ============================================================ */
export function openNotebookToPage(page) {
  if (!notebook) return;
  notebook.classList.remove('collapsed');
  switchPage(page);
}

export function collapseNotebook() {
  if (!notebook) return;
  notebook.classList.add('collapsed');
}

export function getNotebookNotes() {
  const el = document.getElementById('nb-notes');
  return el ? el.value : '';
}

/* ---------- Автодополнение: при первом докладе с ориентиром ---------- */
export function highlightLandmark(landmarkName) {
  // Подсветка соответствующей строки в блокноте
  const items = document.querySelectorAll('.nb-list li');
  items.forEach(li => {
    if (li.textContent.includes(landmarkName)) {
      li.style.background = 'rgba(245, 158, 11, 0.25)';
      setTimeout(() => { li.style.background = ''; }, 1500);
    }
  });
}