'use strict';

let hoverPos = null;
const base = document.createElement('canvas');
base.width = 800;
base.height = 800;

const topoOverlay = document.createElement('canvas');
topoOverlay.width = 800;
topoOverlay.height = 800;

let mapLayerMode = 'hybrid'; // 'hybrid' | 'satellite' | 'topo'

function getElevation(x, y) {
  const nx = x / 800;
  const ny = y / 800;
  const hill1 = 24 * Math.exp(-((nx - 0.24) ** 2 + (ny - 0.26) ** 2) / 0.045);
  const hill2 = 20 * Math.exp(-((nx - 0.78) ** 2 + (ny - 0.74) ** 2) / 0.055);
  const gully = -14 * Math.exp(-((ny - (0.85 - nx * 0.75)) ** 2) / 0.008);
  return 142 + hill1 + hill2 + gully + 2.5 * Math.sin(nx * 14) * Math.cos(ny * 14);
}

function tracePoly(c, pts) {
  c.beginPath();
  pts.forEach((p, i) => (i === 0 ? c.moveTo(p.at(0), p.at(1)) : c.lineTo(p.at(0), p.at(1))));
}

(function bakeGisLayers() {
  let s = 20270530;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);

  const fields = Array.of(
    { pts: Array.of(Array.of(0, 0), Array.of(310, 0), Array.of(295, 240), Array.of(0, 255)), tone: '#2d3726', ang: 0.15 },
    { pts: Array.of(Array.of(310, 0), Array.of(560, 0), Array.of(545, 225), Array.of(295, 240)), tone: '#383424', ang: 0 },
    { pts: Array.of(Array.of(560, 0), Array.of(800, 0), Array.of(800, 260), Array.of(545, 225)), tone: '#253123', ang: -0.2 },
    { pts: Array.of(Array.of(0, 255), Array.of(295, 240), Array.of(340, 490), Array.of(0, 515)), tone: '#343b28', ang: 0 },
    { pts: Array.of(Array.of(295, 240), Array.of(545, 225), Array.of(520, 480), Array.of(340, 490)), tone: '#293322', ang: 0.05 },
    { pts: Array.of(Array.of(545, 225), Array.of(800, 260), Array.of(800, 520), Array.of(520, 480)), tone: '#3c3626', ang: 0.3 },
    { pts: Array.of(Array.of(0, 515), Array.of(340, 490), Array.of(315, 800), Array.of(0, 800)), tone: '#263021', ang: -0.1 },
    { pts: Array.of(Array.of(340, 490), Array.of(520, 480), Array.of(560, 800), Array.of(315, 800)), tone: '#333825', ang: 0 },
    { pts: Array.of(Array.of(520, 480), Array.of(800, 520), Array.of(800, 800), Array.of(560, 800)), tone: '#2b3524', ang: 0.12 }
  );

  const windbreaks = Array.of(
    Array.of(Array.of(15, 252), Array.of(295, 240), Array.of(545, 225), Array.of(785, 258)),
    Array.of(Array.of(15, 512), Array.of(340, 490), Array.of(520, 480), Array.of(785, 518)),
    Array.of(Array.of(308, 12), Array.of(295, 240), Array.of(340, 490), Array.of(316, 788)),
    Array.of(Array.of(558, 12), Array.of(545, 225), Array.of(520, 480), Array.of(558, 788)),
    Array.of(Array.of(80, 110), Array.of(240, 105)),
    Array.of(Array.of(610, 630), Array.of(750, 620))
  );

  const mainRoads = Array.of(
    Array.of(Array.of(0, 420), Array.of(220, 405), Array.of(430, 390), Array.of(640, 365), Array.of(800, 350)),
    Array.of(Array.of(405, 0), Array.of(418, 200), Array.of(430, 390), Array.of(455, 610), Array.of(470, 800))
  );

  const dirtRoads = Array.of(
    Array.of(Array.of(20, 232), Array.of(285, 222), Array.of(535, 208), Array.of(780, 240)),
    Array.of(Array.of(355, 20), Array.of(360, 480), Array.of(335, 780)),
    Array.of(Array.of(430, 390), Array.of(535, 470), Array.of(770, 505))
  );

  const stream = Array.of(Array.of(0, 690), Array.of(190, 560), Array.of(390, 430), Array.of(610, 260), Array.of(800, 95));
  const buildings = Array.of(
    { x: 446, y: 362, w: 22, h: 12, rot: -0.1 },
    { x: 452, y: 378, w: 14, h: 9, rot: -0.1 },
    { x: 392, y: 406, w: 18, h: 11, rot: 0.05 },
    { x: 175, y: 210, w: 26, h: 10, rot: -0.05 },
    { x: 178, y: 224, w: 26, h: 10, rot: -0.05 }
  );

  // 1. Спутниковая подложка (base)
  const sb = base.getContext('2d');
  sb.fillStyle = '#252c20';
  sb.fillRect(0, 0, 800, 800);

  for (const f of fields) {
    sb.save();
    tracePoly(sb, f.pts);
    sb.closePath();
    sb.fillStyle = f.tone;
    sb.fill();
    sb.clip();
    if (f.ang !== 0) {
      sb.strokeStyle = 'rgba(255, 255, 255, 0.035)';
      sb.lineWidth = 1.2;
      sb.translate(400, 400);
      sb.rotate(f.ang);
      for (let line = -600; line <= 600; line += 5) {
        sb.beginPath(); sb.moveTo(-600, line); sb.lineTo(600, line); sb.stroke();
      }
    }
    sb.restore();
  }

  for (let i = 0; i < 4200; i++) {
    sb.fillStyle = rnd() > 0.5 ? 'rgba(18, 24, 15, 0.25)' : 'rgba(95, 108, 74, 0.12)';
    sb.beginPath();
    sb.arc(rnd() * 800, rnd() * 800, 0.8 + rnd() * 2.1, 0, Math.PI * 2);
    sb.fill();
  }

  sb.strokeStyle = '#1d2d34'; sb.lineWidth = 5; sb.lineCap = 'round';
  tracePoly(sb, stream); sb.stroke();

  sb.strokeStyle = '#5a523e'; sb.lineWidth = 3.2;
  for (const r of dirtRoads) { tracePoly(sb, r); sb.stroke(); }

  for (const r of mainRoads) {
    sb.strokeStyle = '#1b1d1c'; sb.lineWidth = 8.5; tracePoly(sb, r); sb.stroke();
    sb.strokeStyle = '#484b49'; sb.lineWidth = 6.2; sb.stroke();
    sb.strokeStyle = 'rgba(210, 195, 140, 0.28)'; sb.lineWidth = 0.8;
    sb.setLineDash(Array.of(6, 6)); sb.stroke(); sb.setLineDash(new Array(0));
  }

  for (const wb of windbreaks) {
    for (let i = 0; i < wb.length - 1; i++) {
      const p1 = wb.at(i), p2 = wb.at(i + 1);
      const x1 = p1.at(0), y1 = p1.at(1), x2 = p2.at(0), y2 = p2.at(1);
      const steps = Math.floor(Math.hypot(x2 - x1, y2 - y1) / 4.5);
      for (let sIdx = 0; sIdx <= steps; sIdx++) {
        const t = sIdx / Math.max(1, steps);
        const cx = x1 + (x2 - x1) * t + (rnd() - 0.5) * 4;
        const cy = y1 + (y2 - y1) * t + (rnd() - 0.5) * 4;
        const rad = 4.2 + rnd() * 3.2;
        sb.fillStyle = 'rgba(10, 14, 9, 0.45)';
        sb.beginPath(); sb.arc(cx - 2.4, cy - 2.1, rad, 0, Math.PI * 2); sb.fill();
        sb.fillStyle = rnd() > 0.35 ? '#1e2c18' : '#293a20';
        sb.beginPath(); sb.arc(cx, cy, rad, 0, Math.PI * 2); sb.fill();
      }
    }
  }

  for (const b of buildings) {
    sb.save(); sb.translate(b.x, b.y); sb.rotate(b.rot);
    sb.fillStyle = 'rgba(8, 10, 8, 0.55)'; sb.fillRect(-b.w / 2 - 2, -b.h / 2 - 2, b.w, b.h);
    sb.fillStyle = '#5c5852'; sb.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    sb.strokeStyle = '#252422'; sb.lineWidth = 0.8; sb.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    sb.restore();
  }

  // 2. Векторный топографический слой (topoOverlay)
  const tc = topoOverlay.getContext('2d');
  const step = 10;
  Array.of(134, 138, 142, 146, 150, 154, 158, 162, 166).forEach((lvl) => {
    const maj = lvl % 8 === 2;
    tc.strokeStyle = maj ? 'rgba(214, 168, 104, 0.5)' : 'rgba(214, 168, 104, 0.25)';
    tc.lineWidth = maj ? 1.1 : 0.6;
    tc.beginPath();
    for (let x = 0; x < 800; x += step) {
      for (let y = 0; y < 800; y += step) {
        const v0 = getElevation(x, y) - lvl, v1 = getElevation(x + step, y) - lvl;
        const v2 = getElevation(x + step, y + step) - lvl, v3 = getElevation(x, y + step) - lvl;
        const pts = new Array(0);
        if (v0 * v1 < 0) pts.push(Array.of(x + (step * Math.abs(v0)) / (Math.abs(v0) + Math.abs(v1)), y));
        if (v1 * v2 < 0) pts.push(Array.of(x + step, y + (step * Math.abs(v1)) / (Math.abs(v1) + Math.abs(v2))));
        if (v2 * v3 < 0) pts.push(Array.of(x + (step * Math.abs(v3)) / (Math.abs(v2) + Math.abs(v3)), y + step));
        if (v3 * v0 < 0) pts.push(Array.of(x, y + (step * Math.abs(v0)) / (Math.abs(v0) + Math.abs(v3))));
        if (pts.length === 2) {
          tc.moveTo(pts.at(0).at(0), pts.at(0).at(1));
          tc.lineTo(pts.at(1).at(0), pts.at(1).at(1));
        }
      }
    }
    tc.stroke();
  });

  tc.font = '700 9px monospace'; tc.fillStyle = '#e5b978';
  tc.fillText('▲ 166.4', 196, 211); tc.fillText('▲ 162.1', 628, 595); tc.fillText('● 142.0 (E5)', 436, 386);

  tc.strokeStyle = '#3b82f6'; tc.lineWidth = 2.2; tracePoly(tc, stream); tc.stroke();
  tc.strokeStyle = 'rgba(220, 200, 150, 0.55)'; tc.lineWidth = 1.4;
  tc.setLineDash(Array.of(5, 4));
  for (const r of dirtRoads) { tracePoly(tc, r); tc.stroke(); }
  tc.setLineDash(new Array(0));

  for (const r of mainRoads) {
    tc.strokeStyle = '#111411'; tc.lineWidth = 5.4; tracePoly(tc, r); tc.stroke();
    tc.strokeStyle = '#d97736'; tc.lineWidth = 3.2; tc.stroke();
  }
})();
(function injectGisBar() {
  const canvas = document.getElementById('terrain');
  if (!canvas || document.getElementById('gis-layer-bar')) return;
  const parent = canvas.parentElement;
  if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';

  const bar = document.createElement('div');
  bar.id = 'gis-layer-bar';
  bar.style.cssText = 'position:absolute;top:10px;right:12px;z-index:25;display:flex;gap:4px;background:rgba(13,18,14,0.88);border:1px solid rgba(114,158,108,0.45);border-radius:4px;padding:3px;font-family:monospace;';

  const sync = () => {
    bar.querySelectorAll('button').forEach((b) => {
      const act = b.dataset.mode === mapLayerMode;
      b.style.background = act ? '#4d7c3f' : 'transparent';
      b.style.color = act ? '#f4fbe8' : '#8fa889';
    });
  };

  Array.of({ id: 'hybrid', t: 'ГИБРИД' }, { id: 'satellite', t: 'СПУТНИК' }, { id: 'topo', t: 'ТОПО' }).forEach((m) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = m.t;
    btn.dataset.mode = m.id;
    btn.style.cssText = 'border:none;padding:3px 7px;border-radius:2px;cursor:pointer;font-family:inherit;font-size:10px;font-weight:700;';
    btn.onclick = (e) => {
      e.stopPropagation();
      mapLayerMode = m.id;
      sync();
      if (typeof drawMap === 'function') drawMap();
    };
    bar.appendChild(btn);
  });
  parent.appendChild(bar);
  sync();
})();

