/*
 * 剪紙拼貼風格：色盤、形狀、紙紋、剪邊與陰影。
 * 固定的圖案用 Paper.sprite() 先做好一次再重複使用；每一格都會變形的手腳用 paint 紙紋直接畫。
 */
const PAL = {
  white: '#fffaf0', ink: '#33304a', blush: '#f0a08e', mouth: '#7d3247', tongue: '#e58084', sky: '#a9d8dc', sun: '#f6bd4b', sunC: '#f0963f',
  hillF: '#a8c48a', hillN: '#6d9f71', leaf: '#3f7f62', leaf2: '#c0b14b', leafL: '#7fb07c', leafD: '#35694f', wood: '#8e6248', woodL: '#c99b6a',
  horn: '#f0b544', teal: '#2f8f95', tealD: '#1f6a74', pink: '#e98a8f', pinkD: '#c9626f', yellow: '#f3bf4f', yellow2: '#f6d27a', red: '#d9503f', redD: '#ae3a38',
  orange: '#ee8a45', orangeD: '#c96a2b', cream: '#f8e6c8', gravel: '#d9bf98', blue: '#4a7fa8', blueD: '#345f86', green: '#6b9e63', window: '#e4f0ea',
  purple: '#7d64a8', moon: '#fbe7a6', star: '#f3cf74',
};

// ---- 形狀（SVG 路徑字串） ----
const Shape = {
  smooth(p) {
    const mid = (a, b) => `${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}`;
    return `M${mid(p[0], p[1])}` + p.map((_, i) => { const a = p[(i + 1) % p.length], b = p[(i + 2) % p.length]; return `Q${a[0]} ${a[1]} ${mid(a, b)}`; }).join('') + 'Z';
  },
  ell(x, y, rx, ry = rx, rot = 0) {
    const c = Math.cos(rot), s = Math.sin(rot);
    return this.smooth(Array.from({ length: 36 }, (_, i) => { const t = i / 36 * TAU, u = rx * Math.cos(t), v = ry * Math.sin(t); return [x + u * c - v * s, y + u * s + v * c]; }));
  },
  rect(x, y, w, h, r = 6) { return `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`; },
  star(x, y, r, n = 5, k = 0.5) {
    return 'M' + Array.from({ length: n * 2 }, (_, i) => { const t = i / n * Math.PI - Math.PI / 2, q = i % 2 ? r * k : r; return `${x + q * Math.cos(t)} ${y + q * Math.sin(t)}`; }).join('L') + 'Z';
  },
  // 花邊圓：樹冠、花瓣雲朵邊
  fur(x, y, rx, ry, n, amp) {
    const at = i => { const t = i / n * Math.PI, k = i % 2 ? 1 : 1 + amp * 2; return `${x + rx * k * Math.cos(t)} ${y + ry * k * Math.sin(t)}`; };
    let d = `M${at(1)}`;
    for (let i = 2; i <= n * 2; i += 2) d += `Q${at(i)} ${at(i + 1)}`;
    return d + 'Z';
  },
  cloud(x, y, s) { return `M${x - 90 * s} ${y + 30 * s}A${34 * s} ${34 * s} 0 0 1 ${x - 70 * s} ${y - 32 * s}A${46 * s} ${46 * s} 0 0 1 ${x + 12 * s} ${y - 52 * s}A${38 * s} ${38 * s} 0 0 1 ${x + 74 * s} ${y - 24 * s}A${30 * s} ${30 * s} 0 0 1 ${x + 88 * s} ${y + 30 * s}Z`; },
  heart(x, y, r) { return `M${x} ${y + r}C${x - r * 1.9} ${y - r * 0.3} ${x - r * 0.8} ${y - r * 1.5} ${x} ${y - r * 0.4}C${x + r * 0.8} ${y - r * 1.5} ${x + r * 1.9} ${y - r * 0.3} ${x} ${y + r}Z`; },
  // 兩端粗細不同的彎曲紙條
  strip(a, q, b, w0, w1 = w0) {
    const L = [], R = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, u = 1 - t, x = u * u * a[0] + 2 * u * t * q[0] + t * t * b[0], y = u * u * a[1] + 2 * u * t * q[1] + t * t * b[1];
      let dx = 2 * u * (q[0] - a[0]) + 2 * t * (b[0] - q[0]), dy = 2 * u * (q[1] - a[1]) + 2 * t * (b[1] - q[1]);
      const l = Math.hypot(dx, dy) || 1, w = lerp(w0, w1, t) / 2; dx /= l; dy /= l;
      L.push(`${x - dy * w} ${y + dx * w}`); R.unshift(`${x + dy * w} ${y - dx * w}`);
    }
    return `M${L.join('L')}L${R.join('L')}Z`;
  },
};

