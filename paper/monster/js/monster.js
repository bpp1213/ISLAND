// 怪獸本體：把孩子的筆畫變成有身體、五官和手腳的角色
const EYES = ['two', 'one', 'three', 'stalk', 'lash'];
const LEGS = ['walk', 'many', 'spring', 'wing', 'wheel'];
const HATS = ['none', 'party', 'horn', 'bow', 'crown', 'sprout', 'antenna'];
const NAMES = ['咕嚕', '波波', '噗噗', '嘎嘎', '毛毛', '啵啵', '咚咚', '嚕嚕', '比比', '哇嗚', '呼呼', '皮皮',
  '糰子', '布丁', '麻糬', '餅乾', '豆豆', '泡泡', '圓圓', '跳跳', '叮叮', '嘟嘟', '湯圓', '芋圓'];
const LEG_HEIGHT = { walk: 46, many: 34, spring: 58, wing: 74, wheel: 34 };
const INK = PAL.ink;

const Monster = {
  // 由筆畫建立怪獸資料。padSize 是畫紙高度，用來記住畫得大還是小
  create(strokes, padSize, extra = {}) {
    const box = strokesBox(strokes), k = 300 / Math.max(box.w, box.h), seed = Math.floor(Math.random() * 1e9);
    const r = seeded(seed), ratio = box.w / box.h, size = Math.max(box.w, box.h) / padSize;
    const legs = ratio > 1.55 ? 'many' : ratio < 0.6 ? 'spring' : size < 0.32 ? 'wing' : r() < 0.2 ? 'wheel' : 'walk';
    return {
      id: Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
      name: NAMES[Math.floor(r() * NAMES.length)], seed,
      w: Math.round(box.w * k), h: Math.round(box.h * k), size: +clamp(size * 1.25, 0.6, 1.1).toFixed(2),
      strokes: strokes.map(s => ({
        c: s.c, w: +(s.w * k).toFixed(1),
        p: s.p.map((v, i) => Math.round((v - (i % 2 ? box.y : box.x)) * k)),
      })),
      eyes: EYES[Math.floor(r() * EYES.length)], legs, hat: HATS[Math.floor(r() * HATS.length)],
      mouth: Math.floor(r() * 3), out: true, ...extra,
    };
  },

  voice(m) { return clamp(1.75 - m.size * 0.85 + ((m.seed % 7) - 3) * 0.04, 0.65, 1.5); },

  body(m) {
    if (!m.cache) Object.defineProperty(m, 'cache', { value: this.build(m), enumerable: false });
    return m.cache;
  },

  build(m) {
    const P = 28, k = 0.4, W = m.w, H = m.h, R = 7;
    const mw = Math.ceil((W + P * 2) * k), mh = Math.ceil((H + P * 2) * k), size = mw * mh;

    // 1. 低解析度輪廓：補起小缺口，再把圈起來的地方填滿
    const small = makeCanvas(mw, mh), sg = small.getContext('2d', { willReadFrequently: true });
    sg.setTransform(k, 0, 0, k, P * k, P * k);
    m.strokes.forEach(s => drawStroke(sg, s, 0, '#000'));
    const alpha = sg.getImageData(0, 0, mw, mh).data;
    const ink = i => alpha[i * 4 + 3] > 100;
    const toInk = distanceTo(ink, mw, mh);
    const outside = new Uint8Array(size), stack = [0];
    outside[0] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % mw;
      for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < mw - 1], [i - mw, i >= mw], [i + mw, i < size - mw]]) {
        if (ok && !outside[j] && toInk[j] > R) { outside[j] = 1; stack.push(j); }
      }
    }
    const toOutside = distanceTo(i => outside[i], mw, mh);
    const filled = i => ink(i) || toOutside[i] > R;
    const inner = distanceTo(i => !filled(i), mw, mh), outer = distanceTo(filled, mw, mh);

    // 2. 主色
    const weight = {};
    for (const s of m.strokes) weight[s.c] = (weight[s.c] || 0) + (s.p.length + 4) * s.w;
    const main = COLORS[+Object.keys(weight).sort((a, b) => weight[b] - weight[a])[0]];

    // 3. 高解析度圖：剪下來的色紙，上面是孩子的蠟筆筆畫；影子另存一張
    const Q = 1.6, flat = makeCanvas((W + P * 2) * Q, (H + P * 2) * Q), f = flat.getContext('2d');
    const low = makeCanvas(mw, mh), lg = low.getContext('2d'), data = lg.createImageData(mw, mh);
    for (let i = 0; i < size; i++) data.data[i * 4 + 3] = clamp((3.2 - outer[i]) / 2, 0, 1) * 255;
    lg.putImageData(data, 0, 0);
    f.imageSmoothingQuality = 'high';
    f.drawImage(low, 0, 0, mw / k * Q, mh / k * Q);
    const px = f.getImageData(0, 0, flat.width, flat.height), paper = hexToRgb(mix(main.hex, '#fffaf0', 0.42));
    for (let i = 0; i < px.data.length; i += 4) {
      px.data[i] = paper[0]; px.data[i + 1] = paper[1]; px.data[i + 2] = paper[2];
      px.data[i + 3] = clamp((px.data[i + 3] - 128) * 3.5 + 128, 0, 255);
    }
    f.putImageData(px, 0, 0);
    f.setTransform(Q, 0, 0, Q, P * Q, P * Q);
    f.globalCompositeOperation = 'source-atop';
    m.strokes.forEach(s => drawStroke(f, s));
    const img = makeCanvas(flat.width, flat.height), shade = makeCanvas(flat.width, flat.height), h = shade.getContext('2d');
    img.getContext('2d').drawImage(Paper.finish(flat, Q), 0, 0);
    h.shadowColor = 'rgba(29,20,48,.42)'; h.shadowBlur = 7 * Q; h.shadowOffsetX = flat.width * 2 + 4.2 * Q; h.shadowOffsetY = 7 * Q;
    h.drawImage(img, -flat.width * 2, 0);

    // 4. 找出適合放五官與手腳的位置（原點在身體底部中央）
    const ux = x => (x + 0.5) / k - P - W / 2, uy = y => (y + 0.5) / k - P - H;
    let best = -1, eye = { x: 0, y: -H * 0.7, d: 20 };
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      const i = y * mw + x, up = clamp(-uy(y) / H, 0, 1);
      if (!filled(i) || up < 0.3) continue;
      const score = Math.min(inner[i], 22) * (0.45 + up * 0.55) - Math.abs(ux(x)) / W * 3;
      if (score > best) { best = score; eye = { x: ux(x), y: uy(y), d: inner[i] / k }; }
    }
    const scanColumn = (xu, fromTop) => {
      const c = Math.round((xu + W / 2 + P) * k);
      for (let off = 0; off < mw; off++) for (const x of [c - off, c + off]) {
        if (x < 0 || x >= mw) continue;
        for (let n = 0; n < mh; n++) {
          const y = fromTop ? n : mh - 1 - n;
          if (filled(y * mw + x)) return { x: ux(x), y: uy(y) };
        }
      }
      return { x: 0, y: 0 };
    };
    const scanRow = (yu, dir) => {
      const c = Math.round((yu + H + P) * k);
      for (let off = 0; off < mh; off++) for (const y of [c - off, c + off]) {
        if (y < 0 || y >= mh) continue;
        for (let n = 0; n < mw; n++) {
          const x = dir < 0 ? n : mw - 1 - n;
          if (filled(y * mw + x)) return { x: ux(x) - dir * 7, y: uy(y) };
        }
      }
      return { x: 0, y: yu };
    };
    const count = { walk: 2, many: clamp(Math.round(W / 55), 4, 6), spring: 1, wing: 2, wheel: 2 };
    const hips = {};
    for (const type of LEGS) {
      hips[type] = Array.from({ length: count[type] }, (_, i) => {
        const f = count[type] === 1 ? 0 : (i / (count[type] - 1) - 0.5) * (type === 'many' ? 0.78 : 0.46);
        const p = scanColumn(f * W, false);
        return { x: p.x, y: p.y - 8 };
      });
    }
    const armY = Math.min(-H * 0.32, eye.y + 45);
    return {
      img, shade, P, Q, W, H, eye, hips, color: main.hex, dark: mix(main.hex, '#33304a', 0.2),
      top: scanColumn(eye.x, true), left: scanRow(armY, -1), right: scanRow(armY, 1),
      eyeR: clamp(eye.d * 0.6, 17, 38),
    };
  },

  height(m) { return LEG_HEIGHT[m.legs] + m.h; },

  /*
   * 畫出怪獸，(x, y) 是腳底中央。
   * o：s 大小、t 時間、grow 手腳長出來的程度、walk 走路程度、phase 步伐、sq 壓扁拉長、
   *    lean 傾斜、arms 手勢、mouth 張嘴、lids 眼睛狀態、look 視線、jelly 晃動
   */
  draw(g, m, x, y, o = {}) {
    const { s = 1, t = 0, grow = 1, walk = 0, phase = 0, sq = 1, lean = 0, arms = 'idle', mouth = 0,
      lids = 'open', look = { x: 0, y: 0 }, jelly = 1 } = o;
    const b = this.body(m), { W, H, P, Q } = b, legs = m.legs, r = b.eyeR;
    const legH = LEG_HEIGHT[legs] * grow;
    const tt = t * 2.6 + (m.seed % 10);
    const bob = legs === 'wing' ? Math.sin(tt * 1.4) * 9 : -Math.abs(Math.sin(phase)) * 9 * walk;
    const springy = legs === 'spring' ? 1 + Math.sin(phase * 2) * 0.22 * walk : 1;
    const sx = 1 / Math.sqrt(sq), sy = sq * (1 + Math.sin(tt) * 0.012);
    const shift = v => { const n = clamp(-v / H, 0, 1.2); return (Math.sin(tt + n * 2.4) * 6 * jelly + lean * 60) * n; };
    const baseY = -legH * springy * (legs === 'wing' ? 1 : Math.min(1, sq)) + bob;
    const at = p => ({ x: p.x * sx + shift(p.y), y: baseY + p.y * sy });

    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.lineCap = g.lineJoin = 'round';

    if (grow > 0.02) {
      this.drawLegs(g, m, b, at, { grow, walk, phase, t: tt, baseY });
      if (legs === 'wing') this.drawWings(g, b, at, tt, grow);
      else this.drawArms(g, b, at, arms, t, grow);
    }

    // 身體切成一條一條，左右錯開就會像果凍一樣晃
    const lay = shift(-H);
    g.save();
    g.transform(1, 0, -lay / (H * sy), 1, lay * -(baseY) / (H * sy) * -1, 0);
    g.drawImage(b.shade, (-W / 2 - P) * sx, baseY - (H + P) * sy, (W + P * 2) * sx, (H + P * 2) * sy);
    g.restore();
    const N = 22, ih = b.img.height, iw = b.img.width, full = H + P * 2;
    for (let i = 0; i < N; i++) {
      const src = Math.floor(ih * i / N), end = Math.min(ih, Math.floor(ih * (i + 1) / N) + 2);
      const v = src / Q - P - H;
      g.drawImage(b.img, 0, src, iw, end - src,
        (-W / 2 - P) * sx + shift(v), baseY + v * sy, (W + P * 2) * sx, (end - src) / ih * full * sy);
    }
    if (grow > 0.02) this.drawFace(g, m, at(b.eye), at(b.top), r * grow, { mouth, lids, look, t: tt, color: b.color });
    g.restore();
  },

  drawLegs(g, m, b, at, { grow, walk, phase, t }) {
    b.hips[m.legs].forEach((hip, i) => {
      const h = at(hip), swing = Math.sin(phase + i * Math.PI) * walk, lift = Math.max(0, Math.cos(phase + i * Math.PI)) * walk;
      if (m.legs === 'wing') {
        const sway = Math.sin(t * 1.5 + i) * 5;
        limb(g, b.dark, 13, h.x, h.y, h.x + sway, h.y + 14, h.x + sway * 1.6, h.y + 28 * grow);
        foot(g, b.dark, h.x + sway * 1.6 + 4, h.y + 30 * grow, 13);
      } else if (m.legs === 'wheel') {
        limb(g, b.dark, 14, h.x, h.y, h.x, h.y / 2 - 8, h.x, -20 * grow);
        const wheel = Paper.sprite('wheel', 70, 74, 32, 32, [['ink', S.ell(0, 0, 24), 'S'], ['yellow', S.ell(0, 0, 16), 'S'], ['red', S.rect(-14, -2.5, 28, 5, 1), 'N'], ['red', S.rect(-2.5, -14, 5, 28, 1), 'N'], ['red', S.ell(0, 0, 5), 'N']]);
        g.save(); g.translate(h.x, -22 * grow); g.rotate(phase * 1.4); Paper.put(g, wheel, 0, 0, grow); g.restore();
      } else if (m.legs === 'spring') {
        const turns = 7, bottom = -10;
        g.lineWidth = 9 * grow;
        for (const [c, o] of [[SHADE, 3], [Paper.paint(PAL.ink), 0]]) {
          g.strokeStyle = c; g.beginPath(); g.moveTo(h.x + o, h.y + o);
          for (let n = 1; n < turns; n++) g.lineTo(h.x + o + (n % 2 ? 22 : -22) * grow, lerp(h.y, bottom, n / turns) + o);
          g.lineTo(h.x + o, bottom + o); g.stroke();
        }
        foot(g, b.dark, h.x, -9, 32 * grow);
      } else {
        const many = m.legs === 'many', fx = h.x + swing * 20, fy = -7 - lift * 18;
        limb(g, b.dark, (many ? 13 : 24) * grow, h.x, h.y, (h.x + fx) / 2 + 3, (h.y + fy) / 2, fx, fy - 3);
        foot(g, mix(b.dark, PAL.ink, 0.22), fx + 3, fy, (many ? 14 : 24) * grow);
      }
    });
  },

  drawWings(g, b, at, t, grow) {
    const wing = Paper.sprite('wing', 150, 150, 26, 100, [['white', 'M-6 8C20-80 95-75 88-32C112-12 84 18 66 8C56 34 24 30-6 8Z'], ['sky', 'M10 0C26-46 70-52 68-28C70-10 40 8 10 0Z', 'S']]);
    for (const side of [-1, 1]) {
      const p = at(side < 0 ? b.left : b.right);
      g.save();
      g.translate(p.x, p.y); g.scale(side * grow, grow); g.rotate(-0.35 + Math.sin(t * 5) * 0.45);
      Paper.put(g, wing, 0, 0);
      g.restore();
    }
  },

  drawArms(g, b, at, mode, t, grow) {
    const len = clamp(b.H * 0.3, 48, 78) * grow;
    for (const side of [-1, 1]) {
      const p = at(side < 0 ? b.left : b.right);
      const angle = {
        idle: 0.75 + Math.sin(t * 2 + side) * 0.12,
        wave: side > 0 ? -0.9 + Math.sin(t * 11) * 0.4 : 0.7,
        up: -1 + Math.sin(t * 14 + side) * 0.15,
        flail: Math.sin(t * 17 + side * 1.3) * 1.1,
        dance: Math.sin(t * 12.2 + (side > 0 ? 0 : Math.PI)),
        eat: -0.2 + Math.sin(t * 18) * 0.2,
      }[mode];
      const ex = p.x + side * Math.cos(angle) * len, ey = p.y + Math.sin(angle) * len, hand = Paper.paint(b.dark);
      limb(g, b.dark, 19 * grow, p.x, p.y, p.x + side * len * 0.6, p.y + Math.sin(angle) * len * 0.15 + 8, ex, ey);
      // 三根圓圓的手指
      for (const f of [-0.75, 0, 0.75]) disc(g, hand, ex + side * Math.cos(angle + f) * 10 * grow, ey + Math.sin(angle + f) * 10 * grow, 7.5 * grow, 2.5);
    }
  },

  drawFace(g, m, eye, top, r, { mouth, lids, look, t, color }) {
    if (m.hat !== 'none') {
      g.save(); g.translate(top.x, top.y + 8); g.rotate(Math.sin(t) * 0.05); Paper.put(g, this.hatSprite(m.hat), 0, 0, r / 24); g.restore();
    }
    const white = Paper.sprite('eye', 120, 124, 56, 56, [['white', S.ell(0, 0, 46, 49), 'S']]);
    const pupil = Paper.sprite('pupil', 80, 80, 37, 37, [['ink', S.ell(0, 0, 28, 30), 'S'], ['white', S.ell(-9, -11, 9), 'N'], ['white', S.ell(9, 11, 4.5), 'N']]);
    const layout = {
      two: [[-1.02, 0, 1], [1.02, 0, 0.92]], lash: [[-1.05, 0, 0.95], [1.05, 0, 0.95]],
      one: [[0, 0, 1.5]], three: [[-1.5, 0.15, 0.8], [0, -0.45, 0.95], [1.5, 0.15, 0.8]],
      stalk: [[-1.1, -1.9, 0.95], [1.1, -2.1, 0.95]],
    }[m.eyes];
    const dark = mix(color, PAL.ink, 0.2), sway = i => (m.eyes === 'stalk' ? Math.sin(t + i) * 3 : 0);
    if (m.eyes === 'stalk') layout.forEach(([dx, dy], i) => limb(g, dark, r * 0.42, eye.x + dx * r * 0.3, eye.y + r * 0.4, eye.x + dx * r * 0.4, eye.y - r, eye.x + dx * r + sway(i), eye.y + dy * r));
    const blink = lids === 'open' && Math.sin(t * 0.83 + m.seed) > 0.985;
    layout.forEach(([dx, dy, k], i) => {
      const x = eye.x + dx * r + sway(i), y = eye.y + dy * r, R = r * k;
      if (m.eyes === 'lash') for (const a of [-0.95, -0.55, -0.15]) {
        const c = Math.cos(dx < 0 ? Math.PI - a : a), n = Math.sin(a);
        limb(g, INK, R * 0.17, x + c * R * 0.9, y + n * R * 0.9, x + c * R * 1.2, y + n * R * 1.2, x + c * R * 1.4, y + n * R * 1.48, 0);
      }
      if (lids !== 'open' || blink) {
        disc(g, Paper.paint(mix(color, '#fffaf0', 0.2)), x, y, R, 3);
        g.strokeStyle = INK; g.lineWidth = Math.max(4, R * 0.2);
        g.beginPath();
        if (lids === 'happy') g.arc(x, y + R * 0.3, R * 0.55, Math.PI * 1.1, Math.PI * 1.9);
        else g.arc(x, y - R * 0.2, R * 0.6, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
        return;
      }
      Paper.put(g, white, x, y, R / 46);
      Paper.put(g, pupil, x + clamp(look.x, -1, 1) * R * 0.3, y + clamp(look.y, -1, 1) * R * 0.3, R / 46);
    });

    // 腮紅與嘴巴
    const my = eye.y + r * (m.eyes === 'one' ? 2.25 : m.eyes === 'stalk' ? 0.9 : 1.75), mw = r * 0.95;
    g.globalAlpha = 0.85;
    for (const side of [-1, 1]) { g.fillStyle = PAL.blush; g.beginPath(); g.ellipse(eye.x + side * r * 1.9, my - r * 0.15, r * 0.42, r * 0.29, 0, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    if (lids === 'closed' && mouth < 0.1) { disc(g, PAL.mouth, eye.x, my, r * 0.22, 2); return; }
    const open = r * (0.3 + mouth * 1.1), lips = new Path2D();
    lips.moveTo(eye.x - mw, my - r * 0.2);
    lips.quadraticCurveTo(eye.x, my + r * 0.05 - mouth * r * 0.7, eye.x + mw, my - r * 0.2);
    lips.bezierCurveTo(eye.x + mw * 0.85, my + open * 1.5, eye.x - mw * 0.85, my + open * 1.5, eye.x - mw, my - r * 0.2);
    lips.closePath();
    g.save(); g.translate(1.5, 3); g.fillStyle = SHADE; g.fill(lips); g.restore();
    g.fillStyle = Paper.paint(PAL.mouth); g.fill(lips);
    g.save(); g.clip(lips);
    disc(g, Paper.paint(PAL.tongue), eye.x, my + open * 1.25, r * 0.5);
    const ty = my - r * 0.24 - mouth * r * 0.3, sets = [[[-0.12, 0.34]], [[-0.62, 0.3], [0.34, 0.3]], [[-0.7, 0.32], [-0.33, 0.32], [0.04, 0.32], [0.41, 0.32]]];
    g.fillStyle = PAL.white;
    for (const [tx, tw] of sets[m.mouth]) g.fillRect(eye.x + tx * mw, ty, tw * mw, r * (0.4 + mouth * 0.25));
    g.restore();
  },

  hatSprite(hat) {
    const both = f => [-1, 1].flatMap(f);
    const layers = {
      party: () => [['yellow', 'M-26 0L0-62L26 0Q0 10-26 0Z'], ['red', S.ell(-8, -10, 5), 'N'], ['blue', S.ell(6, -26, 5), 'N'], ['green', S.ell(11, -7, 4), 'N'], ['pink', S.fur(0, -62, 10, 10, 7, 0.1), 'S']],
      horn: () => both(s => [['horn', `M${s * 8} 4Q${s * 16}-26 ${s * 48}-46Q${s * 50}-8 ${s * 34} 10Z`]]),
      bow: () => [...both(s => [['pink', `M0-8C${s * 18}-36 ${s * 46}-34 ${s * 42}-8C${s * 46} 16 ${s * 18} 18 0-8Z`]]), ['pinkD', S.ell(0, -8, 11), 'S']],
      crown: () => [['yellow', 'M-31 4L-36-36L-16-18L0-48L16-18L36-36L31 4Z'], ['red', S.ell(0, -9, 6), 'S'], ['blue', S.ell(-18, -7, 4), 'S'], ['blue', S.ell(18, -7, 4), 'S']],
      sprout: () => [['leafD', S.strip([0, 4], [4, -16], [0, -30], 7), 'S'], ...both(s => [['leafL', `M0-28C${s * 10}-54 ${s * 36}-54 ${s * 42}-41C${s * 32}-22 ${s * 14}-20 0-28Z`, 'S']])],
      antenna: () => both(s => [['pinkD', S.strip([s * 8, 4], [s * 12, -26], [s * 26, -40], 6), 'S'], ['yellow', S.ell(s * 27, -44, 11), 'S']]),
    };
    return Paper.sprite('hat-' + hat, 140, 120, 66, 88, layers[hat]());
  },

  // 一開始就住在島上的朋友
  friends() {
    const path = (c, w, n, f) => ({ c, w, p: Array.from({ length: n }, (_, i) => f(i / (n - 1))).flat() });
    const loop = (c, w, x, y, rx, ry, wob = 0) => path(c, w, 44, u => {
      const a = u * TAU * 1.02, k = 1 + Math.sin(a * 5) * wob;
      return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k];
    });
    const zigzag = (c, w, x0, x1, y0, y1, n) => path(c, w, n, u => [lerp(x0, x1, u), Math.round(u * (n - 1)) % 2 ? y1 : y0]);
    const make = (strokes, extra) => Monster.create(strokes, 400, extra);
    return [
      make([loop(1, 20, 200, 200, 120, 112, 0.09), zigzag(2, 14, 120, 280, 235, 280, 10)],
        { name: '布丁', eyes: 'two', legs: 'walk', hat: 'party', mouth: 1, seed: 21 }),
      make([loop(4, 18, 90, 210, 62, 58), loop(3, 18, 190, 200, 62, 60), loop(4, 18, 295, 190, 70, 70), zigzag(6, 9, 60, 120, 232, 250, 5)],
        { name: '豆豆', eyes: 'lash', legs: 'many', hat: 'antenna', mouth: 0, seed: 34 }),
      make([path(5, 20, 40, u => {
        const q = [[200, 40], [275, 330], [125, 330], [200, 40]], n = Math.min(2, Math.floor(u * 3)), f = u * 3 - n;
        return [lerp(q[n][0], q[n + 1][0], f), lerp(q[n][1], q[n + 1][1], f)];
      }), zigzag(6, 14, 155, 245, 270, 300, 7)],
        { name: '跳跳', eyes: 'one', legs: 'spring', hat: 'none', mouth: 2, seed: 55 }),
    ];
  },
};

