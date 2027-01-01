const hills = Array.of(Array.of(0.24, 0.34, 0.20), Array.of(0.73, 0.27, 0.18), Array.of(0.62, 0.76, 0.19));


function tree(c, x, y, r) {
  c.fillStyle = '#080c0a70';
  c.beginPath(); c.ellipse(x + r * 0.9, y + r * 0.7, r * 1.7, r * 0.55, 0.6, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#354936';
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#506146';
  c.beginPath(); c.arc(x - r * 0.25, y - r * 0.28, r * 0.62, 0, Math.PI * 2); c.fill();
}

function landscape(c, w, h) {
  c.fillStyle = '#232b25';
  c.fillRect(0, 0, w, h);
  for (const [x, y, r] of hills) {
    const g = c.createRadialGradient(x * w - r * w * 0.3, y * h - r * h * 0.3, 0, x * w, y * h, r * w * 1.55);
    g.addColorStop(0, '#50513a');
    g.addColorStop(0.55, '#343a2b');
    g.addColorStop(1, '#232b2500');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#9c89574d';
    c.lineWidth = Math.max(1, w / 800);
    for (let j = 1; j <= 6; j++) {
      c.beginPath();
      for (let k = 0; k <= 90; k++) {
        const a = (k / 90) * Math.PI * 2;
        const rr = ((r * j) / 6) * (1 + 0.08 * Math.sin(a * 3 + j * 0.4));
        const xx = (x + Math.cos(a) * rr) * w;
        const yy = (y + Math.sin(a) * rr * 0.84) * h;
        k ? c.lineTo(xx, yy) : c.moveTo(xx, yy);
      }
      c.stroke();
    }
  }
  // Главная дорога через E5
  c.strokeStyle = '#647275';
  c.lineWidth = w * 0.011;
  c.beginPath();
  c.moveTo(w * 0.04, h * 0.89);
  c.bezierCurveTo(w * 0.32, h * 0.68, w * 0.65, h * 0.30, w * 0.94, h * 0.12);
  c.stroke();
  c.strokeStyle = '#89949455';
  c.lineWidth = w * 0.002;
  c.stroke();

  // Поперечная грунтовка к узлу E5
  c.strokeStyle = '#535e5a';
  c.lineWidth = w * 0.007;
  c.beginPath();
  c.moveTo(w * 0.38, h * 0.15);
  c.lineTo(w * 0.88, h * 0.78);
  c.stroke();

  // Лесополоса
  for (let i = 0; i < 65; i++) {
    const x = 0.08 + i * 0.013;
    const y = 0.53 + 0.25 * x + 0.025 * Math.sin(i * 2.4);
    if (i % 7 !== 0) tree(c, x * w, y * h, w * 0.0055);
  }
  // Координатная сетка
  c.strokeStyle = '#b5a78020';
  c.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    c.beginPath();
    c.moveTo((w * i) / 8, 0); c.lineTo((w * i) / 8, h);
    c.moveTo(0, (h * i) / 8); c.lineTo(w, (h * i) / 8);
    c.stroke();
  }
}

const base = document.createElement('canvas');
base.width = base.height = 800;
landscape(base.getContext('2d'), 800, 800);