function drawMap() {
  if (!ctx) return;
  const sim = state.sim;
  const inv = 1 / zoom;

  ctx.save();
  ctx.fillStyle = '#0e130f';
  ctx.fillRect(0, 0, 800, 800);

  // Зум планшета (полностью совпадает с формулой point(e) в main.js)
  ctx.translate(-800 * (zoom - 1) / 2, -800 * (zoom - 1) / 2);
  ctx.scale(zoom, zoom);

  // 1. Подложка выбранного слоя ГИС
  if (mapLayerMode === 'satellite') {
    ctx.drawImage(base, 0, 0);
  } else if (mapLayerMode === 'topo') {
    ctx.fillStyle = '#1b2219';
    ctx.fillRect(0, 0, 800, 800);
    ctx.drawImage(topoOverlay, 0, 0);
  } else {
    ctx.drawImage(base, 0, 0);
    ctx.globalAlpha = 0.85;
    ctx.drawImage(topoOverlay, 0, 0);
    ctx.globalAlpha = 1.0;
  }

  // 2. Координатная сетка 100×100 м (A–H / 1–8)
  const cols = Array.of('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H');
  ctx.strokeStyle = 'rgba(165, 214, 155, 0.24)';
  ctx.lineWidth = 1 * inv;
  for (let i = 0; i <= 8; i++) {
    const pos = i * 100;
    ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, 800); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(800, pos); ctx.stroke();
    if (i < 8) {
      ctx.font = `700 ${11 * inv}px monospace`;
      ctx.fillStyle = 'rgba(195, 235, 185, 0.75)';
      ctx.fillText(cols.at(i), pos + 4 * inv, 13 * inv);
      ctx.fillText(String(i + 1), 4 * inv, pos + 14 * inv);
    }
  }
  ctx.strokeStyle = 'rgba(245, 185, 66, 0.48)';
  ctx.lineWidth = 1.6 * inv;
  ctx.strokeRect(400, 400, 100, 100);

  // 3. Зона обзора БПЛА и дымы
  if (sim) {
    if (state.battery > 0) {
      const ux = sim.uav.x * 800;
      const uy = sim.uav.y * 800;
      ctx.fillStyle = 'rgba(130, 225, 155, 0.12)';
      ctx.beginPath(); ctx.arc(ux, uy, 82, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(130, 225, 155, 0.7)';
      ctx.lineWidth = 1.3 * inv;
      ctx.setLineDash(Array.of(5 * inv, 4 * inv));
      ctx.stroke();
      ctx.setLineDash(new Array(0));
    }
    sim.smokes.forEach((s) => {
      ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
      ctx.beginPath(); ctx.arc(s.x * 800, s.y * 800, s.r * 800, 0, Math.PI * 2); ctx.fill();
    });
  }

  // 4. Ручные тактические пометки командира
  const kindColors = { target: '#ef4444', calib: '#facc15', smoke: '#94a3b8' };
  const kindNames = { target: 'ЦЕЛЬ', calib: 'ПРИСТР.', smoke: 'ДЫМ' };
  state.marks.forEach((m, idx) => {
    const mx = m.x * 800;
    const my = m.y * 800;
    const col = kindColors[m.kind] || '#ef4444';

    ctx.strokeStyle = '#090d0a';
    ctx.lineWidth = 3.5 * inv;
    ctx.beginPath(); ctx.arc(mx, my, 7 * inv, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8 * inv;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(mx - 10 * inv, my); ctx.lineTo(mx + 10 * inv, my);
    ctx.moveTo(mx, my - 10 * inv); ctx.lineTo(mx, my + 10 * inv);
    ctx.stroke();

    ctx.font = `700 ${10 * inv}px monospace`;
    ctx.fillStyle = col;
    ctx.fillText(`#${idx + 1} ${kindNames[m.kind] || ''}`, mx + 10 * inv, my - 5 * inv);
  });

  // 5. Линейка дистанции и азимута от последней метки до курсора
  if (hoverPos && state.marks.length > 0 && state.phase !== 2) {
    const last = state.marks.at(-1);
    const x1 = last.x * 800, y1 = last.y * 800;
    const x2 = hoverPos.x * 800, y2 = hoverPos.y * 800;
    const dist = Math.round(Math.hypot(x2 - x1, y2 - y1));
    let az = Math.round((Math.atan2(x2 - x1, -(y2 - y1)) * 180) / Math.PI);
    if (az < 0) az += 360;

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.6 * inv;
    ctx.setLineDash(Array.of(5 * inv, 4 * inv));
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.setLineDash(new Array(0));

    const txt = `${dist} м · Аз ${String(az).padStart(3, '0')}°`;
    ctx.font = `700 ${11 * inv}px monospace`;
    const tw = ctx.measureText(txt).width;
    ctx.fillStyle = 'rgba(12, 16, 12, 0.9)';
    ctx.fillRect(x2 + 8 * inv, y2 - 14 * inv, tw + 8 * inv, 16 * inv);
    ctx.fillStyle = '#fde047';
    ctx.fillText(txt, x2 + 12 * inv, y2 - 2 * inv);
  }

  // 6. Свои 4 отделения (знаки NATO)
  const units = sim ? sim.blue : state.groups;
  const names = Array.of('1-е отд.', '2-е отд.', '3-е отд.', 'ПТРК / СПГ');
  units.forEach((u, i) => {
    const ux = u.x * 800;
    const uy = u.y * 800;
    const noLink = u.noLink || u.commsLost;
    const bw = 26 * inv, bh = 17 * inv;

    ctx.save();
    ctx.translate(ux, uy);
    ctx.fillStyle = noLink ? 'rgba(90, 45, 35, 0.92)' : 'rgba(14, 34, 52, 0.92)';
    ctx.strokeStyle = noLink ? '#f87171' : '#38bdf8';
    ctx.lineWidth = 1.6 * inv;
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);

    ctx.beginPath();
    if (i === 3) {
      ctx.moveTo(-bw / 2, bh / 2); ctx.lineTo(0, -bh / 2); ctx.lineTo(bw / 2, bh / 2);
    } else {
      ctx.moveTo(-bw / 2, -bh / 2); ctx.lineTo(bw / 2, bh / 2);
      ctx.moveTo(bw / 2, -bh / 2); ctx.lineTo(-bw / 2, bh / 2);
    }
    ctx.stroke();

    ctx.font = `700 ${10 * inv}px monospace`;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText(u.name || names.at(i), -bw / 2, -bh / 2 - 4 * inv);

    // Полоса HP
    const hpRatio = Math.max(0, Math.min(1, (u.hp || 100) / 100));
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-bw / 2, bh / 2 + 2 * inv, bw, 3 * inv);
    ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : '#f59e0b';
    ctx.fillRect(-bw / 2, bh / 2 + 2 * inv, bw * hpRatio, 3 * inv);

    if (noLink) {
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('НЕТ СВЯЗИ', -bw / 2, bh / 2 + 14 * inv);
    }
    ctx.restore();
  });

  ctx.restore();
}
