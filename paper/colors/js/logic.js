// 魔法調色師的規則：混色、取名字、出題。不碰畫面，方便測試。
const Paint = (() => {
  // 一滴顏料用一個字母代表，鍋子就是一串字母，例如 'ryw'
  const PAINTS = { r: 'red', y: 'yellow', b: 'blue', w: 'white', k: 'black' };
  const HUES = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'brown'];
  const HUE_OF = { r: 'red', y: 'yellow', b: 'blue', ry: 'orange', yb: 'green', rb: 'purple', ryb: 'brown' };
  const ZH = { red: '紅色', orange: '橘色', yellow: '黃色', green: '綠色', blue: '藍色', purple: '紫色', brown: '咖啡色' };
  // 24 個顏色，剛好排成收集冊的 8 欄 × 3 列（淺、原色、深）
  const COLORS = {};
  for (const tone of ['light', '', 'dark']) for (const hue of HUES) {
    const id = tone ? `${tone}-${hue}` : hue;
    COLORS[id] = { zh: ({ light: '淺', dark: '深' }[tone] || '') + ZH[hue], en: tone ? `${tone} ${hue}` : hue };
  }
  COLORS['light-red'] = { zh: '粉紅色', en: 'pink' };
  Object.assign(COLORS, { white: { zh: '白色', en: 'white' }, gray: { zh: '灰色', en: 'gray' }, black: { zh: '黑色', en: 'black' } });
  const BOOK = [['light-', 'white'], ['', 'gray'], ['dark-', 'black']].flatMap(([tone, last]) => [...HUES.map(h => tone + h), last]);

  const count = (drops, c) => [...drops].filter(d => d === c).length;
  function name(drops) {
    if (!drops) return null;
    const hue = HUE_OF[[...'ryb'].filter(c => drops.includes(c)).join('')], tone = count(drops, 'w') - count(drops, 'k');
    if (!hue) return !drops.includes('k') ? 'white' : !drops.includes('w') ? 'black' : 'gray';
    return tone > 0 ? `light-${hue}` : tone < 0 ? `dark-${hue}` : hue;
  }

  // 電腦直接把紅藍黃的數值平均會變得灰灰的，所以用「紅黃藍色立方」內插：角落就是顏料混出來該有的顏色
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const cube = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, hex(v)]));
  const CUBES = {
    light: cube({ r: '#f09fae', y: '#fae596', b: '#9ccbe6', ry: '#f8bd8f', yb: '#add59b', rb: '#c3abe2', ryb: '#c9a586' }),
    plain: cube({ r: '#d9503f', y: '#f3bf4f', b: '#4a7fa8', ry: '#ee8a45', yb: '#6b9e63', rb: '#8a6bb0', ryb: '#8e6248' }),
    dark: cube({ r: '#96302e', y: '#b0892e', b: '#2b4a70', ry: '#a9541f', yb: '#386641', rb: '#523a78', ryb: '#553627' }),
  };
  const CREAM = hex('#fffaf0'), INK = hex('#33304a');
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  function hueAt(c, r, y, b) {
    const sum = [0, 0, 0];
    for (const [k, rgb] of Object.entries(c)) {
      const part = (k.includes('r') ? r : 1 - r) * (k.includes('y') ? y : 1 - y) * (k.includes('b') ? b : 1 - b);
      rgb.forEach((v, i) => { sum[i] += v * part; });
    }
    return sum; // 最多的那個顏料一定是 1，所以「什麼都沒有」的角落用不到
  }
  function rgb(drops) {
    const [r, y, b, w, k] = [...'rybwk'].map(c => count(drops, c)), most = Math.max(r, y, b);
    if (!most) return lerp(CREAM, INK, k / (w + k)).map(Math.round);
    const at = c => hueAt(c, r / most, y / most, b / most), net = w - k;
    const t = Math.abs(net) / (r + y + b + Math.abs(net)), [mid, end] = net > 0 ? [CUBES.light, CREAM] : [CUBES.dark, INK];
    // 加一點白先到淺色，再多才慢慢變白；黑也一樣。三滴混色只加一滴白，也要看得出變淺
    const s = Math.min(1, t * 2.4);
    let out = lerp(at(CUBES.plain), at(mid), s);
    if (t > .5) out = lerp(out, end, (t - .5) * 1.2);
    const both = Math.min(w, k);
    return lerp(out, lerp(CREAM, INK, .5), both ? both / drops.length : 0).map(Math.round);
  }
  const css = drops => `rgb(${rgb(drops).join(',')})`;

  // 題目：顏色 -> 最少的顏料
  const RECIPES = {
    red: 'r', yellow: 'y', blue: 'b', orange: 'ry', green: 'yb', purple: 'rb', 'light-red': 'rw', 'light-blue': 'bw',
    brown: 'ryb', 'light-orange': 'ryw', 'light-green': 'ybw', 'light-purple': 'rbw', gray: 'wk', 'dark-red': 'rk', 'dark-blue': 'bk', 'dark-green': 'ybk',
  };
  const MIXED = ['orange', 'green', 'purple'];
  const LEVELS = {
    small: [{ pick: ['red', 'yellow', 'blue'], jars: 'ryb' }, { pick: MIXED, jars: 'ryb' }, { pick: MIXED, jars: 'ryb' }, { pick: ['light-red', 'light-blue'], jars: 'rybw' }],
    big: [{ pick: MIXED }, { pick: ['light-red', 'light-blue', ...MIXED] }, { pick: ['red', 'yellow', 'blue', ...MIXED], listen: true }, { pick: ['brown', 'light-orange', 'light-green', 'light-purple'] }, { pick: ['gray', 'dark-red', 'dark-blue', 'dark-green'] }],
  };
  const POT_MAX = 6;
  const ITEMS = {
    house: { zh: '房子', en: 'house' }, balloon: { zh: '熱氣球', en: 'balloon' }, car: { zh: '車子', en: 'car' }, boat: { zh: '帆船', en: 'boat' }, windmill: { zh: '風車', en: 'windmill' },
    tree: { zh: '大樹', en: 'tree' }, flower: { zh: '花朵', en: 'flower' }, kite: { zh: '風箏', en: 'kite' }, mailbox: { zh: '信箱', en: 'mailbox' }, tent: { zh: '帳篷', en: 'tent' },
  };
  const ANIMALS = ['rabbit', 'elephant', 'giraffe', 'cat', 'pig', 'frog', 'penguin', 'lion'];

  function shuffle(list, rng = Math.random) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // done 是已經上過色的東西，排到後面，玩兩三輪就能把整個村子塗完
  function makeRound(level, done = [], rng = Math.random) {
    const items = shuffle(Object.keys(ITEMS), rng).sort((a, b) => done.includes(a) - done.includes(b)), animals = shuffle(ANIMALS, rng), used = [];
    return LEVELS[level].map(({ pick, jars = 'rybwk', listen = false }, i) => {
      const color = shuffle(pick.filter(c => !used.includes(c)), rng)[0];
      used.push(color);
      return { item: items[i], animal: animals[i], color, recipe: RECIPES[color], jars, listen };
    });
  }
  // 只要沒加到不該加的顏料，再加下去就還調得出來
  const reachable = (drops, recipe) => [...drops].every(d => recipe.includes(d));
  const missing = (drops, recipe) => [...recipe].find(d => !drops.includes(d)) || recipe[0];

  return { PAINTS, HUES, COLORS, BOOK, RECIPES, LEVELS, ITEMS, ANIMALS, POT_MAX, name, rgb, css, lerp, makeRound, reachable, missing, shuffle };
})();
if (typeof module !== 'undefined') module.exports = Paint;
