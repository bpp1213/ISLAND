// 遊戲盤的畫面和操作。只負責畫和拖曳，規則在 rules.js，流程在 main.js。
const Board = (() => {
  const cv = document.getElementById('board'), c = cv.getContext('2d'), art = new Image();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const PAPERS = ['#d9503f', '#ee8a45', '#f3bf4f', '#6b9e63', '#2f8f95', '#e98a8f', '#fffaf0'];
  let g = null, onDrop = () => {}, W = 0, H = 0, wide = false, held = null, frame = 0, fx = [];
  let bx = 0, by = 0, p = 40; // 盤面左上角和一格的大小
  art.onload = () => draw();
  art.src = 'img/tiles.webp';

  const resize = () => {
    const r = cv.parentElement.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1);
    if (!r.width || !g) return;
    W = r.width; H = r.height; wide = W > H;
    cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    c.setTransform(d, 0, 0, d, 0, 0); c.imageSmoothingQuality = 'high';
    // 外框寬 .3 格。直式下方留給三塊方塊，橫式留在右邊
    const n = g.n + .6, span = wide ? Math.min(H - 14, W * .62) : Math.min(W - 16, (H - 24) / (1 + 3.6 / n), 640);
    p = span / n;
    const tray = p * 3, free = wide ? W - span - tray * 1.25 : H - span - tray - p * .6 - 12;
    bx = (wide ? Math.max(8, free / 2) : (W - span) / 2) + p * .3;
    by = (wide ? (H - span) / 2 : Math.max(2, Math.min(free * .3, 70))) + p * .3;
    draw();
  };
  new ResizeObserver(resize).observe(cv.parentElement);

  const slot = i => { // 三塊方塊各自的位置
    const s = g.n * p;
    if (wide) { const w = Math.min(p * 3.2, W - bx - s - p * .5); return { x: bx + s + p * .55, y: by + i * s / 3, w, h: s / 3 }; }
    const top = by + s + p * .95;
    return { x: bx + i * s / 3, y: top, w: s / 3, h: Math.min(p * 3, H - top - 14) };
  };
  const slotScale = i => { // 盡量畫一樣大，太長的才縮小
    const s = slot(i), q = Rules.SHAPES[g.tray[i]?.s ?? held?.t.s ?? 0];
    return Math.min(g.little ? .82 : .64, s.w * .92 / (q.w * p), s.h * .92 / (q.h * p));
  };

  const tile = (id, x, y, k = 1, alpha = 1, turn = 0) => { // x、y 是格子左上角
    if (!art.complete || !art.naturalWidth) return;
    const S = art.naturalWidth / 6, d = p * k * 144 / 116;
    c.globalAlpha = alpha;
    if (turn) {
      c.save(); c.translate(x + p * k / 2, y + p * k / 2); c.rotate(turn);
      c.drawImage(art, id % 6 * S, Math.floor(id / 6) * S, S, S, -d / 2, -d / 2, d, d); c.restore();
    } else c.drawImage(art, id % 6 * S, Math.floor(id / 6) * S, S, S, x + p * k / 2 - d / 2, y + p * k / 2 - d / 2, d, d);
    c.globalAlpha = 1;
  };
  const happy = v => v <= 7 ? 11 + v : v === Rules.CHICK ? 19 : v;
  const piece = (t, x, y, k, alpha = 1) => Rules.SHAPES[t.s].cells.forEach(([a, b]) => tile(t.c, x + a * p * k, y + b * p * k, k, alpha));
  const paper = (x, y, w, h, r, fill, depth) => {
    c.save(); c.shadowColor = '#1d143088'; c.shadowBlur = depth * 2 * (devicePixelRatio || 1); c.shadowOffsetX = depth; c.shadowOffsetY = depth * 1.6 * (devicePixelRatio || 1);
    c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); c.restore();
  };

  // 手上那塊的左上角，以及放開時會落在哪一格
  const hold = () => {
    const s = Rules.SHAPES[held.t.s];
    const k = held.k, touch = held.touch;
    const x = held.x - s.w * p * k / 2 - (touch && wide ? s.w * p / 2 + 44 : 0);
    const y = held.y - s.h * p * k / 2 - (touch && !wide ? s.h * p / 2 + 50 : 0); // 手指觸控時抬高，才不會被手擋住
    return { x, y };
  };
  const aim = () => {
    if (held.key) return Rules.fits(g.board, g.n, Rules.SHAPES[held.t.s], held.cx, held.cy) ? [held.cx, held.cy] : null;
    const { x, y } = hold(), fx = (x - bx) / p, fy = (y - by) / p;
    let best = null, reach = g.little ? 1.25 : .85;
    for (const [a, b] of Rules.spots(g.board, g.n, Rules.SHAPES[held.t.s])) {
      const d = Math.hypot(a - fx, b - fy);
      if (d < reach) { reach = d; best = [a, b]; }
    }
    return best;
  };

  const draw = () => {
    if (!W || !g) return;
    c.clearRect(0, 0, W, H);
    const s = g.n * p, f = p * .3;
    paper(bx - f, by - f, s + 2 * f, s + 2 * f, p * .42, '#c99b6a', 5);
    paper(bx - f * .45, by - f * .45, s + f * .9, s + f * .9, p * .3, '#33304a', 0);
    const goal = held && aim(), sh = held && Rules.SHAPES[held.t.s];
    const after = goal && Rules.place(g.board, g.n, sh, goal[0], goal[1], held.t.c);
    const glow = new Set(after ? after.cleared.map(e => e.at) : []);
    const busy = new Map(fx.filter(e => e.at !== undefined).map(e => [e.at, e]));
    for (let i = 0; i < g.board.length; i++) tile(0, bx + i % g.n * p, by + Math.floor(i / g.n) * p);
    g.board.forEach((v, i) => {
      if (!v || busy.get(i)?.pop) return;
      tile(glow.has(i) ? happy(v) : v, bx + i % g.n * p, by + Math.floor(i / g.n) * p);
      if (glow.has(i) && v === Rules.CHICK) tile(v, bx + i % g.n * p, by + Math.floor(i / g.n) * p);
    });
    if (goal) sh.cells.forEach(([a, b]) => tile(held.t.c, bx + (goal[0] + a) * p, by + (goal[1] + b) * p, 1, .55));
    if (after?.lines) {
      c.strokeStyle = '#fbe7a6'; c.lineWidth = Math.max(3, p * .09); c.lineJoin = 'round';
      for (const r of after.rows) { c.beginPath(); c.roundRect(bx, by + r * p, s, p, p * .2); c.stroke(); }
      for (const q of after.cols) { c.beginPath(); c.roundRect(bx + q * p, by, p, s, p * .2); c.stroke(); }
    }
    const a = slot(0), z = slot(2), m = p * .18;
    paper(a.x - (wide ? 0 : f - m), a.y - m, z.x + z.w - a.x + (wide ? 0 : 2 * (f - m)), z.y + z.h - a.y + 2 * m, p * .4, '#f3e2c0', 4);
    g.tray.forEach((t, i) => {
      const { x, y, w, h } = slot(i), k = slotScale(i);
      if (!t || held?.i === i || fx.some(e => e.slot === i)) return;
      const q = Rules.SHAPES[t.s], ok = Rules.canPlace(g.board, g.n, q);
      piece(t, x + (w - q.w * p * k) / 2, y + (h - q.h * p * k) / 2, k, ok ? 1 : .38);
    });
    const now = performance.now();
    for (const e of fx) if (now >= e.from) e.draw(Math.min(1, (now - e.from) / e.len));
    if (held) {
      if (held.key) { if (!goal) sh.cells.forEach(([a, b]) => tile(held.t.c, bx + (held.cx + a) * p, by + (held.cy + b) * p - 5, .92, .7)); }
      else { const { x, y } = hold(); piece(held.t, x, y, held.k); }
    }
  };
  const tick = () => {
    frame = 0;
    const now = performance.now();
    fx = fx.filter(e => now < e.from + e.len);
    if (held && held.k < 1) held.k = Math.min(1, held.k + .12);
    draw();
    if (fx.length || (held && held.k < 1)) wake();
  };
  const wake = () => { frame ||= requestAnimationFrame(tick); };
  const add = e => { fx.push({ from: performance.now() + (e.wait || 0), ...e }); wake(); };

  // ---- 動畫
  const pop = (list, n, color, x, y) => list.forEach(([a, b]) => { // 剛放下的格子彈一下
    const at = (y + b) * n + x + a;
    if (g.board[at]) add({ at, pop: true, len: calm.matches ? 1 : 190, draw: t => { const k = 1 + .16 * Math.sin(t * Math.PI); tile(color, bx + (x + a) * p - p * (k - 1) / 2, by + (y + b) * p - p * (k - 1) / 2, k); } });
  });
  const burst = (cleared, n, cx, cy) => cleared.forEach(({ at, was }, i) => {
    const gx = at % n, gy = Math.floor(at / n), wait = calm.matches ? 0 : Math.hypot(gx - cx, gy - cy) * 34;
    const X = () => bx + gx * p, Y = () => by + gy * p;
    if (was !== Rules.ICE) {
      if (wait) add({ len: wait, draw: () => tile(was === Rules.CHICK ? was : happy(was), X(), Y()) });
      const up = was === Rules.CHICK, spin = (i % 2 ? 1 : -1) * .5;
      add({ wait, len: calm.matches ? 180 : up ? 800 : 340, draw: t => {
        if (calm.matches) return tile(happy(was), X(), Y(), 1, 1 - t);
        if (up) { const e = t * t, k = 1.25; return tile(happy(was), X() + (W / 2 - X()) * e - p * .12, Y() + (-p * 1.4 - Y()) * e - Math.sin(t * Math.PI) * p * .5, k, 1, Math.sin(t * 18) * .2); }
        const k = t < .4 ? 1 + t * .5 : 1.2 * (1 - (t - .4) / .6);
        if (k > .02) tile(happy(was), X() + p * (1 - k) / 2, Y() + p * (1 - k) / 2, k, 1, spin * t);
      } });
    }
    if (!calm.matches) bits(() => X() + p / 2, () => Y() + p / 2, 3, wait + 90, was >= Rules.ICE ? ['#c5e7ee', '#8cc9dc'] : PAPERS);
  });
  const bits = (x, y, count, wait, papers) => { // 紙屑
    for (let j = 0; j < count; j++) {
      const a = Math.random() * 6.28, v = p * (1 + Math.random() * 1.8), col = papers[Math.floor(Math.random() * papers.length)], r = Math.random() * 6;
      add({ wait, len: 560 + Math.random() * 300, draw: t => {
        c.save(); c.globalAlpha = Math.min(1, (1 - t) * 2.5); c.translate(x() + Math.cos(a) * v * t, y() + Math.sin(a) * v * t + p * 2.6 * t * t); c.rotate(r + t * 7);
        c.fillStyle = col; c.fillRect(-p * .11, -p * .06, p * .22, p * .12); c.restore();
      } });
    }
  };
  const party = () => { if (!calm.matches) for (let i = 0; i < 9; i++) bits(() => W * (i + .5) / 9, () => H * .3, 9, i * 60, PAPERS); };
  const enter = () => { // 新的三塊從下面跳進來
    if (!calm.matches) g.tray.forEach((t, i) => t && add({ slot: i, wait: i * 70, len: 220, draw: k => {
      const { x, y, w, h } = slot(i), q = Rules.SHAPES[t.s], z = slotScale(i) * (.4 + .6 * (1 - (1 - k) ** 3) + .12 * Math.sin(k * Math.PI));
      piece(t, x + (w - q.w * p * z) / 2, y + (h - q.h * p * z) / 2, z, Rules.canPlace(g.board, g.n, q) ? 1 : .38);
    } }));
  };

  // ---- 操作
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const letGo = () => { // 沒放成，飛回原位
    const h = held; held = null;
    if (!h) return;
    if (!h.key && !calm.matches) {
      held = h; const from = hold(); held = null;
      const s = slot(h.i), q = Rules.SHAPES[h.t.s], z = slotScale(h.i), k0 = h.k;
      const b = { x: s.x + (s.w - q.w * p * z) / 2, y: s.y + (s.h - q.h * p * z) / 2 };
      add({ slot: h.i, len: 150, draw: t => piece(h.t, from.x + (b.x - from.x) * t, from.y + (b.y - from.y) * t, k0 + (z - k0) * t) });
    }
    wake();
  };
  const drop = () => {
    const goal = aim(), h = held;
    if (!goal) { letGo(); Sound.play('back'); return false; }
    held = null; onDrop(h.i, goal[0], goal[1]); wake();
    return true;
  };
  cv.addEventListener('pointerdown', e => {
    if (!g || g.over || (held && !held.key) || e.button) return;
    const [x, y] = at(e), i = [0, 1, 2].find(j => { const s = slot(j), m = p * .25; return g.tray[j] && x >= s.x - m && x <= s.x + s.w + m && y >= s.y - m && y <= s.y + s.h + m * 2; });
    if (i === undefined) return;
    held = { i, t: g.tray[i], x, y, k: slotScale(i), touch: e.pointerType !== 'mouse', id: e.pointerId };
    try { cv.setPointerCapture(e.pointerId); } catch {}
    Sound.play('pick'); wake();
  });
  cv.addEventListener('pointermove', e => { if (held?.id === e.pointerId) { [held.x, held.y] = at(e); wake(); } });
  cv.addEventListener('pointerup', e => { if (held?.id === e.pointerId) { [held.x, held.y] = at(e); held.k = 1; drop(); } });
  for (const t of ['pointercancel', 'lostpointercapture']) cv.addEventListener(t, e => { if (held && held.id === e.pointerId) letGo(); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('keydown', e => {
    if (!g || g.over || (held && !held.key)) return;
    const i = '123'.indexOf(e.key), step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key.length === 1 && i >= 0 && g.tray[i]) {
      const t = g.tray[i], q = Rules.SHAPES[t.s], [cx, cy] = Rules.spots(g.board, g.n, q)[0] || [0, 0];
      held = { i, t, key: true, k: 1, cx, cy }; Sound.play('pick');
    } else if (held && step) {
      const q = Rules.SHAPES[held.t.s];
      held.cx = Math.max(0, Math.min(g.n - q.w, held.cx + step[0])); held.cy = Math.max(0, Math.min(g.n - q.h, held.cy + step[1]));
    } else if (held && (e.key === 'Enter' || e.key === ' ')) { if (aim()) drop(); else Sound.play('back'); }
    else if (held && e.key === 'Escape') letGo();
    else return;
    e.preventDefault(); wake();
  });

  return {
    show(game, drops) { const same = g?.n === game.n; g = game; onDrop = drops; held = null; fx = []; if (same && W) draw(); resize(); },
    redraw: wake, pop, burst, party, enter,
    slotAt: i => { const s = slot(i); return { x: s.x + s.w / 2, y: s.y + s.h / 2 }; },
    layout: () => ({ bx, by, p, wide }),
  };
})();
