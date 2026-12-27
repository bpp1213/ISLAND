// 水族箱的場景、裝飾、食物與訪客（剪紙拼貼）
const DECOR = {
  starfish: { zh: '海星', en: 'Starfish', x: 0.2, y: 0.8 }, coral: { zh: '珊瑚', en: 'Coral', x: 0.13, y: 0.74 }, castle: { zh: '城堡', en: 'Castle', x: 0.77, y: 0.725 },
  chest: { zh: '寶箱', en: 'Treasure', x: 0.68, y: 0.81 }, train: { zh: '小火車', en: 'Train', x: 0.56, y: 0.762 }, amphora: { zh: '陶罐', en: 'Jar', x: 0.87, y: 0.79 },
  ship: { zh: '沉船', en: 'Ship', x: 0.3, y: 0.735 }, helmet: { zh: '潛水頭盔', en: 'Helmet', x: 0.8, y: 0.815 }, arch: { zh: '石拱門', en: 'Arch', x: 0.65, y: 0.72 }, anchor: { zh: '船錨', en: 'Anchor', x: 0.07, y: 0.8 },
};
const FOODS = { pellet: { zh: '飼料', en: 'Fish food', n: 4 }, shrimp: { zh: '蝦子', en: 'Shrimp', n: 2 }, weed: { zh: '海草', en: 'Seaweed', n: 2 } };
const GUESTS = {
  whale: { zh: '鯨魚', en: 'Whale' }, dolphin: { zh: '海豚', en: 'Dolphin' }, manta: { zh: '魟魚', en: 'Ray' },
  submarine: { zh: '潛水艇', en: 'Submarine' }, school: { zh: '一群小魚', en: 'Little fish' }, sunfish: { zh: '翻車魚', en: 'Sunfish' },
};
const GUEST_LIST = Object.keys(GUESTS);
const WATER = { glow: mix('#fffaf0', '#a9d8dc', 0.42), light: '#a9d8dc', mid: mix('#a9d8dc', '#2f8f95', 0.38), deep: mix('#a9d8dc', '#2f8f95', 0.74), dark: '#2f8f95', edge: '#1f6a74' };

