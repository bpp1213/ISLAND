// 規則，不碰畫面。遊戲狀態 s 是純資料，可以直接存檔。
const Rules = (() => {
  const D = typeof DATA !== 'undefined' ? DATA : require('./data.js');
  const N = D.TILES.length, TOP = 3;

  // 亂數存在狀態裡：關掉再打開，同一回合擲出來的點數一樣
  function rnd(s) {
    s.seed = (s.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const int = (s, n) => Math.floor(rnd(s) * n);

  function create({ mode, players, rounds = 12, math = true, seed = (Math.random() * 2 ** 31) | 0 }) {
    return {
      v: 1, mode, seed, rounds, math, round: 1, cur: 0, turns: 0, shops: {}, stickers: [], deck: [], over: false,
      players: players.map((p, i) => ({ seat: p.seat, name: p.name, role: p.role, pos: 0, coins: D.START + (mode === 'big' ? i : 0), /* 後出發的多一點，比較公平 */ items: [], tolls: 0, helped: 0, found: 0 })),
    };
  }
  const me = s => s.players[s.cur];
  const roll = s => 1 + int(s, s.mode === 'little' ? 3 : 6);

  // 走一格，回傳有沒有回到碼頭（只有往前走才算）
  function step(s, dir = 1) {
    const p = me(s);
    p.pos = (p.pos + dir + N) % N;
    return dir > 0 && p.pos === 0;
  }
  const gain = (p, n) => { p.coins = Math.max(0, p.coins + n); };

  // ---- 店 ----
  const area = i => D.AREAS[D.TILES[i].area];
  const owned = (s, who) => Object.keys(s.shops).map(Number).filter(i => s.shops[i].owner === who);
  // 同一條街每多一間自己的店，過路費多 1
  function toll(s, i) {
    const { owner, level } = s.shops[i], same = owned(s, owner).filter(j => D.TILES[j].area === D.TILES[i].area).length;
    return area(i).toll[level - 1] + same - 1;
  }
  const worth = (s, who) => owned(s, who).reduce((n, i) => n + area(i).price + (s.shops[i].level - 1) * area(i).up, 0);
  const score = (s, who) => s.players[who].coins + worth(s, who);
  function buy(s, i) { gain(me(s), -area(i).price); s.shops[i] = { owner: s.cur, level: 1 }; }
  function upgrade(s, i, free) { if (!free) gain(me(s), -area(i).up); s.shops[i].level++; }
  const canUp = (s, i, free) => s.shops[i]?.owner === s.cur && s.shops[i].level < TOP && (free || me(s).coins >= area(i).up);
  const upgradable = (s, free) => owned(s, s.cur).filter(i => canUp(s, i, free));

  // 錢不夠就付手上有的，剩下的阿嬤幫忙出，店主一樣拿到全額
  function pay(s, amount, owner) {
    const p = me(s), own = Math.min(p.coins, amount);
    p.coins -= own;
    if (owner !== undefined) { gain(s.players[owner], amount); s.players[owner].tolls += amount; }
    if (own < amount) p.helped++;
    return { own, help: amount - own };
  }

  // 踩到這一格會發生什麼事
  function land(s) {
    const p = me(s), i = p.pos, t = D.TILES[i];
    if (s.mode === 'little') return t.kind === 'shop' ? { type: nearSticker(s) === null ? 'play' : 'sticker', i: nearSticker(s) } : { type: t.kind, i };
    if (t.kind !== 'shop') return { type: t.kind, i, cost: t.kind === 'storm' ? Math.min(3, owned(s, s.cur).length) : 0 };
    const o = s.shops[i];
    if (!o) return { type: 'buy', i, cost: area(i).price, can: p.coins >= area(i).price };
    if (o.owner !== s.cur) return { type: 'toll', i, cost: toll(s, i), owner: o.owner };
    return { type: 'own', i, cost: area(i).up, can: canUp(s, i), full: o.level === TOP };
  }

  function draw(s) {
    const list = s.mode === 'little' ? D.LITTLE_LETTERS : D.LETTERS;
    if (!s.deck.length) {
      s.deck = list.map((_, i) => i);
      for (let i = s.deck.length - 1; i > 0; i--) { const j = int(s, i + 1); [s.deck[i], s.deck[j]] = [s.deck[j], s.deck[i]]; }
    }
    return list[s.deck.pop()];
  }
  const LIMIT = 3;
  // 信和轉盤的立即效果。移動、再走一次、升級由流程處理
  function apply(s, c) {
    const p = me(s);
    if (c.coins) gain(p, c.coins);
    if (c.all) for (const q of s.players) gain(q, c.all);
    if (c.each) for (const q of s.players) if (q !== p && q.coins) { gain(q, -c.each); gain(p, c.each); }
    if (c.item && p.items.length < LIMIT) p.items.push(c.item);
  }
  function use(s, item) { const p = me(s), k = p.items.indexOf(item); if (k < 0) return false; p.items.splice(k, 1); return true; }

  // ---- 小小孩版 ----
  // 玩久了就放寬：隔壁一格的貼紙也拿得到，不會一直找不到最後一張
  function nearSticker(s) {
    const at = me(s).pos, reach = s.turns >= 16 ? [0, 1, -1] : [0];
    for (const d of reach) { const i = (at + d + N) % N; if (D.TILES[i].kind === 'shop' && !s.stickers.includes(i)) return i; }
    return null;
  }
  const collect = (s, i) => { s.stickers.push(i); me(s).found++; };
  // 小船開到前面最近的一張貼紙
  function nextSticker(s) {
    for (let d = 1; d <= N; d++) { const i = (me(s).pos + d) % N; if (D.TILES[i].kind === 'shop' && !s.stickers.includes(i)) return i; }
    return null;
  }

  function next(s) {
    s.turns++;
    if (s.mode === 'little') { s.over = s.stickers.length >= D.GOAL; s.cur = (s.cur + 1) % s.players.length; return; }
    if (++s.cur === s.players.length) { s.cur = 0; if (++s.round > s.rounds) { s.round = s.rounds; s.over = true; } }
  }
  const ranking = s => s.players.map((p, i) => ({ i, ...p, shops: owned(s, i).length, worth: worth(s, i), score: score(s, i) })).sort((a, b) => b.score - a.score);

  // ---- 電腦怎麼決定 ----
  const Bot = {
    buy: s => me(s).coins - land(s).cost >= 1,
    pickUp(s, free) { const p = me(s); return upgradable(s, free).filter(i => free || p.coins - area(i).up >= 3).sort((a, b) => area(b).price - area(a).price)[0] ?? null; },
    ferry(s) { const p = me(s); return ferryStops(s).filter(i => !s.shops[i] && p.coins - 2 - area(i).price >= 1).sort((a, b) => area(b).price - area(a).price)[0] ?? null; },
    item(s) {
      const p = me(s);
      if (p.items.includes('remote')) {
        const best = [1, 2, 3, 4, 5, 6].filter(n => { const i = (p.pos + n) % N; return D.TILES[i].kind === 'shop' && !s.shops[i] && p.coins > area(i).price; }).pop();
        if (best) return ['remote', best];
      }
      return p.items.includes('scooter') ? ['scooter'] : null;
    },
    ring: s => [1, 1, 2, 3, 4][int(s, 5)],
  };
  const ferryStops = s => D.TILES.map((_, i) => i).filter(i => D.TILES[i].kind === 'shop' && (!s.shops[i] || s.shops[i].owner === s.cur));

  return { N, TOP, LIMIT, create, me, roll, step, gain, area, owned, toll, worth, score, buy, upgrade, canUp, upgradable, pay, land, draw, apply, use, collect, nextSticker, next, ranking, ferryStops, int, Bot };
})();
if (typeof module !== 'undefined') module.exports = Rules;
