// 共用工具：數學、顏色、蠟筆筆觸
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 固定種子的亂數，讓同一隻怪獸每次看起來都一樣
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const x = hexToRgb(a), y = hexToRgb(b);
  return '#' + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join('');
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

const COLORS = [
  { hex: '#d9503f', zh: '紅色', en: 'Red' },
  { hex: '#ee8a45', zh: '橘色', en: 'Orange' },
  { hex: '#f3bf4f', zh: '黃色', en: 'Yellow' },
  { hex: '#6b9e63', zh: '綠色', en: 'Green' },
  { hex: '#4a7fa8', zh: '藍色', en: 'Blue' },
  { hex: '#7d64a8', zh: '紫色', en: 'Purple' },
  { hex: '#e98a8f', zh: '粉紅色', en: 'Pink' },
  { hex: '#8e6248', zh: '咖啡色', en: 'Brown' },
  { hex: '#33304a', zh: '黑色', en: 'Black' },
  { hex: '#ff5fa2', zh: '彩虹', en: 'Rainbow', rainbow: true },
];

// 蠟筆顆粒
const crayonTiles = COLORS.map((color, index) => {
  const tile = makeCanvas(128, 128), g = tile.getContext('2d'), r = seeded(index + 7);
  g.fillStyle = color.hex;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = r() < 0.65 ? `rgba(255,255,255,${0.1 + r() * 0.22})` : `rgba(40,0,40,${0.05 + r() * 0.1})`;
    g.fillRect(r() * 128, r() * 128, 1 + r() * 2.4, 1 + r() * 1.6);
  }
  return tile;
});
const tilePaint = makeCanvas(1, 1).getContext('2d');
const crayonPaint = crayonTiles.map(tile => tilePaint.createPattern(tile, 'repeat'));

/*
 * 畫一筆。stroke = { c: 顏色編號, w: 粗細, p: [x, y, x, y, ...] }
 * from：從第幾個點開始畫（邊畫邊更新時使用）；solid：指定單一顏色（算輪廓時使用）
 */
function drawStroke(g, stroke, from = 0, solid = null) {
  const p = stroke.p, n = p.length / 2, rainbow = COLORS[stroke.c].rainbow;
  const paint = i => solid || (rainbow ? `hsl(${(i * 9) % 360} 62% 60%)` : crayonPaint[stroke.c]);
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = stroke.w;
  if (from === 0) {
    g.fillStyle = paint(0);
    g.beginPath();
    g.arc(p[0], p[1], stroke.w / 2, 0, TAU);
    g.fill();
  }
  for (let i = Math.max(1, from); i < n; i++) {
    const ax = p[i * 2 - 2], ay = p[i * 2 - 1], bx = p[i * 2], by = p[i * 2 + 1];
    const sx = i > 1 ? (p[i * 2 - 4] + ax) / 2 : ax, sy = i > 1 ? (p[i * 2 - 3] + ay) / 2 : ay;
    g.strokeStyle = paint(i);
    g.beginPath();
    g.moveTo(sx, sy);
    g.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
    if (i === n - 1) g.lineTo(bx, by);
    g.stroke();
  }
}

function strokesBox(strokes) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of strokes) {
    for (let i = 0; i < s.p.length; i += 2) {
      x0 = Math.min(x0, s.p[i] - s.w / 2); x1 = Math.max(x1, s.p[i] + s.w / 2);
      y0 = Math.min(y0, s.p[i + 1] - s.w / 2); y1 = Math.max(y1, s.p[i + 1] + s.w / 2);
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// 格子距離：每一格到最近的「目標格」有多遠
function distanceTo(isTarget, w, h) {
  const d = new Float32Array(w * h), D = Math.SQRT2;
  for (let i = 0; i < d.length; i++) d[i] = isTarget(i) ? 0 : 1e4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (x) d[i] = Math.min(d[i], d[i - 1] + 1);
    if (y) {
      d[i] = Math.min(d[i], d[i - w] + 1);
      if (x) d[i] = Math.min(d[i], d[i - w - 1] + D);
      if (x < w - 1) d[i] = Math.min(d[i], d[i - w + 1] + D);
    }
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x;
    if (x < w - 1) d[i] = Math.min(d[i], d[i + 1] + 1);
    if (y < h - 1) {
      d[i] = Math.min(d[i], d[i + w] + 1);
      if (x) d[i] = Math.min(d[i], d[i + w - 1] + D);
      if (x < w - 1) d[i] = Math.min(d[i], d[i + w + 1] + D);
    }
  }
  return d;
}
