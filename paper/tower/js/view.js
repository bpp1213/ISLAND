// 把遊戲畫到 canvas。橫的螢幕妖怪由左往右走，直的螢幕由上往下走。
const VIEW = (() => {
  const { LONG, SHORT, SNACKS, MONSTERS, MAPS } = DATA, U = 72, PAD = 4, TAU = Math.PI * 2;
  const canvas = document.getElementById('scene'), ctx = canvas.getContext('2d'), images = {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, dpr = 1, cell = 50, ox = 0, oy = 0, tall = false, ground = null, clock = 0, shake = 0, fx = [];

  const load = name => images[name] ??= new Promise(done => { const i = new Image(); i.onload = () => { images[name] = i; done(i); }; i.onerror = () => { images[name] = null; done(null); }; i.src = `img/${name}.webp`; });
  const pictures = ['heart', 'coin', 'bag', 'candy', 'roll', 'glob', 'puff', 'flake', 'star', 'pool', 'lid', 'lion', 'feast', 'leaf', 'plate-1', 'plate-2', 'plate-3', 'plate-4',
    ...Object.keys(SNACKS).flatMap(k => [1, 2, 3, 4, 5].map(i => `${k}-${i}`)), ...Object.keys(MONSTERS).flatMap(k => [face(k), face(k) + '-full'])];
  function face(k) { return 'm-' + (MONSTERS[k].boss ? 'boss' + k : k); }
  const sceneOf = map => `bg-${map.id}-${tall ? 'tall' : 'wide'}`;

  // free 是沒有被按鈕列擋住的範圍
  function layout(map, free) {
    dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    tall = free.h > free.w;
    const nx = tall ? SHORT : LONG, ny = tall ? LONG : SHORT;
    cell = Math.min(free.w / nx, free.h / ny);
    ox = free.x + (free.w - cell * nx) / 2; oy = free.y + (free.h - cell * ny) / 2;
    ground = null;
    return Promise.all([load(sceneOf(map)), load('goal-' + map.id)]).then(() => paintGround(map));
  }
  function paintGround(map) {
    const img = images[sceneOf(map)]; if (!(img instanceof Image)) return;
    ground = document.createElement('canvas'); ground.width = canvas.width; ground.height = canvas.height;
    const c = ground.getContext('2d'), k = cell / U * dpr, x = (ox - PAD * cell) * dpr, y = (oy - PAD * cell) * dpr, w = img.width * k, h = img.height * k;
    // 很寬或很長的螢幕，四周用鏡射的街景補滿
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      if (x + (i + 1) * w < 0 || y + (j + 1) * h < 0 || x + i * w > ground.width || y + j * h > ground.height) continue;
      c.save(); c.translate(x + i * w + (i ? w : 0), y + j * h + (j ? h : 0)); c.scale(i ? -1 : 1, j ? -1 : 1); c.drawImage(img, 0, 0, w + 1, h + 1); c.restore();
    }
  }
  const at = (u, v) => tall ? [ox + v * cell, oy + u * cell] : [ox + u * cell, oy + v * cell];
  const spot = (x, y) => { const a = (x - ox) / cell, b = (y - oy) / cell; return tall ? { u: b, v: a } : { u: a, v: b }; };

  const put = (name, x, y, w, { ax = .5, ay = .5, rot = 0, sx = 1, sy = 1, alpha = 1 } = {}) => {
    const img = images[name]; if (!(img instanceof Image)) return;
    const h = w * img.height / img.width; ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(sx, sy); ctx.globalAlpha *= Math.max(0, alpha); ctx.drawImage(img, -w * ax, -h * ay, w, h); ctx.restore();
  };
  const pill = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, h / 2); else ctx.rect(x, y, w, h); ctx.fill(); };
  const ring = (u, v, r, fill, line) => { const [x, y] = at(u, v); ctx.beginPath(); ctx.arc(x, y, r * cell, 0, TAU); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (line) { ctx.strokeStyle = line; ctx.lineWidth = 3; ctx.setLineDash([9, 8]); ctx.lineDashOffset = -clock * 14; ctx.stroke(); ctx.setLineDash([]); } };
  const label = (text, x, y, size, color) => { ctx.font = `900 ${size}px "Noto Sans TC","PingFang TC",sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = size * .28; ctx.strokeStyle = '#33304a'; ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y); };

  function snack(s, alpha = 1) {
    const [x, y] = at(s.u, s.v), base = y + cell * .4, tier = s.tier + 1, act = s.act ?? 9, k = Math.max(0, 1 - act / .32), size = cell * 1.32;
    ctx.save(); ctx.globalAlpha *= alpha;
    put('plate-' + Math.min(4, tier), x, base - cell * .1, cell * .98, { ay: .5 });
    const wob = Math.sin(clock * 2.4 + s.u * 3 + s.v) * .018, scared = s.scare > 0, name = `${s.kind}-${tier}`;
    const jump = { sx: 1 + k * .14 + wob, sy: 1 - k * .16 - wob };
    if (s.kind === 'fish') {
      const round = tier === 4, long = round ? .5 : .38, go = Math.min(1, act / long);
      let rot = Math.sin(clock * 2 + s.u) * .06, flip = Math.cos(tall ? Math.PI / 2 - s.look : s.look) < 0 ? -1 : 1;
      const aim = tall ? Math.PI / 2 - (s.look || 0) : s.look || 0;
      // 甩尾巴：尾巴掃過妖怪那一側，所以頭朝反方向轉
      if (act < long) { rot = aim + Math.PI + (round ? go * TAU : (go - .5) * 2.6); flip = 1; put(name, x, y - cell * .12, size, { rot, sx: flip }); }
      else put(name, x, y - cell * .12, size, { rot, sx: flip });
    } else put(name, x + (scared ? Math.sin(clock * 50) * 2 : 0), base + cell * .06, size, { ay: .955, ...jump });
    if (s.kind === 'toast' && act < .5) { const t = act / .5, up = Math.sin(t * Math.PI); put('lid', x - cell * .1 * up, base - cell * (.62 + up * .45), cell * .8, { rot: -up * .9 }); }
    if (scared) label('嚇！', x, y - cell * .55, cell * .3, '#fffaf0');
    else if (s.boost && alpha === 1) put('leaf', x + cell * .4, y - cell * .42 + Math.sin(clock * 3 + s.u) * 2, cell * .24);
    ctx.restore();
  }
  function monster(m) {
    const [x, y] = at(m.u, m.v), full = Math.min(1, m.fed / m.need), size = cell * 1.02 * m.info.size * 1.2, moving = m.stop <= 0, step = m.d * (m.info.boss ? 5 : 9);
    const hop = moving ? Math.abs(Math.sin(step)) * cell * .07 : 0, lift = m.info.fly ? cell * (.42 + Math.sin(clock * 4 + m.id) * .05) : 0, base = y + cell * .34;
    ctx.fillStyle = 'rgba(29,20,48,.26)'; ctx.beginPath(); ctx.ellipse(x, base - cell * .02, size * .3, size * .09, 0, 0, TAU); ctx.fill();
    const punch = Math.max(0, 1 - m.hurt / .14), fat = 1 + full * .2 + punch * .09, wing = m.info.fly ? Math.sin(clock * 38 + m.id) * .05 : 0;
    put(face(m.kind), x, base - lift - hop + size * .05, size, { ay: .955, rot: moving ? Math.sin(step) * .06 : Math.sin(clock * 30) * .02, sx: fat + wing, sy: 1 - punch * .07 });
    const top = base - lift - size * .93, w = Math.max(cell * .5, size * .52);
    if (m.chill > 0) for (let i = 0; i < 2; i++) put('flake', x + (i ? 1 : -1) * size * .34, base - lift - size * (.3 + .25 * ((clock * .7 + i * .5) % 1)), cell * .24, { rot: clock + i });
    if (m.stop > 0) for (let i = 0; i < 3; i++) put('star', x + Math.cos(clock * 5 + i * 2.1) * size * .3, top + Math.sin(clock * 5 + i * 2.1) * size * .07, cell * .22);
    if (m.fed > 0 || m.info.boss) { pill(x - w / 2 - 2, top - 9, w + 4, 10, '#33304a'); if (full > .02) pill(x - w / 2, top - 7, Math.max(6, w * full), 6, m.info.boss ? '#f3bf4f' : '#7fcf7c'); }
  }

  // ───────── 特效 ─────────
  const add = (type, life, more) => { if (fx.length < 160) fx.push({ type, life, t: 0, ...more }); };
  const burst = (img, u, v, n, r, size) => { for (let i = 0; i < n; i++) add('bit', .5 + Math.random() * .3, { img, u, v, a: i / n * TAU + Math.random() * .6, r: r * (.6 + Math.random() * .5), size, spin: Math.random() * 6 - 3 }); };
  function react(g, e) {
    if (e.type === 'serve') {
      const t = RULES.tier(e.s), { u, v, look } = e.s;
      if (e.s.kind === 'beef') add('steam', .75, { u, v, r: t.range, hot: e.s.tier === 4 });
      if (e.s.kind === 'ice') add('snow', .65, { u, v, r: t.range });
      if (e.s.kind === 'fish') add('sweep', .36, { u, v, r: t.range, look, round: t.round });
    }
    if (e.type === 'freeze') add('ring', .5, { u: e.s.u, v: e.s.v, r: 2.2, c: '#dff3ff' });
    if (e.type === 'hit') burst('puff', e.u, e.v, e.big ? 5 : 2, e.big ? .6 : .3, e.big ? .3 : .17);
    if (e.type === 'splash') { burst('glob', e.u, e.v, 7, e.r, .34); add('ring', .35, { u: e.u, v: e.v, r: e.r, c: '#fffaf0' }); }
    if (e.type === 'full') { add('happy', 1.1, { m: e.m }); add('text', .9, { u: e.m.u, v: e.m.v, text: '+' + e.m.info.coin, c: '#f6d27a' }); if (e.m.info.boss) { burst('star', e.m.u, e.m.v, 14, 2.4, .5); shake = .4; } }
    if (e.type === 'candy') add('candy', .22, { m: e.m });
    if (e.type === 'bag') { burst('coin', e.b.u, e.b.v, 6, .8, .28); add('text', .9, { u: e.b.u, v: e.b.v, text: '+' + e.b.coins, c: '#f6d27a' }); }
    if (e.type === 'build' || e.type === 'upgrade') burst(e.type === 'build' ? 'puff' : 'star', e.s.u, e.s.v, 8, .8, .26);
    if (e.type === 'sell') burst('puff', e.s.u, e.s.v, 6, .6, .3);
    if (e.type === 'bite') { shake = .35; const [u, v] = g.map.goal; add('text', 1.1, { u: u + .5, v: v + .1, text: '−' + e.m.info.bite, c: '#ff9d8f', big: true }); }
    if (e.type === 'mend') { const [u, v] = g.map.goal; burst('heart', u + .5, v + .5, 14, 2.2, .45); }
    if (e.type === 'trick') { const m = e.m; add('ring', .7, { u: m.u, v: m.v, r: m.info.sour ? 1.8 : 2.6, c: m.info.sour ? '#d6c768' : m.info.gust ? '#a9d8dc' : '#f3bf4f' }); }
    if (e.type === 'roar') { const [u, v] = g.map.goal; add('roar', 1.2, { u: u + .5, v: v + .5 }); shake = .5; }
    if (e.type === 'feast') { add('feast', 1, { u: e.u, v: e.v, r: e.r }); burst('star', e.u, e.v, 10, e.r, .34); shake = .2; }
  }
  function effect(f, k) {
    const out = 1 - k, ease = 1 - out * out;
    if (f.type === 'text') { const [x, y] = at(f.u, f.v); ctx.globalAlpha = Math.min(1, out * 2.5); label(f.text, x, y - cell * (.55 + ease * .55), cell * (f.big ? .62 : .33), f.c); ctx.globalAlpha = 1; return; }
    if (f.type === 'happy') { const [x, y] = at(f.m.u, f.m.v), size = cell * 1.22 * f.m.info.size, up = ease * cell * 1.1, pop = 1 + Math.sin(Math.min(1, k * 3) * Math.PI) * .22;
      put(face(f.m.kind) + '-full', x, y + cell * .34 - up, size, { ay: .955, sx: 1.2 * pop, sy: pop, alpha: out * 2 }); put('heart', x + size * .32, y - up - size * .5, cell * .34, { alpha: out * 2, sx: pop, sy: pop }); return; }
    if (f.type === 'candy') { const [x, y] = at(f.m.u, f.m.v); put('candy', x + (1 - k) * cell * .5, y - (1 - k) * cell * .9, cell * .42, { rot: k * 6 }); return; }
    const [x, y] = at(f.u, f.v);
    if (f.type === 'bit') put(f.img, x + Math.cos(f.a) * f.r * cell * ease, y + Math.sin(f.a) * f.r * cell * ease * .8, cell * f.size, { rot: f.spin * k, alpha: out * 1.6 });
    if (f.type === 'steam') for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + f.u; put('puff', x + Math.cos(a) * f.r * cell * ease * .92, y + Math.sin(a) * f.r * cell * ease * .92 - k * cell * .12, cell * (.26 + ease * .34), { alpha: out * .85, rot: a }); }
    if (f.type === 'snow') for (let i = 0; i < 10; i++) { const a = i * 2.4 + f.v, d = f.r * (.35 + (i % 4) * .21) * ease; put('flake', x + Math.cos(a) * d * cell, y + Math.sin(a) * d * cell, cell * .27, { alpha: out * 1.5, rot: a + k * 2 }); }
    if (f.type === 'sweep') { const aim = tall ? Math.PI / 2 - f.look : f.look, half = f.round ? Math.PI : 1.4; ctx.strokeStyle = `rgba(255,250,240,${out * .75})`; ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.lineWidth = cell * (.15 - i * .035); ctx.beginPath(); ctx.arc(x, y, f.r * cell * (.95 - i * .2), aim - half, aim - half + half * 2 * Math.min(1, k * 1.6)); ctx.stroke(); } }
    if (f.type === 'ring' || f.type === 'roar') { ctx.strokeStyle = f.c || '#f3bf4f'; ctx.globalAlpha = out; for (let i = 0; i < (f.type === 'roar' ? 3 : 1); i++) { ctx.lineWidth = cell * .13 * out + 1; ctx.beginPath(); ctx.arc(x, y, cell * Math.max(0, (f.type === 'roar' ? 14 * ease - i * 1.2 : f.r * ease)), 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; if (f.type === 'roar') put('lion', x, y - cell * .7, cell * (2.1 + Math.sin(k * 40) * .07), { alpha: out * 3 }); }
    if (f.type === 'feast') put('feast', x, y - cell * (1 - Math.min(1, k * 4)) * 4, cell * f.r * 1.9, { alpha: out * 2.4 });
  }

  // ui：{ pick: 正要放的小吃, over: 指著的格子, spot: 先點好的空格, chosen: 選到的小吃, aiming: 正在選辦桌的位置 }
  function draw(g, ui, dt) {
    clock += dt; shake = Math.max(0, shake - dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ground) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(ground, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); } else { ctx.fillStyle = '#75658c'; ctx.fillRect(0, 0, W, H); }
    if (ui.pick || ui.spot) {
      const glow = .3 + Math.sin(clock * 4) * .1;
      for (let u = 0; u < LONG; u++) for (let v = 0; v < SHORT; v++) {
        const chosen = ui.spot && ui.spot.u === u && ui.spot.v === v; if (!ui.pick && !chosen || !RULES.canBuild(g, u, v)) continue;
        const [x, y] = at(u + .5, v + .5); ctx.fillStyle = `rgba(255,250,240,${chosen ? .75 : glow})`; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - cell * .43, y - cell * .43, cell * .86, cell * .86, cell * .18); else ctx.rect(x - cell * .43, y - cell * .43, cell * .86, cell * .86); ctx.fill();
      }
    }
    for (const p of g.pools) { const [x, y] = at(p.u, p.v); put('pool', x, y, cell * p.r * 2.2, { alpha: Math.min(1, p.left * 2) * .92 }); }
    if (ui.chosen) { const t = RULES.tier(ui.chosen); ring(ui.chosen.u, ui.chosen.v, t.range, 'rgba(255,250,240,.24)', '#fffaf0'); if (t.near) ring(ui.chosen.u, ui.chosen.v, t.near, null, '#ae3a38'); }
    const ghost = ui.pick && ui.over && RULES.canBuild(g, ui.over.u, ui.over.v) ? { kind: ui.pick, tier: 0, u: ui.over.u + .5, v: ui.over.v + .5, look: 0 } : null;
    if (ghost) ring(ghost.u, ghost.v, SNACKS[ui.pick].tiers[0].range, 'rgba(255,250,240,.26)', '#fffaf0');

    const [gu, gv] = g.map.goal, [gx, gy] = at(gu + .5, gv + .5), rattle = shake > 0 && !calm.matches ? Math.sin(clock * 60) * shake * 9 : 0;
    const list = [{ y: gy + cell * .55, go: () => put('goal-' + g.map.id, gx + rattle, gy + cell * 1.02, cell * 2.75, { ay: .95 }) }];
    for (const s of g.snacks) list.push({ y: at(s.u, s.v)[1], go: () => snack(s) });
    for (const m of g.monsters) list.push({ y: at(m.u, m.v)[1] + (m.info.fly ? 9999 : 0), go: () => monster(m) });
    list.sort((a, b) => a.y - b.y).forEach(i => i.go());
    if (ghost) snack(ghost, .75);
    for (const b of g.shots) {
      const [x, y] = at(b.u, b.v);
      if (b.kind === 'roll') { const [tx, ty] = at(b.m.u, b.m.v); put('roll', x, y - cell * .15, cell * (b.big ? .85 : .42), { rot: Math.atan2(ty - y, tx - x) }); }
      else put('glob', x, y - Math.sin(Math.min(1, b.t) * Math.PI) * cell * 1.7 - cell * .2, cell * (b.big ? .78 : .5), { rot: b.t * 5 });
    }
    for (const b of g.bags) { const [x, y] = at(b.u, b.v); put('bag', x, y - Math.abs(Math.sin(clock * 4 + b.id)) * cell * .14, cell * .72, { alpha: b.left < 2 ? .55 + Math.sin(clock * 16) * .4 : 1 }); }
    for (const f of fx) { f.t += dt; if (f.t < f.life) effect(f, f.t / f.life); }
    fx = fx.filter(f => f.t < f.life);
    if (ui.aiming) { const c = ui.over || { u: LONG / 2, v: SHORT / 2 }; ring(c.fu ?? c.u, c.fv ?? c.v, RULES.FEAST_RANGE, 'rgba(243,191,79,.34)', '#fffaf0'); }
  }
  return { canvas, load, pictures, face, layout, spot, at, draw, react, clear() { fx = []; shake = 0; }, get cell() { return cell; }, maps: MAPS };
})();
