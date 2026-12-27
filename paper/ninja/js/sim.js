// 六種對決的規則，不碰畫面，可以用 node 測試。
// 座標：每位玩家看自己的半邊，x 往右、y 往下，中線是 y=0，自己的桌邊是 y=500。
// 對手看到的同一點是 (-x, -y)。hw 是場地寬度的一半，跟著螢幕寬窄變。
// help：0 大人、1 小朋友、2 小寶貝。
const Ninja = (() => {
  const TIME = 30, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), other = i => 1 - i;
  const DIRS = ['up', 'right', 'down', 'left'];
  const direction = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  // 線段 a-b 到點 p 的距離
  const segment = (ax, ay, bx, by, px, py) => {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, k = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
    return Math.hypot(ax + dx * k - px, ay + dy * k - py);
  };

  const base = (players, { hw = 350, rnd = Math.random } = {}) => ({
    players, hw, rnd, t: 0, left: TIME, over: false, score: [0, 0], events: [], touch: [{}, {}],
    emit(type, o = {}) { this.events.push({ type, ...o }); },
    help(i) { return players[i].help; },
    point(i, n = 1) { this.score[i] = Math.max(0, this.score[i] + n); },
    get winner() { return this.score[0] === this.score[1] ? null : this.score[0] > this.score[1] ? 0 : 1; },
    update(dt) { if (this.over) return; this.t += dt; this.left = Math.max(0, TIME - this.t); this.step(dt); if (this.left <= 0) this.over = true; },
    down(i, x, y, id = 0) { if (this.over) return; const s = this.touch[i][id] = { x, y, x0: x, y0: y, t: this.t, len: 0 }; this.onDown?.(i, s); },
    move(i, x, y, id = 0) { const s = this.touch[i][id]; if (!s || this.over) return; const px = s.x, py = s.y; s.len += Math.hypot(x - px, y - py); s.x = x; s.y = y; this.onMove?.(i, s, px, py); },
    up(i, id = 0) { const s = this.touch[i][id]; delete this.touch[i][id]; if (s && !this.over) this.onUp?.(i, s); },
  });
  // 電腦和測試用：揮一刀
  const swipe = (g, i, x0, y0, x1, y1) => { g.down(i, x0, y0, 'bot'); for (let k = 1; k <= 4; k++) g.move(i, x0 + (x1 - x0) * k / 4, y0 + (y1 - y0) * k / 4, 'bot'); g.up(i, 'bot'); };

  // ---- 居合拔刀：看到箭頭，往那個方向揮刀。先拿 3 刀贏 ----
  const TARGETS = ['melon', 'daruma', 'lantern', 'bamboo', 'peach'];
  function draw(players, opt) {
    const g = base(players, opt), BONUS = [0, .38, .9], GOAL = opt?.goal || 3;
    const next = () => Object.assign(g, { phase: 'wait', at: g.t + 1.3 + g.rnd() * 2.2, item: TARGETS[Math.floor(g.rnd() * TARGETS.length)], dir: null, hit: [null, null], lock: [0, 0], last: null, feint: g.rnd() < .45 ? g.t + .7 + g.rnd() * .5 : 0 });
    const done = i => { g.phase = 'done'; g.at = g.t + 1.6; g.last = i; if (i !== null) { g.point(i); g.emit('cut', { i, dir: g.cutDir, time: g.hit[i] }); } else g.emit('nobody'); };
    next();
    return Object.assign(g, {
      id: 'draw', bonus: BONUS,
      step() {
        if (g.phase === 'wait') {
          if (g.feint && g.t >= g.feint) { g.feint = 0; g.emit('feint'); }
          if (g.t >= g.at) { g.phase = 'sign'; g.sign = g.t; g.dir = DIRS[Math.floor(g.rnd() * 4)]; g.emit('sign'); }
        } else if (g.phase === 'sign') {
          const r = g.t - g.sign, a = [0, 1].map(i => g.hit[i] === null ? null : g.hit[i] - BONUS[g.help(i)]);
          if (a[0] !== null && a[1] !== null) done(a[0] <= a[1] ? 0 : 1);
          else for (const i of [0, 1]) if (a[i] !== null && r - BONUS[g.help(other(i))] >= a[i]) { done(i); break; }
          if (g.phase === 'sign' && r > 3.2) done(null);
        } else if (g.t >= g.at) { if (Math.max(...g.score) >= GOAL) g.over = true; else next(); }
      },
      onMove(i, s) {
        if (s.used || Math.hypot(s.x - s.x0, s.y - s.y0) < 45) return;
        s.used = true;
        const dir = direction(s.x - s.x0, s.y - s.y0);
        g.emit('swing', { i, x0: s.x0, y0: s.y0, x: s.x, y: s.y });
        if (g.phase === 'wait') { g.lock[i] = .6; g.emit('early', { i }); return; }
        if (g.phase !== 'sign' || g.hit[i] !== null) return;
        const r = g.t - g.sign;
        if (r < g.lock[i]) return;
        if (dir !== g.dir && g.help(i) < 2) { g.lock[i] = r + .4; g.emit('wrong', { i }); return; }
        g.hit[i] = r; if (!g.hit.some((h, k) => k !== i && h !== null)) g.cutDir = dir;
      },
      bot(i, dt, m, lv) {
        if (g.phase !== 'sign') { m.at = 0; return; }
        if (!m.at) { m.at = g.sign + [.52, .85, 1.25][lv] + g.rnd() * [.28, .4, .6][lv]; m.dir = g.rnd() < [.04, .1, .2][lv] ? DIRS[Math.floor(g.rnd() * 4)] : g.dir; }
        if (g.t >= m.at) { const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[m.dir]; swipe(g, i, -dx * 60, 260 - dy * 60, dx * 60, 260 + dy * 60); m.at = g.t + .5; m.dir = g.dir; }
      },
    });
  }

  // ---- 一刀兩斷：切開飛出來的東西，別碰炸彈。金幣在中線，先切先贏 ----
  function slice(players, opt) {
    const g = base(players, opt);
    let n = 0, spawnAt = .5, goldAt = 5 + g.rnd() * 2;
    const add = (own, kind, x0, dx, h, dur) => g.items.push({ id: n++, own, kind, x0, dx, h, dur, t0: g.t });
    return Object.assign(g, {
      id: 'slice', items: [], smoke: [0, 0],
      pos(it) { const k = (g.t - it.t0) / it.dur; return it.own === 2 ? [it.x0 + it.dx * k, 0] : [it.x0 + it.dx * k, 20 + 4 * k * (1 - k) * it.h]; },
      step(dt) {
        g.smoke = g.smoke.map(s => Math.max(0, s - dt));
        g.items = g.items.filter(it => g.t - it.t0 < it.dur);
        if (g.t >= spawnAt && g.t < TIME - 1.6) {
          const hard = g.t / TIME;
          for (let c = g.rnd() < .25 + hard * .5 ? 2 : 1; c--;) {
            const side = g.rnd() < .5 ? -1 : 1, x0 = side * hwOf() * (.2 + g.rnd() * .7), dx = -side * hwOf() * (.3 + g.rnd() * .7), h = 190 + g.rnd() * 170, dur = 2.1 - hard * .5, bomb = g.rnd() < .2, kind = TARGETS[Math.floor(g.rnd() * TARGETS.length)];
            for (const i of [0, 1]) {
              const e = g.help(i);
              if (!bomb || e < 2) add(i, bomb ? 'bomb' : kind, x0, dx, h, dur * [1, 1.2, 1.5][e]);
              if (g.rnd() < [0, .07, .28][e]) add(i, TARGETS[Math.floor(g.rnd() * TARGETS.length)], -x0 * .8, -dx, h * .8, dur * [1, 1.2, 1.5][e]); // 給孩子多一點東西切
            }
          }
          spawnAt = g.t + 1.05 - hard * .45;
        }
        if (g.t >= goldAt && g.t < TIME - 3) { const s = g.rnd() < .5 ? -1 : 1; add(2, 'gold', s * g.hw, -2 * s * g.hw, 0, 2.6); goldAt = g.t + 6 + g.rnd() * 3; g.emit('gold'); }
      },
      cut(i, s, ax, ay, bx, by) {
        for (const it of [...g.items]) {
          if (it.own !== 2 && it.own !== i) continue;
          const [x, y] = g.pos(it), lx = it.own === 2 && i ? -x : x;
          if (segment(ax, ay, bx, by, lx, y) > (it.kind === 'bomb' ? 34 : 52) + (it.kind === 'bomb' ? 0 : [0, 14, 34][g.help(i)])) continue;
          g.items.splice(g.items.indexOf(it), 1);
          const angle = Math.atan2(by - ay, bx - ax) || -.7;
          if (it.kind === 'bomb') { if (!g.help(i)) g.point(i, -1); g.smoke[i] = 1.4; g.emit('boom', { i, x: lx, y }); continue; }
          const combo = g.help(i) < 2 && s.cutAt !== undefined && g.t - s.cutAt < .25; s.cutAt = g.t;
          const pts = (it.kind === 'gold' ? 3 : 1) + (combo ? 1 : 0);
          g.point(i, pts); g.emit('chop', { i, x: lx, y, kind: it.kind, angle, pts, combo });
        }
      },
      onDown(i, s) { if (g.help(i) === 2) g.cut(i, s, s.x, s.y, s.x, s.y); },
      onMove(i, s, px, py) { if (s.len > 25 || g.help(i) === 2) g.cut(i, s, px, py, s.x, s.y); },
      bot(i, dt, m, lv) {
        m.wait = (m.wait ?? 1) - dt; if (m.wait > 0) return;
        const it = g.items.find(it => (it.own === i || it.own === 2) && (it.kind !== 'bomb' || g.rnd() < .01) && g.t - it.t0 > [.45, .6, .8][lv]);
        if (!it) return;
        let [x, y] = g.pos(it); if (it.own === 2 && i) x = -x;
        const miss = g.rnd() < [.08, .2, .3][lv] ? 90 : 0;
        swipe(g, i, x - 55, y + 40 + miss, x + 55, y - 40 + miss); m.wait = [.42, .68, .85][lv] * (.8 + g.rnd() * .5);
      },
    });
    function hwOf() { return Math.max(100, g.hw - 60); }
  }

  // ---- 飛鏢對射：左右拖著躲，往上滑就射 ----
  const LINE = 385;
  function star(players, opt) {
    const g = base(players, opt), SIZE = [26, 38, 46], BODY = [46, 34, 28], SPEED = [760, 600, 460], panel = Math.min(60, g.hw * .17);
    let n = 0;
    return Object.assign(g, {
      id: 'star', x: [0, 0], tx: [0, 0], stars: [], cool: [0, 0], idle: [0, 0], hurt: [0, 0], screens: [0, 0], panel, LINE,
      throw(i, slope = 0) {
        if (g.cool[i] > 0) return;
        g.cool[i] = .38; g.idle[i] = 0;
        const v = SPEED[g.help(other(i))]; // 射向孩子的飛鏢比較慢
        g.stars.push({ id: n++, own: i, x: g.x[i], y: LINE - 60, vx: clamp(slope, -.45, .45) * v, vy: -v, r: SIZE[g.help(i)] }); g.emit('throw', { i });
      },
      step(dt) {
        for (const i of [0, 1]) {
          g.x[i] += clamp(g.tx[i] - g.x[i], -900 * dt, 900 * dt); g.cool[i] -= dt; g.idle[i] += dt; g.hurt[i] = Math.max(0, g.hurt[i] - dt);
          if (g.help(i) === 2 && g.idle[i] > 1.3) g.throw(i);
        }
        g.screens = [-1, 1].map(s => s * g.hw * .5 + Math.sin(g.t * (1 + g.t / 40) + s) * g.hw * .38);
        const gone = new Set();
        for (const s of g.stars) {
          const py = s.y; s.x += s.vx * dt; s.y += s.vy * dt;
          if (Math.abs(s.x) > g.hw + 20) s.vx = -Math.sign(s.x) * Math.abs(s.vx); // 碰到邊會彈回來
          if (py > 0 && s.y <= 0 && g.screens.some(x => Math.abs((s.own ? -x : x) - s.x) < panel)) { gone.add(s); g.emit('block', { i: s.own, x: s.x, y: 0 }); continue; }
          const j = other(s.own);
          if (!g.hurt[j] && Math.abs(-s.y - LINE) < 52 + s.r * .5 && Math.abs(-s.x - g.x[j]) < s.r + BODY[g.help(j)] + (g.help(s.own) > g.help(j) ? 18 : 0)) { gone.add(s); g.hurt[j] = .8; g.point(s.own); g.emit('hit', { i: s.own, j, x: g.x[j], y: LINE }); }
          else if (s.y < -540) gone.add(s);
        }
        for (const a of g.stars) for (const b of g.stars) if (!a.own && b.own && !gone.has(a) && !gone.has(b) && Math.hypot(a.x + b.x, a.y + b.y) < a.r + b.r) { gone.add(a); gone.add(b); g.emit('clash', { i: 0, x: a.x, y: a.y }); }
        g.stars = g.stars.filter(s => !gone.has(s));
      },
      aim(i, x) { g.tx[i] = clamp(x, 40 - g.hw, g.hw - 40); },
      onDown(i, s) { s.low = s.y; s.lowX = s.x; g.aim(i, s.x); },
      onMove(i, s) {
        if (s.y > s.low) { s.low = s.y; s.lowX = s.x; }
        const rise = s.low - s.y, side = s.x - s.lowX;
        if (rise > 34 && rise > Math.abs(side)) { g.throw(i, side / rise); s.threw = true; s.low = s.y; s.lowX = s.x; }
        else { if (Math.abs(side) > rise * 1.5) { s.low = s.y; s.lowX = s.x; } g.aim(i, s.x); }
      },
      onUp(i, s) { if (!s.threw && s.len < 24 && g.t - s.t < .3) g.throw(i); }, // 點一下也會射
      bot(i, dt, m, lv) {
        m.think = (m.think ?? 0) - dt; if (m.think > 0) return; m.think = [.13, .24, .4][lv];
        const danger = g.stars.find(s => s.own !== i && -s.y > [0, 120, 200][lv] && Math.abs(-s.x - g.x[i]) < 95);
        let to = g.x[i];
        if (danger && g.rnd() < [.8, .6, .45][lv]) to = -danger.x + (-danger.x > 0 ? -140 : 140); else if (g.rnd() < .25) to = -g.x[other(i)] + (g.rnd() - .5) * 160;
        g.aim(i, to);
        if (Math.abs(g.x[i] + g.x[other(i)]) < 90 && g.rnd() < [.4, .35, .3][lv]) g.throw(i, (g.rnd() - .5) * .3);
      },
    });
  }

  // ---- 飛鏢彈反：大飛鏢來回飛，飛到金線上時點一下打回去。先拿 5 分贏 ----
  const GATE = 290;
  function rally(players, opt) {
    const g = base(players, opt), WIN = [.13, .2, .3], BEST = [.05, .08, .13], MIN = [.6, .85, 1.1], GOAL = 5;
    const fly = (to, time, trick) => { g.to = to; g.t0 = g.t; g.trip = Math.max(MIN[g.help(to)], time); g.arrive = g.t0 + g.trip; g.trick = trick; g.x0 = g.x1 ?? 0; g.x1 = (g.rnd() - .5) * g.hw * 1.1; g.phase = 'fly'; };
    const rest = to => { g.phase = 'rest'; g.at = g.t + 1.1; g.next = to; g.hits = 0; g.pace = 1.45; };
    rest(g.rnd() < .5 ? 0 : 1);
    return Object.assign(g, {
      id: 'rally', lock: [0, 0], best: 0, GATE,
      // 位置用玩家 0 的座標。x0、x1 也是。
      pos() {
        if (g.phase !== 'fly') return null;
        let k = (g.t - g.t0) / g.trip; if (g.trick && k < 1) k -= .13 * Math.sin(2 * Math.PI * k);
        const y = -GATE + 2 * GATE * k, s = g.to ? -1 : 1;
        return [g.x0 + (g.x1 - g.x0) * Math.min(k, 1.3), y * s];
      },
      step() {
        if (g.phase === 'rest') { if (g.t >= g.at) { fly(g.next, g.pace, false); g.emit('serve', { i: other(g.next) }); } return; }
        if (g.t > g.arrive + WIN[g.help(g.to)]) { const j = g.to, i = other(j); g.point(i); g.emit('miss', { i, j, hits: g.hits }); if (g.score[i] >= GOAL) g.over = true; else rest(j); }
      },
      onDown(i, s) {
        if (g.phase !== 'fly' || g.to !== i || g.t < g.lock[i]) return;
        const d = g.arrive - g.t, e = g.help(i);
        if (d > .75) return;
        if (Math.abs(d) > WIN[e]) { g.lock[i] = g.t + .35; g.emit('whiff', { i }); return; }
        const perfect = Math.abs(d) <= BEST[e]; g.hits++; g.best = Math.max(g.best, g.hits); g.pace *= perfect ? .86 : .92;
        g.emit('return', { i, perfect, x: i ? -g.x1 : g.x1, y: GATE });
        fly(other(i), g.pace * (perfect ? .85 : 1), perfect);
      },
      bot(i, dt, m, lv) {
        if (g.phase !== 'fly' || g.to !== i) { m.for = null; return; }
        if (m.for !== g.t0) { m.for = g.t0; const sd = [.062, .115, .19][lv] * (1 + g.hits * .03); m.at = g.arrive + (g.rnd() + g.rnd() + g.rnd() - 1.5) * 2 * sd; }
        if (m.at && g.t >= m.at) { m.at = 0; g.down(i, 0, 300, 'bot'); g.up(i, 'bot'); }
      },
    });
  }

  // ---- 忍術結印：照順序按印，結完就把氣波推過去。領先 6 次直接贏 ----
  const SEALS = ['fire', 'water', 'leaf', 'bolt'], LEAD = 6;
  function seal(players, opt) {
    const g = base(players, opt), COUNT = [4, 3, 2];
    const long = i => { const s = g.score[i], e = g.help(i); return e === 0 ? Math.min(6, 4 + Math.floor(s / 3)) : e === 1 ? Math.min(4, 2 + Math.floor(s / 4)) : Math.min(3, 1 + Math.floor((s + 1) / 4)); };
    const make = i => { const q = []; while (q.length < long(i)) { const k = Math.floor(g.rnd() * COUNT[g.help(i)]); if (q.length < 2 || q.at(-1) !== k || q.at(-2) !== k) q.push(k); } return q; };
    Object.assign(g, {
      id: 'seal', LEAD, done: [0, 0], lock: [0, 0], ready: [0, 0], wave: 0,
      buttons(i) { const n = COUNT[g.help(i)], gap = Math.min(n > 3 ? 160 : 180, g.hw * 2 / n); return SEALS.slice(0, n).map((k, b) => ({ k, x: (b - (n - 1) / 2) * gap, y: 405, r: gap / 2 })); },
      step(dt) { const d = (g.score[0] - g.score[1]) / LEAD; g.wave += (d - g.wave) * Math.min(1, dt * 7); if (Math.abs(g.score[0] - g.score[1]) >= LEAD) g.over = true; },
      onDown(i, s) {
        if (s.y < 300 || g.t < g.lock[i] || g.t < g.ready[i]) return;
        const bs = g.buttons(i), b = bs.reduce((a, c, k) => Math.abs(c.x - s.x) < Math.abs(bs[a].x - s.x) ? k : a, 0);
        if (Math.abs(bs[b].x - s.x) > bs[b].r + 30) return;
        if (g.seq[i][g.done[i]] !== b) { if (g.help(i) < 2) { g.done[i] = 0; g.lock[i] = g.t + .4; } g.emit('fumble', { i, b }); return; }
        g.done[i]++; g.emit('seal', { i, b, n: g.done[i] });
        if (g.done[i] === g.seq[i].length) { g.point(i); g.emit('jutsu', { i, k: SEALS[b] }); g.seq[i] = make(i); g.done[i] = 0; g.ready[i] = g.t + .3; }
      },
      bot(i, dt, m, lv) {
        m.wait = (m.wait ?? 1) - dt; if (m.wait > 0) return;
        const ok = g.rnd() > [.03, .07, .1][lv], bs = g.buttons(i), b = ok ? g.seq[i][g.done[i]] : Math.floor(g.rnd() * bs.length), first = g.done[i] === 0;
        g.down(i, bs[b].x, 405, 'bot'); g.up(i, 'bot'); m.wait = ([.36, .62, 1.0][lv] + (first ? .3 : 0)) * (.8 + g.rnd() * .4);
      },
    });
    g.seq = [make(0), make(1)];
    return g;
  }

  // ---- 影分身：盯住頭上有星星的真身，換完位置再點他。四回合 ----
  function clone(players, opt) {
    const g = base(players, opt), COUNT = [5, 4, 3], EACH = [.4, .62, .95], ROUNDS = 4, ROW = 260;
    const slots = i => { const n = COUNT[g.help(i)], gap = Math.min(150, (g.hw * 2 - 10) / n); return Array.from({ length: n }, (_, k) => [(k - (n - 1) / 2) * gap, ROW + (k % 2 ? 45 : -25)]); };
    const start = () => {
      g.phase = 'show'; g.at = g.t + 1.1; g.shuffle = 2.2 + g.round * .2; g.ans = [null, null]; g.first = null;
      g.sides = [0, 1].map(i => {
        const n = COUNT[g.help(i)], count = Math.round(g.shuffle / (EACH[g.help(i)] * (1 - g.round * .07))), swaps = []; let prev = '';
        while (swaps.length < count) { const a = Math.floor(g.rnd() * n), b = (a + 1 + Math.floor(g.rnd() * (n - 1))) % n, key = [a, b].sort().join(); if (key !== prev) { swaps.push([a, b]); prev = key; } }
        return { real: Math.floor(g.rnd() * n), who: Array.from({ length: n }, (_, k) => k), swaps, done: 0 }; // who[格子] = 哪個分身
      });
      g.emit('poof');
    };
    Object.assign(g, {
      id: 'clone', round: 0, rounds: ROUNDS, slots,
      // 每個分身現在的位置 [x, y]
      places(i) {
        const s = g.sides[i], sl = slots(i), out = []; s.who.forEach((c, k) => { out[c] = sl[k]; });
        if (g.phase === 'shuffle' && s.done < s.swaps.length) {
          const each = g.shuffle / s.swaps.length, k0 = clamp((g.t - g.from) / each - s.done, 0, 1), k = k0 * k0 * (3 - 2 * k0), [a, b] = s.swaps[s.done], lift = Math.sin(k * Math.PI) * 55;
          const mix = (p, q, up) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k + up];
          out[s.who[a]] = mix(sl[a], sl[b], -lift); out[s.who[b]] = mix(sl[b], sl[a], lift);
        }
        return out;
      },
      step() {
        if (g.phase === 'show' && g.t >= g.at) { g.phase = 'shuffle'; g.from = g.t; g.at = g.t + g.shuffle; g.emit('shuffle'); }
        else if (g.phase === 'shuffle') {
          for (const s of g.sides) { const each = g.shuffle / s.swaps.length; while (s.done < s.swaps.length && g.t - g.from >= each * (s.done + 1) - 1e-9) { const [a, b] = s.swaps[s.done++]; [s.who[a], s.who[b]] = [s.who[b], s.who[a]]; } }
          if (g.t >= g.at) { for (const s of g.sides) while (s.done < s.swaps.length) { const [a, b] = s.swaps[s.done++]; [s.who[a], s.who[b]] = [s.who[b], s.who[a]]; } g.phase = 'ask'; g.at = g.t + 2.7; g.emit('ask'); }
        } else if (g.phase === 'ask' && (g.t >= g.at || g.ans[0] && g.ans[1])) { g.phase = 'reveal'; g.at = g.t + 1.2; g.emit('reveal'); }
        else if (g.phase === 'reveal' && g.t >= g.at) { if (++g.round >= ROUNDS) { g.round = ROUNDS - 1; g.over = true; } else start(); }
      },
      onDown(i, s) {
        if (g.phase !== 'ask' || g.ans[i]) return;
        const p = g.places(i), d = p.map(([x, y]) => Math.hypot(x - s.x, (y - s.y) * .7)), c = d.indexOf(Math.min(...d));
        if (d[c] > 95) return;
        const ok = c === g.sides[i].real, bonus = ok && g.first === null; if (bonus) g.first = i;
        g.ans[i] = { c, ok, bonus }; if (ok) g.point(i, bonus || g.help(i) ? 2 : 1); // 孩子答對一律 2 分
        g.emit(ok ? 'found' : 'fooled', { i, x: p[c][0], y: p[c][1], bonus });
      },
      bot(i, dt, m, lv) {
        if (g.phase !== 'ask') { m.at = 0; return; }
        if (!m.at) m.at = g.t + [.45, .8, 1.1][lv] + g.rnd() * [.5, .6, .8][lv];
        if (g.t < m.at || g.ans[i]) return;
        const p = g.places(i), c = g.rnd() < [.72, .75, .8][lv] ? g.sides[i].real : Math.floor(g.rnd() * p.length);
        g.down(i, ...p[c], 'bot'); g.up(i, 'bot');
      },
    });
    start();
    return g;
  }

  const GAMES = [
    { id: 'draw', name: '居合拔刀', how: '箭頭出現，馬上往那個方向揮刀！', goal: '先切中 3 刀贏', gesture: 'swipe', make: draw, title: '閃電快刀手' },
    { id: 'slice', name: '一刀兩斷', how: '用手指切開飛出來的東西，別碰炸彈！', goal: '30 秒內分數多的贏', gesture: 'swipe', make: slice, title: '神切大師' },
    { id: 'star', name: '飛鏢對射', how: '左右拖著躲，往上滑射飛鏢！', goal: '30 秒內射中多的贏', gesture: 'flick', make: star, title: '飛鏢神射手' },
    { id: 'rally', name: '飛鏢彈反', how: '飛鏢碰到金線時，點一下打回去！', goal: '先拿 5 分贏', gesture: 'tap', make: rally, title: '鐵壁守門人' },
    { id: 'seal', name: '忍術結印', how: '照順序按下圖案，放出忍術！', goal: '把氣波推向對方就贏', gesture: 'tap', make: seal, title: '結印博士' },
    { id: 'clone', name: '影分身', how: '盯住有星星的真身，停下來再點他！', goal: '找得準又快，分數高', gesture: 'tap', make: clone, title: '火眼金睛' },
  ];
  // 整場結果：wins 是每關贏家（0、1 或 null 平手）。平手的那關兩人都算。
  const tally = wins => [0, 1].map(i => wins.filter(w => w === i || w === null).length);
  return { GAMES, SEALS, TIME, tally, direction, segment };
})();
if (typeof module !== 'undefined') module.exports = Ninja;
