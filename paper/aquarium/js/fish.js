// 海洋朋友：把孩子的顏色和筆畫，變成一層一層的剪紙，再讓它游起來
const INK = PAL.ink;
const S = Shape;
/*
 * 範本。座標以中心為原點，頭朝右，大約 370 x 290。
 * parts 由下往上疊；flap 是會擺動的零件（轉軸、半徑）；move：h 左右游、v 上下漂。
 */
const KINDS = {
  fish: {
    zh: '小魚', en: 'Fish', move: 'h', eyes: [[92, -20]], r: 25, mouth: [128, 24], hat: [48, -82, 0.1],
    parts: ['M-66 0C-96-18-124-84-176-88C-156-44-156 44-176 88C-124 84-96 18-66 0Z', 'M-52-52C-46-112 14-142 74-120C62-102 68-84 84-56Z', 'M10 66C6 100-16 124-46 126C-44 104-56 84-54 58Z', S.ell(28, 0, 120, 88)],
    flaps: [{ at: [18, 26], d: 'M24 12C-6-4-50 14-64 52C-34 66 6 56 26 34Z', swing: 0.35 }],
  },
  shark: {
    zh: '鯊魚', en: 'Shark', move: 'h', eyes: [[104, -16]], r: 20, mouth: [128, 26], hat: [66, -58, 0.18],
    parts: ['M-108-2C-134-28-146-76-180-100C-184-54-170-22-160 0C-170 24-172 46-184 70C-148 56-126 28-108-2Z', 'M-34-40C-22-86-40-118-62-136C-4-134 44-100 54-46Z', 'M174 8C156-46 64-78-18-58C-70-44-108-20-136-6C-108 14-70 44-10 58C72 74 156 58 174 8Z'],
    belly: 'M172 18C110 86-4 74-70 36C-4 48 96 44 172 18Z',
    flaps: [{ at: [28, 36], d: 'M44 24C16 24-6 60-34 100C6 98 52 70 62 34Z', swing: 0.2 }],
  },
  puffer: {
    zh: '河豚', en: 'Pufferfish', move: 'h', eyes: [[52, -30]], r: 31, mouth: [98, 14], hat: [6, -104, 0],
    parts: ['M-92 0C-116-14-128-46-160-50C-150-18-150 18-160 50C-128 46-116 14-92 0Z', S.star(0, 0, 134, 20, 0.84), S.ell(0, 0, 112, 106)],
    belly: 'M100 34C84 110-60 124-96 44C-40 74 50 70 100 34Z',
    flaps: [{ at: [-24, 22], d: 'M-18 8C-44-6-74 6-84 32C-62 48-30 46-14 30Z', swing: 0.6 }],
  },
  turtle: {
    zh: '海龜', en: 'Turtle', move: 'h', eyes: [[148, -16]], r: 16, mouth: [166, 8], hat: [138, -44, 0.1],
    parts: ['M-100 24L-150 46L-98 50Z', 'M-60 40C-84 60-104 96-100 118C-66 118-26 92-18 56Z', S.ell(140, -4, 44, 40), S.strip([60, 24], [100, 26], [134, 8], 50, 40), 'M-120 46C-124-52-56-98 8-98C78-98 128-48 124 46Q4 78-120 46Z'],
    lines: ['M-60-66L-28-20L-62 28M-28-20H44M44-20L78-58M44-20L80 30M6-96V-96'],
    flaps: [{ at: [54, 42], d: 'M76 36C60 78 14 118-34 122C-24 86 14 50 40 34Z', swing: 0.4 }],
  },
  jelly: {
    zh: '水母', en: 'Jellyfish', move: 'v', eyes: [[-18, -58], [46, -58]], r: 21, mouth: [14, -26], hat: [0, -136, 0],
    parts: [S.strip([-84, 0], [-116, 60], [-88, 134], 20, 9), S.strip([84, 0], [116, 60], [88, 134], 20, 9), S.strip([-42, 0], [-22, 76], [-46, 140], 26, 12), S.strip([42, 0], [22, 76], [46, 140], 26, 12), S.strip([0, 0], [14, 70], [0, 126], 30, 14),
      'M-124 12C-132-92-62-138 0-138C62-138 132-92 124 12Q104 40 83 12Q62 40 41 12Q21 40 0 12Q-21 40-41 12Q-62 40-83 12Q-104 40-124 12Z'],
    flaps: [],
  },
  octopus: {
    zh: '章魚', en: 'Octopus', move: 'v', eyes: [[-14, -50], [52, -50]], r: 23, mouth: [20, -10], hat: [0, -138, 0],
    parts: [S.strip([-60, 6], [-120, 40], [-150, 104], 42, 16), S.strip([60, 6], [120, 40], [150, 104], 42, 16), S.strip([-40, 14], [-70, 70], [-92, 134], 42, 16), S.strip([40, 14], [70, 70], [92, 134], 42, 16), S.strip([-14, 16], [-20, 80], [-34, 140], 42, 16), S.strip([16, 16], [22, 80], [34, 140], 42, 16),
      'M-96 6C-128-64-84-140 0-140C84-140 128-64 96 6C72 44-72 44-96 6Z'],
    flaps: [],
  },
  seahorse: {
    zh: '海馬', en: 'Seahorse', move: 'v', eyes: [[22, -94]], r: 19, mouth: [92, -74], hat: [0, -138, -0.1],
    parts: ['M-40-36C-84-44-108-8-98 26C-76 22-58 28-44 40Z', S.star(-18, -108, 40, 7, 0.6), S.strip([14, 40], [-4, 126], [44, 128], 56, 26), S.strip([40, 128], [92, 124], [66, 88], 26, 14), 'M-34-92C-62-30-58 26-22 56C8 78 50 60 48 20C46-14 30-26 34-66Z', S.strip([30, -84], [66, -80], [100, -78], 34, 24), S.ell(8, -92, 48, 42)],
    lines: ['M-40-14Q0 0 40-10M-42 14Q4 28 46 16M-28 42Q8 54 40 42'],
    flaps: [{ at: [-10, -52], d: 'M-6-50C-34-62-60-44-64-22C-44-14-18-20-4-36Z', swing: 0.7 }],
  },
};
const KIND_LIST = [...Object.keys(KINDS), 'free'];
const EYES = ['round', 'lash', 'sleepy', 'star', 'wide'];
const TAILS = ['fan', 'fork', 'heart', 'ribbon', 'none'];
const HATS = ['none', 'bow', 'crown', 'flower', 'glasses', 'party'];
const TAIL_PATHS = {
  fan: 'M16 0C-14-12-34-56-86-64C-72-22-72 22-86 64C-34 56-14 12 16 0Z',
  fork: 'M16 0C-20-14-40-64-98-80C-82-36-64-14-58 0C-64 14-82 36-98 80C-40 64-20 14 16 0Z',
  heart: 'M16 0C-10-34-40-70-72-52C-98-36-88-10-66 0C-88 10-98 36-72 52C-40 70-10 34 16 0Z',
  ribbon: 'M16 0C-20-30-60-46-120-34C-100-20-104-6-122 4C-100 10-100 26-114 42C-60 46-20 28 16 0Z',
};
const FISH_NAMES = ['泡泡', '波波', '咕嚕', '小浪', '貝貝', '布丁', '芋圓', '麻糬', '亮亮', '嘟嘟', '點點', '湯圓', '珍珠', '海帶', '皮皮', '米粉', '果凍', '圓圓', '啵啵', '彎彎', '小藍', '豆花', '星星', '跳跳'];
const BOX = { w: 370, h: 290 }, PAD = 34, QUAL = 1.5;

