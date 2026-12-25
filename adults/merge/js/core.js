// 遊戲規則：不碰畫面，網頁和 node 測試共用。
const Core = (() => {
  const W = 6, H = 7, TOP = 7;
  const CHAINS = {
    drink: { name: '冰飲攤', items: ['茶葉', '古早味紅茶', '珍珠奶茶', '西瓜汁', '芒果冰', '水果聖代', '水果大冰山'] },
    fry: { name: '炸物攤', items: ['地瓜', '地瓜球', '大熱狗串', '鹹酥雞', '大雞排', '炸大魷魚', '炸物全家桶'] },
    sweet: { name: '甜點攤', items: ['方糖', '棉花糖', '糖葫蘆', '小熊雞蛋糕', '車輪餅', '綜合豆花', '夢幻甜點塔'] },
    tainan: { name: '台南老攤', items: ['白米', '肉粽', '擔仔麵', '蝦仁飯', '棺材板', '牛肉湯', '澎湃辦桌'] },
  };
  // 街道建設，依序開放。每項都有實際作用。
  const BUILDS = [
    { id: 'lamps', name: '燈籠串', cost: 25, gain: '多一位客人，同時接三張單' },
    { id: 'fry', name: '炸物攤', cost: 45, gain: '開賣炸物', chain: 'fry' },
    { id: 'seats', name: '座位區', cost: 110, gain: '每張單多收兩成小費' },
    { id: 'sweet', name: '甜點攤', cost: 170, gain: '開賣甜點', chain: 'sweet' },
    { id: 'cat', name: '招財貓', cost: 260, gain: '合成時常常掉金幣' },
    { id: 'ring', name: '套圈圈', cost: 340, gain: '每完成 5 張單送一個禮物盒' },
    { id: 'tainan', name: '台南老攤', cost: 430, gain: '開賣台南小吃', chain: 'tainan' },
    { id: 'pond', name: '撈金魚', cost: 520, gain: '禮物盒可能開出萬能醬' },
    { id: 'wheel', name: '摩天輪', cost: 640, gain: '所有攤車更常端出高級貨' },
    { id: 'gate', name: '月光牌樓', cost: 760, gain: '每張單再多收三成' },
    { id: 'fire', name: '開幕煙火', cost: 900, gain: '夜市盛大開幕！' },
  ];
  const WORTH = [0, 1, 2, 5, 11, 24, 52, 115], SELL = [0, 0, 0, 1, 3, 7, 16, 36];
  const LUCK = [[1], [.65, .35], [.4, .4, .2], [.25, .4, .35]]; // 攤車等級 → 端出 1、2、3 級的機率
  const UPGRADE = [120, 380]; // 升 2 級、3 級的價錢
  const REACH = [3, 3, 4, 4, 5, 5, 6, 6, 6, 7, 7, 7]; // 蓋了幾樣 → 客人最高會點幾級
  const GUESTS = ['bear', 'rabbit', 'fox', 'cat', 'pig', 'leopard'];

  const has = (g, id) => g.built.includes(id);
  const chains = g => Object.keys(CHAINS).filter(c => c in g.lv);
  const next = g => BUILDS[g.built.length];
  const free = g => g.cells.flatMap((x, i) => x ? [] : [i]);
  const near = i => [i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1, i - W, i + W].filter(j => j >= 0 && j < W * H);
  const dist = (a, b) => Math.hypot(a % W - b % W, (a / W | 0) - (b / W | 0));
  const pick = (r, list) => list[Math.min(list.length - 1, r() * list.length | 0)];
  const same = (a, b) => a.c === b.c && a.t === b.t;
  const luck = (g, c) => LUCK[g.lv[c] - 1 + (has(g, 'wheel') ? 1 : 0)];

  function start(r = Math.random) {
    const g = { v: 1, coins: 0, cells: Array(W * H).fill(null), orders: [], built: [], lv: { drink: 1 }, wait: [], seen: {}, gifts: 0, step: 0, stats: { taps: 0, merges: 0, orders: 0, secs: 0 } };
    g.cells = g.cells.map((_, i) => { const x = i % W, y = i / W | 0; return x > 0 && x < 5 && y > 0 && y < 6 ? null : { k: 'box' }; });
    g.cells[14] = { k: 'gen', c: 'drink' };
    g.orders = [{ who: 'rabbit', items: [{ c: 'drink', t: 2 }], pay: 6 }, { who: 'bear', items: [{ c: 'drink', t: 3 }], pay: 9 }];
    return g;
  }
  // 把排隊中的東西（新攤車、禮物盒）放到空格
  function settle(g) {
    const put = [];
    while (g.wait.length) { const f = free(g); if (!f.length) break; const i = f.sort((a, b) => dist(a, 20.5) - dist(b, 20.5))[0]; g.cells[i] = g.wait.shift(); put.push(i); }
    return put;
  }
  const see = (g, x) => { const key = x.c + x.t; if (g.seen[key]) return false; g.seen[key] = 1; return true; };

  function order(g, slot, r = Math.random) {
    const top = REACH[g.built.length], cs = chains(g), busy = g.orders.filter((o, i) => o && i !== slot);
    const taken = busy.flatMap(o => o.items), guests = GUESTS.filter(w => !busy.some(o => o.who === w));
    const range = [[2, Math.max(2, top - 2)], [Math.max(2, top - 2), Math.max(3, top - 1)], [Math.max(3, top - 1), top]][slot];
    const one = (lo, hi) => { let x; for (let n = 0; n < 12; n++) { x = { c: pick(r, cs), t: lo + (r() * (hi - lo + 1) | 0) }; if (!taken.some(y => same(x, y))) break; } taken.push(x); return x; };
    const items = [one(...range)];
    if (g.built.length > 1 && r() < .45) items.push(one(2, Math.max(2, items[0].t - 1)));
    const base = items.reduce((s, x) => s + WORTH[x.t], 0) + 2 + (items.length > 1 ? 3 : 0);
    return { who: pick(r, guests), items, base };
  }
  const pay = (g, o) => Math.round((o.pay ?? o.base) * (1 + (has(g, 'seats') ? .2 : 0) + (has(g, 'gate') ? .3 : 0)));

  // 點攤車、紙箱、禮物盒
  function tap(g, i, r = Math.random) {
    const x = g.cells[i]; if (!x) return null;
    if (x.k === 'gen') {
      const to = free(g).sort((a, b) => dist(a, i) - dist(b, i))[0]; if (to === undefined) return { full: true };
      let n = r(), t = 1; for (const p of luck(g, x.c)) { if (n < p) break; n -= p; t++; }
      t = Math.min(t, luck(g, x.c).length);
      g.cells[to] = { k: 'item', c: x.c, t }; g.stats.taps++;
      return { made: to, fresh: see(g, g.cells[to]) };
    }
    if (x.k === 'gift') {
      if (has(g, 'pond') && r() < .35) { g.cells[i] = { k: 'wild' }; return { opened: i }; }
      const top = REACH[g.built.length]; g.cells[i] = { k: 'item', c: pick(r, chains(g)), t: Math.max(2, top - 2 - (r() < .5 ? 1 : 0)) };
      return { opened: i, fresh: see(g, g.cells[i]) };
    }
    return null;
  }
  const fits = (g, a, b) => { // a 拖到 b 能不能合成
    const x = g.cells[a], y = g.cells[b]; if (a === b || !x || !y) return false;
    if (x.k === 'item' && y.k === 'item') return same(x, y) && x.t < TOP;
    return x.k === 'wild' && y.k === 'item' && y.t < TOP || y.k === 'wild' && x.k === 'item' && x.t < TOP;
  };
  function move(g, a, b, r = Math.random) {
    const x = g.cells[a], y = g.cells[b]; if (!x || x.k === 'box' || a === b || y?.k === 'box') return null;
    if (!fits(g, a, b)) { g.cells[a] = y; g.cells[b] = x; return { moved: b, swapped: !!y }; }
    const up = x.k === 'item' ? x : y;
    g.cells[a] = null; g.cells[b] = { k: 'item', c: up.c, t: up.t + 1 }; g.stats.merges++;
    const res = { merged: b, fresh: see(g, g.cells[b]), boxes: [], coins: 0 };
    for (const j of near(b)) if (g.cells[j]?.k === 'box') { // 旁邊的紙箱被打開
      const n = r(); g.cells[j] = n < .25 ? null : { k: 'item', c: pick(r, chains(g)), t: n < .6 ? 1 : n < .88 ? 2 : 3 };
      if (n < .25) { g.coins += 5; res.coins += 5; } else see(g, g.cells[j]);
      res.boxes.push(j);
    }
    if (has(g, 'cat') && r() < .3) { const c = up.t + 1; g.coins += c; res.coins += c; }
    res.put = settle(g);
    return res;
  }
  // 這張單在棋盤上湊到的格子，沒有的是 -1
  const found = (g, o) => { const used = []; return o.items.map(x => { const i = g.cells.findIndex((y, j) => y?.k === 'item' && same(x, y) && !used.includes(j)); if (i >= 0) used.push(i); return i; }); };
  const ready = (g, o) => !!o && found(g, o).every(i => i >= 0);
  function deliver(g, slot, r = Math.random) {
    const o = g.orders[slot]; if (!ready(g, o)) return null;
    const from = found(g, o), coins = pay(g, o); from.forEach(i => g.cells[i] = null);
    g.coins += coins; g.stats.orders++; g.orders[slot] = order(g, slot, r);
    let gift = false; if (has(g, 'ring') && ++g.gifts >= 5) { g.gifts = 0; g.wait.push({ k: 'gift' }); gift = true; }
    return { from, coins, gift, put: settle(g) };
  }
  function build(g, r = Math.random) {
    const b = next(g); if (!b || g.coins < b.cost) return null;
    g.coins -= b.cost; g.built.push(b.id);
    if (b.chain) { g.lv[b.chain] = 1; g.wait.push({ k: 'gen', c: b.chain }); }
    if (b.id === 'lamps') g.orders[2] = order(g, 2, r);
    // 新攤子開張，第一位客人馬上來捧場
    if (b.chain) g.orders[0] = { who: g.orders[0].who, items: [{ c: b.chain, t: 2 }], base: 8 };
    return { b, put: settle(g) };
  }
  const price = (g, c) => UPGRADE[g.lv[c] - 1];
  function upgrade(g, c) { const p = price(g, c); if (!p || g.coins < p) return false; g.coins -= p; g.lv[c]++; return true; }
  function sell(g, i) { const x = g.cells[i]; if (x?.k !== 'item') return null; const coins = SELL[x.t]; g.cells[i] = null; g.coins += coins; return { item: x, at: i, coins, put: settle(g) }; }
  const twin = (g, i) => { const x = g.cells[i]; if (x?.k !== 'item') return -1; return g.cells.map((_, j) => j).filter(j => g.cells[j]?.k === 'item' && fits(g, i, j)).sort((a, b) => dist(a, i) - dist(b, i))[0] ?? -1; };
  const wanted = g => { const s = new Set(); g.orders.forEach(o => o && found(g, o).forEach(i => i >= 0 && s.add(i))); return s; };
  // 讀檔時檢查格式，壞掉就重新開始
  const valid = g => !!g && g.v === 1 && g.cells?.length === W * H && Array.isArray(g.orders) && Number.isFinite(g.coins) && Array.isArray(g.built) && !!g.lv?.drink && !!g.stats && Array.isArray(g.wait);
  return { W, H, TOP, CHAINS, BUILDS, SELL, GUESTS, start, settle, tap, move, fits, found, ready, deliver, build, upgrade, price, sell, twin, wanted, pay, luck, has, chains, next, free, near, valid, REACH };
})();
if (typeof module !== 'undefined') module.exports = Core;
