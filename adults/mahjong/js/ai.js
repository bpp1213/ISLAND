// 電腦對手。只看自己的手牌和桌面上看得到的牌，不偷看別人的手牌或牌牆。
(function (root) {
  'use strict';
  const MJ = root.MJ || require('./rules.js');
  // 三種個性：call 多愛吃碰、safe 多怕放槍、flush 多愛做一色
  const STYLES = { fast: { call: 1, safe: .7, flush: 0 }, big: { call: .7, safe: .8, flush: 1 }, calm: { call: .5, safe: 1.6, flush: .2 }, guide: { call: .8, safe: 1, flush: 0 } };

  // ---- 向聽數：還差幾張才聽牌（0 = 已聽牌，-1 = 已胡） ----
  // 每個花色各算一張表：table[有沒有眼 * 6 + 面子數] = 最多幾個搭子
  const memo = new Map(), W = 12;
  function table(c, seq) {
    let key = seq ? 1 : 2;
    for (let i = 0; i < c.length; i++) key = key * 5 + c[i];
    const hit = memo.get(key); if (hit) return hit;
    const best = new Int8Array(W).fill(-1);
    let i = 0; while (i < c.length && !c[i]) i++;
    if (i === c.length) best[0] = 0;
    else {
      const run = i < c.length - 2 && seq;
      const take = (tiles, p, m, t) => {
        tiles.forEach(k => c[k]--); const r = table(c, seq); tiles.forEach(k => c[k]++);
        for (let q = 0; q + p < 2; q++) for (let n = 0; n + m < 6; n++) {
          const v = r[q * 6 + n]; if (v >= 0 && v + t > best[(q + p) * 6 + n + m]) best[(q + p) * 6 + n + m] = v + t;
        }
      };
      take([i], 0, 0, 0);
      if (c[i] >= 3) take([i, i, i], 0, 1, 0);
      if (c[i] >= 2) { take([i, i], 1, 0, 0); take([i, i], 0, 0, 1); }
      if (run && c[i + 1] && c[i + 2]) take([i, i + 1, i + 2], 0, 1, 0);
      if (seq && i < c.length - 1 && c[i + 1]) take([i, i + 1], 0, 0, 1);
      if (run && c[i + 2]) take([i, i + 2], 0, 0, 1);
    }
    if (memo.size > 150000) memo.clear();
    memo.set(key, best);
    return best;
  }
  function join(a, b) {
    const r = new Int8Array(W).fill(-1);
    for (let i = 0; i < W; i++) if (a[i] >= 0) for (let j = 0; j < W; j++) {
      if (b[j] < 0) continue;
      const p = (i >= 6) + (j >= 6), m = i % 6 + j % 6; if (p > 1 || m > 5) continue;
      if (a[i] + b[j] > r[p * 6 + m]) r[p * 6 + m] = a[i] + b[j];
    }
    return r;
  }
  function finishTable(r, need) {
    let sh = 99;
    for (let i = 0; i < W; i++) if (r[i] >= 0 && i % 6 <= need) sh = Math.min(sh, 2 * (need - i % 6) - Math.min(r[i], need - i % 6) - (i >= 6));
    return sh;
  }
  const parts = c => [table(c.slice(0, 9), true), table(c.slice(9, 18), true), table(c.slice(18, 27), true), table(c.slice(27, 34), false)];
  function shanten(hand, melds) { const p = parts(MJ.countsOf(hand)); return finishTable(join(join(p[0], p[1]), join(p[2], p[3])), 5 - melds); }

  // ---- 看得到的牌 ----
  function seen(s, seat) {
    const v = new Array(34).fill(0), add = t => { if (t < 34) v[t]++; };
    s.players[seat].hand.forEach(add);
    s.players.forEach((p, i) => {
      p.river.forEach(add);
      p.melds.forEach(m => {
        if (m.k === 'chi') { add(m.t); add(m.t + 1); add(m.t + 2); }
        else if (m.k === 'ankan' && i !== seat) return; // 別人的暗槓蓋著
        else for (let n = 0; n < (m.k === 'pon' ? 3 : 4); n++) add(m.t);
      });
    });
    return v;
  }
  // 對每一種打法算：打完的向聽數、能進步的牌還剩幾張
  function discards(hand, melds, vis) {
    const c = MJ.countsOf(hand), need = 5 - melds, out = [];
    for (let t = 0; t < 34; t++) if (c[t]) {
      c[t]--;
      const p = parts(c), sh = finishTable(join(join(p[0], p[1]), join(p[2], p[3])), need);
      out.push({ t, sh, p, c: c.slice(), live: 0 });
      c[t]++;
    }
    const min = Math.min(...out.map(d => d.sh));
    for (const d of out) {
      if (d.sh > min + 1) continue;
      const g = d.p, rest = [join(join(g[1], g[2]), g[3]), join(join(g[0], g[2]), g[3]), join(join(g[0], g[1]), g[3]), join(join(g[0], g[1]), g[2])];
      for (let u = 0; u < 34; u++) {
        const left = 4 - vis[u]; if (left <= 0) continue;
        const k = u < 27 ? Math.floor(u / 9) : 3, x = d.c.slice(k * 9, Math.min(34, k * 9 + 9)); x[u - k * 9]++;
        if (finishTable(join(table(x, k < 3), rest[k]), need) < d.sh) d.live += left;
      }
    }
    return out;
  }

  // ---- 危險度 ----
  function threats(s, seat) {
    return [0, 1, 2, 3].filter(i => i !== seat).map(i => {
      const p = s.players[i], open = p.melds.length, turns = p.river.length;
      const suits = new Set(p.melds.filter(m => m.t < 27).map(m => MJ.suitOf(m.t)));
      return { i, level: Math.min(1, [.05, .12, .3, .6, .95, 1][open] + turns * .035), suit: open >= 2 && suits.size === 1 ? [...suits][0] : -1, river: p.river };
    });
  }
  function danger(t, list, vis) {
    let sum = 0;
    for (const o of list) {
      let r = t >= 27 ? [1, .9, .5, .15, 0][vis[t]] : t % 9 === 0 || t % 9 === 8 ? .6 : t % 9 === 1 || t % 9 === 7 ? .85 : 1.1;
      if (o.river.slice(-6).includes(t)) r *= .15; else if (o.river.includes(t)) r *= .5;
      if (o.suit >= 0 && t < 27) r *= MJ.suitOf(t) === o.suit ? 1.5 : .4;
      sum += r * o.level;
    }
    return sum;
  }
  function flushSuit(p) { // 手上某一花色加字牌夠多，就考慮做一色
    const n = [0, 0, 0]; let honors = 0;
    p.hand.forEach(t => t < 27 ? n[MJ.suitOf(t)]++ : honors++);
    p.melds.forEach(m => m.t < 27 ? n[MJ.suitOf(m.t)] += 3 : honors += 3);
    const k = n.indexOf(Math.max(...n));
    return p.melds.every(m => m.t >= 27 || MJ.suitOf(m.t) === k) && n[k] >= 6 && n[k] + honors >= 10 ? k : -1;
  }

  function rankDiscards(s, seat, style, level) {
    const p = s.players[seat], vis = seen(s, seat), list = discards(p.hand, p.melds.length, vis), th = threats(s, seat), y = STYLES[style];
    const min = Math.min(...list.map(d => d.sh)), k = y.flush ? flushSuit(p) : -1, c = MJ.countsOf(p.hand), wind = MJ.windOf(s, seat);
    // 離聽牌越遠，越該閃避；已聽牌就往前衝
    const care = level < 1 ? 0 : y.safe * (level > 1 ? 1 : .6) * [6, 16, 34, 50][Math.min(3, Math.max(0, min))];
    for (const d of list) {
      const t = d.t;
      d.risk = danger(t, th, vis);
      d.value = -d.sh * 60 + d.live * (d.sh ? 1 : 3) - d.risk * care;
      if (t >= 31 || t === 27 + wind || t === 27 + s.round) d.value -= c[t] === 2 ? 14 : 1.5; // 有台的字留一下
      if (k >= 0 && y.flush && t < 27 && MJ.suitOf(t) !== k) d.value += 45 * y.flush;
      if (k >= 0 && y.flush && t >= 27 && c[t] > 1) d.value -= 20 * y.flush;
    }
    return list.sort((a, b) => b.value - a.value);
  }

  function claim(s, seat, o, style, level, rng) {
    const p = s.players[seat], t = s.last.t, y = STYLES[style], pass = { type: 'pass' };
    if (o.win) return { type: 'win' };
    if (level < 1 && rng() < .4) return pass;
    const now = shanten(p.hand, p.melds.length), k = y.flush ? flushSuit(p) : -1, vis = seen(s, seat), tries = [];
    const after = (type, a, use) => {
      const h = p.hand.slice(); use.forEach(u => h.splice(h.indexOf(u), 1));
      const d = discards(h, p.melds.length + 1, vis), sh = Math.min(...d.map(x => x.sh));
      tries.push({ a: { type, t: a }, sh, live: Math.max(...d.filter(x => x.sh === sh).map(x => x.live)) });
    };
    if (o.kong && shanten(p.hand.filter(u => u !== t), p.melds.length + 1) <= now) return { type: 'kong' };
    if (o.pon) after('pon', t, [t, t]);
    for (const a of o.chi) after('chi', a, [a, a + 1, a + 2].filter(u => u !== t));
    tries.sort((a, b) => a.sh - b.sh || b.live - a.live);
    const b = tries[0]; if (!b) return pass;
    if (k >= 0 && y.flush >= 1 && t < 27 && MJ.suitOf(t) !== k) return pass;
    const good = b.a.type === 'pon' && (t >= 31 || t === 27 + s.round || t === 27 + MJ.windOf(s, seat));
    if (good && b.sh <= now) return b.a;
    if (b.sh >= now) return pass;
    // 個性越穩，越想保留門清，只在快聽牌或已經吃碰過時才動
    if (y.call < .6 && !p.melds.length && now > 2 && s.players.every(q => q.river.length < 8)) return pass;
    return b.a;
  }

  function choose(s, seat, style, level, rng) {
    const o = MJ.options(s, seat);
    if (s.phase === 'claim') return claim(s, seat, o, style, level, rng);
    if (o.win) return { type: 'win' };
    const p = s.players[seat], now = o.kongs.length ? shanten(p.hand, p.melds.length) : 0;
    for (const k of o.kongs) {
      const rest = p.hand.slice(); if (k.type === 'add') rest.splice(rest.indexOf(k.t), 1);
      const h = k.type === 'ankan' ? p.hand.filter(t => t !== k.t) : rest;
      if (shanten(h, p.melds.length + (k.type === 'ankan' ? 1 : 0)) <= now) return k;
    }
    const list = rankDiscards(s, seat, style, level);
    if (level < 1 && rng() < .3) return { type: 'discard', t: list[Math.min(list.length - 1, 1 + Math.floor(rng() * 2))].t };
    return { type: 'discard', t: list[0].t };
  }
  // 給玩家的提示
  function advise(s, seat) {
    const o = MJ.options(s, seat);
    if (s.phase === 'claim') return claim(s, seat, o, 'guide', 2, Math.random);
    const a = choose(s, seat, 'guide', 2, Math.random);
    if (a.type !== 'discard') return a;
    const list = rankDiscards(s, seat, 'guide', 2), d = list[0], min = Math.min(...list.map(x => x.sh));
    return { type: 'discard', t: d.t, sh: d.sh, live: d.live, safe: d.sh > min };
  }
  // 打出某張後聽哪些牌，各剩幾張
  function readyAfter(s, seat, t) {
    const h = s.players[seat].hand.slice(); if (t !== undefined) h.splice(h.lastIndexOf(t), 1);
    const vis = seen(s, seat);
    return MJ.waits(h).map(w => ({ t: w, left: Math.max(0, 4 - vis[w]) }));
  }
  root.MJAI = { shanten, discards, seen, choose, advise, readyAfter };
  if (typeof module !== 'undefined') module.exports = root.MJAI;
})(typeof self !== 'undefined' ? self : globalThis);