function drawMap() {
  ctx.save();
  ctx.scale(zoom, zoom);
  const off = (zoom - 1) / 2;
  ctx.translate((-800 * off) / zoom, (-800 * off) / zoom);
  ctx.drawImage(base, 0, 0);

  ctx.font = '14px system-ui';
  ctx.fillStyle = '#c3b18a';
  hills.forEach(([x, y], i) => ctx.fillText('Выс. ' + (i + 1), x * 800 - 20, y * 800 - 22));
  ctx.fillStyle = '#f3d285';
  ctx.fillText('Узел E5', 536, 408);

  const sim = state.sim;
  // Сектор обзора БПЛА
  const ux = (sim ? sim.uav.x : 0.5) * 800;
  const uy = (sim ? sim.uav.y : 0.5) * 800;
  const ur = (sim ? sim.uav.radius : 0.145) * 800;
  ctx.fillStyle = state.battery > 0 ? '#93cf8f1c' : '#99444418';
  ctx.strokeStyle = state.battery > 0 ? '#8daf7877' : '#d96b6b77';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(ux, uy, ur, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#96c9a0';
  ctx.font = '11px monospace';
  ctx.fillText('БПЛА', ux - 14, uy - ur - 6);

  // Дымовые завесы на карте
  if (sim) {
    sim.smokes.forEach(s => {
      ctx.fillStyle = 'rgba(200, 210, 215, 0.28)';
      ctx.beginPath(); ctx.arc(s.x * 800, s.y * 800, s.r * 800, 0, Math.PI * 2); ctx.fill();
    });
  }

  // Синие отделения (или расставляемые группы в фазе 0)
  const units = sim ? sim.blue : state.groups.map((g, i) => ({ ...g, name: ['1-е отд.', '2-е отд.', '3-е отд.', 'ПТРК / СПГ'][i], hp: 100, suppression: 0, ammo: 100, commsLost: 0 }));
  units.forEach((g, i) => {
    const x = g.x * 800, y = g.y * 800;
    const lost = g.commsLost > 0;
    ctx.fillStyle = lost ? '#4a5568' : g.suppression > 70 ? '#9b3131' : '#265c8a';
    ctx.strokeStyle = lost ? '#94a3b8' : '#b1ddf3';
    ctx.lineWidth = 2;
    ctx.fillRect(x - 15, y - 11, 30, 22);
    ctx.strokeRect(x - 15, y - 11, 30, 22);
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 7); ctx.lineTo(x + 10, y + 7);
    ctx.moveTo(x + 10, y - 7); ctx.lineTo(x - 10, y + 7);
    ctx.stroke();

    // Полоски подавления и БК
    ctx.fillStyle = '#111';
    ctx.fillRect(x - 15, y + 14, 30, 4);
    ctx.fillStyle = g.suppression > 70 ? '#ef4444' : '#eab308';
    ctx.fillRect(x - 15, y + 14, 30 * (g.suppression / 100), 4);

    ctx.fillStyle = '#e0d5bc';
    ctx.font = '12px system-ui';
    ctx.fillText(lost ? `${g.name} [НЕТ СВЯЗИ]` : `${g.name} (${Math.round(g.hp)}%)`, x - 34, y + 31);
  });

  // Ручные пометки командира
  state.marks.forEach((m, idx) => {
    const mx = m.x * 800, my = m.y * 800;
    const isLast = idx === state.marks.length - 1;
    const color = m.kind === 'smoke' ? '#93c5fd' : m.kind === 'calib' ? '#f59e0b' : '#f87171';
    ctx.strokeStyle = color;
    ctx.lineWidth = isLast ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(mx, my, isLast ? 14 : 10, 0, Math.PI * 2);
    ctx.moveTo(mx - 18, my); ctx.lineTo(mx + 18, my);
    ctx.moveTo(mx, my - 18); ctx.lineTo(mx, my + 18);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = '11px monospace';
    ctx.fillText(`#${idx + 1} ${m.time}`, mx + 14, my - 8);
  });

  // Инструмент линейки от последней метки до курсора
  if (hoverPos && state.marks.length > 0) {
    const lastM = state.marks[state.marks.length - 1];
    const x1 = lastM.x * 800, y1 = lastM.y * 800;
    const x2 = hoverPos.x * 800, y2 = hoverPos.y * 800;
    const distM = Math.round(Math.hypot(x2 - x1, y2 - y1));
    if (distM > 15) {
      ctx.strokeStyle = '#e9be6488';
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#e9be64';
      ctx.font = '12px monospace';
      ctx.fillText(`${distM} м`, (x1 + x2) / 2 + 6, (y1 + y2) / 2 - 6);
    }
  }

  ctx.restore();
}