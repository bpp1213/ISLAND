// 撲克牌共用工具：牌、洗牌、七張取五張的牌型比較、勝率估算。
// 一張牌是 0 到 51 的整數：點數 = c >> 2（0 是 2，12 是 A），花色 = c & 3（黑桃、紅心、方塊、梅花）。
const Cards = (() => {
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const SUITS = ['黑桃', '紅心', '方塊', '梅花'];
  const HANDS = ['高牌', '一對', '兩對', '三條', '順子', '同花', '葫蘆', '四條', '同花順', '皇家同花順'];
  const rank = c => c >> 2, suit = c => c & 3;
  const label = c => SUITS[suit(c)] + RANKS[rank(c)];

  const shuffle = (a, rnd = Math.random) => {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const deck = (n = 1) => Array.from({ length: 52 * n }, (_, i) => i % 52);

  // 位元遮罩裡最大的順子，回傳最高點；A2345 的最高點是 5（3）。沒有就回傳 -1。
  const straight = m => {
    for (let h = 12; h >= 4; h--) if (((m >> (h - 4)) & 31) === 31) return h;
    return (m & 0x100f) === 0x100f ? 3 : -1;
  };
  const pack = (cat, a = 0, b = 0, c = 0, d = 0, e = 0) => cat * 0x100000 + a * 0x10000 + b * 0x1000 + c * 0x100 + d * 0x10 + e;
  const top = (m, n) => { const r = []; for (let i = 12; i >= 0 && r.length < n; i--) if (m >> i & 1) r.push(i); return r; };

  // 二到七張牌的最佳牌型，數字越大越強，相同就是平手。
  const cnt = new Uint8Array(13), bySuit = [0, 0, 0, 0], inSuit = [0, 0, 0, 0];
  function score(cs) {
    cnt.fill(0); bySuit.fill(0); inSuit.fill(0);
    let all = 0;
    for (const c of cs) { const r = c >> 2, s = c & 3; cnt[r]++; bySuit[s] |= 1 << r; inSuit[s]++; all |= 1 << r; }
    let flush = 0;
    for (let s = 0; s < 4; s++) if (inSuit[s] >= 5) flush = bySuit[s];
    if (flush) { const h = straight(flush); if (h >= 0) return pack(h === 12 ? 9 : 8, h); }
    let four = -1, three = -1, p1 = -1, p2 = -1;
    for (let r = 12; r >= 0; r--) {
      const n = cnt[r];
      if (n === 4) four = r;
      else if (n === 3 && three < 0) three = r;
      else if (n >= 2) { if (p1 < 0) p1 = r; else if (p2 < 0) p2 = r; }
    }
    if (four >= 0) return pack(7, four, ...top(all & ~(1 << four), 1));
    if (three >= 0 && p1 >= 0) return pack(6, three, p1);
    if (flush) return pack(5, ...top(flush, 5));
    const h = straight(all);
    if (h >= 0) return pack(4, h);
    if (three >= 0) return pack(3, three, ...top(all & ~(1 << three), 2));
    if (p2 >= 0) return pack(2, p1, p2, ...top(all & ~(1 << p1) & ~(1 << p2), 1));
    if (p1 >= 0) return pack(1, p1, ...top(all & ~(1 << p1), 3));
    return pack(0, ...top(all, 5));
  }
  const category = s => Math.floor(s / 0x100000);
  const handName = cs => HANDS[category(score(cs))];

  // 組成最佳牌型的五張牌，用來在攤牌時標示。
  function best(cs) {
    if (cs.length <= 5) return cs.slice();
    const want = score(cs);
    for (let i = 0; i < cs.length; i++) {
      const rest = cs.filter((_, j) => j !== i);
      if (score(rest) === want) return best(rest);
    }
    return cs.slice(0, 5);
  }

  // 起手牌強度（Chen 公式），再換算成「贏過多少比例的起手牌」，0 到 1。
  const chen = (a, b) => {
    let x = a >> 2, y = b >> 2; if (x < y) [x, y] = [y, x];
    const base = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 10][x];
    if (x === y) return Math.max(5, base * 2);
    const gap = x - y - 1;
    return base + ((a & 3) === (b & 3) ? 2 : 0) - [0, 1, 2, 4, 5][Math.min(gap, 4)] + (gap < 2 && x < 10 ? 1 : 0) + x / 100 + y / 1000;
  };
  const table = new Float32Array(52 * 52);
  {
    const all = [];
    for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) all.push([chen(a, b), a, b]);
    all.sort((p, q) => p[0] - q[0]);
    all.forEach(([, a, b], i) => { table[a * 52 + b] = table[b * 52 + a] = i / (all.length - 1); });
  }
  const startStrength = (a, b) => table[a * 52 + b];

  // 蒙地卡羅勝率。cuts 是每個對手的起手牌下限（0 = 什麼牌都可能，0.8 = 只剩最好的兩成）。
  function equity(hole, board, cuts, times = 300, rnd = Math.random) {
    const used = new Set([...hole, ...board]), live = deck().filter(c => !used.has(c));
    let win = 0;
    for (let t = 0; t < times; t++) {
      let n = 0;
      const draw = () => { const j = n + Math.floor(rnd() * (live.length - n)); [live[n], live[j]] = [live[j], live[n]]; return live[n++]; };
      const opp = cuts.map(cut => {
        let a, b, tries = 0;
        do { if (tries) n -= 2; a = draw(); b = draw(); } while (startStrength(a, b) < cut && ++tries < 60);
        return [a, b];
      });
      const full = board.slice(); while (full.length < 5) full.push(draw());
      const mine = score([...hole, ...full]);
      let ties = 1, lost = false;
      for (const o of opp) { const s = score([...o, ...full]); if (s > mine) { lost = true; break; } if (s === mine) ties++; }
      if (!lost) win += 1 / ties;
    }
    return win / times;
  }
  return { RANKS, SUITS, HANDS, rank, suit, label, shuffle, deck, score, category, handName, best, startStrength, equity };
})();
if (typeof module !== 'undefined') module.exports = Cards;
