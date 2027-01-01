'use strict';

window.CommsUI = (() => {
  function fireMortar(state, mark, kind) {
    const sim = state.sim;
    if (kind === 'smoke') {
      sim.mortarAmmo -= 1;
      sim.shells.push({ kind: 'smoke', x: mark.x, y: mark.y, targetX: mark.x, targetY: mark.y, timer: 9 });
      SimEngine.pushRadio(sim, clock(), 'Связист', 'Запрос на дымовую завесу принят, выход через 9 с.');
    } else if (kind === 'calib') {
      sim.mortarAmmo -= 1;
      const err = 0.085;
      sim.shells.push({ kind: 'calib', x: mark.x + (Math.random() - 0.5) * err, y: mark.y + (Math.random() - 0.5) * err, targetX: mark.x, targetY: mark.y, timer: 10 });
      SimEngine.pushRadio(sim, clock(), 'Связист', 'Пристрелочная мина пошла! Наблюдайте разрыв.');
    } else {
      sim.mortarAmmo -= 4;
      const isCorr = sim.calibrated && sim.calibPoint && Math.hypot(mark.x - sim.calibPoint.x, mark.y - sim.calibPoint.y) < 0.08;
      const spread = isCorr ? 0.025 : 0.095;
      for (let i = 0; i < 4; i++) {
        sim.shells.push({ kind: 'salvo', x: mark.x + (Math.random() - 0.5) * spread, y: mark.y + (Math.random() - 0.5) * spread, targetX: mark.x, targetY: mark.y, timer: 10 + i * 1.4 });
      }
      SimEngine.pushRadio(sim, clock(), 'Связист', isCorr ? 'Беглый 4 мины по пристрелянным!' : 'Беглый 4 мины без пристрелки (возможен разброс)!');
    }
  }

  function moveNearestBlue(state, mark) {
    const sim = state.sim;
    let best = null;
    let minD = 9;
    sim.blue.forEach(b => {
      if (b.hp <= 0) return;
      const d = Math.hypot(b.x - mark.x, b.y - mark.y);
      if (d < minD) {
        minD = d;
        best = b;
      }
    });
    if (best) {
      best.targetX = mark.x;
      best.targetY = mark.y;
      best.order = 'move';
      SimEngine.pushRadio(sim, clock(), 'Старшина', best.name + ' получило приказ сместиться на метку.');
    }
  }

  function renderControls(container, state, save, render) {
    const sim = state.sim;
    const lastMark = state.marks.length > 0 ? state.marks.at(-1) : null;

    const specs = Array.of(
      {
        name: '1 · Оператор БПЛА',
        jobIdx: 0,
        actions: Array.of(
          { label: lastMark ? 'БПЛА на метку' : 'Поставьте метку', time: 7, disabled: !lastMark || state.battery <= 0, run: () => { sim.uav.tx = lastMark.x; sim.uav.ty = lastMark.y; } },
          { label: 'Батарея (20с)', time: 20, disabled: state.battery > 130, run: () => { state.battery = 150; } },
          { label: 'Смена частоты', time: 6, disabled: sim.jam <= 0, run: () => { sim.jam = 0; } }
        )
      },
      {
        name: '2 · Связист / Миномёт',
        jobIdx: 1,
        actions: Array.of(
          { label: 'Пристрелка (1)', time: 10, disabled: !lastMark || sim.mortarAmmo < 1, run: () => fireMortar(state, lastMark, 'calib') },
          { label: sim.calibrated ? 'Беглый (4) [ТОЧНО]' : 'Беглый (4)', time: 14, disabled: !lastMark || sim.mortarAmmo < 4, run: () => fireMortar(state, lastMark, 'salvo') },
          { label: 'Дым по метке', time: 10, disabled: !lastMark || sim.mortarAmmo < 1, run: () => fireMortar(state, lastMark, 'smoke') }
        )
      },
      {
        name: '3 · Старшина / Рота',
        jobIdx: 2,
        actions: Array.of(
          { label: 'Сместить отд. на метку', time: 6, disabled: !lastMark, run: () => moveNearestBlue(state, lastMark) },
          { label: 'Подвоз БК (20с)', time: 20, disabled: false, run: () => { sim.blue.forEach(b => { if (b.hp > 0) b.ammo = Math.min(100, b.ammo + 45); }); SimEngine.pushRadio(sim, clock(), 'Старшина', 'Боекомплект доставлен на позиции!'); } },
          { label: 'Восст. связь', time: 8, disabled: !sim.blue.some(b => b.commsLost > 0), run: () => { sim.blue.forEach(b => { b.commsLost = 0; }); } }
        )
      }
    );

    specs.forEach(sp => {
      const el = document.createElement('div');
      el.className = 'card';
      const busy = state.jobs.at(sp.jobIdx);
      el.innerHTML = '<b>' + sp.name + (busy ? ' <span style="color:#e9be64">· Занят (' + busy + ' с)</span>' : '') + '</b>';
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;margin-top:6px';
      sp.actions.forEach(act => {
        const b = document.createElement('button');
        b.textContent = act.label;
        b.style.cssText = 'font-size:11px;padding:4px 7px';
        b.disabled = busy > 0 || act.disabled;
        b.onclick = () => {
          state.jobs[sp.jobIdx] = act.time;
          act.run();
          save();
          render();
        };
        row.append(b);
      });
      el.append(row);
      container.append(el);
    });

    const wave = document.createElement('canvas');
    wave.width = 320;
    wave.height = 30;
    wave.id = 'wave';
    container.append(wave);

    const logBox = document.createElement('div');
    logBox.style.cssText = 'font-size:11px;line-height:1.35;max-height:115px;overflow-y:auto;background:#121512;padding:6px;border-radius:6px;border:1px solid #3c3426';
    sim.radioLog.slice(0, 6).forEach(msg => {
      const p = document.createElement('div');
      p.style.color = msg.alert ? '#fca5a5' : '#cbd5e1';
      p.innerHTML = '<span style="color:#94a3b8">[' + msg.time + ']</span> <b>' + msg.callsign + ':</b> ' + msg.text;
      logBox.append(p);
    });
    container.append(logBox);
  }

  return { renderControls };
})();