const Paper = {
  cache: new Map(), paints: new Map(), pool: [],
  // 位移、模糊、濃度：B 背景大片、M 主要、S 小零件
  depth: { B: [10, 11, 0.38], M: [7, 7, 0.4], S: [2.6, 3, 0.4], N: [0, 0, 0] },

  // 紙張表面的細小起伏
  grain: (() => {
    const n = 192, c = makeCanvas(n, n), g = c.getContext('2d'), d = g.createImageData(n, n), r = seeded(9);
    const raw = Float32Array.from({ length: n * n }, r), at = (x, y) => raw[((y + n) % n) * n + (x + n) % n];
    const soft = (x, y) => (at(x, y) * 2 + at(x + 1, y) + at(x, y + 1) + at(x - 1, y) + at(x, y - 1)) / 6;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = soft(x + 1, y + 1) - soft(x - 1, y - 1), k = v > 0 ? 255 : 30;
      d.data.set([k, k, k, Math.min(34, Math.abs(v) * 62)], (y * n + x) * 4);
    }
    g.putImageData(d, 0, 0);
    return c;
  })(),

  // 有紙紋的顏色，可當 fillStyle 或 strokeStyle
  paint(color) {
    if (!this.paints.has(color)) {
      const c = makeCanvas(this.grain.width, this.grain.height), g = c.getContext('2d');
      g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); g.drawImage(this.grain, 0, 0);
      this.paints.set(color, g.createPattern(c, 'repeat'));
    }
    return this.paints.get(color);
  },

  temp(i, w, h) {
    const c = this.pool[i] || (this.pool[i] = makeCanvas(w, h)), g = c.getContext('2d');
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);
    return [c, g];
  },

  // 把一張平面圖變成手剪的紙：邊緣微微不平、有紙紋和切邊亮暗。傳回暫存畫布
  finish(src, D, amp = 1.5) {
    const w = src.width, h = src.height, step = Math.max(2, Math.round(Math.max(w, h) / 420) * 2);
    const wave = v => (Math.sin(v * 0.21 / D) + Math.sin(v * 0.083 / D + 2) + Math.sin(v * 0.47 / D + 1) * 0.5) * amp * D / 2;
    const [a, ag] = this.temp(1, w, h), [b, bg] = this.temp(2, w, h);
    for (let y = 0; y < h; y += step) ag.drawImage(src, 0, y, w, step, wave(y), y, w, step);
    for (let x = 0; x < w; x += step) bg.drawImage(a, x, 0, step, h, x, wave(x + 90 * D), step, h);
    bg.globalCompositeOperation = 'source-atop';
    bg.fillStyle = bg.createPattern(this.grain, 'repeat');
    bg.fillRect(0, 0, w, h);
    const [r, rg] = this.temp(3, w, h);
    for (const [s, color] of [[1, 'rgba(255,255,255,.5)'], [-1, 'rgba(0,0,0,.17)']]) {
      rg.globalCompositeOperation = 'source-over'; rg.clearRect(0, 0, w, h); rg.drawImage(b, 0, 0);
      rg.globalCompositeOperation = 'destination-out'; rg.drawImage(b, s * 1.3 * D, s * 1.5 * D);
      rg.globalCompositeOperation = 'source-in'; rg.fillStyle = color; rg.fillRect(0, 0, w, h);
      bg.drawImage(r, 0, 0);
    }
    return b;
  },

  // 疊上一片紙。depth 是陰影深淺，ox/oy 是原點位置
  cut(g, D, ox, oy, color, d, depth = 'M') {
    const w = g.canvas.width, h = g.canvas.height, [c, cg] = this.temp(0, w, h), [dy, blur, op] = this.depth[depth];
    cg.setTransform(D, 0, 0, D, ox * D, oy * D);
    cg.fillStyle = color; cg.fill(new Path2D(d));
    const sheet = this.finish(c, D, depth === 'S' || depth === 'N' ? 0.8 : 1.5);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (op) { g.shadowColor = `rgba(29,20,48,${op})`; g.shadowBlur = blur * D; g.shadowOffsetX = dy * 0.6 * D; g.shadowOffsetY = dy * D; }
    g.drawImage(sheet, 0, 0);
    g.restore();
  },

  // 做好一張固定圖案。layers：[顏色, 形狀, 深淺]
  sprite(key, w, h, ox, oy, layers) {
    if (!this.cache.has(key)) {
      const D = 2, c = makeCanvas(w * D, h * D), g = c.getContext('2d');
      for (const [color, d, depth] of layers) this.cut(g, D, ox, oy, PAL[color] || color, d, depth);
      this.cache.set(key, { c, w, h, ox, oy });
    }
    return this.cache.get(key);
  },
  put(g, s, x, y, k = 1, ky = k) { g.drawImage(s.c, x - s.ox * k, y - s.oy * ky, s.w * k, s.h * ky); },
};

// ---- 每一格直接畫的紙片 ----
const SHADE = 'rgba(29,20,48,.26)';
function disc(g, color, x, y, r, lift = 0) {
  r = Math.max(0, r);
  if (lift) { g.fillStyle = SHADE; g.beginPath(); g.arc(x + lift * 0.6, y + lift, r, 0, TAU); g.fill(); }
  g.fillStyle = color;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}
function limb(g, color, w, x0, y0, cx, cy, x1, y1, lift = 4) {
  g.lineWidth = Math.max(0.5, w); g.lineCap = 'round';
  for (const [c, o] of lift ? [[SHADE, lift], [Paper.paint(color), 0]] : [[color, 0]]) {
    g.strokeStyle = c;
    g.beginPath(); g.moveTo(x0 + o * 0.6, y0 + o); g.quadraticCurveTo(cx + o * 0.6, cy + o, x1 + o * 0.6, y1 + o); g.stroke();
  }
}
function foot(g, color, x, y, r) {
  r = Math.max(0, r);
  for (const [c, o] of [[SHADE, 3], [Paper.paint(color), 0]]) { g.fillStyle = c; g.beginPath(); g.ellipse(x + o * 0.6, y + o, r, r * 0.55, 0, 0, TAU); g.fill(); }
}
