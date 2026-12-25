// 拉霸機規則：滾輪、賠率、算獎。不碰畫面，瀏覽器和 node 都能用。
const Slots = (() => {
  // 滾輪上的符號。賠率是「總押注的幾倍」，三個連成一線才算。
  const SYMBOLS = {
    seven: { name: '幸運七', pay: 50 },
    cat: { name: '招財貓', pay: 100, wild: true },
    lantern: { name: '天燈', scatter: true },
    boba: { name: '珍珠奶茶', pay: 10 },
    pineapple: { name: '鳳梨', pay: 5 },
    bao: { name: '小籠包', pay: 3 },
    chicken: { name: '雞排', pay: 2 },
    candy: { name: '糖葫蘆', pay: 1 },
  };
  const key = { 7: 'seven', W: 'cat', L: 'lantern', M: 'boba', P: 'pineapple', B: 'bao', C: 'chicken', T: 'candy' };
  const strip = s => [...s].map(c => key[c]);
  const STRIPS = [
    strip('7TCBTPLCTMBCWTPBTCLTMCBP'),
    strip('WTBCPTL7CTBMTCPBTLCTBMPC'),
    strip('LCTPB7TCMTBCPLTWCBTPTMCB'),
  ];
  const N = 24;
  const LINES = [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]]; // 每條線在三個滾輪上的列
  const BETS = [10, 20, 50, 100];
  const FREE_SPINS = 6, FREE_TIMES = 2, HOLD_CHANCE = .2;
  const POOL_START = 5000, POOL_RATE = .02;

  const spin = (rng, held = [], prev = []) => STRIPS.map((_, i) => held[i] ? prev[i] : Math.floor(rng() * N));
  // stops 是每個滾輪最上面那一格的位置。grid[滾輪][列]
  const grid = stops => stops.map((s, r) => [0, 1, 2].map(k => STRIPS[r][(s + k) % N]));

  function evaluate(stops) {
    const g = grid(stops), wins = [];
    LINES.forEach((rows, line) => {
      const s = rows.map((row, r) => g[r][row]);
      const base = s.find(x => x !== 'cat') || 'cat';
      if (base !== 'lantern' && s.every(x => x === base || x === 'cat')) wins.push({ line, symbol: base, times: SYMBOLS[base].pay });
    });
    return {
      grid: g, wins,
      times: wins.reduce((a, w) => a + w.times, 0),
      free: g.every(col => col.includes('lantern')),
      jackpot: g.every(col => col[1] === 'seven'), // 中間線三個真的 7
    };
  }
  const api = { SYMBOLS, STRIPS, N, LINES, BETS, FREE_SPINS, FREE_TIMES, HOLD_CHANCE, POOL_START, POOL_RATE, spin, grid, evaluate };
  if (typeof module !== 'undefined') module.exports = api;
  return api;
})();