const Art = {
  food(kind, i = 0) {
    if (kind === 'pellet') return Paper.sprite('pellet' + i, 34, 34, 15, 15, [[['red', 'orange', 'yellow', 'green'][i], S.fur(0, 0, 10, 9, 6, 0.06), 'S']]);
    if (kind === 'shrimp') return Paper.sprite('shrimp', 64, 60, 30, 28, [['pink', 'M-18 20L-28 10L-20 6Z', 'S'], ['pink', 'M-22 12C-26-20 8-28 22-10C24-2 16 2 10-2C-2-8-10 0-10 16Z', 'S'], ['white', S.strip([-16, -6], [-10, -4], [-6, -2], 4), 'N'], ['white', S.strip([-4, -17], [-2, -12], [0, -7], 4), 'N'], ['ink', S.ell(14, -9, 3), 'N']]);
    return Paper.sprite('weed', 54, 60, 25, 28, [['leafD', 'M-4 24C-22 6-14-6-18-22C2-18 2-4 4 22Z', 'S'], ['green', 'M-2 24C-2 6 6-4 18-18C22 2 14 12 4 25Z', 'S']]);
  },
  hat(kind) {
    const L = {
      bow: [['red', 'M0-8C-18-36-46-34-42-8C-44 16-18 12 0-6Z', 'S'], ['red', 'M0-8C18-36 46-34 42-8C44 16 18 12 0-6Z', 'S'], ['redD', S.ell(0, -8, 11), 'S']],
      crown: [['yellow', 'M-40 6L-46-42L-22-20L0-54L22-20L46-42L40 6Q0 16-40 6Z', 'S'], ['red', S.ell(0, -10, 8), 'S'], ['blue', S.ell(-24, -7, 6), 'S'], ['blue', S.ell(24, -7, 6), 'S']],
      flower: [...Array.from({ length: 6 }, (_, n) => ['pink', S.ell(19 * Math.cos(n / 6 * TAU), -14 + 19 * Math.sin(n / 6 * TAU), 13), 'S']), ['yellow', S.ell(0, -14, 12), 'S']],
      party: [['blue', 'M-30 8L2-68L32 6Q0 18-30 8Z', 'S'], ['yellow', S.ell(-6, -10, 7), 'S'], ['yellow', S.ell(12, -20, 6), 'S'], ['yellow', S.ell(0, -38, 5), 'S'], ['red', S.fur(2, -68, 12, 12, 7, 0.1), 'S']],
    };
    return Paper.sprite('hat-' + kind, 116, 110, 54, 84, L[kind]);
  },
  heart() { return Paper.sprite('heart', 60, 60, 28, 28, [['red', S.heart(0, 0, 18), 'S']]); },
  star() { return Paper.sprite('star', 56, 56, 26, 26, [['star', S.star(0, 0, 22), 'S']]); },
  bubble() {
    if (!Paper.cache.has('bubble')) {
      const c = makeCanvas(80, 80), g = c.getContext('2d');
      g.fillStyle = 'rgba(255,250,240,.26)'; g.strokeStyle = 'rgba(255,250,240,.85)'; g.lineWidth = 4;
      g.beginPath(); g.arc(40, 40, 34, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = '#fffaf0'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(40, 40, 22, Math.PI * 1.05, Math.PI * 1.45); g.stroke();
      Paper.cache.set('bubble', { c, w: 40, h: 40, ox: 20, oy: 20 });
    }
    return Paper.cache.get('bubble');
  },
  // 肚子餓的想法泡泡
  wish(kind) {
    const f = kind === 'pellet' ? [['orange', S.ell(-9, -46, 8), 'S'], ['yellow', S.ell(9, -50, 8), 'S'], ['red', S.ell(2, -32, 8), 'S']] : kind === 'shrimp' ? [['pink', 'M-22-28C-26-60 8-68 22-50C24-42 16-38 10-42C-2-48-10-40-10-24Z', 'S']] : [['leafD', 'M-4-20C-22-38-14-50-18-62C2-60 2-48 4-22Z', 'S'], ['green', 'M-2-20C-2-38 6-48 18-60C22-42 14-32 4-19Z', 'S']];
    return Paper.sprite('wish-' + kind, 104, 116, 48, 96, [['white', S.ell(-10, 2, 6), 'S'], ['white', S.fur(0, -42, 34, 34, 9, 0.05), 'S'], ...f]);
  },
  kelp(i) {
    const c = [['leafD', 'leaf'], ['green', 'leafL'], ['leaf', 'hillN'], ['leaf2', 'hillF']][i], H = [330, 250, 290, 190][i], L = [[c[0], S.strip([0, 0], [-10, -H * 0.5], [6, -H], 15, 7), 'S']];
    for (let n = 0; n < 6; n++) { const y = -H * (0.12 + n * 0.15), d = n % 2 ? 1 : -1, l = 62 - n * 5; L.push([c[n % 2], `M${d * 2} ${y}C${d * l * 0.4} ${y - 34} ${d * l} ${y - 26} ${d * l * 1.12} ${y - 56}C${d * l * 0.5} ${y - 62} ${d * 6} ${y - 40} ${d * 2} ${y}Z`, 'S']); }
    L.push([c[1], S.ell(8, -H - 12, 10, 24, 0.2), 'S']);
    return Paper.sprite('kelp' + i, 170, H + 60, 82, H + 44, L);
  },
  // 樹枝狀珊瑚
  branch(x, y, s, n = 5, seed = 1) {
    const r = seeded(seed), out = [];
    const grow = (x0, y0, a, l, w, d) => {
      const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l;
      out.push(S.strip([x0, y0], [(x0 + x1) / 2 + (r() - 0.5) * l * 0.3, (y0 + y1) / 2], [x1, y1], w, w * 0.78), S.ell(x1, y1, w * 0.42));
      if (d) for (const t of [-0.5, 0.42]) grow(x1, y1, a + t + (r() - 0.5) * 0.3, l * 0.78, w * 0.76, d - 1);
    };
    for (let i = 0; i < n; i++) grow(x + (i - (n - 1) / 2) * 9 * s, y, -Math.PI / 2 + (i - (n - 1) / 2) * 0.42, (46 + r() * 22) * s, 21 * s, 2);
    return out;
  },
  // 多片形狀先合成一片，陰影才不會疊在一起
  union(key, w, h, ox, oy, color, list, depth = 'M') {
    if (!Paper.cache.has(key)) {
      const D = 2, c = makeCanvas(w * D, h * D), t = makeCanvas(w * D, h * D), g = t.getContext('2d'), cg = c.getContext('2d'), [dy, blur, op] = Paper.depth[depth];
      g.setTransform(D, 0, 0, D, ox * D, oy * D); g.fillStyle = PAL[color] || color; list.forEach(d => g.fill(new Path2D(d)));
      cg.shadowColor = `rgba(29,20,48,${op})`; cg.shadowBlur = blur * D; cg.shadowOffsetX = dy * 0.6 * D; cg.shadowOffsetY = dy * D;
      cg.drawImage(Paper.finish(t, D), 0, 0);
      Paper.cache.set(key, { c, w, h, ox, oy });
    }
    return Paper.cache.get(key);
  },
  coral(color, seed, n = 3) { return this.union('coral-' + color + seed, 340, 300, 164, 270, color, this.branch(0, 20, 1, n, seed)); },

  decor(id) {
    const tower = (x, w, h) => [['pink', S.rect(x - w / 2, -h, w, h + 6, 3)], ['purple', `M${x - w * 0.68} ${-h}L${x} ${-h - w * 1.2}L${x + w * 0.68} ${-h}Z`, 'S'], ['yellow2', S.ell(x, -h + 30, 8, 12), 'S']];
    const L = {
      starfish: [['orange', S.smooth(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU - 1.57, q = i % 2 ? 24 : 62; return [q * Math.cos(a), -40 + q * Math.sin(a)]; })), 'S'], ['yellow2', S.ell(0, -62, 4), 'N'], ['yellow2', S.ell(20, -46, 4), 'N'], ['yellow2', S.ell(-20, -46, 4), 'N'], ['ink', S.ell(-8, -42, 4), 'N'], ['ink', S.ell(8, -42, 4), 'N'], ['redD', 'M-7-32Q0-22 7-32Q0-28-7-32Z', 'N']],
      castle: [...tower(-58, 48, 92), ...tower(58, 48, 92), ...tower(0, 76, 128), ['mouth', 'M-15 6V-26Q0-52 15-26V6Z', 'S']],
      chest: [['wood', S.rect(-62, -52, 124, 58, 8)], ['woodL', 'M-66-46C-66-104 66-104 66-46Z'], ['yellow', S.rect(-66, -54, 132, 12, 3), 'S'], ['yellow', S.rect(-14, -62, 28, 32, 6), 'S'], ['ink', S.ell(0, -47, 5, 7), 'N'], ['yellow', S.rect(-52, -40, 9, 44, 2), 'S'], ['yellow', S.rect(43, -40, 9, 44, 2), 'S']],
      train: [['ink', S.rect(-78, -14, 156, 9, 4), 'S'], ['blue', S.rect(-74, -96, 58, 84, 7)], ['window', S.rect(-62, -84, 34, 30, 5), 'S'], ['redD', S.rect(-82, -106, 74, 14, 6), 'S'], ['red', S.rect(-24, -64, 88, 52, 16)], ['ink', S.rect(30, -92, 20, 32, 3), 'S'], ['yellow', S.rect(24, -100, 32, 13, 5), 'S'], ['yellow2', S.ell(64, -40, 9), 'S'], ...[-54, -8, 42].flatMap(x => [['ink', S.ell(x, -4, 19), 'S'], ['yellow', S.ell(x, -4, 8), 'S']])],
      amphora: [['orangeD', S.strip([-22, -104], [-62, -100], [-38, -62], 11), 'S'], ['orangeD', S.strip([22, -104], [62, -100], [38, -62], 11), 'S'], ['orange', 'M-22-120H22C16-96 24-90 40-72C62-44 32-2 20 6H-20C-32-2-62-44-40-72C-24-90-16-96-22-120Z'], ['orangeD', S.rect(-28, -128, 56, 14, 6), 'S'], ['cream', 'M-49-58L-36-46L-24-58L-12-46L0-58L12-46L24-58L36-46L49-58L50-46L36-32L24-45L12-32L0-45L-12-32L-24-45L-36-32L-50-46Z', 'S']],
      ship: [['wood', S.strip([10, -40], [12, -110], [22, -176], 11), 'S'], ['cream', 'M28-168C74-140 78-96 66-66C50-76 32-76 18-70Z', 'S'], ['cream', 'M10-150C-36-128-46-92-40-66C-26-74-8-74 6-68Z', 'S'], ['wood', 'M-108-62C-60-50 50-44 116-74C108-20 78 6 62 8H-62C-88-4-104-34-108-62Z'], ['woodL', 'M-104-48C-50-34 50-30 112-58L108-44C50-16-50-20-100-34Z', 'S'], ...[-50, 0, 50].map(x => ['ink', S.ell(x, -10, 9), 'S'])],
      helmet: [['yellow', S.rect(-56, -26, 112, 32, 12)], ['orange', S.ell(0, -72, 58, 56)], ['yellow', S.ell(6, -70, 40, 38), 'S'], ['blueD', S.ell(6, -70, 29, 28), 'S'], ['sky', S.ell(-4, -80, 9, 6, -0.5), 'N'], ['yellow', S.ell(-54, -70, 12, 17), 'S'], ['yellow', S.rect(-14, -136, 28, 16, 6), 'S']],
      arch: [['gravel', 'M-104 8C-116-40-104-92-70-118C-34-150 44-148 78-112C110-80 114-30 104 8H56C62-30 60-60 38-78C10-96-26-92-44-70C-60-48-56-20-50 8Z'], ['leafL', 'M-88-100C-60-140-6-146 24-138C10-120-30-126-46-104C-58-88-72-100-88-100Z', 'S'], ['pink', S.ell(84, -40, 12), 'S'], ['pink', S.ell(92, -62, 8), 'S']],
      anchor: [['wood', S.strip([-6, -140], [30, -176], [62, -150], 7), 'S'], ['blueD', 'M-9-120H9V-26C34-28 50-42 54-58L40-54L64-92L82-50L68-54C62-10 28 8 0 8C-28 8-62-10-68-54L-82-50L-64-92L-40-54L-54-58C-50-42-34-28-9-26Z'], ['blueD', S.rect(-36, -108, 72, 14, 6), 'S'], ['blueD', `${S.ell(0, -134, 19)}${S.ell(0, -134, 9)}`, 'S']],
    }[id];
    return L ? Paper.sprite('decor-' + id, 270, 230, 128, 200, L) : this.coral('red', 8);
  },
  clam(open) {
    const back = [['pinkD', S.ell(0, -24, 74, 22)]], fan = (y, k) => `M-78 ${y}C-86 ${y - 60 * k}-50 ${y - 92 * k}-36 ${y - 74 * k}C-26 ${y - 100 * k} 26 ${y - 100 * k} 36 ${y - 74 * k}C50 ${y - 92 * k} 86 ${y - 60 * k} 78 ${y}Q0 ${y + 22} -78 ${y}Z`;
    const ribs = y => [-40, 0, 40].map(x => ['pinkD', S.strip([x * 0.5, y - 4], [x * 0.8, y - 30], [x, y - 58], 4), 'N']);
    const L = open ? [['pink', fan(-50, 1)], ...ribs(-50), ...back, ['white', S.ell(0, -36, 17), 'S'], ['pink', 'M-78-22Q0 6 78-22C70 14 40 22 0 22C-40 22-70 14-78-22Z']]
      : [['pink', 'M-78-16Q0 0 78-16C70 14 40 22 0 22C-40 22-70 14-78-16Z'], ['pink', fan(-14, 0.92)], ...ribs(-14), ['ink', S.ell(-15, -34, 6), 'N'], ['ink', S.ell(15, -34, 6), 'N'], ['redD', 'M-9-22Q0-11 9-22Q0-17-9-22Z', 'N']];
    return Paper.sprite(open ? 'clam-open' : 'clam', 220, 210, 104, 168, L);
  },
  snail() {
    return Paper.sprite('snail', 150, 110, 70, 88, [['yellow2', 'M-52 4C-50-14-20-16 20-16C30-30 34-40 48-40C66-38 66-16 56 0Q50 8 40 8H-44Z', 'S'], ['yellow2', S.strip([44, -36], [44, -50], [38, -60], 6), 'S'], ['yellow2', S.strip([54, -36], [58, -50], [60, -58], 6), 'S'], ['purple', S.ell(-10, -34, 36, 34), 'S'], ['pink', S.ell(-8, -33, 23, 21), 'S'], ['purple', S.ell(-6, -32, 11), 'S'], ['ink', S.ell(54, -24, 4), 'N']]);
  },
  sponge() { return Paper.sprite('sponge', 130, 104, 60, 46, [['yellow', S.fur(0, 0, 50, 32, 9, 0.05), 'M'], ...[[-26, -8, 7], [4, -12, 5], [24, 2, 8], [-8, 10, 6], [-32, 10, 4]].map(([x, y, r]) => ['sunC', S.ell(x, y, r), 'N'])]); },
  // 玻璃上的水草
  moss(i) {
    const r = seeded(i + 30), list = [S.fur(0, 0, 46, 38, 8, 0.12)];
    for (let n = 0; n < 6; n++) { const a = n / 6 * TAU + r(); list.push(S.ell(Math.cos(a) * 46, Math.sin(a) * 38, 12 + r() * 13), S.ell(Math.cos(a + 0.4) * 72, Math.sin(a + 0.4) * 60, 4 + r() * 6)); }
    return this.union('moss' + i, 210, 190, 100, 90, ['hillN', 'leafL', 'green'][i], list, 'S');
  },
  guest(id) {
    const L = {
      whale: [['blueD', 'M-190-6C-230-20-250-60-270-84C-256-94-232-92-216-80C-206-98-184-104-168-98C-168-70-176-40-160-14Z'], ['blueD', 'M-190-30C-120-110 40-130 150-90C226-60 226 20 176 56C90 96-90 80-190-6Z'], ['window', 'M196 14C190 46 170 62 140 72C60 92-40 78-100 44C0 60 120 50 196 14Z', 'S'], ['blue', 'M40 40C20 70-6 104-40 112C-44 84-30 52-4 34Z', 'S'], ['ink', S.ell(140, -14, 9), 'N'], ['white', S.ell(143, -17, 3), 'N'], ['sky', 'M70-112C70-140 50-156 34-150C44-172 70-170 78-150C86-170 112-172 122-150C106-156 86-140 84-112Z', 'S']],
      dolphin: [['blue', 'M-170 6C-196-10-206-36-228-50C-204-58-182-46-170-30C-160-46-146-52-128-50C-134-28-146-10-150 8Z'], ['blue', 'M-10-60C-20-90-36-102-54-108C-16-116 24-90 36-56Z'], ['blue', 'M-170 4C-110-60 40-90 118-46C140-40 170-34 196-22C200-12 180-6 150-4C130 40-40 60-170 4Z'], ['white', 'M150-4C130 40-20 52-90 26C0 36 90 24 150-4Z', 'S'], ['blueD', 'M40 18C30 46 8 66-16 72C-16 50 0 28 14 14Z', 'S'], ['ink', S.ell(104, -22, 7), 'N']],
      manta: [['ink', S.strip([-60, 20], [-160, 50], [-250, 20], 14, 4), 'S'], ['purple', 'M130 0C90-20 60-60 20-120C-10-90-70-40-90 10C-60 40-10 60 30 100C60 60 100 40 130 0Z'], ['purple', S.strip([110, -14], [140, -30], [156, -16], 16, 9), 'S'], ['purple', S.strip([110, 14], [140, 30], [156, 18], 16, 9), 'S'], ['window', S.ell(20, 0, 20, 9), 'N'], ['white', S.ell(92, -12, 9), 'S'], ['white', S.ell(92, 12, 9), 'S'], ['ink', S.ell(94, -12, 5), 'N'], ['ink', S.ell(94, 12, 5), 'N']],
      submarine: [['orangeD', 'M-170-44L-206-60V60L-170 44Z'], ['orangeD', S.rect(-10, -120, 70, 60, 10)], ['orangeD', S.strip([30, -110], [30, -150], [66, -150], 13), 'S'], ['yellow', S.rect(-180, -72, 360, 144, 70)], ['orange', S.rect(-170, 26, 340, 16, 6), 'S'], ...[-92, 0, 92].flatMap((x, i) => [['orangeD', S.ell(x, -14, 38), 'S'], ['sky', S.ell(x, -14, 29), 'S'], ...(i === 2 ? [['woodL', S.ell(x, -8, 19), 'S'], ['woodL', S.ell(x - 14, -24, 7), 'S'], ['woodL', S.ell(x + 14, -24, 7), 'S'], ['ink', S.ell(x - 7, -10, 3), 'N'], ['ink', S.ell(x + 7, -10, 3), 'N'], ['wood', S.ell(x, -2, 5, 3.5), 'N']] : [])])],
      school: [[-150, 0], [-90, -60], [-80, 46], [-10, -14], [50, -76], [60, 50], [120, -10]].flatMap(([x, y], i) => { const c = ['orange', 'red', 'yellow'][i % 3]; return [[c, `M${x - 26} ${y}L${x - 54} ${y - 20}V${y + 20}Z`, 'S'], [c, S.ell(x, y, 34, 21), 'S'], ['ink', S.ell(x + 18, y - 4, 4), 'N']]; }),
      sunfish: [['blue', 'M-20-90C-30-130-24-160-6-176C24-150 30-110 26-80Z'], ['blue', 'M-20 90C-30 130-24 160-6 176C24 150 30 110 26 80Z'], ['blueD', S.fur(-84, 0, 32, 76, 7, 0.08)], ['sky', S.ell(0, 0, 112, 98)], ['blue', 'M-8-10C-32-24-58-10-60 8C-44 26-20 22-6 10Z', 'S'], ['white', S.ell(62, -22, 18), 'S'], ['ink', S.ell(66, -21, 10), 'N'], ['pink', S.ell(108, 8, 9, 13), 'S']],
    }[id];
    return Paper.sprite('guest-' + id, 560, 400, 292, 190, L);
  },

  // 水族箱：一層一層的紙往中間挖開，越裡面越亮。傳回 [後景, 前景]
  scene(W, H) {
    const D = Math.min(devicePixelRatio || 1, 2, 1900 / Math.max(W, H)), u = Math.min(W, H) / 800, E = 14, w = W / u, h = H / u;
    const layer = () => { const c = makeCanvas((W + E * 2) * D, (H + E * 2) * D); return [c, c.getContext('2d')]; };
    const crop = c => { const o = makeCanvas(W * D, H * D); o.getContext('2d').drawImage(c, -E * D, -E * D); return o; };
    const [back, g] = layer(), [front, fg] = layer();
    const sheet = (t, color, d, depth = 'B') => Paper.cut(t, D * u, E / u, E / u, PAL[color] || color, d, depth);
    const put = (t, s, x, y, k, flip = 1) => { t.save(); t.setTransform(D, 0, 0, D, E * D, E * D); t.translate(x, y); t.scale(flip, 1); Paper.put(t, s, 0, 0, k * u); t.restore(); };
    const all = `M-60-60H${w + 60}V${h + 60}H-60Z`;
    const hole = (f, seed) => {
      const n = 26, p = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = f * (1 + 0.05 * Math.sin(a * 3 + seed) + 0.045 * Math.sin(a * 7 + seed * 2.3)); return [w * 0.5 + w * 0.5 * q * Math.cos(a), h * 0.42 + h * 0.5 * q * Math.sin(a)]; });
      return all + S.smooth(p);
    };
    const dune = (y, a, s) => { const p = []; for (let i = 0; i <= 8; i++) p.push([w * i / 8, y + Math.sin(i * 1.3 + s) * a]); return `M-60 ${h + 60}V${p[0][1]}` + p.slice(1).map((q, i) => `Q${p[i][0] + (i ? 0 : -30)} ${p[i][1]} ${(p[i][0] + q[0]) / 2} ${(p[i][1] + q[1]) / 2}`).join('') + `L${w + 60} ${p[8][1]}V${h + 60}Z`; };

    sheet(g, WATER.glow, all, 'N');
    sheet(g, WATER.light, hole(0.6, 1)); sheet(g, WATER.mid, hole(0.82, 2.4));
    // 遠方的岩石和珊瑚，顏色淡一點才有距離感
    const far = mix(PAL.teal, '#a9d8dc', 0.42);
    sheet(g, far, `M-60 ${h + 60}V${h * 0.5}C${w * 0.05} ${h * 0.44} ${w * 0.1} ${h * 0.5} ${w * 0.14} ${h * 0.58}C${w * 0.2} ${h * 0.56} ${w * 0.24} ${h * 0.64} ${w * 0.3} ${h * 0.7}H${w * 0.7}C${w * 0.75} ${h * 0.6} ${w * 0.8} ${h * 0.62} ${w * 0.84} ${h * 0.54}C${w * 0.9} ${h * 0.42} ${w * 0.96} ${h * 0.46} ${w + 60} ${h * 0.44}V${h + 60}Z`);
    sheet(g, WATER.deep, hole(1.03, 4.1));
    sheet(g, mix(PAL.gravel, '#a9d8dc', 0.35), dune(h * 0.7, 9, 0.5));
    put(g, this.coral('pink', 3), W * 0.93, H * 0.72, 0.8); put(g, this.coral('orange', 5), W * 0.05, H * 0.73, 0.75);
    sheet(g, 'cream', dune(h * 0.755, 10, 2));
    sheet(g, WATER.dark, hole(1.2, 5.6));
    const r = seeded(11);
    for (let i = 0; i < 16; i++) { const x = r() * w, y = h * (0.79 + r() * 0.06), q = 5 + r() * 10; sheet(g, ['gravel', 'woodL', 'white', 'pink'][i % 4], S.ell(x, y, q * 1.3, q), 'S'); }

    // 前景只在四周，魚會從後面游過去
    sheet(fg, 'gravel', dune(h * 0.9, 8, 4));
    sheet(fg, WATER.edge, hole(1.36, 7.2));
    const k = W < H ? 0.8 : 1;
    put(fg, this.coral('purple', 12, 4), W * 0.015, H * 0.95, 1.25 * k); put(fg, this.coral('red', 4, 4), W * 0.985, H * 0.96, 1.35 * k); put(fg, this.coral('yellow', 9), W * 0.1, H * 0.99, 0.85 * k); put(fg, this.coral('pinkD', 7), W * 0.9, H * 1.0, 0.8 * k);
    return [crop(back), crop(front)];
  },
};
