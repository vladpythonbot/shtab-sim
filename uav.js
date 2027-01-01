'use strict';

function drawSoldierTop(c, x, y, color, prone) {
  c.fillStyle = 'rgba(0,0,0,0.45)';
  c.beginPath();
  c.ellipse(x + 2, y + 2, prone ? 3.5 : 2.2, 1.5, 0.5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = color;
  c.beginPath();
  if (prone) {
    c.ellipse(x, y, 3.2, 1.4, 0.4, 0, Math.PI * 2);
  } else {
    c.arc(x, y, 1.9, 0, Math.PI * 2);
  }
  c.fill();
}

function drawView() {
  if (!v || !base) return;
  const sim = state.sim;
  const ux = sim ? sim.uav.x : 0.5;
  const uy = sim ? sim.uav.y : 0.5;
  const flir = sim ? sim.uav.flir : false;
  const jam = sim ? sim.jam : 0;

  v.save();
  v.fillStyle = '#0c120f';
  v.fillRect(0, 0, 480, 220);

  if (state.battery <= 0) {
    v.fillStyle = '#ef4444';
    v.font = '14px monospace';
    v.fillText('НЕТ СИГНАЛА БПЛА · БАТАРЕЯ РАЗРЯЖЕНА (0%)', 56, 114);
    v.restore();
    return;
  }

  const scale = 3.2;
  v.save();
  v.translate(240 - ux * 800 * scale, 110 - uy * 800 * scale);
  v.scale(scale, scale);
  v.drawImage(base, 0, 0);

  if (sim) {
    sim.blue.forEach(b => {
      if (b.hp <= 0) return;
      const bx = b.x * 800;
      const by = b.y * 800;
      v.strokeStyle = '#3b2f1e';
      v.lineWidth = 3;
      v.beginPath();
      v.arc(bx, by, 10, 0.2, Math.PI - 0.2);
      v.stroke();
      for (let i = 0; i < 4; i++) {
        const sx = bx + Math.cos(i * 1.6) * 6;
        const sy = by + Math.sin(i * 1.6) * 5;
        drawSoldierTop(v, sx, sy, flir ? '#ffffff' : '#60a5fa', b.suppression > 60);
      }
    });

    sim.red.forEach(r => {
      if (r.hp <= 0 || state.seconds < r.spawnAt) return;
      const rx = r.x * 800;
      const ry = r.y * 800;
      if (r.type === 'ifv') {
        v.fillStyle = flir ? '#ffedd5' : '#57534e';
        v.strokeStyle = '#1c1917';
        v.lineWidth = 1;
        v.fillRect(rx - 9, ry - 5, 18, 10);
        v.strokeRect(rx - 9, ry - 5, 18, 10);
      }
      if (Array.isArray(r.soldiers)) {
        r.soldiers.forEach(s => {
          const sx = rx + s.ox * 800 + Math.cos(s.phase) * (s.prone ? 0.4 : 1.8);
          const sy = ry + s.oy * 800 + Math.sin(s.phase) * (s.prone ? 0.4 : 1.8);
          drawSoldierTop(v, sx, sy, flir ? '#fb923c' : '#f87171', s.prone);
        });
      }
    });

    sim.tracers.forEach(t => {
      v.strokeStyle = flir ? '#fef08a' : t.color;
      v.lineWidth = 1.1;
      v.beginPath();
      v.moveTo(t.x1 * 800, t.y1 * 800);
      v.lineTo(t.x2 * 800, t.y2 * 800);
      v.stroke();
    });

    sim.explosions.forEach(e => {
      const ex = e.x * 800;
      const ey = e.y * 800;
      const rad = e.r * 800 * (2.3 - e.ttl);
      v.fillStyle = e.smoke ? 'rgba(226,232,240,0.5)' : 'rgba(251,146,60,0.65)';
      v.beginPath();
      v.arc(ex, ey, Math.max(2, rad), 0, Math.PI * 2);
      v.fill();
    });

    sim.smokes.forEach(s => {
      v.fillStyle = flir ? 'rgba(255,255,255,0.45)' : 'rgba(203,213,225,0.55)';
      v.beginPath();
      v.arc(s.x * 800, s.y * 800, s.r * 800, 0, Math.PI * 2);
      v.fill();
    });
  }
  v.restore();

  if (flir) {
    v.fillStyle = 'rgba(15, 23, 42, 0.35)';
    v.fillRect(0, 0, 480, 220);
  }

  if (jam > 0) {
    for (let i = 0; i < 28; i++) {
      v.fillStyle = 'rgba(220,255,230,' + (Math.random() * 0.35) + ')';
      v.fillRect(0, Math.random() * 220, 480, 2 + Math.random() * 4);
    }
    v.fillStyle = '#fbbf24';
    v.font = '12px monospace';
    v.fillText('ПОМЕХИ РЭБ · СМЕНИТЕ ЧАСТОТУ', 135, 36);
  }

  v.strokeStyle = '#96c9a088';
  v.lineWidth = 1;
  v.beginPath();
  v.moveTo(222, 110); v.lineTo(258, 110);
  v.moveTo(240, 92); v.lineTo(240, 128);
  v.stroke();
  v.fillStyle = '#a7d4ae';
  v.font = '12px monospace';
  v.fillText('БПЛА · X:' + Math.round(ux * 800) + ' Y:' + Math.round(uy * 800) + ' · ' + (flir ? 'FLIR' : 'HD'), 12, 18);
  v.restore();
}