const Fish = {
  create(kind, strokes, base, used = []) {
    const seed = Math.floor(Math.random() * 1e9), r = seeded(seed), free = kind === 'free';
    let w = BOX.w, h = BOX.h, k = 1, ox = w / 2, oy = h / 2;
    if (free) {
      const b = strokesBox(strokes);
      k = 270 / Math.max(b.w, b.h, 1); w = Math.round(b.w * k); h = Math.round(b.h * k);
      ox = -b.x; oy = -b.y;
    }
    const names = FISH_NAMES.filter(n => !used.includes(n));
    return {
      id: Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), name: names.length ? names[Math.floor(r() * names.length)] : pick(FISH_NAMES),
      seed, kind, base, w, h, days: 0, out: true, flip: false, eyes: EYES[Math.floor(r() * 2)], tail: TAILS[Math.floor(r() * 3)], hat: 'none',
      // 座標改成以身體中心為原點
      strokes: strokes.map(s => ({ c: s.c, w: +(s.w * k).toFixed(1), p: s.p.map((v, i) => Math.round(free ? (v + (i % 2 ? oy : ox)) * k - (i % 2 ? h : w) / 2 : v)) })),
    };
  },
  voice(f) { return 1.35 - Daily.size(f) * 0.4 + (f.seed % 7) * 0.05; },
  upright(f) { return KINDS[f.kind]?.move === 'v'; },

  mainColor(f) {
    const weight = {};
    if (f.base != null) weight[f.base] = 260;
    for (const s of f.strokes) weight[s.c] = (weight[s.c] || 0) + (s.p.length + 4) * s.w / 10;
    const best = Object.keys(weight).sort((a, b) => weight[b] - weight[a])[0];
    return COLORS[best ?? 4].hex;
  },
  body(f) {
    if (!f.cache) Object.defineProperty(f, 'cache', { value: this.build(f), enumerable: false, configurable: true, writable: true });
    return f.cache;
  },
  redo(f) { f.cache = null; },

  // 一片紙：先填底色，再把孩子的筆畫蓋上去，最後剪邊。paintOn(g) 負責畫出形狀
  piece(w, h, ox, oy, base, strokes, paintOn, extra) {
    const c = makeCanvas(w * QUAL, h * QUAL), g = c.getContext('2d');
    g.setTransform(QUAL, 0, 0, QUAL, ox * QUAL, oy * QUAL);
    g.fillStyle = base; paintOn(g);
    g.globalCompositeOperation = 'source-atop';
    strokes.forEach(s => drawStroke(g, s));
    extra?.(g);
    return Paper.finish(c, QUAL);
  },
  stack(g, sheet, lift) {
    g.save();
    if (lift) { g.shadowColor = 'rgba(29,20,48,.4)'; g.shadowBlur = 5 * QUAL; g.shadowOffsetX = 2 * QUAL; g.shadowOffsetY = 3.5 * QUAL; }
    g.drawImage(sheet, 0, 0); g.restore();
  },
  shadow(img) {
    const c = makeCanvas(img.width, img.height), g = c.getContext('2d');
    g.shadowColor = 'rgba(16,30,60,.34)'; g.shadowBlur = 9 * QUAL; g.shadowOffsetX = img.width * 2 + 6 * QUAL; g.shadowOffsetY = 12 * QUAL;
    g.drawImage(img, -img.width * 2, 0);
    return c;
  },
  // 會擺動的零件，裁成以轉軸為中心的小圖
  flap(def, base, strokes, lift = true) {
    const R = def.r || 130, c = makeCanvas(R * 2 * QUAL, R * 2 * QUAL), g = c.getContext('2d');
    const path = new Path2D(def.d), sheet = this.piece(R * 2, R * 2, R - def.at[0], R - def.at[1], base, strokes, p => p.fill(path));
    this.stack(g, sheet, lift);
    return { img: c, R, at: def.at, swing: def.swing };
  },

  build(f) {
    const strokes = f.flip ? f.strokes.map(s => ({ ...s, p: s.p.map((v, i) => i % 2 ? v : -v) })) : f.strokes;
    return f.kind === 'free' ? this.buildFree(f, strokes) : this.buildKind(f, strokes);
  },
  buildKind(f, strokes) {
    const k = KINDS[f.kind], main = this.mainColor(f), w = BOX.w + PAD * 2, h = BOX.h + PAD * 2, ox = w / 2, oy = h / 2;
    const base = f.base != null ? COLORS[f.base].hex : mix(main, '#fffaf0', 0.55);
    const img = makeCanvas(w * QUAL, h * QUAL), g = img.getContext('2d');
    k.parts.forEach((d, i) => {
      const path = new Path2D(d), top = i === k.parts.length - 1;
      const shade = top || k.move === 'v' && i > 2 ? base : mix(base, '#33304a', 0.1);
      this.stack(g, this.piece(w, h, ox, oy, shade, strokes, p => p.fill(path), top || f.kind === 'seahorse' ? p => {
        if (k.belly && top) { p.fillStyle = 'rgba(255,250,240,.62)'; p.fill(new Path2D(k.belly)); }
        if (k.lines) { p.strokeStyle = 'rgba(51,48,74,.2)'; p.lineWidth = 6; p.lineJoin = p.lineCap = 'round'; k.lines.forEach(l => p.stroke(new Path2D(l))); }
      } : null), i > 0);
    });
    return {
      img, shade: this.shadow(img), W: BOX.w, H: BOX.h, main, eyes: k.eyes, r: k.r, mouth: k.mouth, hat: k.hat, back: [],
      front: k.flaps.map(d => this.flap(d, mix(base, '#33304a', 0.12), strokes)),
    };
  },

  // 自由畫：筆畫圍起來的地方會變成身體，再幫牠長出眼睛、尾巴和鰭
  buildFree(f, strokes) {
    const W = f.w, H = f.h, P = PAD, k = 0.4, R = 7, mw = Math.ceil((W + P * 2) * k), mh = Math.ceil((H + P * 2) * k), size = mw * mh;
    const small = makeCanvas(mw, mh), sg = small.getContext('2d', { willReadFrequently: true });
    sg.setTransform(k, 0, 0, k, (P + W / 2) * k, (P + H / 2) * k);
    strokes.forEach(s => drawStroke(sg, s, 0, '#000'));
    const alpha = sg.getImageData(0, 0, mw, mh).data, ink = i => alpha[i * 4 + 3] > 100, toInk = distanceTo(ink, mw, mh);
    const outside = new Uint8Array(size), todo = [0];
    outside[0] = 1;
    while (todo.length) {
      const i = todo.pop(), x = i % mw;
      for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < mw - 1], [i - mw, i >= mw], [i + mw, i < size - mw]]) if (ok && !outside[j] && toInk[j] > R) { outside[j] = 1; todo.push(j); }
    }
    const toOutside = distanceTo(i => outside[i], mw, mh), filled = i => ink(i) || toOutside[i] > R;
    const inner = distanceTo(i => !filled(i), mw, mh), outer = distanceTo(filled, mw, mh);

    const main = this.mainColor(f), low = makeCanvas(mw, mh), lg = low.getContext('2d'), data = lg.createImageData(mw, mh);
    for (let i = 0; i < size; i++) data.data[i * 4 + 3] = clamp((3.4 - outer[i]) / 2, 0, 1) * 255;
    lg.putImageData(data, 0, 0);
    const w = W + P * 2, h = H + P * 2, paper = hexToRgb(mix(main, '#fffaf0', 0.5));
    const sheet = this.piece(w, h, w / 2, h / 2, '#000', strokes, g => {
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high';
      g.drawImage(low, 0, 0, mw / k * QUAL, mh / k * QUAL);
      const px = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
      for (let i = 0; i < px.data.length; i += 4) { px.data[i] = paper[0]; px.data[i + 1] = paper[1]; px.data[i + 2] = paper[2]; px.data[i + 3] = clamp((px.data[i + 3] - 128) * 3.5 + 128, 0, 255); }
      g.putImageData(px, 0, 0); g.restore();
    });
    const img = makeCanvas(w * QUAL, h * QUAL);
    img.getContext('2d').drawImage(sheet, 0, 0);

    const ux = x => (x + 0.5) / k - P - W / 2, uy = y => (y + 0.5) / k - P - H / 2;
    let best = -1, eye = [W * 0.25, 0, 20];
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      const i = y * mw + x, front = clamp(ux(x) / W + 0.5, 0, 1), up = clamp(0.5 - uy(y) / H, 0, 1);
      if (!filled(i) || front < 0.45) continue;
      const score = Math.min(inner[i], 16) * (0.4 + front * 0.6) * (0.75 + up * 0.25);
      if (score > best) { best = score; eye = [ux(x), uy(y), inner[i] / k]; }
    }
    const r = clamp(eye[2] * 0.55, 17, 30);
    // 尾巴接在最左邊、靠近身體中線的地方
    let tail = [-W / 2, 0], near = 1e9;
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) if (filled(y * mw + x)) { const cost = ux(x) + Math.abs(uy(y)) * 0.7; if (cost < near) { near = cost; tail = [ux(x) + 10, uy(y)]; } break; }
    let top = -H / 2;
    for (let y = 0, x = clamp(Math.round((eye[0] + W / 2 + P) * k), 0, mw - 1); y < mh; y++) if (filled(y * mw + x)) { top = uy(y); break; }
    const dark = mix(main, '#fffaf0', 0.18), back = [], fin = [eye[0] * 0.2 - W * 0.05, clamp(eye[1] + 40, -H * 0.1, H * 0.2)];
    if (f.tail !== 'none') back.push(this.flap({ at: [0, 0], d: TAIL_PATHS[f.tail], swing: 0.32 }, dark, [], false));
    if (back[0]) back[0].at = tail;
    const front = this.flap({ at: [0, 0], d: 'M8-12C-20-22-52-6-60 22C-34 38-2 28 12 10Z', swing: 0.45, r: 80 }, dark, []);
    front.at = fin;
    return { img, shade: this.shadow(img), W, H, main, eyes: [[eye[0], eye[1]]], r, mouth: [Math.min(W / 2 - 8, eye[0] + r * 1.1), eye[1] + r * 1.35], hat: [eye[0] - 6, top + 6, 0], back, front: [front] };
  },

  // 游泳時身體怎麼彎
  bend(b, up, ph, amp) {
    const { W, H } = b;
    if (up) return (x, y) => {
      const v = clamp((y + H / 2) / H, 0, 1), low = Math.max(0, v - 0.45) / 0.55, squeeze = Math.sin(ph) * 0.045 * amp;
      return [x * (1 + squeeze * (1 - low)) + Math.sin(ph - v * 4) * 13 * low * amp, y < 0 ? y * (1 - squeeze) : y * (1 + Math.sin(ph + 1.2) * 0.07 * amp)];
    };
    const c = 0.88 + Math.sin(ph + 1) * 0.12 * amp, x0 = -W * 0.12;
    return (x, y) => { const u = clamp((W / 2 - x) / W, 0, 1); return [x > x0 ? x : x0 - (x0 - x) * c, y + Math.sin(ph - u * 2.6) * 15 * amp * u ** 1.6]; };
  },

  /*
   * 畫出來，(x, y) 是身體中心。
   * o：s 大小、ph 擺動、dir 面向（-1 到 1）、tilt 傾斜、amp 擺動幅度、mouth 張嘴、lids 眼睛、look 視線、puff 鼓起來
   */
  draw(g, f, x, y, o = {}) {
    const { s = 1, ph = 0, dir = 1, tilt = 0, amp = 1, mouth = 0, lids = 'open', look = [0, 0], puff = 0, shade = true } = o;
    const b = this.body(f), up = this.upright(f), at = this.bend(b, up, ph, amp), P = PAD, Q = QUAL;
    const face = Math.abs(dir) < 0.14 ? (dir < 0 ? -0.14 : 0.14) : dir;
    g.save();
    g.translate(x, y); g.scale(s * face * (1 + puff * 0.35), s * (1 + puff * 0.42)); g.rotate(tilt);
    if (shade) g.drawImage(b.shade, -b.W / 2 - P, -b.H / 2 - P, b.W + P * 2, b.H + P * 2);
    const flap = (p, wag) => {
      const [px, py] = at(p.at[0], p.at[1]);
      g.save(); g.translate(px, py); g.rotate(Math.sin(ph + wag) * p.swing * amp); g.drawImage(p.img, -p.R, -p.R, p.R * 2, p.R * 2); g.restore();
    };
    b.back.forEach(p => flap(p, -2.4));
    // 身體切成一條一條，每一條錯開一點，就會像在水裡擺動
    const N = 22, iw = b.img.width, ih = b.img.height;
    for (let i = 0; i < N; i++) {
      if (up) {
        const a = Math.floor(ih * i / N), z = Math.floor(ih * (i + 1) / N), e = Math.min(ih, z + 1), ya = a / Q - b.H / 2 - P, ye = e / Q - b.H / 2 - P;
        const [dx, y0] = at(0, ya), y1 = at(0, ye)[1], k = at(100, ya)[0] - dx, hw = (b.W / 2 + P) * k / 100;
        g.drawImage(b.img, 0, a, iw, e - a, dx - hw, y0, hw * 2, y1 - y0);
      } else {
        const a = Math.floor(iw * i / N), z = Math.floor(iw * (i + 1) / N), e = Math.min(iw, z + 1), xa = a / Q - b.W / 2 - P, xe = e / Q - b.W / 2 - P;
        const [x0, dy] = at(xa, 0), x1 = at(xe, 0)[0];
        g.drawImage(b.img, a, 0, e - a, ih, x0, dy - b.H / 2 - P, x1 - x0, b.H + P * 2);
      }
    }
    b.front.forEach(p => flap(p, 0));
    const [mx, my] = at(...b.mouth);
    this.drawMouth(g, mx, my, b.r, mouth);
    for (const e of b.eyes) { const [ex, ey] = at(...e); this.drawEye(g, ex, ey, b.r * (f.eyes === 'wide' ? 1.2 : 1), f.eyes, lids, look); }
    if (f.hat !== 'none') this.drawHat(g, f, b, at);
    g.restore();
  },
  drawMouth(g, x, y, r, open) {
    if (open > 0.08) {
      g.fillStyle = PAL.mouth; g.beginPath(); g.ellipse(x, y, r * 0.42, r * (0.15 + open * 0.55), 0, 0, TAU); g.fill();
      g.fillStyle = PAL.tongue; g.beginPath(); g.ellipse(x, y + r * open * 0.35, r * 0.26, r * open * 0.22, 0, 0, TAU); g.fill();
    } else {
      g.strokeStyle = INK; g.lineWidth = Math.max(3.5, r * 0.2); g.lineCap = 'round';
      g.beginPath(); g.arc(x, y - r * 0.3, r * 0.42, 0.35, Math.PI - 0.35); g.stroke();
    }
  },
  drawEye(g, x, y, r, style, lids, look) {
    g.lineCap = 'round';
    if (lids !== 'open') {
      g.strokeStyle = INK; g.lineWidth = r * 0.24; g.beginPath();
      if (lids === 'happy') g.arc(x, y + r * 0.3, r * 0.62, Math.PI + 0.3, -0.3); else g.arc(x, y - r * 0.25, r * 0.62, 0.3, Math.PI - 0.3);
      g.stroke();
      return;
    }
    disc(g, PAL.white, x, y, r, 3);
    const px = x + look[0] * r * 0.3 + r * 0.1, py = y + look[1] * r * 0.3;
    if (style === 'star') { g.fillStyle = INK; g.fill(new Path2D(Shape.star(px, py, r * 0.72, 5, 0.55))); } else disc(g, INK, px, py, r * 0.6);
    disc(g, '#fff', px - r * 0.2, py - r * 0.22, r * 0.2);
    if (style === 'sleepy') { g.fillStyle = mix('#fffaf0', '#33304a', 0.3); g.beginPath(); g.arc(x, y, r * 1.03, Math.PI * 1.04, -Math.PI * 0.04); g.fill(); }
    if (style === 'lash') { g.strokeStyle = INK; g.lineWidth = r * 0.16; for (const a of [-1.15, -0.75, -0.35]) { g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r * 1.42, y + Math.sin(a) * r * 1.42); g.stroke(); } }
  },
  drawHat(g, f, b, at) {
    const glasses = f.hat === 'glasses', e = b.eyes;
    if (glasses) {
      for (const p of e) { const [x, y] = at(...p); g.strokeStyle = PAL.red; g.lineWidth = b.r * 0.32; g.beginPath(); g.arc(x, y, b.r * 1.32, 0, TAU); g.stroke(); }
      g.beginPath();
      const [x0, y0] = at(...e[0]);
      if (e[1]) { const [x1, y1] = at(...e[1]); if (x1 - x0 > b.r * 2.7) { g.moveTo(x0 + b.r * 1.3, y0); g.lineTo(x1 - b.r * 1.3, y1); } } else { g.moveTo(x0 - b.r * 1.3, y0); g.lineTo(x0 - b.r * 2.4, y0 - b.r * 0.3); }
      g.stroke();
      return;
    }
    const [x, y] = at(b.hat[0], b.hat[1]);
    g.save(); g.translate(x, y); g.rotate(b.hat[2]); Paper.put(g, Art.hat(f.hat), 0, 0, f.kind === 'turtle' ? 0.7 : 1); g.restore();
  },
  // 嘴巴在畫面上的位置
  mouthAt(f, x, y, s, dir) { const m = this.body(f).mouth; return [x + m[0] * s * (dir < 0 ? -1 : 1), y + m[1] * s]; },

  // 一開始就住在水族箱裡的兩位朋友
  friends() {
    const dots = (c, w, list) => list.map(([x, y]) => ({ c, w, p: [x, y, x + 1, y] })), band = (c, w, x, h) => ({ c, w, p: [x - 6, -h, x + 6, -h / 2, x + 8, 0, x + 6, h / 2, x - 6, h] });
    const a = this.create('fish', [band(6, 26, 50, 96), band(6, 26, -30, 90), ...dots(2, 24, [[10, -44], [12, 0], [10, 44], [-120, -40], [-120, 40]])], 1);
    const j = this.create('jelly', [...dots(0, 26, [[-70, -70], [-30, -110], [30, -112], [80, -76], [-96, -20], [96, -20]]), { c: 2, w: 16, p: [-110, 2, -60, 12, 0, 4, 60, 12, 110, 2] }], 6);
    a.name = '橘子'; a.eyes = 'round'; j.name = '果凍'; j.eyes = 'lash'; a.id = 'friend-a'; j.id = 'friend-b';
    return [a, j];
  },
};
