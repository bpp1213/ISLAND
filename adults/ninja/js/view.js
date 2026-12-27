// 畫面：畫布高度固定當成 1000 單位，兩位玩家各 500，玩家 1 的半邊轉 180 度。
const View = (() => {
  const NINJAS = ['cat', 'fox', 'rabbit', 'frog'], NAME = { cat: '貓忍', fox: '狐忍', rabbit: '兔忍', frog: '蛙忍' };
  const COLOR = { cat: '#1f6a74', fox: '#ae3a38', rabbit: '#5b4a6b', frog: '#3f7f62' }, BG = ['bamboo', 'maple'];
  const cv = document.getElementById('stage'), c = cv.getContext('2d'), img = {};
  const names = ['bg-bamboo', 'bg-maple', 'bg-home', 'side-bamboo', 'side-maple', 'seam', 'arrow', 'smoke', 'stamp', 'screen', 'ring', 'melon', 'daruma', 'lantern', 'bamboo', 'peach', 'gold', 'bomb', 'fire', 'water', 'leaf', 'bolt', ...NINJAS.flatMap(n => ['ok', 'win', 'sad', 'act'].map(m => `${n}-${m}`)), ...NINJAS.map(n => 'star-' + n)];
  const load = Promise.all(names.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = `img/${n}.webp`; })));
  let W = 750, scale = 1, now = 0, fx = [], says = [null, null], mood = [null, null], shake = 0, bits = [];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function size() {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(w * d); cv.height = Math.round(h * d); scale = cv.height / 1000; W = w / h * 1000;
  }
  addEventListener('resize', size); size();
  const half = () => Math.max(150, Math.min(400, W / 2 - 14));
  // 螢幕座標換成 [哪位玩家, 他看到的 x, y]。already 有值時用那位玩家的方向換算。
  function locate(px, py, already) {
    const x = (px / innerWidth - .5) * W, y = (py / innerHeight - .5) * 1000, i = already ?? (y >= 0 ? 0 : 1);
    return i ? [1, -x, -y] : [0, x, y];
  }

  // ---- 小工具 ----
  const on = (i, fn) => { c.save(); if (i) c.rotate(Math.PI); fn(); c.restore(); };
  // 以中心點畫圖，w 是寬度
  const pic = (name, x, y, w, { h, rot = 0, a = 1, sx = 1, sy = 1 } = {}) => {
    const m = img[name]; if (!m?.naturalWidth) return;
    h ??= w * m.naturalHeight / m.naturalWidth;
    c.save(); c.globalAlpha *= a; c.translate(x, y); if (rot) c.rotate(rot); if (sx !== 1 || sy !== 1) c.scale(sx, sy); c.drawImage(m, -w / 2, -h / 2, w, h); c.restore();
  };
  const text = (s, x, y, px, fill = '#33304a', line = '#fffaf0', align = 'center') => {
    c.font = `900 ${px}px "Noto Sans TC", "PingFang TC", sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (line) { c.strokeStyle = line; c.lineWidth = px * .24; c.strokeText(s, x, y); } c.fillStyle = fill; c.fillText(s, x, y);
  };
  const starPath = (x, y, r) => { c.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * .48 : r; c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } c.closePath(); };
  const goldStar = (x, y, r) => { c.lineJoin = 'round'; starPath(x + 2, y + 4, r); c.fillStyle = '#1d143055'; c.fill(); starPath(x, y, r); c.strokeStyle = '#fffaf0'; c.lineWidth = 9; c.stroke(); c.fillStyle = '#f3bf4f'; c.fill(); };
  const ninja = (who, m, x, y, h, o = {}) => { const bob = calm ? 0 : Math.sin(now * 4 + x) * .018; pic(`${who}-${m}`, x, y - h * bob / 2, h * .78, { h, sy: 1 + bob, ...o }); };
  const face = (i, base = 'ok') => mood[i] && mood[i].until > now ? mood[i].m : base;

  // ---- 特效：每個都記得是在哪位玩家的座標裡 ----
  const add = (i, len, draw) => fx.push({ i, t: now, len, draw });
  const say = (i, s, color, len = 1) => { says[i] = { s, t: now, len, color }; };
  const feel = (i, m, len = .6) => { mood[i] = { m, until: now + len }; };
  // 沿著刀痕裂成兩半的紙片
  const split = (i, name, x, y, w, angle) => add(i, .9, k => {
    for (const s of [-1, 1]) {
      c.save(); c.globalAlpha = Math.min(1, (1 - k) * 2.5); c.translate(x, y); c.rotate(angle); c.translate(s * k * 14, s * (6 + k * 80)); c.rotate(s * k * .7); c.translate(0, k * k * 60 * Math.cos(angle));
      c.beginPath(); c.rect(-w, s < 0 ? -w : 0, w * 2, w); c.clip(); pic(name, 0, 0, w, { rot: -angle });
      c.restore();
    }
  });
  const slash = (i, x, y, angle, len = 260) => add(i, .28, k => {
    c.save(); c.translate(x, y); c.rotate(angle); c.globalAlpha = 1 - k; c.fillStyle = '#fffaf0'; const w = 13 * (1 - k * .7);
    c.beginPath(); c.moveTo(-len / 2, 0); c.quadraticCurveTo(0, -w, len / 2, 0); c.quadraticCurveTo(0, w, -len / 2, 0); c.fill(); c.restore();
  });
  const poof = (i, x, y, w = 130) => add(i, .45, k => pic('smoke', x, y, w * (.6 + k * .7), { a: 1 - k * k, rot: k * .4 }));
  const float = (i, s, x, y, color = '#33304a', px = 46) => add(i, .8, k => { c.globalAlpha = Math.min(1, (1 - k) * 3); text(s, x, y - 60 * k, px, color); });
  const burst = (i, x, y, colors, n = 10) => { const p = Array.from({ length: n }, () => [Math.random() * 6.3, 90 + Math.random() * 130, colors[Math.floor(Math.random() * colors.length)], 8 + Math.random() * 9]); add(i, .55, k => { for (const [a, v, col, s] of p) { c.save(); c.globalAlpha = 1 - k; c.translate(x + Math.cos(a) * v * k, y + Math.sin(a) * v * k + 60 * k * k); c.rotate(a + k * 5); c.fillStyle = col; c.fillRect(-s / 2, -s / 3, s, s * .66); c.restore(); } }); };
  const PAPER = ['#d9503f', '#f3bf4f', '#2f8f95', '#fffaf0', '#7fb07c'], RAD = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 };

  const EVENT = {
    early(e) { say(e.i, '太早了！', '#ae3a38'); feel(e.i, 'sad'); }, wrong(e) { say(e.i, '方向不對！', '#ae3a38'); feel(e.i, 'sad'); },
    swing(e) { slash(e.i, (e.x0 + e.x) / 2, (e.y0 + e.y) / 2, Math.atan2(e.y - e.y0, e.x - e.x0)); },
    feint() { poof(0, 0, 0, 190); },
    cut(e, g) { const a = RAD[e.dir]; slash(e.i, 0, 0, a, 620); split(e.i, g.item, 0, 0, 190, a); burst(e.i, 0, 0, PAPER, 14); feel(e.i, 'win', 1.5); feel(1 - e.i, 'sad', 1.5); say(e.i, `切中！${e.time.toFixed(2)} 秒`, '#1f6a74', 1.4); say(1 - e.i, '慢了一點點', undefined, 1.4); shake = .25; },
    nobody() { say(0, '都沒動？再來！'); say(1, '都沒動？再來！'); },
    chop(e) { split(e.i, e.kind, e.x, e.y, e.kind === 'gold' ? 110 : 116, e.angle); slash(e.i, e.x, e.y, e.angle, 200); burst(e.i, e.x, e.y, PAPER, 6); float(e.i, `+${e.pts}`, e.x, e.y - 40, e.combo ? '#c96a2b' : '#1f6a74', e.pts > 1 ? 58 : 44); feel(e.i, 'act', .3); },
    boom(e) { poof(e.i, e.x, e.y, 240); say(e.i, '碰到炸彈！', '#ae3a38'); feel(e.i, 'sad', 1); shake = .3; },
    gold() { say(0, '金幣！快搶！', '#c96a2b', .8); say(1, '金幣！快搶！', '#c96a2b', .8); },
    throw(e) { feel(e.i, 'act', .22); },
    block(e) { burst(e.i, e.x, 0, ['#fffaf0', '#c99b6a'], 7); }, clash(e) { burst(0, e.x, e.y, ['#f3bf4f', '#fffaf0'], 12); float(0, '鏘！', e.x, e.y, '#33304a', 40); },
    hit(e) { feel(e.j, 'sad', .8); feel(e.i, 'win', .5); burst(e.j, e.x, e.y, PAPER, 12); float(e.i, '射中！', 0, 240, '#1f6a74', 54); shake = .2; },
    return(e) { slash(e.i, e.x, e.y, -.3, 230); burst(e.i, e.x, e.y, ['#f3bf4f', '#fffaf0'], e.perfect ? 16 : 7); feel(e.i, 'act', .35); float(e.i, e.perfect ? '完美！' : '好！', e.x, e.y - 60, e.perfect ? '#c96a2b' : '#1f6a74', e.perfect ? 58 : 44); },
    whiff(e) { say(e.i, '太快了', '#ae3a38', .5); }, miss(e) { feel(e.j, 'sad', 1); feel(e.i, 'win', 1); say(e.i, e.hits > 5 ? `得分！來回 ${e.hits} 下` : '得分！', '#1f6a74'); say(e.j, '漏掉了！', '#ae3a38'); shake = .2; },
    seal(e, g) { const b = g.buttons(e.i)[e.b]; burst(e.i, b.x, b.y - 40, ['#fffaf0'], 5); }, fumble(e) { say(e.i, '按錯了，看上面', '#ae3a38', .7); },
    jutsu(e, g) { feel(e.i, 'act', .4); feel(1 - e.i, 'sad', .3); add(e.i, .4, k => pic(e.k, -90 + 90 * k, 60 - 90 * k, 70 + 90 * k, { a: 1 - k * k })); shake = .12; },
    poof(e, g) { for (const i of [0, 1]) for (const [x, y] of g.slots(i)) poof(i, x, y, 150); },
    ask() { say(0, '真身是誰？', '#ae3a38'); say(1, '真身是誰？', '#ae3a38'); },
    found(e) { float(e.i, e.bonus ? '最快！+2' : '找到了！', e.x, e.y - 90, '#1f6a74', 46); }, fooled(e) { poof(e.i, e.x, e.y, 150); float(e.i, '是分身！', e.x, e.y - 90, '#ae3a38', 46); },
    reveal(e, g) { for (const i of [0, 1]) g.places(i).forEach(([x, y], k) => { if (k !== g.sides[i].real) poof(i, x, y); }); },
  };

  // ---- 每種對決怎麼畫 ----（窄螢幕的提示字會往右，讓開記分牌）
  const seam = (y = 0) => { for (let x = 0; x < W / 2 + 700; x += 1390) for (const s of x ? [-1, 1] : [1]) pic('seam', s * x, y, 1400, { h: 90 }); };
  const DRAW = {
    draw(g, who) {
      seam();
      if (g.phase !== 'done' || g.last === null) pic(g.item, 0, 0, 190, { rot: g.phase === 'wait' && !calm ? Math.sin(now * 3) * .05 : 0 });
      for (const i of [0, 1]) on(i, () => {
        ninja(who[i], face(i), 0, 395, 190);
        if (g.phase === 'sign') pic('arrow', 0, 205, 165 * (1 + Math.max(0, .5 - (g.t - g.sign) * 4)), { rot: RAD[g.dir] + Math.PI / 2 });
        else if (g.phase === 'wait' && !(says[i])) text('等箭頭…', 0, 205, 34);
      });
    },
    slice(g, who) {
      seam();
      for (const i of [0, 1]) on(i, () => ninja(who[i], face(i), 0, 425, 140));
      for (const it of g.items) on(it.own === 1 ? 1 : 0, () => { const [x, y] = g.pos(it); pic(it.kind, x, y, it.kind === 'gold' ? 110 : it.kind === 'bomb' ? 104 : 116, { rot: (g.t - it.t0) * (it.dx > 0 ? 1.4 : -1.4) }); });
      for (const i of [0, 1]) if (g.smoke[i] > 0) on(i, () => { for (let k = 0; k < 7; k++) pic('smoke', Math.sin(k * 2.4) * g.hw * .75, 130 + (k * 97) % 300, 260, { a: Math.min(.92, g.smoke[i] * 2), rot: Math.sin(now * 2 + k) * .2 }); });
    },
    star(g, who) {
      seam();
      for (const x of g.screens) pic('screen', x, 0, g.panel * 2.3, { h: 88 });
      for (const i of [0, 1]) on(i, () => { if (!(g.hurt[i] > 0 && Math.floor(now * 14) % 2)) ninja(who[i], face(i, g.hurt[i] > 0 ? 'sad' : 'ok'), g.x[i], g.LINE + 10, 150); });
      for (const s of g.stars) on(s.own, () => pic('star-' + who[s.own], s.x, s.y, s.r * 2.6, { rot: now * 16 }));
    },
    rally(g, who) {
      seam();
      const p = g.pos();
      for (const i of [0, 1]) on(i, () => {
        const mine = p && g.to === i, x = mine ? -0 + (i ? -g.x1 : g.x1) : (g.stand?.[i] ?? 0);
        (g.stand ??= [0, 0])[i] += ((mine ? x : 0) - g.stand[i]) * .12;
        pic('ring', 0, g.GATE, Math.min(W - 10, g.hw * 2), { h: 74, a: mine ? 1 : .55 });
        ninja(who[i], face(i), g.stand[i], 405, 160);
        if (mine) { const d = Math.max(0, g.arrive - g.t); if (d < .8) { c.beginPath(); c.arc(x, g.GATE, 58 + d * 190, 0, 7); c.strokeStyle = d < .14 ? '#f3bf4f' : '#fffaf0'; c.lineWidth = 9; c.stroke(); } }
      });
      if (p) pic('star-' + who[1 - g.to], p[0], p[1], 124, { rot: now * 14 });
    },
    seal(g, who) {
      const y = -g.wave * 105, lead = g.wave > 0 ? 0 : 1; // 領先的人把對方的地盤蓋掉
      if (Math.abs(y) > 1) { c.save(); c.beginPath(); c.rect(-W / 2, Math.min(0, y), W, Math.abs(y)); c.clip(); on(lead, () => land(lead, -Math.abs(y))); c.restore(); }
      seam(y);
      for (const i of [0, 1]) on(i, () => {
        const edge = i ? -y : y;
        ninja(who[i], face(i), -92, 62 + edge * (edge > 0 ? 1 : .9), 118);
        const q = g.seq[i], gap = Math.min(92, (g.hw * 2 - 20) / q.length), fade = g.t < g.ready[i] ? .5 : 1;
        c.save(); c.globalAlpha = fade; c.fillStyle = '#1d143044'; c.beginPath(); c.roundRect(-gap * q.length / 2 - 8, 193, gap * q.length + 20, gap + 14, 20); c.fill(); c.fillStyle = '#f3e2c0'; c.beginPath(); c.roundRect(-gap * q.length / 2 - 12, 188, gap * q.length + 24, gap + 12, 20); c.fill();
        q.forEach((b, k) => { const x = (k - (q.length - 1) / 2) * gap, here = k === g.done[i]; pic(Ninja.SEALS[b], x, 194 + gap / 2, gap * (here ? .98 + Math.sin(now * 8) * .04 : .78), { a: k < g.done[i] ? .22 : 1 }); });
        c.restore();
        for (const b of g.buttons(i)) pic(b.k, b.x, b.y, b.r * 1.9, { a: g.t < g.lock[i] ? .5 : 1 });
      });
    },
    clone(g, who) {
      seam();
      for (const i of [0, 1]) on(i, () => {
        const s = g.sides[i], ps = g.places(i), w = Math.min(158, g.slots(i)[1][0] - g.slots(i)[0][0] + 44), foe = who[1 - i];
        ninja(who[i], face(i), 0, 440, 118);
        ps.map((p, k) => [p, k]).sort((a, b) => a[0][1] - b[0][1]).forEach(([[x, y], k]) => {
          const real = k === s.real, out = g.phase === 'reveal', picked = g.ans[i]?.c === k;
          if (picked) { c.beginPath(); c.ellipse(x, y + w * .5, w * .52, w * .2, 0, 0, 7); c.fillStyle = '#f3bf4f'; c.fill(); }
          if (out && !real) return;
          ninja(foe, out && real ? (g.ans[i]?.ok ? 'sad' : 'win') : 'act', x, y, w);
          if (real && (g.phase === 'show' || out)) goldStar(Math.max(x, -W / 2 + 142), y - w * .62 + Math.sin(now * 9) * 5, 28);
        });
      });
    },
  };

  // 一位玩家的風景。top 是負的，表示往對方那邊多鋪一段（鏡射接過去）
  function land(i, top = 0) {
    const s = Math.max(1, W / 1400), m = img['bg-' + BG[i]], seen = Math.min(290, W * .2);
    const ground = () => { if (m?.naturalWidth) c.drawImage(m, 0, 10, m.naturalWidth, m.naturalHeight - 10, -700 * s, 500 - 500 * s, 1400 * s, 500 * s); };
    ground(); if (top) { c.save(); c.scale(1, -1); c.beginPath(); c.rect(-W / 2, 0, W, -top); c.clip(); ground(); c.restore(); return; }
    for (const f of [1, -1]) pic('side-' + BG[i], f * (-W / 2 + seen - 160), 250, 320, { h: 500, sx: f });
  }
  // 記分牌：放在每個人的左上角
  function hud(i, g, who) {
    const x = -W / 2 + 62, y = 84; c.lineJoin = 'round';
    c.fillStyle = '#1d143055'; c.beginPath(); c.roundRect(x - 44, y - 34, 94, 82, 20); c.fill(); c.fillStyle = COLOR[who[i]]; c.beginPath(); c.roundRect(x - 47, y - 38, 94, 80, 20); c.fill();
    text(g.score[i], x, y + 4, 54, '#fffaf0', null); text(g.rounds ? `${g.round + 1} / ${g.rounds}` : `${Math.ceil(g.left)} 秒`, x, y + 66, 26);
  }

  function frame(s, dt) {
    now += dt; fx = fx.filter(f => now - f.t < f.len); shake = Math.max(0, shake - dt);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    if (s.home) { const m = img['bg-home'], k = Math.max(cv.width / 1600, cv.height / 1200); if (m?.naturalWidth) c.drawImage(m, (cv.width - 1600 * k) / 2, cv.height - 1200 * k, 1600 * k, 1200 * k); return; }
    const j = shake && !calm ? shake * 22 : 0;
    c.setTransform(scale, 0, 0, scale, cv.width / 2 + Math.sin(now * 90) * j * scale, cv.height / 2 + Math.cos(now * 77) * j * scale);
    for (const i of [0, 1]) on(i, () => land(i));
    if (!s.g) seam();
    else {
      DRAW[s.g.id](s.g, s.who);
      for (const f of fx) on(f.i, () => f.draw((now - f.t) / f.len));
      for (const t of s.trails) if (t.p.length > 1) on(t.i, () => { c.strokeStyle = '#fffaf0'; c.lineCap = 'round'; for (let k = 1; k < t.p.length; k++) { const a = t.p[k - 1], b = t.p[k]; if (now - a[2] > .16) continue; c.lineWidth = 14 * k / t.p.length; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } });
      for (const i of [0, 1]) on(i, () => {
        hud(i, s.g, s.who);
        const t = says[i]; if (t) { const k = (now - t.t) / t.len; if (k >= 1) says[i] = null; else { const z = 1 + Math.max(0, .2 - k * 3), tight = W < 700; c.globalAlpha = Math.min(1, (1 - k) * 5); text(t.s, tight ? 54 : 0, 128, Math.min(50, (W - 140) / t.s.length) * z, t.color); c.globalAlpha = 1; } }
        if (s.big) text(s.big, 0, 235, s.big.length > 2 ? Math.min(96, W / 5.4) : 170, '#d9503f');
      });
    }
    if (bits.length) { for (const b of bits) { b.y += b.v * dt; b.a += dt * b.w; if (b.y > 520) { b.y = -520; } c.save(); c.translate(b.x + Math.sin(b.a) * 20, b.y); c.rotate(b.a); c.fillStyle = b.c; c.fillRect(-8, -5, 16, 10); c.restore(); } }
  }
  return {
    NINJAS, NAME, COLOR, load, frame, locate, half, get now() { return now; },
    event: (e, g) => EVENT[e.type]?.(e, g),
    clear() { fx = []; says = [null, null]; mood = [null, null]; shake = 0; bits = []; },
    confetti() { bits = Array.from({ length: 70 }, (_, k) => ({ x: (Math.random() - .5) * W, y: Math.random() * 1000 - 500, v: 90 + Math.random() * 120, a: Math.random() * 6, w: 1 + Math.random() * 3, c: PAPER[k % 5] })); },
  };
})();
