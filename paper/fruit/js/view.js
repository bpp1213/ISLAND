// 盤面的畫法：把 Core 回傳的步驟一格一格播出來。
const View = (() => {
  const cv = document.getElementById('board'), cx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FRUIT = ['orange', 'melon', 'guava', 'grape', 'pine', 'pitaya'], JUICE = ['#ee8a45', '#d9503f', '#7fb07c', '#8a5a9e', '#f3bf4f', '#d1527c'];
  const SCRAP = { wood: ['#c99b6a', '#8e6248'], net: ['#fffaf0', '#c99b6a'], leaf: ['#c0b14b', '#ee8a45', '#c96a2b'], gold: ['#f3bf4f', '#fffaf0'] };
  const NAMES = [...FRUIT, 'h', 'v', 'bomb', 'ice', 'bee', 'chick', 'box1', 'box2', 'net', 'leaf1', 'leaf2'];
  const raw = {}, art = {}; // art 是縮成格子大小的圖，畫起來比較快
  const loaded = Promise.all(NAMES.map(n => new Promise(ok => { const m = raw[n] = new Image(); m.onload = m.onerror = ok; m.src = `img/${n}.webp`; })));

  let g, W, H, S = 40, dpr = 1, base, box, net, leaf, items = new Map(), scraps = [], fx = [], acts = [], now = 0, prev = 0, shake = 0, running = false;
  let picked = -1, cursor = -1, hint = null, armed = false, speed = 1, hook = {};
  const ease = p => 1 - (1 - p) ** 3, back = p => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;
  const nameOf = s => s.k === 'f' ? FRUIT[s.c] : s.k, X = i => i % W, Y = i => Math.floor(i / W);

  // ---- 時間軸 ----
  const act = (at, ms, step, end) => acts.push({ at: now + at, ms, step, end });
  const wait = ms => new Promise(ok => act(ms, 0, null, ok));
  function tick(dt) {
    now += dt;
    for (const a of [...acts].sort((p, q) => p.at - q.at)) {
      if (now < a.at) continue;
      const p = a.ms ? Math.min(1, (now - a.at) / a.ms) : 1;
      a.step?.(p);
      if (p === 1) { acts.splice(acts.indexOf(a), 1); a.end?.(); }
    }
    for (const s of scraps) { s.vy += .0011 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt; s.life -= dt; }
    scraps = scraps.filter(s => s.life > 0); fx = fx.filter(f => now < f.at + f.ms); shake = Math.max(0, shake - dt * .03);
  }
  function frame(t) {
    if (!running) return;
    tick(Math.min(50, t - prev) * speed); prev = t; draw(); requestAnimationFrame(frame);
  }

  // ---- 畫面 ----
  function size() {
    if (!g) return;
    const f = cv.parentElement, w = f.clientWidth, h = f.clientHeight, pad = 8;
    if (!w || !h) return;
    dpr = Math.min(2, devicePixelRatio || 1); S = Math.max(20, Math.min(96, Math.floor(Math.min((w - pad * 2) / W, (h - pad * 2) / H))));
    cv.style.width = S * W + pad * 2 + 'px'; cv.style.height = S * H + pad * 2 + 'px';
    cv.width = (S * W + pad * 2) * dpr; cv.height = (S * H + pad * 2) * dpr;
    const fit = { box1: 1, box2: 1, net: .98, leaf1: 1, leaf2: 1 };
    for (const n of NAMES) {
      const c = art[n] = document.createElement('canvas'), z = c.width = c.height = Math.round(S * dpr * (fit[n] || .92)), q = c.getContext('2d');
      q.imageSmoothingQuality = 'high'; if (raw[n].naturalWidth) q.drawImage(raw[n], 0, 0, z, z);
    }
    // 底板只畫一次
    base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height;
    const b = base.getContext('2d'); b.scale(dpr, dpr); b.translate(pad, pad);
    const solid = i => g.cells[i] && !g.cells[i].hole;
    const link = grow => g.cells.forEach((c, i) => { // 相鄰的格子中間補滿，邊緣才會是直的
      if (c.hole) return;
      if (X(i) < W - 1 && solid(i + 1)) b.fillRect((X(i) + .5) * S, Y(i) * S - grow, S, S + grow * 2);
      if (solid(i + W)) b.fillRect(X(i) * S - grow, (Y(i) + .5) * S, S + grow * 2, S);
    });
    const cells = (grow, r, color) => { b.fillStyle = color; b.beginPath(); g.cells.forEach((c, i) => { if (!c.hole) b.roundRect(X(i) * S - grow, Y(i) * S - grow, S + grow * 2, S + grow * 2, r); }); b.fill(); link(grow); };
    b.shadowColor = '#1d143080'; b.shadowBlur = 5 * dpr; b.shadowOffsetX = 2 * dpr; b.shadowOffsetY = 3 * dpr; cells(5, 14, '#174f58'); b.shadowColor = 'transparent';
    cells(5, 14, '#174f58');
    g.cells.forEach((c, i) => { if (c.hole) return; b.fillStyle = (X(i) + Y(i)) % 2 ? '#23727c' : '#1f6a74'; b.beginPath(); b.roundRect(X(i) * S + 1, Y(i) * S + 1, S - 2, S - 2, S * .16); b.fill(); });
    g.cells.forEach((c, i) => { if (!g.exit[i] || !(g.level.map.join('').includes('c'))) return; b.fillStyle = '#f3bf4f'; b.beginPath(); b.roundRect(X(i) * S + S * .2, (Y(i) + 1) * S - S * .1, S * .6, S * .1, 3); b.fill(); });
    draw();
  }
  function put(n, x, y, sx = 1, sy = sx, rot = 0, alpha = 1) {
    const m = art[n], z = m.width / dpr;
    if (alpha <= 0 || !sx) return;
    cx.save(); cx.globalAlpha = Math.min(1, alpha); cx.translate((x + .5) * S, (y + .5) * S); if (rot) cx.rotate(rot); cx.scale(sx, sy); cx.drawImage(m, -z / 2, -z / 2, z, z); cx.restore();
  }
  function ring(x, y, r, color, w) { cx.strokeStyle = color; cx.lineWidth = w; cx.beginPath(); cx.arc((x + .5) * S, (y + .5) * S, Math.max(0, r * S), 0, 7); cx.stroke(); }
  function draw() {
    if (!base) return;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(base, 0, 0);
    const q = shake && !calm ? shake : 0; cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.translate(8 + Math.sin(now * .09) * q, 8 + Math.cos(now * .11) * q);
    leaf.forEach((n, i) => { // 有落葉的格子連底色一起換，水果蓋住也看得出來
      if (!n) return;
      cx.fillStyle = n === 2 ? '#7a4a32' : '#a8734e'; cx.beginPath(); cx.roundRect(X(i) * S + 1, Y(i) * S + 1, S - 2, S - 2, S * .16); cx.fill(); put('leaf' + n, X(i), Y(i));
    });
    if (picked >= 0) { cx.fillStyle = '#fffaf0'; cx.beginPath(); cx.roundRect(X(picked) * S + 2, Y(picked) * S + 2, S - 4, S - 4, S * .2); cx.fill(); }
    if (armed) { cx.strokeStyle = '#f3bf4f'; cx.lineWidth = 2; g.cells.forEach((c, i) => { if (!c.hole) { cx.beginPath(); cx.roundRect(X(i) * S + 2, Y(i) * S + 2, S - 4, S - 4, S * .18); cx.stroke(); } }); }
    const wig = hint && now - hint.at < 1500 ? Math.sin((now - hint.at) * .016) * .14 : 0;
    for (const s of items.values()) {
      let sx = s.s, sy = s.s, y = s.y;
      if (s.land !== undefined) { const p = (now - s.land) / 170; if (p < 1) { const b = Math.sin(p * Math.PI) * .13; sx *= 1 + b; sy *= 1 - b; y += b * .4; } }
      const top = g.top[Math.round(s.x)] ?? 0, a = Math.min(1, 1 - (Y(top) - s.y) * 1.3);
      const live = s.k !== 'f' && s.k !== 'chick' && !calm ? 1 + Math.sin(now * .005 + s.id) * .035 : 1;
      put(nameOf(s), s.x, y, sx * live, sy * live, s.r + (hint?.ids.has(s.id) ? wig : 0), a * s.a);
    }
    net.forEach((n, i) => { if (n) put('net', X(i), Y(i)); });
    box.forEach((n, i) => { if (n) put('box' + n, X(i), Y(i)); });
    for (const f of fx) if (now >= f.at) f.draw((now - f.at) / f.ms, now - f.at);
    for (const s of scraps) { cx.save(); cx.globalAlpha = Math.min(1, s.life / 200); cx.translate(s.x * S, s.y * S); cx.rotate(s.r); cx.fillStyle = s.c; cx.beginPath(); cx.moveTo(-s.z * S, -s.z * S * .5); cx.lineTo(s.z * S, -s.z * S * .7); cx.lineTo(s.z * S * .5, s.z * S * .7); cx.closePath(); cx.fill(); cx.restore(); }
    if (cursor >= 0 && document.activeElement === cv && cv.matches(':focus-visible')) { cx.strokeStyle = '#fffaf0'; cx.lineWidth = 3; cx.beginPath(); cx.roundRect(X(cursor) * S + 1, Y(cursor) * S + 1, S - 2, S - 2, S * .2); cx.stroke(); }
  }
  function burst(i, colors, n = 5) {
    if (calm || scraps.length > 220) return;
    for (let k = 0; k < n; k++) scraps.push({ x: X(i) + .5, y: Y(i) + .5, vx: (Math.random() - .5) * .009, vy: -.002 - Math.random() * .006, vr: (Math.random() - .5) * .02, r: Math.random() * 6, z: .06 + Math.random() * .08, c: colors[k % colors.length], life: 420 + Math.random() * 260 });
  }

  // ---- 播步驟 ----
  const add = (id, k, c, i) => { const s = { id, k, c, x: X(i), y: Y(i), s: 1, a: 1, r: 0 }; items.set(id, s); return s; };
  const slide = (s, i, ms, at = 0) => { let x0, y0; act(at, ms, p => { x0 ??= s.x; y0 ??= s.y; const e = ease(p); s.x = x0 + (X(i) - x0) * e; s.y = y0 + (Y(i) - y0) * e; }); };
  const play = {
    async swap(e) {
      const a = items.get(e.a), b = items.get(e.b); Sound.play('swap');
      slide(a, e.j, 150); slide(b, e.i, 150); await wait(150);
      if (e.back) { Sound.play('no'); slide(a, e.i, 150); slide(b, e.j, 150); await wait(150); }
    },
    async blast(e) {
      let end = 0; const until = t => { end = Math.max(end, t); };
      if (e.gone.some(o => o.k === 'f' && !o.t)) act(0, 0, null, () => Sound.play('match', e.chain));
      if (e.gone.some(o => o.home)) act(0, 0, null, () => Sound.play('chick'));
      for (const o of e.gone) {
        const s = items.get(o.id); until(o.t + 190);
        act(o.t, 0, null, () => {
          if (o.k === 'f') hook.goal?.(s.c, o.i); if (o.home) hook.goal?.('chick', o.i);
          if (o.to !== undefined) slide(s, o.to, 150);
          else if (o.home) { burst(o.i, SCRAP.gold, 9); act(0, 180, p => { s.y = Y(o.i) + p * .6; s.a = 1 - p; }); }
          else if (o.k === 'f') { burst(o.i, [JUICE[s.c], '#fffaf0']); if (o.t) Sound.play('pop'); }
        });
        if (!o.home) act(o.t, o.k === 'f' ? 180 : 60, p => { if (o.to === undefined) { s.s = p < .3 ? 1 + p * .6 : 1.18 * (1 - (p - .3) / .7); s.a = 1 - p * p; } });
        act(o.t + 180, 0, null, () => items.delete(o.id));
      }
      for (const o of e.made) { until(420); act(130, 0, null, () => { const s = add(o.id, o.k, -1, o.i); s.s = 0; Sound.play('make'); burst(o.i, SCRAP.gold, 8); act(0, 280, p => { s.s = back(p); }); }); }
      for (const o of e.turn) { until(o.t + 220); act(o.t, 0, null, () => { const s = items.get(o.id); hook.goal?.(s.c, o.i); s.k = o.k; s.c = -1; Sound.play('pop'); burst(o.i, SCRAP.gold, 4); act(0, 220, p => { s.s = .6 + .4 * back(p); }); }); }
      for (const o of e.box) { until(o.t + 160); act(o.t, 0, null, () => { box[o.i] = o.left; burst(o.i, SCRAP.wood, 8); Sound.play('crack'); if (!o.left) hook.goal?.('box', o.i); }); }
      for (const o of e.net) { until(o.t + 160); act(o.t, 0, null, () => { net[o.i] = 0; burst(o.i, SCRAP.net, 7); Sound.play('crack'); }); }
      for (const o of e.leaf) { until(o.t + 160); act(o.t, 0, null, () => { leaf[o.i] = o.left; burst(o.i, SCRAP.leaf, 5); hook.goal?.('leaf', o.i); }); }
      for (const f of e.fx) until(f.t + effect(f));
      await wait(end);
    },
    async fall(e) {
      // 越掉越快：先加速，再等速。tau 是第幾格，時間是毫秒
      const V0 = .008, V1 = .023, T1 = 240, A = (V1 - V0) / T1, N1 = V0 * T1 + A * T1 * T1 / 2;
      const tau = t => t < T1 ? V0 * t + A * t * t / 2 : N1 + (t - T1) * V1;
      const time = n => n < N1 ? (-V0 + Math.sqrt(V0 * V0 + 2 * A * n)) / A : T1 + (n - N1) / V1;
      const all = time(e.ticks), born = new Map(e.spawn.map(o => [o.id, o]));
      for (const [id, path] of e.path) {
        const o = born.get(id), s = items.get(id) || add(id, o.k, o.c, o.i);
        if (o) s.y = Y(o.i) - 1;
        const pts = [[path[0][0] - 1, s.x, s.y], ...path.map(([n, i]) => [n, X(i), Y(i)])], start = time(pts[0][0]), stop = time(pts.at(-1)[0]);
        let k = 1;
        act(start, stop - start, p => {
          const n = p === 1 ? pts.at(-1)[0] : tau(start + (stop - start) * p);
          while (k < pts.length - 1 && pts[k][0] < n) k++;
          const a = pts[k - 1], b = pts[k], q = Math.max(0, Math.min(1, (n - (b[0] - 1))));
          s.x = a[1] + (b[1] - a[1]) * q; s.y = a[2] + (b[2] - a[2]) * q;
        }, () => { s.land = now; });
      }
      act(all, 0, null, () => Sound.play('land'));
      await wait(all + 60);
    },
    async mix(e) {
      const list = Object.entries(e.put).map(([id, o]) => [items.get(+id), o]), cxy = [(W - 1) / 2, (H - 1) / 2];
      Sound.play('line'); hook.say?.('攪一攪！');
      for (const [s] of list) { const x = s.x, y = s.y; act(0, 320, p => { const q = ease(p) * .75; s.x = x + (cxy[0] - x) * q; s.y = y + (cxy[1] - y) * q; s.r = p * 3.1; }); }
      await wait(330);
      for (const [s, o] of list) { s.c = o.c; slide(s, o.i, 320); act(0, 320, p => { s.r = 3.1 + p * 3.18; if (p === 1) s.r = 0; }); }
      await wait(330);
    },
  };
  function effect(f) { // 回傳這個特效要播多久
    const x = X(f.i), y = Y(f.i), at = now + f.t, push = (ms, d, dt = 0) => fx.push({ at: at + dt, ms, draw: d });
    if (f.type === 'h' || f.type === 'v') {
      const n = f.type === 'h' ? W : H, ms = n * 32;
      act(f.t, 0, null, () => Sound.play('line'));
      push(ms, (p, t) => { for (const d of [-1, 1]) for (let k = 0; k < 3; k++) { const q = d * (t / 32 - k * .7); if (q * d > 0) put(f.type, x + (f.type === 'h' ? q : 0), y + (f.type === 'v' ? q : 0), .75 - k * .15, undefined, 0, 1 - k * .3); } });
      return ms;
    }
    if (f.type === 'bomb' || f.type === 'boom' || f.type === 'all') {
      const r = f.type === 'bomb' ? 2.6 : f.type === 'boom' ? 4 : 9;
      act(f.t, 0, null, () => { Sound.play(f.type === 'all' ? 'ice' : 'boom'); shake = f.type === 'bomb' ? 7 : 11; });
      push(f.type === 'all' ? 800 : 380, p => { cx.globalAlpha = 1 - p; ring(x, y, r * ease(p), '#fffaf0', S * .5 * (1 - p)); ring(x, y, r * ease(p) * .75, '#f3bf4f', S * .4 * (1 - p)); cx.globalAlpha = 1; });
      return 380;
    }
    if (f.type === 'bee') {
      const tx = X(f.to), ty = Y(f.to), side = tx < x ? -1 : 1;
      act(f.t, 0, null, () => Sound.play('bee'));
      push(f.ms, p => { const e = p * p * (3 - 2 * p), hop = Math.sin(p * Math.PI) * 1.3, bx = x + (tx - x) * e, by = y + (ty - y) * e - hop; put('bee', bx, by, side * (1 + hop * .25), 1 + hop * .25, Math.sin(p * 22) * .16); if (f.load) put(f.load, bx, by + .55, .7); });
      return f.ms + 160;
    }
    if (f.type === 'ice') {
      act(f.t, 0, null, () => Sound.play('ice'));
      f.list.forEach((j, n) => push(260, p => { cx.globalAlpha = 1 - p; cx.strokeStyle = JUICE[n % 6]; cx.lineWidth = S * .16; cx.lineCap = 'round'; const q = Math.min(1, p * 2.2); cx.beginPath(); cx.moveTo((x + .5) * S, (y + .5) * S); cx.lineTo((x + .5 + (X(j) - x) * q) * S, (y + .5 + (Y(j) - y) * q) * S); cx.stroke(); cx.globalAlpha = 1; }, 130 + n * 34));
      push(300 + f.list.length * 34, p => put('ice', x, y, 1.15 + Math.sin(p * 20) * .06, undefined, 0, p > .85 ? (1 - p) / .15 : 1));
      return 300 + f.list.length * 34;
    }
    return 0;
  }

  // ---- 操作 ----
  let down = null;
  const cellAt = e => { const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - 8) / S), y = Math.floor((e.clientY - r.top - 8) / S); return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };
  const can = i => i >= 0 && g.movable(i);
  function choose(i) { // 點選：先選一顆，再點旁邊那顆
    if (armed) { hook.use?.(i); return; }
    if (picked >= 0 && g.near(picked, i) && can(i)) { const a = picked; picked = -1; hook.swap?.(a, i); }
    else if (picked < 0 && can(i) && Core.special(g.cells[i].p)) hook.tap?.(i);
    else { picked = can(i) && picked !== i ? i : -1; if (picked >= 0) Sound.play('tap'); }
  }
  cv.addEventListener('pointerdown', e => {
    if (!hook.ready?.() || !e.isPrimary) return;
    const i = cellAt(e); if (i < 0) return;
    hint = null; cursor = i; down = { i, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch {}
  });
  cv.addEventListener('pointermove', e => {
    if (!down || armed) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < S * .4) return;
    const i = down.i, j = i + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * W); down = null; picked = -1;
    if (can(i) && can(j) && g.near(i, j)) hook.swap?.(i, j);
  });
  cv.addEventListener('pointerup', () => { if (down) { const i = down.i; down = null; choose(i); } });
  cv.addEventListener('pointercancel', () => { down = null; });
  cv.addEventListener('keydown', e => {
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -W, ArrowDown: W }[e.key];
    if (!g || (!d && e.key !== ' ' && e.key !== 'Enter')) return;
    e.preventDefault(); if (cursor < 0) cursor = g.top[0];
    if (!hook.ready?.()) return;
    hint = null;
    if (!d) { choose(cursor); return; }
    if (!g.cells[cursor + d] || !g.near(cursor, cursor + d)) return;
    if (picked === cursor) { choose(cursor + d); } cursor += d;
  });
  new ResizeObserver(size).observe(cv.parentElement);

  return {
    FRUIT, loaded,
    set speed(v) { speed = v; },
    get speed() { return speed; },
    load(game, hooks) {
      g = game; hook = hooks; ({ W, H } = g); acts = []; fx = []; scraps = []; items = new Map(); picked = cursor = -1; hint = null; armed = false; shake = 0; down = null;
      box = g.cells.map(c => c.box); net = g.cells.map(c => +c.net); leaf = g.cells.map(c => c.leaf);
      g.cells.forEach((c, i) => { if (!c.p) return; const s = add(c.p.id, c.p.k, c.p.c, i); if (!calm) { s.s = 0; act((X(i) + Y(i)) * 28, 260, p => { s.s = back(p); }); } });
      size();
    },
    async play(steps, isLive) { picked = -1; hint = null; for (const s of steps) { if (!isLive()) return; await play[s.type](s); if (s.type === 'blast') hook.chain?.(s.chain); } },
    run(on) { if (on === running) return; running = on; if (on) { prev = performance.now(); requestAnimationFrame(frame); } },
    arm(on) { armed = on; picked = -1; },
    hint(m) { hint = m && { at: now, ids: new Set([m.i, m.j].filter(i => i !== undefined).map(i => g.cells[i].p.id)) }; },
    spot(i) { const r = cv.getBoundingClientRect(); return { x: r.left + 8 + (X(i) + .5) * S, y: r.top + 8 + (Y(i) + .5) * S, size: S }; }, // 某一格在螢幕上的位置
    confetti() { for (let i = 0; i < W; i++) burst(i + W, [...JUICE, '#fffaf0'], 12); },
  };
})();
