// 台灣 16 張麻將的規則：牌、胡牌判斷、算台、一局的流程。這裡沒有畫面，也不碰存檔。
//
// 牌用數字表示：0-8 萬、9-17 筒、18-26 條、27-30 東南西北、31 中、32 發、33 白、34-37 春夏秋冬、38-41 梅蘭竹菊。
// 座位 0 是玩家，1 下家、2 對家、3 上家，出牌順序 0 → 1 → 2 → 3。
(function (root) {
  'use strict';
  const NUM = '一二三四五六七八九', SUIT = '萬筒條', WINDS = '東南西北';
  const HONORS = ['東', '南', '西', '北', '紅中', '青發', '白板'], FLOWERS = ['春', '夏', '秋', '冬', '梅', '蘭', '竹', '菊'];
  const KEEP = 16; // 鐵八墩：最後 16 張不摸，每槓一次多留一張
  const isFlower = t => t >= 34, isHonor = t => t >= 27 && t < 34, suitOf = t => t < 27 ? Math.floor(t / 9) : 3;
  const name = t => t < 27 ? NUM[t % 9] + SUIT[suitOf(t)] : t < 34 ? HONORS[t - 27] : FLOWERS[t - 34];
  const countsOf = list => { const c = new Array(34).fill(0); for (const t of list) c[t]++; return c; };
  const sortHand = h => h.sort((a, b) => a - b);

  function shuffled(rng) {
    const w = [];
    for (let t = 0; t < 34; t++) w.push(t, t, t, t);
    for (let t = 34; t < 42; t++) w.push(t);
    for (let i = w.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [w[i], w[j]] = [w[j], w[i]]; }
    return w;
  }

  // ---- 胡牌判斷 ----
  // 列出所有「n 組面子＋一對眼」的拆法
  function decompose(counts) {
    const c = counts.slice(), out = [], sets = [];
    const walk = (i, pair) => {
      while (i < 34 && !c[i]) i++;
      if (i === 34) { out.push({ pair, sets: sets.slice() }); return; }
      if (c[i] >= 3) { c[i] -= 3; sets.push({ k: 'pon', t: i }); walk(i, pair); sets.pop(); c[i] += 3; }
      if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) {
        c[i]--; c[i + 1]--; c[i + 2]--; sets.push({ k: 'chi', t: i }); walk(i, pair); sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
      }
    };
    if (c.reduce((a, b) => a + b, 0) % 3 !== 2) return out;
    for (let p = 0; p < 34; p++) if (c[p] >= 2) { c[p] -= 2; walk(0, p); c[p] += 2; }
    return out;
  }
  function complete(c, i) { // 只問「能不能全部拆成面子」
    while (i < 34 && !c[i]) i++;
    if (i === 34) return true;
    if (c[i] >= 3) { c[i] -= 3; const ok = complete(c, i); c[i] += 3; if (ok) return true; }
    if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) {
      c[i]--; c[i + 1]--; c[i + 2]--; const ok = complete(c, i); c[i]++; c[i + 1]++; c[i + 2]++; if (ok) return true;
    }
    return false;
  }
  function isWin(hand) {
    if (hand.length % 3 !== 2) return false;
    const c = countsOf(hand);
    for (let p = 0; p < 34; p++) if (c[p] >= 2) { c[p] -= 2; const ok = complete(c, 0); c[p] += 2; if (ok) return true; }
    return false;
  }
  function waits(hand) {
    const c = countsOf(hand), out = [];
    for (let t = 0; t < 34; t++) {
      const near = c[t] || (t < 27 && [-2, -1, 1, 2].some(d => suitOf(t + d) === suitOf(t) && t + d >= 0 && c[t + d]));
      if (near && c[t] < 4 && isWin(hand.concat(t))) out.push(t);
    }
    return out;
  }

  // ---- 算台 ----
  // x: {hand 不含胡的那張, win, melds, flowers, self 自摸, wind 門風, round 圈風, rob 搶槓, kong 槓上開花, last 最後一張, first 天胡/地胡}
  // 有多種拆法時取台數最高的。沒胡回傳 null。莊家台另外算，因為每家不同。
  function score(x) {
    const all = decompose(countsOf(x.hand.concat(x.win)));
    if (!all.length) return null;
    const w = waits(x.hand);
    let best = null;
    for (const d of all) { const items = itemsFor(x, d, w), tai = sum(items); if (!best || tai > best.tai) best = { tai, items }; }
    return best;
  }
  const sum = items => items.reduce((a, i) => a + i[1], 0);
  function itemsFor(x, d, w) {
    const out = [], add = (n, v) => out.push([n, v]);
    const pungs = x.melds.filter(m => m.k !== 'chi').map(m => m.t).concat(d.sets.filter(s => s.k === 'pon').map(s => s.t));
    const chis = x.melds.filter(m => m.k === 'chi').length + d.sets.filter(s => s.k === 'chi').length;
    const closed = x.melds.every(m => m.k === 'ankan'), begged = x.melds.length === 5 && x.melds.every(m => m.k !== 'ankan');
    const tiles = [d.pair, ...pungs, ...x.melds.filter(m => m.k === 'chi').map(m => m.t), ...d.sets.map(s => s.t)];
    const suits = new Set(tiles.filter(t => t < 27).map(suitOf)), honors = tiles.some(isHonor);

    if (x.first) add(x.wind === 0 ? '天胡' : '地胡', 16);
    else if (closed && x.self) add('門清自摸', 3);
    else { if (closed) add('門清', 1); if (x.self && !begged) add('自摸', 1); }
    if (begged) { if (x.self) { add('自摸', 1); add('半求人', 1); } else add('全求人', 2); }
    else if (w.length === 1 && !x.first) add('獨聽', 1);
    if (x.rob) add('搶槓', 1);
    if (x.kong) add('槓上開花', 1);
    if (x.last) add(x.self ? '海底撈月' : '河底撈魚', 1);

    const winds = pungs.filter(t => t >= 27 && t < 31), dragons = pungs.filter(t => t >= 31 && t < 34);
    if (winds.length === 4) add('大四喜', 16);
    else if (winds.length === 3 && d.pair >= 27 && d.pair < 31) add('小四喜', 8);
    else {
      if (winds.includes(27 + x.round)) add('圈風 ' + WINDS[x.round], 1);
      if (winds.includes(27 + x.wind)) add('門風 ' + WINDS[x.wind], 1);
    }
    if (dragons.length === 3) add('大三元', 8);
    else if (dragons.length === 2 && d.pair >= 31) add('小三元', 4);
    else dragons.forEach(t => add(name(t), 1));

    for (const base of [34, 38]) {
      const got = x.flowers.filter(f => f >= base && f < base + 4);
      if (got.length === 4) add('花槓 ' + FLOWERS.slice(base - 34, base - 30).join(''), 2);
      else if (got.includes(base + x.wind)) add('正花 ' + name(base + x.wind), 1);
    }

    // 別人打的牌湊成的刻子不算暗刻，除非那張也能算進順子
    const taken = !x.self && !d.sets.some(s => s.k === 'chi' && x.win >= s.t && x.win <= s.t + 2) && d.pair !== x.win;
    const hidden = x.melds.filter(m => m.k === 'ankan').length + d.sets.filter(s => s.k === 'pon' && !(taken && s.t === x.win)).length;
    if (hidden === 3) add('三暗刻', 2); if (hidden === 4) add('四暗刻', 5); if (hidden === 5) add('五暗刻', 8);

    if (!suits.size) add('字一色', 16);
    else {
      if (!chis) add('碰碰胡', 4);
      if (suits.size === 1) honors ? add('混一色', 4) : add('清一色', 8);
    }
    const open = d.sets.some(s => s.k === 'chi' && ((x.win === s.t && s.t % 9 !== 6) || (x.win === s.t + 2 && s.t % 9 !== 0)));
    if (!pungs.length && !honors && !x.flowers.length && !x.self && w.length > 1 && open) add('平胡', 2);
    return out;
  }

  // ---- 牌局 ----
  function newGame(opt, rng) {
    const first = Math.floor(rng() * 4);
    const s = { v: 1, rounds: opt.rounds || 1, level: opt.level || 1, base: 100, unit: 20, scores: [2000, 2000, 2000, 2000], first, dealer: first, round: 0, streak: 0, no: 0, over: false };
    startHand(s, rng);
    return s;
  }
  function startHand(s, rng) {
    Object.assign(s, { no: s.no + 1, wall: shuffled(rng), kongs: 0, calls: 0, turn: s.dealer, phase: 'act', drawn: null, afterKong: false, called: false, last: null, recent: -1, pending: {}, answers: {}, result: null, log: [] });
    s.players = [0, 1, 2, 3].map(() => ({ hand: [], melds: [], flowers: [], river: [], passed: false }));
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) for (let n = 0; n < 4; n++) s.players[(s.dealer + i) % 4].hand.push(s.wall.pop());
    for (let i = 0; i < 4 && !s.result; i++) { // 開局補花
      const seat = (s.dealer + i) % 4, p = s.players[seat];
      for (let k; !s.result && (k = p.hand.findIndex(isFlower)) >= 0;) { const f = p.hand.splice(k, 1)[0]; p.hand.push(s.wall.shift()); flower(s, seat, f); }
    }
    s.players.forEach(p => sortHand(p.hand));
    if (!s.result) draw(s, s.dealer, false);
    return s.log;
  }
  const reserve = s => KEEP + s.kongs, left = s => Math.max(0, s.wall.length - reserve(s));
  const windOf = (s, seat) => (seat - s.dealer + 4) % 4;
  const say = (s, e) => s.log.push(e);

  function flower(s, seat, f) {
    s.players[seat].flowers.push(f); say(s, { e: 'flower', seat, t: f });
    if (s.players[seat].flowers.length === 8) return finish(s, seat, null, { tai: 8, items: [['八仙過海', 8]] }, f);
    const seven = s.players.findIndex(p => p.flowers.length === 7);
    if (seven >= 0 && seven !== seat && s.players[seat].flowers.length === 1) finish(s, seven, seat, { tai: 8, items: [['七搶一', 8]] }, f);
  }
  function draw(s, seat, kong) {
    const p = s.players[seat];
    s.turn = seat; s.last = null; s.pending = {}; s.answers = {}; p.passed = false; s.called = false;
    for (let tail = kong; ; tail = true) {
      if (!left(s)) return exhaust(s);
      const t = tail ? s.wall.shift() : s.wall.pop();
      if (isFlower(t)) { flower(s, seat, t); if (s.result) return; continue; }
      p.hand.push(t); s.drawn = t; s.afterKong = kong; s.phase = 'act'; say(s, { e: 'draw', seat, kong });
      return;
    }
  }
  function exhaust(s) { s.phase = 'end'; s.drawn = null; s.result = { type: 'draw', pays: [0, 0, 0, 0] }; say(s, { e: 'end' }); }

  function judge(s, seat, tile, self) {
    const p = s.players[seat], hand = p.hand.slice();
    if (self) hand.splice(hand.lastIndexOf(tile), 1);
    return score({ hand, win: tile, melds: p.melds, flowers: p.flowers, self, wind: windOf(s, seat), round: s.round,
      rob: !self && !!s.last && s.last.kind === 'add', kong: self && s.afterKong, last: !left(s) && !(s.last && s.last.kind === 'add'),
      first: self && !s.calls && !p.river.length });
  }
  function finish(s, winner, loser, sc, tile) {
    const pays = [0, 0, 0, 0], extra = [0, 0, 0, 0], dealerTai = 1 + 2 * s.streak;
    for (let i = 0; i < 4; i++) {
      if (i === winner || (loser !== null && i !== loser)) continue;
      if (i === s.dealer || winner === s.dealer) extra[i] = dealerTai;
      pays[i] = -(s.base + s.unit * (sc.tai + extra[i])); pays[winner] -= pays[i];
    }
    pays.forEach((v, i) => { s.scores[i] += v; });
    s.phase = 'end'; s.result = { type: 'win', winner, loser, tile, tai: sc.tai, items: sc.items, extra, streak: s.streak, pays };
    say(s, { e: 'win', seat: winner, from: loser, t: tile, self: loser === null });
  }
  function nextHand(s, rng) {
    const r = s.result;
    if (r.type === 'draw' || r.winner === s.dealer) s.streak++;
    else { s.streak = 0; s.dealer = (s.dealer + 1) % 4; if (s.dealer === s.first) s.round++; }
    if (s.round >= s.rounds) { s.over = true; s.round = s.rounds - 1; return []; }
    return startHand(s, rng);
  }

  // 現在這個座位能做什麼。沒得選回傳 null。
  function options(s, seat) {
    const p = s.players[seat];
    if (s.phase === 'act' && s.turn === seat) {
      const c = countsOf(p.hand), kongs = [];
      if (!s.called && s.wall.length > reserve(s) + 1) for (let t = 0; t < 34; t++) {
        if (c[t] === 4) kongs.push({ type: 'ankan', t });
        if (c[t] && p.melds.some(m => m.k === 'pon' && m.t === t)) kongs.push({ type: 'add', t });
      }
      return { win: !s.called && isWin(p.hand), kongs, discard: true };
    }
    return s.phase === 'claim' && s.pending[seat] && !s.answers[seat] ? s.pending[seat] : null;
  }
  function claimsFor(s, seat) {
    const { seat: from, t, kind } = s.last, p = s.players[seat], o = { win: false, pon: false, kong: false, chi: [] };
    if (seat === from) return null;
    o.win = !p.passed && isWin(p.hand.concat(t));
    if (kind !== 'add' && left(s)) {
      const c = countsOf(p.hand);
      o.pon = c[t] >= 2; o.kong = c[t] === 3 && s.wall.length > reserve(s) + 1;
      if (seat === (from + 1) % 4 && t < 27) for (const a of [t - 2, t - 1, t]) {
        if (a >= 0 && suitOf(a) === suitOf(t) && a % 9 < 7 && [a, a + 1, a + 2].every(u => u === t || c[u])) o.chi.push(a);
      }
    }
    return o.win || o.pon || o.kong || o.chi.length ? o : null;
  }
  // 胡 > 碰、槓 > 吃；兩家都能胡時，離放槍的人最近的先胡（截胡）
  const RANK = { win: 30, kong: 20, pon: 20, chi: 10, pass: 0 };
  const rank = (s, seat, type) => type === 'pass' ? 0 : RANK[type] - (seat - s.last.seat + 4) % 4;
  const topRank = (s, seat, o) => rank(s, seat, o.win ? 'win' : o.pon || o.kong ? 'pon' : 'chi');

  function openClaims(s) {
    s.phase = 'claim'; s.pending = {}; s.answers = {};
    for (let i = 0; i < 4; i++) { const o = claimsFor(s, i); if (o) s.pending[i] = o; }
    settle(s);
  }
  function settle(s) {
    let seat = -1, best = 0;
    for (const i in s.answers) { const r = rank(s, +i, s.answers[i].type); if (r > best) { best = r; seat = +i; } }
    for (const i in s.pending) if (!s.answers[i] && topRank(s, +i, s.pending[i]) > best) return;
    const { seat: from, t, kind } = s.last;
    for (const i in s.answers) if (s.pending[i].win && s.answers[i].type !== 'win') s.players[i].passed = true;
    if (seat < 0) {
      if (kind !== 'add') return draw(s, (from + 1) % 4, false);
      const m = s.players[from].melds.find(m => m.k === 'pon' && m.t === t);
      const h = s.players[from].hand; h.splice(h.indexOf(t), 1);
      m.k = 'add'; s.kongs++; s.calls++;
      return draw(s, from, true);
    }
    const a = s.answers[seat], p = s.players[seat];
    if (a.type === 'win') {
      const sc = judge(s, seat, t, false);
      if (kind === 'add') { const h = s.players[from].hand; h.splice(h.indexOf(t), 1); }
      return finish(s, seat, from, sc, t);
    }
    s.players[from].river.pop(); s.recent = -1; s.calls++;
    const use = a.type === 'chi' ? [a.t, a.t + 1, a.t + 2].filter(u => u !== t) : new Array(a.type === 'kong' ? 3 : 2).fill(t);
    use.forEach(u => p.hand.splice(p.hand.indexOf(u), 1));
    p.melds.push({ k: a.type, t: a.type === 'chi' ? a.t : t, got: t, from });
    say(s, { e: a.type, seat, from, t });
    if (a.type === 'kong') { s.kongs++; return draw(s, seat, true); }
    Object.assign(s, { phase: 'act', turn: seat, drawn: null, called: true, afterKong: false, last: null, pending: {}, answers: {} });
  }

  // 執行一個動作，回傳發生的事（給畫面播動畫用）
  function act(s, seat, a) {
    const o = options(s, seat), p = s.players[seat];
    s.log = [];
    if (!o) throw new Error('現在不能動作');
    if (s.phase === 'claim') {
      if (a.type !== 'pass' && !(a.type === 'chi' ? o.chi.includes(a.t) : o[a.type])) throw new Error('不合法：' + a.type);
      s.answers[seat] = a; settle(s);
    } else if (a.type === 'discard') {
      const i = p.hand.lastIndexOf(a.t);
      if (i < 0) throw new Error('手上沒有這張牌');
      p.hand.splice(i, 1); sortHand(p.hand); p.river.push(a.t);
      s.drawn = null; s.afterKong = false; s.last = { seat, t: a.t, kind: 'discard' }; s.recent = seat;
      say(s, { e: 'discard', seat, t: a.t }); openClaims(s);
    } else if (a.type === 'win') {
      if (!o.win) throw new Error('還沒胡');
      finish(s, seat, null, judge(s, seat, s.drawn, true), s.drawn);
    } else {
      if (!o.kongs.some(k => k.type === a.type && k.t === a.t)) throw new Error('不能槓');
      say(s, { e: a.type, seat, t: a.t });
      if (a.type === 'ankan') {
        p.hand = sortHand(p.hand.filter(t => t !== a.t)); p.melds.push({ k: 'ankan', t: a.t });
        s.kongs++; s.calls++; draw(s, seat, true);
      } else { // 加槓要先等別家搶槓，沒人搶才算數；在那之前牌還留在手上
        sortHand(p.hand); s.drawn = null; s.last = { seat, t: a.t, kind: 'add' }; openClaims(s);
      }
    }
    return s.log;
  }
  root.MJ = { NUM, WINDS, name, isFlower, isHonor, suitOf, countsOf, decompose, isWin, waits, score, newGame, startHand, nextHand, options, act, left, windOf, judge };
  if (typeof module !== 'undefined') module.exports = root.MJ;
})(typeof self !== 'undefined' ? self : globalThis);
