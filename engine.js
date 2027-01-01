'use strict';

window.SimEngine = (() => {
  const UNIT_NAMES = ['1-е отд.', '2-е отд.', '3-е отд.', 'ПТРК / СПГ'];

  function makeSoldiers(count) {
    const arr = new Array(count);
    for (let i = 0; i < count; i++) {
      arr[i] = { ox: Math.cos(i * 1.9) * 0.018, oy: Math.sin(i * 2.3) * 0.018, prone: false, phase: Math.random() * 6 };
    }
    return arr;
  }

  function createBattleState(state) {
    const isAttack = state.mode === 1;
    const weatherList = ['Ясно · ветер 2 м/с', 'Дымка · ветер 4 м/с', 'Сумерки · помехи РЭБ'];
    const weather = weatherList[(state.shift - 1) % weatherList.length];

    const blue = state.groups.map((g, idx) => ({
      id: idx, name: UNIT_NAMES[idx] || ('Отд. ' + (idx + 1)),
      x: g.x, y: g.y, targetX: g.x, targetY: g.y,
      hp: g.hp ?? 100, suppression: 0, ammo: g.ammo ?? 100,
      commsLost: 0, order: isAttack ? 'advance' : 'hold', lastReport: 0
    }));

    const red = isAttack
      ? [
          { id: 'r1', type: 'inf', name: 'Опорник E5', x: 0.67, y: 0.51, tx: 0.67, ty: 0.51, hp: 100, sup: 0, spawnAt: 0, soldiers: makeSoldiers(6) },
          { id: 'r2', type: 'mg', name: 'Пулемёт (посадка)', x: 0.55, y: 0.64, tx: 0.55, ty: 0.64, hp: 100, sup: 0, spawnAt: 0, soldiers: makeSoldiers(4) },
          { id: 'r3', type: 'inf', name: 'Резерв с севера', x: 0.85, y: 0.18, tx: 0.68, ty: 0.45, hp: 100, sup: 0, spawnAt: 75, soldiers: makeSoldiers(6) },
          { id: 'r4', type: 'ifv', name: 'БМП противника', x: 0.92, y: 0.14, tx: 0.70, ty: 0.48, hp: 140, sup: 0, spawnAt: 165, soldiers: makeSoldiers(3) }
        ]
      : [
          { id: 'r1', type: 'mg', name: 'Пулемёт (лесополоса)', x: 0.78, y: 0.34, tx: 0.62, ty: 0.44, hp: 100, sup: 0, spawnAt: 4, soldiers: makeSoldiers(5) },
          { id: 'r2', type: 'inf', name: 'Штурмовая группа 1', x: 0.88, y: 0.22, tx: 0.67, ty: 0.51, hp: 100, sup: 0, spawnAt: 15, soldiers: makeSoldiers(7) },
          { id: 'r3', type: 'inf', name: 'Обход по посадке', x: 0.42, y: 0.88, tx: 0.36, ty: 0.72, hp: 100, sup: 0, spawnAt: 65, soldiers: makeSoldiers(6) },
          { id: 'r4', type: 'ifv', name: 'Бронегруппа по дороге', x: 0.94, y: 0.12, tx: 0.67, ty: 0.51, hp: 150, sup: 0, spawnAt: 185, soldiers: makeSoldiers(4) }
        ];

    return {
      weather, isAttack,
      uav: { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, radius: 0.145, flir: false, jam: 0 },
      blue, red,
      shells: new Array(0), smokes: new Array(0), tracers: new Array(0),
      explosions: new Array(0), radioLog: new Array(0), redPaths: new Array(0),
      mortarAmmo: state.mortarAmmo ?? 20, calibrated: false, calibPoint: null,
      e5Control: isAttack ? 0 : 100, eventsTriggered: {}
    };
  }

  function pushRadio(sim, timeStr, callsign, text, alert) {
    sim.radioLog.unshift({ time: timeStr, callsign, text, alert: Boolean(alert) });
    if (sim.radioLog.length > 14) sim.radioLog.pop();
  }

  function step(state, dt, clockStr) {
    const sim = state.sim;
    if (!sim) return;

    const uavDist = Math.hypot(sim.uav.tx - sim.uav.x, sim.uav.ty - sim.uav.y);
    if (uavDist > 0.002 && state.battery > 0) {
      const sp = 0.045 * dt;
      sim.uav.x += ((sim.uav.tx - sim.uav.x) / uavDist) * Math.min(uavDist, sp);
      sim.uav.y += ((sim.uav.ty - sim.uav.y) / uavDist) * Math.min(uavDist, sp);
    }

    if (sim.jam > 0) sim.jam = Math.max(0, sim.jam - dt);
    else if (Math.random() < 0.012 * dt) {
      sim.jam = 25;
      pushRadio(sim, clockStr, 'Оператор БПЛА', 'Помехи РЭБ! Картинка сыпется, нужна смена частоты.', true);
    }

    sim.smokes.forEach(s => { s.ttl -= dt; s.x += 0.0012 * dt; });
    sim.smokes = sim.smokes.filter(s => s.ttl > 0);
    sim.tracers.forEach(t => t.ttl -= dt);
    sim.tracers = sim.tracers.filter(t => t.ttl > 0);
    sim.explosions.forEach(e => e.ttl -= dt);
    sim.explosions = sim.explosions.filter(e => e.ttl > 0);

    sim.shells.forEach(sh => {
      sh.timer -= dt;
      if (sh.timer <= 0 && !sh.done) {
        sh.done = true;
        if (sh.kind === 'smoke') {
          sim.smokes.push({ x: sh.x, y: sh.y, r: 0.095, ttl: 42 });
          sim.explosions.push({ x: sh.x, y: sh.y, r: 0.04, ttl: 1.5, smoke: true });
          pushRadio(sim, clockStr, 'Миномёт', 'Дымовая завеса поставлена на рубеже.');
        } else {
          sim.explosions.push({ x: sh.x, y: sh.y, r: 0.055, ttl: 2.2, smoke: false });
          const seenByUav = state.battery > 0 && sim.jam <= 0 && Math.hypot(sh.x - sim.uav.x, sh.y - sim.uav.y) <= sim.uav.radius;
          if (sh.kind === 'calib') {
            if (seenByUav) {
              sim.calibrated = true;
              sim.calibPoint = { x: sh.targetX, y: sh.targetY };
              pushRadio(sim, clockStr, 'Оператор БПЛА', 'Разрыв наблюдаю! Поправка введена, можно беглым!');
            } else {
              pushRadio(sim, clockStr, 'Связист', 'Разрыв вне обзора БПЛА — корректировка примерная.');
            }
          }
          sim.red.forEach(r => {
            if (r.hp <= 0 || state.seconds < r.spawnAt) return;
            const d = Math.hypot(r.x - sh.x, r.y - sh.y);
            if (d < 0.085) {
              const factor = 1 - d / 0.085;
              r.hp = Math.max(0, r.hp - (r.type === 'ifv' ? 28 : 55) * factor);
              r.sup = Math.min(100, r.sup + 75 * factor);
              if (r.hp === 0) pushRadio(sim, clockStr, 'БПЛА', 'Цель подавлена: ' + r.name + '!');
            }
          });
          sim.blue.forEach(b => {
            if (b.hp <= 0) return;
            const d = Math.hypot(b.x - sh.x, b.y - sh.y);
            if (d < 0.075) {
              b.hp = Math.max(0, b.hp - 22);
              b.suppression = Math.min(100, b.suppression + 60);
              state.trust = Math.max(0, state.trust - 12);
              pushRadio(sim, clockStr, b.name, 'Осторожно, разрыв слишком близко к нам! (Danger Close)', true);
            }
          });
        }
      }
    });
    sim.shells = sim.shells.filter(sh => !sh.done);

    sim.red.forEach(r => {
      if (r.hp <= 0 || state.seconds < r.spawnAt) return;
      if (!sim.eventsTriggered[r.id]) {
        sim.eventsTriggered[r.id] = true;
        if (r.id === 'r3') pushRadio(sim, clockStr, '1-е отд.', 'Слышим треск веток и движение в посадке с фланга!', true);
        if (r.id === 'r4') pushRadio(sim, clockStr, 'ПТРК / СПГ', 'Внимание! Слышен шум двигателя тяжёлой техники по дороге!', true);
      }
      r.sup = Math.max(0, r.sup - 6 * dt);
      const moveFactor = r.sup > 70 ? 0.15 : 1;
      const dist = Math.hypot(r.tx - r.x, r.ty - r.y);
      if (dist > 0.015) {
        const spd = (r.type === 'ifv' ? 0.008 : 0.0045) * moveFactor * dt;
        r.x += ((r.tx - r.x) / dist) * spd;
        r.y += ((r.ty - r.y) / dist) * spd;
      }
      if (Math.floor(state.seconds) % 5 === 0) sim.redPaths.push({ id: r.id, x: r.x, y: r.y });
      r.soldiers.forEach(s => { s.prone = r.sup > 45; s.phase += dt * 4; });
    });

    sim.blue.forEach(b => {
      if (b.hp <= 0) return;
      if (b.commsLost > 0) b.commsLost = Math.max(0, b.commsLost - dt);
      b.suppression = Math.max(0, b.suppression - 5 * dt);

      if (b.suppression > 86 && b.order !== 'retreat') {
        b.order = 'retreat';
        b.targetX = Math.max(0.1, b.x - 0.11);
        b.targetY = Math.min(0.9, b.y + 0.08);
        sim.smokes.push({ x: b.x, y: b.y, r: 0.055, ttl: 22 });
        if (b.commsLost <= 0) pushRadio(sim, clockStr, b.name, 'Нас плотно прижали! Кидаем дым и отползаем на запасную!', true);
      }

      const dMove = Math.hypot(b.targetX - b.x, b.targetY - b.y);
      if (dMove > 0.008) {
        const sp = (b.suppression > 60 ? 0.003 : 0.007) * dt;
        b.x += ((b.targetX - b.x) / dMove) * Math.min(dMove, sp);
        b.y += ((b.targetY - b.y) / dMove) * Math.min(dMove, sp);
      }

      let nearest = null, minD = 0.28;
      sim.red.forEach(r => {
        if (r.hp <= 0 || state.seconds < r.spawnAt) return;
        const d = Math.hypot(r.x - b.x, r.y - b.y);
        if (d < minD) { minD = d; nearest = r; }
      });

      if (nearest) {
        const inSmoke = sim.smokes.some(s => Math.hypot((b.x + nearest.x) / 2 - s.x, (b.y + nearest.y) / 2 - s.y) < s.r);
        if (!inSmoke) {
          if (nearest.sup < 75) {
            const enemyPower = nearest.type === 'ifv' ? 3.2 : nearest.type === 'mg' ? 2.4 : 1.5;
            b.suppression = Math.min(100, b.suppression + enemyPower * 4.5 * dt);
            b.hp = Math.max(0, b.hp - enemyPower * 0.55 * dt);
            if (Math.random() < 0.45) sim.tracers.push({ x1: nearest.x, y1: nearest.y, x2: b.x + (Math.random() - 0.5) * 0.03, y2: b.y + (Math.random() - 0.5) * 0.03, color: '#ff6b4a', ttl: 0.25 });
            if (b.suppression > 78 && Math.random() < 0.015 * dt) b.commsLost = 18;
          }
          if (b.suppression < 75 && b.ammo > 0) {
            const bluePower = b.id === 3 && nearest.type === 'ifv' ? 4.2 : 1.6;
            nearest.sup = Math.min(100, nearest.sup + bluePower * 4.0 * dt);
            nearest.hp = Math.max(0, nearest.hp - bluePower * 0.65 * dt);
            b.ammo = Math.max(0, b.ammo - 1.1 * dt);
            if (Math.random() < 0.45) sim.tracers.push({ x1: b.x, y1: b.y, x2: nearest.x + (Math.random() - 0.5) * 0.03, y2: nearest.y + (Math.random() - 0.5) * 0.03, color: '#7dd3fc', ttl: 0.25 });
          }
          if (state.seconds - b.lastReport > 22 && b.commsLost <= 0) {
            b.lastReport = state.seconds;
            const err = b.suppression > 60 ? ' (координаты примерные, прижали!)' : '';
            const gx = Math.round(nearest.x * 800 + (b.suppression > 60 ? (Math.random() - 0.5) * 120 : 0));
            const gy = Math.round(nearest.y * 800 + (b.suppression > 60 ? (Math.random() - 0.5) * 120 : 0));
            pushRadio(sim, clockStr, b.name, 'Контакт! Ориентир X:' + gx + ' Y:' + gy + ', плотный огонь' + err, b.suppression > 65);
          }
        }
      }
    });


    const blueAtE5 = sim.blue.some(b => b.hp > 0 && Math.hypot(b.x - 0.67, b.y - 0.51) < 0.14);
    const redAtE5 = sim.red.some(r => r.hp > 0 && state.seconds >= r.spawnAt && Math.hypot(r.x - 0.67, r.y - 0.51) < 0.11);
    if (redAtE5 && !blueAtE5) sim.e5Control = Math.max(0, sim.e5Control - 4 * dt);
    else if (blueAtE5 && !redAtE5) sim.e5Control = Math.min(100, sim.e5Control + 4 * dt);
  }

  return { createBattleState, step, pushRadio };
})();

