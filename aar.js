'use strict';

function renderReview(card) {
  const sim = state.sim;
  const alive = state.groups.filter((g) => g.hp > 0).length;
  const avgHp = Math.round(state.groups.reduce((acc, g) => acc + (g.hp || 0), 0) / 4);

  // Отрисовка маршрутов противника поверх карты (снятие тумана войны)
  if (ctx) {
    ctx.save();
    ctx.translate(-800 * (zoom - 1) / 2, -800 * (zoom - 1) / 2);
    ctx.scale(zoom, zoom);

    const routes = sim && Array.isArray(sim.redRoutes) && sim.redRoutes.length > 0
      ? sim.redRoutes
      : Array.of(
          Array.of(Array.of(0.92, 0.18), Array.of(0.68, 0.32), Array.of(0.54, 0.48)),
          Array.of(Array.of(0.88, 0.78), Array.of(0.66, 0.62), Array.of(0.54, 0.49))
        );

    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 2.2 / zoom;
    ctx.setLineDash(Array.of(7 / zoom, 5 / zoom));

    routes.forEach((path, idx) => {
      ctx.beginPath();
      path.forEach((pt, i) => {
        const px = (Array.isArray(pt) ? pt.at(0) : pt.x) * 800;
        const py = (Array.isArray(pt) ? pt.at(1) : pt.y) * 800;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      const last = path.at(-1);
      const lx = (Array.isArray(last) ? last.at(0) : last.x) * 800;
      const ly = (Array.isArray(last) ? last.at(1) : last.y) * 800;
      ctx.fillStyle = '#fca5a5';
      ctx.font = `700 ${10 / zoom}px monospace`;
      ctx.fillText(`Группа врага #${idx + 1}`, lx + 6 / zoom, ly - 4 / zoom);
    });

    ctx.setLineDash(new Array(0));
    ctx.restore();
  }

  card('Итоги смены #' + state.shift, `В строю отделений: ${alive}/4 · Средняя боеспособность: ${avgHp}% · Доверие штаба: ${state.trust}%.`);
  card('Разведсводка (туман войны снят)', 'Красным пунктиром на планшете показаны реальные маршруты выдвижения групп противника. Сопоставьте их со своими пометками.');
  card('Следующий шаг', 'Нажмите «Следующая смена» внизу справа, чтобы перейти к планированию новой задачи.');
}
