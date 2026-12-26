// 七個小遊戲的規則。不碰畫面，所以可以在 Node 裡測試和模擬。
// 場地固定 1200 x 900。每個人只有一顆按鈕：press(i) 按下、release(i) 放開。
// 玩家 { help, bot }，help：0 大人、1 小朋友（5 歲上下）、2 小寶貝（3 歲上下），越大幫忙越多。
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const angle = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI; // 收到 -π 到 π
  const spread = (i, n, a, b) => n === 1 ? (a + b) / 2 : a + (b - a) * i / (n - 1);

  // 共同外殼：計時、按鈕狀態、事件（給畫面和音效用）
  function base(players, seconds) {
    const g = { players, n: players.length, t: 0, left: seconds, over: false, held: players.map(() => false), events: [] };
    g.emit = (type, i, data) => g.events.push({ type, i, ...data });
    g.tick = dt => { g.t += dt; g.left = Math.max(0, g.left - dt); if (g.left === 0) g.over = true; };
    g.press = i => { if (!g.over && !g.held[i]) { g.held[i] = true; g.down?.(i); } };
    g.release = i => { if (g.held[i]) { g.held[i] = false; g.up?.(i); } };
    return g;
  }

  // 1. 龍舟：一直點就會前進。落後的人划一下比較有力
  function boat(players, rnd = Math.random) {
    const g = base(players, 40);
    const K = [.0105, .0155, .0235];
    g.p = players.map(p => ({ x: 0, v: 0, last: -1, done: 0, stroke: 0 }));
    let place = 0;
    g.down = i => {
      const b = g.p[i];
      if (b.done || g.t - b.last < .09) return;
      const lead = Math.max(...g.p.map(q => q.x));
      b.last = g.t; b.stroke++;
      b.v += K[players[i].help] * (1 + clamp((lead - b.x) * 1.6, 0, .45));
      g.emit('row', i);
    };
    g.update = dt => {
      g.tick(dt);
      g.p.forEach((b, i) => {
        b.v *= Math.exp(-1.25 * dt); b.x += b.v * dt;
        if (!b.done && b.x >= 1) { b.done = ++place; b.time = g.t; g.emit('finish', i, { place }); if (place === 1) g.left = Math.min(g.left, 7); }
      });
      if (place === g.n) g.over = true;
    };
    g.scores = () => g.p.map(b => b.done ? 100 - b.done : Math.min(1, b.x) * 50);
    g.label = i => g.p[i].done ? `第 ${g.p[i].done} 名` : `${Math.floor(clamp(g.p[i].x, 0, .99) * 100)}%`;
    g.bot = (i, dt, m) => { m.w = (m.w ?? rnd()) - dt; if (m.w <= 0) { g.press(i); g.release(i); m.w = .14 + rnd() * .09; } };
    return g;
  }

  // 2. 圓桌碰碰：人會自己轉，按住就往箭頭的方向衝。把別人擠下去得一分
  function bump(players, rnd = Math.random) {
    const g = base(players, 35);
    g.R = 330;
    const home = i => { const a = i / g.n * TAU + Math.PI / 4; return { x: 600 + 170 * Math.cos(a), y: 450 + 170 * Math.sin(a), a: a + Math.PI }; };
    g.p = players.map((p, i) => ({ ...home(i), vx: 0, vy: 0, out: 0, safe: 1, score: 0, by: -1, byT: -9, r: 46, spin: i % 2 ? 1 : -1 }));
    const mass = [1, 1.6, 2.6];
    g.up = i => { g.p[i].spin *= -1; };
    g.update = dt => {
      g.tick(dt);
      g.p.forEach((b, i) => {
        const help = players[i].help;
        if (b.out > 0) { b.out -= dt; if (b.out <= 0) Object.assign(b, home(i), { vx: 0, vy: 0, out: 0, safe: 1.2, by: -1 }); return; }
        b.safe = Math.max(0, b.safe - dt);
        if (g.held[i]) { b.vx += Math.cos(b.a) * 900 * dt; b.vy += Math.sin(b.a) * 900 * dt; }
        else b.a = angle(b.a + b.spin * [2.9, 2.5, 2.1][help] * dt);
        const f = Math.exp(-(g.t - b.byT < .7 ? 1.1 : g.held[i] ? 1.9 : 2.6) * dt); // 剛被撞的人會滑一段 b.vx *= f; b.vy *= f;
        // 小朋友靠近桌邊時會自動踩煞車，不會自己衝出去
        const dx = b.x - 600, dy = b.y - 450, d = Math.hypot(dx, dy) || 1, outV = (b.vx * dx + b.vy * dy) / d;
        if (help && d > g.R - 90 && outV > 0 && g.t - b.byT > .6) { const k = 1 - Math.exp(-(help === 2 ? 26 : 11) * dt); b.vx -= dx / d * outV * k; b.vy -= dy / d * outV * k; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        const e = Math.hypot(b.x - 600, b.y - 450);
        if (help && e > g.R - 15 && g.t - b.byT > .6) { b.x = 600 + (b.x - 600) / e * (g.R - 15); b.y = 450 + (b.y - 450) / e * (g.R - 15); }
      });
      for (let i = 0; i < g.n; i++) for (let j = i + 1; j < g.n; j++) {
        const a = g.p[i], b = g.p[j];
        if (a.out || b.out) continue;
        let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1, over = a.r + b.r - d;
        if (over <= 0) continue;
        dx /= d; dy /= d;
        const ma = mass[players[i].help], mb = mass[players[j].help], sum = ma + mb;
        a.x -= dx * over * mb / sum; a.y -= dy * over * mb / sum; b.x += dx * over * ma / sum; b.y += dy * over * ma / sum;
        const rel = (a.vx - b.vx) * dx + (a.vy - b.vy) * dy;
        if (rel <= 0) continue;
        const kick = (rel * 1.75 + 90) / sum;
        // 剛回到桌上的人有保護，不會馬上又被撞飛
        if (!a.safe) { a.vx -= dx * kick * mb; a.vy -= dy * kick * mb; }
        if (!b.safe) { b.vx += dx * kick * ma; b.vy += dy * kick * ma; }
        const fresh = Math.max(a.byT, b.byT);
        a.by = j; b.by = i; a.byT = b.byT = g.t;
        if (rel > 60 && g.t - fresh > .25) g.emit('bump', i, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
      g.p.forEach((b, i) => {
        if (b.out || Math.hypot(b.x - 600, b.y - 450) <= g.R + 8) return;
        b.out = 1.5;
        if (b.by >= 0 && g.t - b.byT < 2.2) { g.p[b.by].score++; g.emit('score', b.by, { x: b.x, y: b.y }); }
        else b.score = Math.max(0, b.score - 1);
        g.emit('fall', i, { x: b.x, y: b.y });
      });
    };
    g.scores = () => g.p.map(b => b.score);
    g.label = i => `${g.p[i].score} 分`;
    g.bot = (i, dt, m) => {
      const b = g.p[i]; m.w = (m.w || 0) - dt;
      if (b.out) return g.release(i);
      const edge = Math.hypot(b.x + b.vx * .35 - 600, b.y + b.vy * .35 - 450);
      if (g.held[i]) { if (m.w <= 0 || edge > g.R - 35) { g.release(i); m.w = .25 + rnd() * .5; } return; }
      if (m.w > 0) return;
      const hit = g.p.some((q, j) => { if (j === i || q.out) return false; const d = Math.hypot(q.x - b.x, q.y - b.y); return d < 430 && Math.abs(angle(Math.atan2(q.y - b.y, q.x - b.x) - b.a)) < .2; });
      const back = edge > 210 && Math.abs(angle(Math.atan2(450 - b.y, 600 - b.x) - b.a)) < .3;
      if (hit || back) { g.press(i); m.w = .45 + rnd() * .4; }
    };
    return g;
  }

  // 3. 接水果：人會一直走，點一下就回頭
  const FRUIT = ['melon', 'mango', 'guava'];
  function fruit(players, rnd = Math.random) {
    const g = base(players, 35);
    g.items = []; g.next = .3;
    g.p = players.map((p, i) => ({ x: spread(i, g.n, 300, 900), dir: i % 2 ? -1 : 1, dizzy: 0, score: 0 }));
    g.reach = i => [58, 80, 124][players[i].help];
    g.down = i => { const b = g.p[i]; if (!b.dizzy) { b.dir *= -1; g.emit('turn', i); } };
    g.update = dt => {
      g.tick(dt);
      g.p.forEach((b, i) => {
        b.dizzy = Math.max(0, b.dizzy - dt);
        if (b.dizzy) return;
        b.x += b.dir * [270, 250, 220][players[i].help] * dt;
        if (b.x < 215 || b.x > 985) { b.dir = b.x < 600 ? 1 : -1; b.x = clamp(b.x, 215, 985); }
      });
      if ((g.next -= dt) <= 0) {
        const r = rnd(), kind = r < .16 ? 'chili' : r < .28 ? 'pine' : FRUIT[Math.floor(rnd() * 3)];
        g.items.push({ kind, x: 230 + rnd() * 740, y: 90, vy: 90, spin: rnd() * 2 - 1 });
        g.next = (.62 - .22 * (g.t / 35)) * (4 / (g.n + 2));
      }
      for (const it of g.items) {
        const was = it.y; it.vy += 330 * dt; it.y += it.vy * dt;
        if (was < 560 && it.y >= 560) {
          const near = g.p.map((b, i) => ({ i, d: Math.abs(b.x - it.x) / g.reach(i) })).filter(o => o.d < 1 && !g.p[o.i].dizzy).sort((a, b) => a.d - b.d)[0];
          if (near) {
            const b = g.p[near.i]; it.gone = true;
            if (it.kind === 'chili') { if (players[near.i].help < 2) { b.score = Math.max(0, b.score - 1); b.dizzy = players[near.i].help ? .7 : 1.1; } g.emit('ouch', near.i, { x: it.x, y: 560 }); }
            else { const v = it.kind === 'pine' ? 3 : 1; b.score += v; g.emit('score', near.i, { x: it.x, y: 540, v }); }
          }
        }
        if (it.y > 720) { it.gone = true; g.emit('splat', -1, { x: it.x, y: 712 }); }
      }
      g.items = g.items.filter(it => !it.gone);
    };
    g.scores = () => g.p.map(b => b.score);
    g.label = i => `${g.p[i].score} 分`;
    g.bot = (i, dt, m) => {
      m.w = (m.w || 0) - dt; if (m.w > 0) return; m.w = .13 + rnd() * .22;
      const b = g.p[i], goal = g.items.filter(it => it.kind !== 'chili' && it.y < 540).map(it => ({ it, c: Math.abs(it.x - b.x) - it.y * .35 - (it.kind === 'pine' ? 150 : 0) })).sort((a, c) => a.c - c.c)[0];
      if (goal && Math.abs(goal.it.x - b.x) > 45 && Math.sign(goal.it.x - b.x) !== b.dir) { g.press(i); g.release(i); }
    };
    return g;
  }

  // 4. 跳大繩：繩子到腳邊時點一下。越甩越快
  function rope(players, rnd = Math.random) {
    const g = base(players, 35);
    g.phase = -.55; // 每過一個整數，繩子就掃過地面一次
    g.speed = .5; g.passes = 0;
    const AIR = [.5, .62, .7], REST = [.3, .16, .24], LATE = [.09, .18, .2];
    g.p = players.map((p, i) => ({ x: spread(i, g.n, g.n === 2 ? 440 : 330, g.n === 2 ? 760 : 870), air: 0, rest: 0, late: 0, trip: 0, score: 0 }));
    g.height = i => { const b = g.p[i], T = AIR[players[i].help]; if (!b.air) return 0; const u = 1 - b.air / T; return 4 * u * (1 - u) * 130; };
    const good = i => { g.p[i].score++; g.emit('score', i, { x: g.p[i].x, y: 480, v: 1 }); };
    g.down = i => {
      const b = g.p[i];
      if (b.air || b.rest || b.trip) return;
      b.air = AIR[players[i].help]; g.emit('jump', i);
      if (b.late) { b.late = 0; good(i); }
    };
    g.update = dt => {
      g.tick(dt);
      g.speed = .5 + .55 * Math.min(1, g.t / 30);
      const was = Math.floor(g.phase); g.phase += g.speed * dt;
      g.p.forEach((b, i) => {
        if (b.air) { b.air = Math.max(0, b.air - dt); if (!b.air) b.rest = REST[players[i].help]; }
        else b.rest = Math.max(0, b.rest - dt);
        b.trip = Math.max(0, b.trip - dt);
        if (b.late) { b.late = Math.max(0, b.late - dt); if (!b.late) { b.trip = [.9, .6, .4][players[i].help]; g.emit('trip', i, { x: b.x, y: 640 }); } }
      });
      if (Math.floor(g.phase) > was) {
        g.passes++; g.emit('whoosh', -1);
        g.p.forEach((b, i) => { if (b.trip) return; if (b.air) good(i); else b.late = LATE[players[i].help]; });
      }
    };
    g.scores = () => g.p.map(b => b.score);
    g.label = i => `${g.p[i].score} 下`;
    g.bot = (i, dt, m) => {
      const eta = (Math.floor(g.phase) + 1 - g.phase) / g.speed, turn = Math.floor(g.phase);
      if (m.turn !== turn) { m.turn = turn; m.at = .2 + (rnd() - .5) * (rnd() < .2 ? .8 : .22); }
      if (m.did !== turn && eta <= m.at) { m.did = turn; g.press(i); g.release(i); }
    };
    return g;
  }

  // 5. 一二三木頭人：按住往前走，大象回頭時要放開
  function statue(players, rnd = Math.random) {
    const g = base(players, 50);
    g.state = 'count'; g.step = 0; g.wait = .9; g.beat = .7;
    g.p = players.map(() => ({ x: 0, walk: 0, caught: 0, done: 0 }));
    let place = 0;
    const GRACE = [.28, .6, 1], BACK = [.3, .16, .03], SPEED = [.088, .096, .125];
    g.update = dt => {
      g.tick(dt);
      if ((g.wait -= dt) <= 0) {
        if (g.state === 'count') {
          g.step++;
          if (g.step < 4) { if (g.step === 1) g.beat = .38 + rnd() * .5; g.wait = g.step === 3 ? .45 + rnd() * 1.1 : g.beat; g.emit('count', -1, { step: g.step }); }
          else { g.state = 'look'; g.step = 4; g.wait = 1.5 + rnd() * .8; g.look = 0; g.emit('look', -1); }
        } else { g.state = 'count'; g.step = 0; g.wait = .55; g.emit('turnback', -1); }
      }
      if (g.state === 'look') g.look += dt;
      g.p.forEach((b, i) => {
        const h = players[i].help;
        b.caught = Math.max(0, b.caught - dt);
        if (b.done) return;
        const go = g.held[i] && !b.caught && !b.lock;
        if (!g.held[i] || (h === 2 && g.state === 'count')) b.lock = false; // 小寶貝常常一直按著，等大象轉回去就能繼續走
        b.walking = go;
        if (!go) return;
        if (g.state === 'look') {
          if (g.look > GRACE[h]) { b.x = Math.max(0, b.x - BACK[h]); b.caught = 1; b.lock = true; b.walking = false; g.emit('caught', i); return; }
          if (h) return; // 還在緩衝時間：小朋友先停住，不會多走
        }
        b.x += SPEED[h] * dt; b.walk += dt;
        if (b.x >= 1) { b.x = 1; b.done = ++place; b.walking = false; g.emit('finish', i, { place }); if (place === 1) g.left = Math.min(g.left, 12); }
      });
      if (place === g.n) g.over = true;
    };
    g.scores = () => g.p.map(b => b.done ? 100 - b.done : b.x * 50);
    g.label = i => g.p[i].done ? `第 ${g.p[i].done} 名` : `${Math.floor(g.p[i].x * 100)}%`;
    g.bot = (i, dt, m) => {
      if (g.state === 'count' && g.step < 3) { m.stop = null; if (g.t > .5) g.press(i); }
      else if (g.state === 'count') { m.stop ??= rnd() < .5 ? .3 + rnd() * .5 : 9; if ((m.stop -= dt) <= 0) g.release(i); }
      else { m.react ??= 0; if (g.look > .12 + (m.r ??= rnd() * .2)) { g.release(i); m.r = null; } }
    };
    return g;
  }

  // 6. 枕頭大戰：人會自己轉，點一下丟枕頭。丟到別人得一分
  function pillow(players, rnd = Math.random) {
    const g = base(players, 35);
    g.box = [180, 190, 1020, 740];
    const spots = [[330, 300], [870, 640], [870, 300], [330, 640]];
    g.fly = [];
    g.p = players.map((p, i) => ({ x: spots[i][0], y: spots[i][1], vx: 0, vy: 0, a: Math.atan2(450 - spots[i][1], 600 - spots[i][0]) + 1, spin: i % 2 ? 1 : -1, cool: 0, dizzy: 0, safe: 0, score: 0 }));
    g.down = i => {
      const b = g.p[i], h = players[i].help;
      if (b.cool || b.dizzy) return;
      // 小朋友會自動瞄準方向差不多的人
      let best = [0, .3, .42][h], aim = b.a;
      g.p.forEach((q, j) => { if (j === i) return; const a = Math.atan2(q.y - b.y, q.x - b.x), d = Math.abs(angle(a - b.a)); if (d < best) { best = d; aim = a; } });
      b.a = aim; b.cool = [.55, .6, .95][h]; b.spin *= -1;
      g.fly.push({ i, x: b.x + Math.cos(aim) * 50, y: b.y + Math.sin(aim) * 50, vx: Math.cos(aim) * 640, vy: Math.sin(aim) * 640, r: [26, 32, 34][h], t: 0 });
      b.vx -= Math.cos(aim) * 170; b.vy -= Math.sin(aim) * 170;
      g.emit('throw', i);
    };
    g.update = dt => {
      g.tick(dt);
      const [x0, y0, x1, y1] = g.box;
      g.p.forEach((b, i) => {
        b.cool = Math.max(0, b.cool - dt); b.dizzy = Math.max(0, b.dizzy - dt); b.safe = Math.max(0, b.safe - dt);
        if (!b.dizzy) b.a = angle(b.a + b.spin * [2.5, 2.1, 1.7][players[i].help] * dt);
        const f = Math.exp(-2.4 * dt); b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < x0 || b.x > x1) { b.x = clamp(b.x, x0, x1); b.vx *= -.8; }
        if (b.y < y0 || b.y > y1) { b.y = clamp(b.y, y0, y1); b.vy *= -.8; }
      });
      for (let i = 0; i < g.n; i++) for (let j = i + 1; j < g.n; j++) {
        const a = g.p[i], b = g.p[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, o = 92 - d;
        if (o > 0) { a.x -= dx / d * o / 2; a.y -= dy / d * o / 2; b.x += dx / d * o / 2; b.y += dy / d * o / 2; }
      }
      for (const s of g.fly) {
        s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.x < 130 || s.x > 1070 || s.y < 110 || s.y > 790) { s.gone = true; g.emit('puff', -1, { x: s.x, y: s.y }); continue; }
        const j = g.p.findIndex((q, k) => k !== s.i && !q.safe && Math.hypot(q.x - s.x, q.y - s.y) < 42 + s.r);
        if (j < 0) continue;
        const q = g.p[j]; s.gone = true;
        q.vx += s.vx * .55; q.vy += s.vy * .55; q.dizzy = [.8, .5, .3][players[j].help]; q.safe = [1.3, 1.5, 1.8][players[j].help];
        g.p[s.i].score++; g.emit('hit', j, { x: q.x, y: q.y }); g.emit('score', s.i, { x: q.x, y: q.y - 60, v: 1 });
      }
      g.fly = g.fly.filter(s => !s.gone);
    };
    g.scores = () => g.p.map(b => b.score);
    g.label = i => `${g.p[i].score} 分`;
    g.bot = (i, dt, m) => {
      m.w = (m.w ?? rnd()) - dt; const b = g.p[i];
      if (m.w > 0) return;
      if (g.p.some((q, j) => j !== i && Math.abs(angle(Math.atan2(q.y - b.y, q.x - b.x) - b.a)) < .09)) { if (rnd() < .6) { g.press(i); g.release(i); } m.w = .3 + rnd() * .5; }
    };
    return g;
  }

  // 7. 塗地板：會一直往前走，按住就轉彎。塗最多格的贏
  function paint(players, rnd = Math.random) {
    const g = base(players, 35);
    const CELL = 20, X = 170, Y = 150, W = 43, H = 30;
    Object.assign(g, { CELL, X, Y, W, H, grid: new Int8Array(W * H).fill(-1), count: players.map(() => 0), buckets: [], next: 6 });
    const spots = [[260, 240, .6], [940, 660, 3.7], [940, 240, 2.5], [260, 660, -.6]];
    g.p = players.map((p, i) => ({ x: spots[i][0], y: spots[i][1], a: spots[i][2], big: 0 }));
    g.radius = i => [38, 43, 45][players[i].help] * (g.p[i].big ? 1.7 : 1);
    const dab = i => {
      const b = g.p[i], r = g.radius(i);
      for (let cy = Math.max(0, Math.floor((b.y - r - Y) / CELL)); cy < H && Y + cy * CELL < b.y + r; cy++)
        for (let cx = Math.max(0, Math.floor((b.x - r - X) / CELL)); cx < W && X + cx * CELL < b.x + r; cx++) {
          if (Math.hypot(X + (cx + .5) * CELL - b.x, Y + (cy + .5) * CELL - b.y) > r) continue;
          const k = cy * W + cx, old = g.grid[k];
          if (old === i) continue;
          if (old >= 0) g.count[old]--;
          g.grid[k] = i; g.count[i]++;
        }
    };
    g.update = dt => {
      g.tick(dt);
      const [x0, y0, x1, y1] = [X + 24, Y + 24, X + W * CELL - 24, Y + H * CELL - 24];
      g.p.forEach((b, i) => {
        b.big = Math.max(0, b.big - dt);
        if (g.held[i]) b.a = angle(b.a + 3.5 * dt);
        b.x += Math.cos(b.a) * 235 * dt; b.y += Math.sin(b.a) * 235 * dt;
        const jig = (rnd() - .5) * .5; // 撞牆反彈時稍微歪一點，才不會一直走同一條線
        if (b.x < x0 || b.x > x1) { b.x = clamp(b.x, x0, x1); b.a = angle(Math.PI - b.a + jig); }
        if (b.y < y0 || b.y > y1) { b.y = clamp(b.y, y0, y1); b.a = angle(-b.a + jig); }
        dab(i);
        for (const k of g.buckets) if (!k.gone && Math.hypot(k.x - b.x, k.y - b.y) < 62) { k.gone = true; b.big = 4; g.emit('power', i, { x: k.x, y: k.y }); }
      });
      g.buckets = g.buckets.filter(k => !k.gone);
      if ((g.next -= dt) <= 0) { g.next = 6; if (g.buckets.length < 2) g.buckets.push({ x: 260 + rnd() * 680, y: 240 + rnd() * 420 }); }
    };
    g.scores = () => [...g.count];
    g.label = i => `${Math.round(g.count[i] / (W * H) * 100)}%`;
    g.bot = (i, dt, m) => {
      m.w = (m.w || 0) - dt;
      if (m.w > 0) return;
      if (g.held[i]) { g.release(i); m.w = .25 + rnd() * .5; return; }
      const b = g.p[i], ahead = d => { const cx = Math.floor((b.x + Math.cos(b.a) * d - X) / CELL), cy = Math.floor((b.y + Math.sin(b.a) * d - Y) / CELL); return cx < 0 || cy < 0 || cx >= W || cy >= H || g.grid[cy * W + cx] === i; };
      if (ahead(110) && ahead(170)) g.press(i);
      m.w = .12 + rnd() * .3;
    };
    return g;
  }

  const GAMES = [
    { id: 'boat', name: '龍舟衝衝衝', how: '一直點，划快一點！', gesture: 'mash', make: boat, title: '划船飛毛腿' },
    { id: 'bump', name: '圓桌碰碰', how: '按住往前衝，把別人擠下桌！', gesture: 'hold', make: bump, title: '桌上大力士' },
    { id: 'fruit', name: '果園接接樂', how: '點一下就回頭，接住水果！', gesture: 'tap', make: fruit, title: '水果收藏家' },
    { id: 'rope', name: '操場跳大繩', how: '繩子來了，點一下跳起來！', gesture: 'tap', make: rope, title: '跳繩彈簧腿' },
    { id: 'statue', name: '一二三木頭人', how: '按住往前走，大象回頭快放開！', gesture: 'hold', make: statue, title: '最穩木頭人' },
    { id: 'pillow', name: '枕頭大戰', how: '轉到對的方向，點一下丟枕頭！', gesture: 'tap', make: pillow, title: '枕頭神射手' },
    { id: 'paint', name: '一起塗地板', how: '會自己走，按住就轉彎！', gesture: 'hold', make: paint, title: '塗鴉大畫家' },
  ];

  // 分數換成名次（同分同名次）和星星：3、2、1、1，最後一名也有一顆
  const ranks = scores => scores.map(s => 1 + scores.filter(o => o > s).length);
  const stars = rank => rank === 1 ? 3 : rank === 2 ? 2 : 1;

  // 每個人都有一個不重複的稱號：先給名次最好的那一項
  function awards(rounds, n) {
    const got = Array(n).fill(null), used = new Set();
    const all = rounds.flatMap((r, k) => r.ranks.map((rank, i) => ({ i, id: r.id, rank, k }))).sort((a, b) => a.rank - b.rank || a.k - b.k);
    for (const a of all) if (!got[a.i] && !used.has(a.id)) { got[a.i] = GAMES.find(g => g.id === a.id).title; used.add(a.id); }
    const spare = ['最會加油', '笑得最開心', '最有禮貌', '活力滿分'];
    return got.map(t => t || spare.shift());
  }

  // 點在螢幕哪裡，就算離那裡最近的玩家。corners 是每位玩家的角落 [x, y]
  const nearest = (x, y, corners) => corners.reduce((best, c, i) => { const d = Math.hypot(x - c[0], y - c[1]); return d < best.d ? { d, i } : best; }, { d: Infinity, i: -1 }).i;

  const api = { GAMES, ranks, stars, awards, nearest, angle };
  if (typeof module !== 'undefined') module.exports = api; else root.Party = api;
})(typeof self !== 'undefined' ? self : this);
