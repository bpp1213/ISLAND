// 府城守護隊的規則。只算數字，不碰畫面；畫面和音效靠 game.events 知道發生了什麼事。
const RULES = (() => {
  const D = typeof DATA !== 'undefined' ? DATA : require('./data.js');
  const { SNACKS, MONSTERS, MAPS, LONG, SHORT } = D;
  // family：親子一起守，點妖怪可以餵糖，心用完也不會輸。duty：大人挑戰。
  const MODES = {
    family: { hearts: 20, need: .7, coins: 60, bag: .22 },
    duty: { hearts: 20, need: 1, coins: 0, bag: .1 },
  };
  const ROAR_WAIT = 45, FEAST_WAIT = 40, FEAST_RANGE = 1.6, REST = 20, BAG_LIFE = 7;
  const dist = (a, b) => Math.hypot(a.u - b.u, a.v - b.v);

  // 走的路：把轉角連成一條線，記下每一段的長度
  const track = points => {
    const legs = []; let long = 0;
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      legs.push({ a, b, len, from: long }); long += len;
    }
    return { legs, long };
  };
  const along = (t, d) => {
    const leg = t.legs.find(l => d <= l.from + l.len) || t.legs[t.legs.length - 1], k = (d - leg.from) / leg.len;
    return { u: leg.a[0] + (leg.b[0] - leg.a[0]) * k + .5, v: leg.a[1] + (leg.b[1] - leg.a[1]) * k + .5 };
  };
  // 不能蓋的格子：路、裝飾、要守的古蹟
  const blockedCells = map => {
    const set = new Set(), add = (u, v) => set.add(u + ',' + v);
    for (const p of map.paths) for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]], n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      for (let k = 0; k <= n; k++) add(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n);
    }
    for (const [, u, v] of map.decor) add(u, v);
    const [gu, gv] = map.goal;
    for (let u = Math.floor(gu); u <= Math.ceil(gu); u++) for (let v = Math.floor(gv); v <= Math.ceil(gv); v++) add(u, v);
    return set;
  };

  const readWave = text => text.split(' ').flatMap(part => {
    const [, kind, n, gap, start] = part.match(/^([a-zA-Z])(\d+)(?:@([\d.]+))?(?:\+([\d.]+))?$/);
    return [...Array(+n)].map((_, i) => ({ kind, at: +(start || 0) + i * +(gap || 1) }));
  }).sort((a, b) => a.at - b.at);
  // 守完最後一波還想玩，就照波數自動出題
  const endlessWave = n => {
    const sets = ['h{a}@.4 b{c}@1.4+3', 'r{a}@.3 o{d}@3+2', 'p{b}@.6 m{b}@.5+4', 'd{b}@.8 r{b}@.35+5', 'b{c}@1.1 p{b}@.6+3 o{d}@3+5'];
    const count = { a: 14 + n, b: 8 + Math.floor(n * .7), c: 4 + Math.floor(n * .5), d: 2 + Math.floor(n / 5) };
    return sets[n % 5].replace(/\{(\w)\}/g, (_, k) => count[k]) + (n % 5 === 4 ? ' ' + 'NTK'[Math.floor(n / 5) % 3] + '1+6' : '');
  };

  function create(index, mode = 'family', random = Math.random) {
    const map = MAPS[index], m = MODES[mode];
    return {
      map, index, mode, random, time: 0, events: [], tracks: map.paths.map(track), blocked: blockedCells(map),
      skies: map.paths.map(p => track([p[0], map.goal])),
      coins: map.coins + m.coins, hearts: m.hearts, maxHearts: m.hearts, broken: 0,
      wave: 0, waves: map.waves.length, queue: [], waveTime: 0, active: false, rest: 0, endless: false,
      monsters: [], snacks: [], shots: [], pools: [], bags: [], nextId: 1,
      roarWait: 0, feastWait: 0, full: 0, state: 'play',
    };
  }
  const tier = s => SNACKS[s.kind].tiers[s.tier];
  const canBuild = (g, u, v) => u >= 0 && v >= 0 && u < LONG && v < SHORT && !g.blocked.has(u + ',' + v) && !g.snacks.some(s => s.cu === u && s.cv === v);
  function build(g, kind, u, v) {
    const cost = SNACKS[kind].tiers[0].cost;
    if (!g.map.bag.includes(kind) || g.coins < cost || !canBuild(g, u, v)) return null;
    g.coins -= cost;
    const s = { id: g.nextId++, kind, tier: 0, cu: u, cv: v, u: u + .5, v: v + .5, wait: .3, spent: cost, scare: 0, aim: 'front', count: 0, act: 9, look: 0 };
    g.snacks.push(s); g.events.push({ type: 'build', s }); return s;
  }
  // 一、二級只有一條路；三級可以選兩種絕招
  const upgrades = s => s.tier < 2 ? [s.tier + 1] : s.tier === 2 ? [3, 4] : [];
  function upgrade(g, s, to = upgrades(s)[0]) {
    if (!upgrades(s).includes(to)) return false;
    const cost = SNACKS[s.kind].tiers[to].cost;
    if (g.coins < cost) return false;
    g.coins -= cost; s.spent += cost; s.tier = to; g.events.push({ type: 'upgrade', s }); return true;
  }
  const refund = s => Math.floor(s.spent * .7);
  function sell(g, s) { g.coins += refund(s); g.snacks = g.snacks.filter(x => x !== s); g.events.push({ type: 'sell', s }); }

  const waveText = (g, n = g.wave) => n < g.waves ? g.map.waves[n] : endlessWave(n);
  const canCall = g => g.state === 'play' && !g.queue.length && (g.wave < g.waves || g.endless);
  function callWave(g) {
    if (!canCall(g)) return false;
    if (g.rest > 0 && g.mode === 'duty') { const extra = Math.round(g.rest); g.coins += extra; if (extra) g.events.push({ type: 'early', coins: extra }); }
    g.queue = readWave(waveText(g)); g.waveTime = 0; g.wave++; g.active = true; g.rest = 0; g.sent = 0;
    g.events.push({ type: 'wave', n: g.wave, boss: g.queue.some(q => MONSTERS[q.kind].boss) }); return true;
  }
  const needOf = (g, kind) => {
    const n = g.wave - 1, late = Math.max(0, g.wave - g.waves);
    return MONSTERS[kind].need * g.map.k * MODES[g.mode].need * (1 + n * .13) * 1.09 ** late;
  };
  function spawn(g, kind, lane, d = 0) {
    const info = MONSTERS[kind], t = info.fly ? g.skies[lane] : g.tracks[lane];
    const m = { id: g.nextId++, kind, info, lane, t, d, need: needOf(g, kind), fed: 0, slow: 0, chill: 0, stop: 0, rush: 0, warm: 0, warmT: 0, yum: 0, pushWait: 0, trick: (info.roar || info.gust || info.call || 3) * .6, ...along(t, d), hurt: 9 };
    g.monsters.push(m); return m;
  }
  const left = m => m.t.long - m.d;

  // 餵食。大份的不怕挑食，愛文芒果讓牠吃得更飽
  function feed(g, m, amount, { pierce = false } = {}) {
    if (m.gone) return;
    if (m.info.picky && !pierce) amount = Math.max(amount * .2, amount - m.info.picky * g.map.k * (1 + g.wave * .05));
    if (m.chill > 0 && m.yum) amount *= 1 + m.yum;
    m.fed += amount; m.hurt = 0;
    if (m.fed < m.need) return;
    m.gone = true; g.full++; g.coins += m.info.coin;
    g.events.push({ type: 'full', m });
    if (m.info.split) for (let i = 0; i < m.info.split; i++) spawn(g, 's', m.lane, Math.max(0, m.d - i * .35 + .2));
    if (m.kind !== 's' && g.random() < MODES[g.mode].bag) g.bags.push({ id: g.nextId++, u: m.u, v: m.v, left: BAG_LIFE, coins: m.info.boss ? 60 : 12 });
  }
  const inRange = (g, s, r, air) => g.monsters.filter(m => !m.gone && (air || !m.info.fly) && dist(m, s) <= r + .15 && m.d > .4);
  const pick = (list, aim) => list.sort((a, b) => aim === 'hungry' ? (b.need - b.fed) - (a.need - a.fed) || left(a) - left(b) : left(a) - left(b));

  function serve(g, s) {
    const t = tier(s), info = SNACKS[s.kind];
    let list = inRange(g, s, t.range, info.air);
    if (t.near) list = list.filter(m => dist(m, s) >= t.near);
    if (!list.length) return false;
    pick(list, s.aim);
    const first = list[0]; s.look = Math.atan2(first.v - s.v, first.u - s.u);
    if (s.kind === 'shrimp') for (const m of list.slice(0, t.shots || 1)) g.shots.push({ kind: 'roll', u: s.u, v: s.v, from: s, m, feed: t.feed, pierce: t.pierce, speed: 9, big: s.tier === 4 });
    if (s.kind === 'beef') for (const m of list) { feed(g, m, t.feed); if (t.warm) { m.warm = t.warm; m.warmT = 4; } }
    if (s.kind === 'fish') for (const m of list) {
      const turn = Math.abs(Math.atan2(Math.sin(Math.atan2(m.v - s.v, m.u - s.u) - s.look), Math.cos(Math.atan2(m.v - s.v, m.u - s.u) - s.look)));
      if (!t.round && turn > 1.4) continue;
      feed(g, m, t.feed);
      if (!m.info.boss && m.pushWait <= 0) { m.d = Math.max(.5, m.d - t.push / Math.sqrt(m.info.size)); m.pushWait = 1.6; }
    }
    if (s.kind === 'ice') {
      s.count++; const stop = t.freeze && s.count % 3 === 0;
      for (const m of list) { m.slow = Math.max(m.chill > 0 ? m.slow : 0, m.info.boss ? t.slow * .5 : t.slow); m.chill = t.chill; if (t.yum) m.yum = t.yum; if (stop) m.stop = Math.max(m.stop, m.info.boss ? .3 : t.freeze); feed(g, m, t.feed); }
      if (stop) g.events.push({ type: 'freeze', s });
    }
    if (s.kind === 'toast') {
      // 丟到牠等一下會走到的地方
      const time = .75, go = along(first.t, Math.min(first.t.long, first.d + pace(first) * time));
      g.shots.push({ kind: 'toast', u: s.u, v: s.v, from: s, a: { u: s.u, v: s.v }, b: go, t: 0, time, feed: t.feed, splash: t.splash, pool: t.pool, big: s.tier === 4 });
    }
    s.act = 0; g.events.push({ type: 'serve', s }); return true;
  }
  const pace = m => m.stop > 0 ? 0 : m.info.speed * (m.chill > 0 ? 1 - m.slow : 1) * (m.rush > 0 ? 1.6 : 1) * (m.mud ? .6 : 1);

  function trick(g, m) {
    if (m.info.sour) for (const x of g.monsters) if (x !== m && !x.gone && dist(x, m) < 1.8) x.fed = Math.max(0, x.fed - x.need * (x.info.boss ? .01 : m.info.sour));
    if (m.info.roar) for (const s of g.snacks) if (dist(s, m) < 2.4) s.scare = 2;
    if (m.info.gust) for (const x of g.monsters) x.rush = 3;
    if (m.info.call) for (let i = 0; i < 3; i++) spawn(g, 'h', m.lane, Math.max(0, m.d - .4 - i * .4));
    g.events.push({ type: 'trick', m });
  }

  function step(g, dt) {
    if (g.state !== 'play') return;
    g.time += dt; g.roarWait = Math.max(0, g.roarWait - dt); g.feastWait = Math.max(0, g.feastWait - dt);
    if (g.queue.length) {
      g.waveTime += dt;
      while (g.queue.length && g.queue[0].at <= g.waveTime) spawn(g, g.queue.shift().kind, g.sent++ % g.map.paths.length);
    }
    for (const p of g.pools) p.left -= dt;
    g.pools = g.pools.filter(p => p.left > 0);
    for (const b of g.bags) b.left -= dt;
    g.bags = g.bags.filter(b => b.left > 0);

    for (const m of [...g.monsters]) {
      if (m.gone) continue;
      m.hurt += dt; m.pushWait -= dt; m.mud = false;
      if (!m.info.fly) for (const p of g.pools) if (dist(p, m) < p.r) { m.mud = true; feed(g, m, p.feed * dt, { pierce: true }); }
      if (m.warmT > 0) { m.warmT -= dt; feed(g, m, m.warm * dt, { pierce: true }); }
      if (m.gone) continue;
      m.d += pace(m) * dt; m.stop -= dt; m.chill -= dt; m.rush -= dt;
      if (m.info.sour || m.info.roar || m.info.gust || m.info.call) { m.trick -= dt; if (m.trick <= 0 && m.d > 1) { m.trick = m.info.roar || m.info.gust || m.info.call || 3; trick(g, m); } }
      Object.assign(m, along(m.t, Math.min(m.d, m.t.long)));
      if (m.d >= m.t.long) {
        m.gone = true; g.hearts -= m.info.bite; g.events.push({ type: 'bite', m });
        if (g.hearts <= 0) {
          if (g.mode === 'family') { g.broken++; g.hearts = g.maxHearts; g.events.push({ type: 'mend' }); }
          else { g.hearts = 0; g.state = 'lost'; g.events.push({ type: 'lost' }); return; }
        }
      }
    }
    for (const s of g.snacks) { s.boost = 0; s.act += dt; if (s.scare > 0) s.scare -= dt; }
    for (const s of g.snacks) if (s.kind === 'tea' && s.scare <= 0) for (const x of g.snacks) if (x.kind !== 'tea' && dist(x, s) <= tier(s).range) x.boost = Math.max(x.boost, tier(s).boost);
    for (const s of g.snacks) {
      if (s.kind === 'tea' || s.scare > 0) continue;
      s.wait -= dt * (1 + s.boost);
      if (s.wait <= 0) s.wait = serve(g, s) ? tier(s).gap : .08;
    }
    for (const b of g.shots) {
      if (b.kind === 'roll') {
        const far = dist(b, b.m), go = b.speed * dt;
        if (b.m.gone) b.done = true;
        else if (far <= go) { b.done = true; g.events.push({ type: 'hit', u: b.m.u, v: b.m.v, big: b.big }); feed(g, b.m, b.feed, b); }
        else { b.u += (b.m.u - b.u) / far * go; b.v += (b.m.v - b.v) / far * go; }
      } else {
        b.t += dt / b.time; const k = Math.min(1, b.t); b.u = b.a.u + (b.b.u - b.a.u) * k; b.v = b.a.v + (b.b.v - b.a.v) * k;
        if (b.t >= 1) {
          b.done = true; g.events.push({ type: 'splash', u: b.u, v: b.v, r: b.splash });
          for (const m of inRange(g, b, b.splash, false)) feed(g, m, b.feed);
          if (b.pool) g.pools.push({ u: b.u, v: b.v, r: .95, feed: b.pool, left: 3, life: 3 });
        }
      }
    }
    g.shots = g.shots.filter(b => !b.done);
    g.monsters = g.monsters.filter(m => !m.gone);

    if (g.active && !g.queue.length && !g.monsters.length) {
      g.active = false;
      const income = 18 + g.wave * 4 + g.snacks.reduce((n, s) => n + (tier(s).income || 0), 0);
      g.coins += income; g.events.push({ type: 'clear', coins: income });
      if (g.wave >= g.waves && !g.endless) { g.state = 'won'; g.events.push({ type: 'won' }); return; }
      g.rest = REST;
    }
    // 大人挑戰休息 20 秒自動開始；親子模式等你按
    if (!g.active && g.rest > 0 && g.mode === 'duty') { g.rest -= dt; if (g.rest <= 0) callWave(g); }
  }

  // 小朋友的工作：點妖怪餵花生糖（只有親子模式）
  function candy(g, m) { if (g.mode !== 'family' || m.gone) return false; g.events.push({ type: 'candy', m }); feed(g, m, m.info.boss ? m.need * .006 : Math.max(8, m.need * .1), { pierce: true }); return true; }
  function openBag(g, b) { if (!g.bags.includes(b)) return; g.bags = g.bags.filter(x => x !== b); g.coins += b.coins; g.events.push({ type: 'bag', b }); }
  function roar(g) {
    if (g.roarWait > 0 || g.state !== 'play') return false;
    g.roarWait = ROAR_WAIT; for (const m of g.monsters) m.stop = Math.max(m.stop, m.info.boss ? 1.5 : 3.5);
    g.events.push({ type: 'roar' }); return true;
  }
  function feast(g, u, v) {
    if (g.feastWait > 0 || g.state !== 'play') return false;
    g.feastWait = FEAST_WAIT; g.events.push({ type: 'feast', u, v, r: FEAST_RANGE });
    for (const m of [...g.monsters]) if (dist(m, { u, v }) <= FEAST_RANGE + .2) feed(g, m, m.info.boss ? m.need * .1 : 60 + m.need * .4, { pierce: true });
    return true;
  }
  const stars = g => g.state !== 'won' && !g.endless ? 0 : g.broken ? 1 : g.hearts >= g.maxHearts * .9 ? 3 : g.hearts >= g.maxHearts * .5 ? 2 : 1;
  const goOn = g => { g.endless = true; g.state = 'play'; g.rest = REST; };

  // 每守完一波記一次，離開後能從下一波接著守。守完或進入無盡模式就不用記
  const pack = g => g.state === 'play' && !g.endless && !g.active && g.wave ? { i: g.index, mode: g.mode, wave: g.wave, coins: g.coins, hearts: g.hearts, broken: g.broken, full: g.full, snacks: g.snacks.map(s => [s.kind, s.cu, s.cv, s.tier, s.spent, s.aim]) } : null;
  // 存檔讀不懂就回傳 null，從頭開始
  function unpack(r, random) {
    try {
      const g = create(r.i, r.mode, random), num = (v, max) => { if (!Number.isInteger(v) || v < 0 || v > max) throw 0; return v; };
      for (const [kind, u, v, t, spent, aim] of r.snacks) {
        if (!g.map.bag.includes(kind) || !SNACKS[kind].tiers[t] || !canBuild(g, num(u, LONG), num(v, SHORT))) return null;
        g.coins = SNACKS[kind].tiers[0].cost; Object.assign(build(g, kind, u, v), { tier: t, spent: num(spent, 1e6), aim: aim === 'hungry' ? 'hungry' : 'front' });
      }
      g.events.length = 0;
      return Object.assign(g, { wave: num(r.wave, g.waves - 1), coins: num(r.coins, 1e6), hearts: num(r.hearts, g.maxHearts), broken: num(r.broken, 1e6), full: num(r.full, 1e6), rest: REST });
    } catch { return null; }
  }

  return { MODES, pack, unpack, ROAR_WAIT, FEAST_WAIT, FEAST_RANGE, REST, BAG_LIFE, create, step, tier, canBuild, build, upgrades, upgrade, refund, sell, canCall, callWave, waveText, readWave, candy, openBag, roar, feast, stars, goOn, along, track, dist };
})();
if (typeof module !== 'undefined') module.exports = RULES;
