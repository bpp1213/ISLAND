// 良率保衛戰：純規則，沒有畫面。狀態是單純的 JSON，可以直接存檔、復原和模擬。
(function (root) {
  'use strict';
  const D = typeof module !== 'undefined' ? require('./data.js') : root.FabData;
  const { STATIONS, CARDS, STARTER, POOL, GEAR, MODS, EVENTS, LEVELS, RULES: R, RANKS } = D;
  const KINDS = ['p', 'd', 'k'];
  const COST = { p: 1, d: 1.3, k: 1.5 };
  const N = STATIONS.length;

  // ---- 亂數（種子存在狀態裡，讀檔後結果一致）
  function rnd(g) {
    g.seed = (g.seed + 0x6D2B79F5) | 0;
    let t = Math.imul(g.seed ^ (g.seed >>> 15), 1 | g.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const int = (g, a, b) => a + Math.floor(rnd(g) * (b - a + 1));
  const pick = (g, a) => a[Math.floor(rnd(g) * a.length)];
  function shuffle(g, a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(g) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const sample = (g, a, n) => shuffle(g, a.slice()).slice(0, n);

  const has = (g, id) => g.gear.includes(id);
  const say = (g, t, o) => g.log.push(Object.assign({ t }, o));
  const neighbours = i => [(i + N - 1) % N, (i + 1) % N];
  const limit = g => has(g, 'damp') ? 7 : R.driftLimit;
  const nums = c => CARDS[c.id].n[c.up ? 1 : 0];
  const isEvent = w => w % 3 === 0;
  const last = g => g.turn >= g.turns;

  function cardText(c) {
    const n = nums(c);
    let s = CARDS[c.id].text;
    if (c.id === 'snack' && !n[0]) s = s.replace('，再加防護 {0}', '');
    return s.replace(/\{(\d)\}/g, (_, i) => n[i]);
  }
  const eventSize = w => 2 + Math.floor(w / 6);
  function eventText(id, w) {
    const e = EVENTS[id], z = eventSize(w);
    const main = Math.max(1, Math.round(z * (e.p || e.d || e.k || 0)));
    return e.text.replace('{0}', main).replace('{1}', z);
  }

  // ---- 開局
  function newGame(level, seed) {
    const g = {
      v: 1, seed: seed | 0, level, uid: 0, week: 0, turn: 0, turns: 0, phase: 'start',
      yield: R.start, shipped: 0, energy: 0, played: 0, boost: 1,
      deck: [], draw: [], hand: [], discard: [], burned: [], gear: [],
      st: STATIONS.map(() => ({ p: 0, d: 0, k: 0, s: 0, snack: false })),
      next: null, mod: 'normal', event: null, offers: null, plans: null,
      won: false, stats: { cleaned: 0, fixed: 0, blocked: 0, scrapped: 0, perfect: 0, lost: { p: 0, d: 0, k: 0 } }, log: [],
    };
    STARTER.forEach(id => g.deck.push(make(g, id)));
    g.offers = sample(g, Object.keys(GEAR), 3);
    return g;
  }
  const make = (g, id, up) => ({ uid: ++g.uid, id, up: !!up });

  // ---- 一週
  function beginWeek(g, mod) {
    g.week++; g.turn = 0; g.phase = 'play'; g.offers = g.plans = null;
    g.event = isEvent(g.week) ? g.nextEvent || pick(g, Object.keys(EVENTS)) : null;
    g.nextEvent = null;
    g.mod = g.event ? 'normal' : mod || 'normal';
    g.turns = g.event ? R.eventTurns : MODS[g.mod].turns || R.turns;
    g.st.forEach(s => { s.p = s.d = s.k = s.s = 0; s.snack = false; });
    if (has(g, 'ion')) g.st.forEach(s => { s.s = 2; });
    if (has(g, 'drawer')) sample(g, [0, 1, 2, 3], 2).forEach(i => { g.st[i].snack = true; });
    g.draw = g.deck.map(c => Object.assign({}, c));
    for (let i = 0; i < (MODS[g.mod].junk || 0); i++) g.draw.push(make(g, 'meeting'));
    shuffle(g, g.draw);
    g.hand = []; g.discard = []; g.burned = [];
    g.next = forecast(g, 1);
    beginTurn(g);
  }

  function load(g) {
    const over = Math.max(0, g.week - R.goal);
    return (R.baseLoad + R.loadPerWeek * (g.week - 1) + R.endlessLoad * over) * LEVELS[g.level].load * MODS[g.mod].load;
  }

  function forecast(g, turn) {
    const f = STATIONS.map(() => ({ p: 0, d: 0, k: 0 }));
    let left = load(g) * (.9 + rnd(g) * .2);
    if (turn === 1) left *= .85;
    const only = MODS[g.mod].only;
    while (left > .9) {
      const i = int(g, 0, N - 1);
      let k = rnd(g) < .55 ? STATIONS[i].likes : pick(g, KINDS);
      if (only && rnd(g) < .85) k = only;
      const n = Math.max(1, Math.min(int(g, 1, k === 'p' ? 4 : 2), Math.round(left / COST[k])));
      f[i][k] += n;
      left -= n * COST[k];
    }
    // 單班單站的上限，避免一出現就沒得救
    f.forEach(x => { x.d = Math.min(x.d, 3); x.k = Math.min(x.k, 4 + Math.floor(g.week / 6)); });
    if (g.event && turn === g.turns) {
      const e = EVENTS[g.event], z = eventSize(g.week);
      f.forEach(x => KINDS.forEach(k => { x[k] += Math.round(z * e[k]); }));
      if (e.one) f[int(g, 0, N - 1)][e.one] += z;
    }
    return f;
  }

  // 預報實際落下時會變成多少（扣掉設備、點心、防護）
  function landing(g, i) {
    const s = g.st[i], f = Object.assign({}, g.next[i]);
    let shield = s.s, snack = false;
    if (f.k && has(g, 'volt')) f.k--;
    if (f.k && s.snack) { f.k = 0; snack = true; }
    let blocked = 0;
    for (const k of ['k', 'd', 'p']) { const b = Math.min(shield, f[k]); f[k] -= b; shield -= b; blocked += b; }
    return { f, shield, snack, blocked };
  }

  function beginTurn(g) {
    g.turn++; g.played = 0; g.boost = 1;
    g.st.forEach((s, i) => {
      const { f, shield, snack, blocked } = landing(g, i);
      s.s = shield; if (snack) { s.snack = false; say(g, 'snack', { i }); }
      if (blocked) { g.stats.blocked += blocked; say(g, 'block', { i, n: blocked }); }
      KINDS.forEach(k => { if (f[k]) { s[k] += f[k]; say(g, 'hit', { i, k, n: f[k] }); } });
    });
    const worst = k => g.st.reduce((b, s, i) => s[k] > g.st[b][k] ? i : b, 0);
    if (has(g, 'hepa')) clean(g, worst('p'), 2);
    if (has(g, 'air')) realign(g, worst('d'), 1);
    if (has(g, 'auto')) g.st.forEach((s, i) => fix(g, i, 1));
    g.next = last(g) ? null : forecast(g, g.turn + 1);
    g.energy = R.energy + (has(g, 'shift') && g.turn === 1 ? 2 : 0);
    drawCards(g, R.draw + (has(g, 'machine') ? 1 : 0));
  }

  // ---- 基本動作
  function clean(g, i, n) {
    const m = Math.min(n, g.st[i].p); g.st[i].p -= m;
    if (m) { g.stats.cleaned += m; say(g, 'clean', { i, n: m }); }
    return m;
  }
  function realign(g, i, n) {
    const m = Math.min(n, g.st[i].d); g.st[i].d -= m;
    if (m) { g.stats.fixed += m; say(g, 'align', { i, n: m }); }
    return m;
  }
  function fix(g, i, n) {
    const m = Math.min(n, g.st[i].k); g.st[i].k -= m;
    if (m) { g.stats.fixed += m; say(g, 'fix', { i, n: m }); }
    return m;
  }
  function guard(g, i, n) { if (n) { g.st[i].s += n; say(g, 'guard', { i, n }); } }
  function heal(g, n) {
    const y = Math.min(R.start, g.yield + n); n = y - g.yield; g.yield = y;
    if (n) say(g, 'heal', { n });
    return n;
  }
  function drawCards(g, n) {
    let m = 0;
    while (n-- > 0 && g.hand.length < R.handMax) {
      if (!g.draw.length) { if (!g.discard.length) break; g.draw = shuffle(g, g.discard); g.discard = []; }
      g.hand.push(g.draw.pop()); m++;
    }
    if (m) say(g, 'draw', { n: m });
    return m;
  }

  const EFFECT = {
    wipe: (g, i, a) => clean(g, i, a),
    align: (g, i, a) => realign(g, i, a),
    repair: (g, i, a) => fix(g, i, a),
    shield: (g, i, a) => guard(g, i, a),
    deep: (g, i, a) => { clean(g, i, 99); guard(g, i, a); },
    shower: (g, i, a) => each(j => clean(g, j, a)),
    ffu: (g, i, a) => each(j => clean(g, j, a)),
    recycle: (g, i, a) => heal(g, Math.floor(clean(g, i, a) / 2)),
    chain: (g, i, a) => clean(g, i, a + g.played),
    fine: (g, i, a) => { realign(g, i, 99); drawCards(g, a); },
    line: (g, i, a) => each(j => realign(g, j, a)),
    feed: (g, i, a) => realign(g, i, a),
    crew: (g, i, a) => { const down = g.st[i].k > 0; fix(g, i, a); if (down && !g.st[i].k) drawCards(g, 1); },
    spare: (g, i, a) => { fix(g, i, 99); guard(g, i, a); },
    pm: (g, i, a, b) => { clean(g, i, a); realign(g, i, a); fix(g, i, a); guard(g, i, b); },
    reboot: (g, i, a) => { clean(g, i, 99); realign(g, i, 99); g.st[i].k += a; say(g, 'hit', { i, k: 'k', n: a }); },
    sop: (g, i, a) => each(j => guard(g, j, a)),
    snack: (g, i, a) => { g.st[i].snack = true; say(g, 'treat', { i }); guard(g, i, a); },
    predict: (g, i, a) => { if (g.next) { g.next.forEach(f => { let n = a; for (const k of ['k', 'd', 'p']) { const m = Math.min(n, f[k]); f[k] -= m; n -= m; } }); say(g, 'predict', {}); } },
    coffee: (g, i, a) => drawCards(g, a),
    brief: (g, i, a) => drawCards(g, a),
    ot: (g, i, a, b) => { g.energy += a; g.yield -= b; say(g, 'loss', { n: b }); },
    rework: (g, i, a) => heal(g, a),
    express: (g, i, a) => { g.boost = Math.max(g.boost, a); say(g, 'boost', {}); },
    meeting: () => {},
  };
  function each(fn) { for (let i = 0; i < N; i++) fn(i); }

  // 這張牌打在這一站有沒有作用，用來提示玩家
  function useful(g, c, i) {
    const s = g.st[i];
    switch (c.id) {
      case 'wipe': case 'recycle': case 'chain': return s.p > 0;
      case 'align': case 'feed': return s.d > 0;
      case 'fine': return s.d > 0;
      case 'repair': case 'crew': case 'spare': return s.k > 0;
      case 'shield': return !last(g);
      case 'snack': return !last(g) && !s.snack;
      case 'reboot': return s.p > 0 || s.d > 0;
      default: return true;
    }
  }

  const canPlay = (g, c) => g.phase === 'play' && CARDS[c.id].cost <= g.energy;
  function play(g, uid, i) {
    const at = g.hand.findIndex(c => c.uid === uid), c = g.hand[at];
    if (!c || !canPlay(g, c)) return false;
    const def = CARDS[c.id];
    if (def.target && !(i >= 0 && i < N)) return false;
    g.energy -= def.cost;
    g.hand.splice(at, 1);
    say(g, 'play', { id: c.id, i: def.target ? i : -1 });
    EFFECT[c.id](g, i, ...nums(c));
    if (def.kind === 'clean' && has(g, 'robot')) each(j => clean(g, j, 1));
    g.played++;
    if (c.id !== 'meeting') (def.burn ? g.burned : g.discard).push(c);
    if (g.yield < R.floor) lose(g);
    return true;
  }

  // 這一班結束會發生什麼：畫面上的預告和實際結算用同一個函式
  function outlook(g) {
    const suit = has(g, 'suit') ? 1 : 0;
    const o = { p: 0, d: 0, k: 0, scrap: [], loss: 0, running: 0, ship: 0 };
    g.st.forEach((s, i) => {
      o.p += Math.max(0, s.p - suit);
      if (s.k) { if (!has(g, 'buffer')) o.k += R.downLoss; } else o.running++;
      if (s.d && s.d + 1 >= limit(g)) { o.d += R.scrap; o.scrap.push(i); }
    });
    o.audit = g.event === 'audit' && last(g);
    o.loss = (o.p + o.d + o.k) * (o.audit ? 2 : 1);
    const y = Math.max(0, g.yield - o.loss) / 100;
    o.ship = Math.round(o.running * R.wafers * y * g.boost * MODS[g.mod].ship * (has(g, 'report') ? 1.2 : 1) * LEVELS[g.level].score);
    return o;
  }

  function endTurn(g) {
    if (g.phase !== 'play') return null;
    const o = outlook(g);
    say(g, 'settle', { o });
    g.yield -= o.loss;
    KINDS.forEach(k => { g.stats.lost[k] += o[k] * (o.audit ? 2 : 1); });
    g.shipped += o.ship;
    if (!o.loss) { g.stats.perfect++; if (has(g, 'board')) heal(g, 1); }
    // 微粒擴散（先算好再一起加，順序不影響結果）
    const add = g.st.map(() => 0);
    if (!has(g, 'ion')) g.st.forEach((s, i) => { if (s.p >= R.spill) neighbours(i).forEach(j => { add[j]++; }); });
    g.st.forEach((s, i) => {
      if (add[i]) { s.p += add[i]; say(g, 'spill', { i, n: add[i] }); }
      if (s.d) { s.d++; if (s.d >= limit(g)) { s.d = 0; g.stats.scrapped++; say(g, 'scrap', { i }); } }
    });
    g.discard.push(...g.hand); g.hand = [];
    if (g.yield < R.floor) { lose(g); return o; }
    if (last(g)) endWeek(g); else beginTurn(g);
    return o;
  }

  function lose(g) { g.phase = 'over'; g.hand = []; say(g, 'over', {}); }

  function endWeek(g) {
    if (MODS[g.mod].heal) heal(g, MODS[g.mod].heal);
    g.next = null;
    if (g.week === R.goal && !g.won) { g.won = true; g.phase = 'won'; return; }
    toReward(g);
  }
  function toReward(g) {
    const boss = isEvent(g.week);
    const left = Object.keys(GEAR).filter(id => !has(g, id));
    g.phase = boss && left.length ? 'gear' : 'cards';
    if (g.phase === 'gear') g.offers = sample(g, left, 3);
    else {
      const chance = Math.min(.6, (g.week - 2) * .07);
      g.offers = sample(g, POOL, 3).map(id => make(g, id, rnd(g) < chance));
    }
  }
  const keepGoing = g => { if (g.phase === 'won') toReward(g); };

  // ---- 週末的選擇
  function takeGear(g, id) {
    if (!['start', 'gear'].includes(g.phase) || !g.offers.includes(id)) return false;
    g.gear.push(id);
    if (g.phase === 'start') beginWeek(g, 'normal'); else { g.phase = 'service'; g.offers = null; }
    return true;
  }
  function takeCard(g, uid) {
    if (g.phase !== 'cards') return false;
    if (uid == null) heal(g, R.skipHeal);
    else { const c = g.offers.find(o => o.uid === uid); if (!c) return false; g.deck.push(c); }
    if (isEvent(g.week)) { g.phase = 'service'; g.offers = null; } else plan(g);
    return true;
  }
  // how: 'heal' | 'train' | 'drop'
  function service(g, how, uid) {
    if (g.phase !== 'service') return false;
    if (how === 'heal') heal(g, R.serviceHeal);
    else {
      const c = g.deck.find(x => x.uid === uid); if (!c) return false;
      if (how === 'train') { if (c.up) return false; c.up = true; }
      else if (how === 'drop') { if (g.deck.length <= 6) return false; g.deck = g.deck.filter(x => x !== c); }
      else return false;
    }
    plan(g); return true;
  }
  function plan(g) {
    g.offers = null; g.phase = 'plan';
    if (isEvent(g.week + 1)) { g.nextEvent = pick(g, Object.keys(EVENTS)); g.plans = null; }
    else g.plans = sample(g, Object.keys(MODS), 2);
  }
  function choosePlan(g, mod) {
    if (g.phase !== 'plan' || (g.plans && !g.plans.includes(mod))) return false;
    beginWeek(g, mod); return true;
  }

  const rank = g => RANKS.filter(r => g.shipped >= r[0]).pop()[1];

  const cardTag = c => CARDS[c.id].tag.replace(/\{(\d)\}/g, (_, i) => nums(c)[i]);

  const api = { cardTag, newGame, play, endTurn, outlook, landing, canPlay, useful, cardText, eventText, takeGear, takeCard, service, choosePlan, keepGoing, isEvent, limit, last, has, rank, nums };
  if (typeof module !== 'undefined') module.exports = api; else root.FabRules = api;
})(typeof self !== 'undefined' ? self : this);
