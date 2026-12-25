// 美術：剪紙拼貼風。每個圖案都是一片片剪好的色紙疊起來，有毛邊、紙紋和陰影。
// 每個函式都以 (x, y) 為中心、以 s（一格的大小）或 r（半徑）決定尺寸。
// 剪紙的陰影和紙紋畫起來比較慢，所以同樣大小的圖案只剪一次，之後直接貼上。
const Art = (() => {
  const TAU = Math.PI * 2;
  const RATIO = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));

  const INK = '#33304a', WHITE = '#fffaf0', BLUSH = '#f0a08e';
  const RED = '#d9503f', RED_DARK = '#ae3a38', YELLOW = '#f3bf4f', CREAM = '#f8e6c8';
  const BLUE = '#4a7fa8', BLUE_DARK = '#345f86', GREEN = '#6b9e63', GREEN_DARK = '#4b7c4d';
  const WOOD = '#8e6248', RAIL = '#6a6878', GRAVEL = '#d9bf98', LEAF_DARK = '#35694f';

  const THEMES = {
    meadow: { ground: '#6d9f71', cell: '#a8c48a', trees: ['#3f7f62', '#c0b14b'], water: BLUE, wave: '#a9d8dc', rock: '#8aa0b0' },
    beach: { ground: '#eec08d', cell: '#f8e2c0', trees: ['#3f7f62', '#6b9e63'], water: '#2f8f95', wave: '#a9d8dc', rock: '#b99a7c' },
    forest: { ground: '#4b7c4d', cell: '#93b980', trees: ['#2b5a45', '#3f7f62'], water: BLUE_DARK, wave: '#8aa0b0', rock: '#6f7a92' },
    snow: { ground: '#a9d8dc', cell: '#f3f3ea', trees: ['#2f8f95', '#3f7f62'], water: BLUE, wave: '#dcefef', rock: '#8aa0b0' },
    autumn: { ground: '#dd9a55', cell: '#f3d193', trees: ['#c96a2b', '#d9503f'], water: BLUE, wave: '#a9d8dc', rock: '#8f8577' },
  };

  const ANIMALS = {
    cat: { zh: '貓咪', en: 'Cat', fur: '#ee9a4f', ears: 'point', ear: '#f8d9b0', muzzle: CREAM, stripes: '#c96a2b' },
    dog: { zh: '小狗', en: 'Dog', fur: '#c99b6a', ears: 'flop', ear: '#8e6248', muzzle: CREAM },
    rabbit: { zh: '兔子', en: 'Rabbit', fur: '#fbeee0', ears: 'long', ear: BLUSH, nose: 'pink' },
    bear: { zh: '小熊', en: 'Bear', fur: '#a8734e', ears: 'round', ear: '#e0a58a', muzzle: CREAM },
    pig: { zh: '小豬', en: 'Pig', fur: '#eda3a2', ears: 'point', ear: '#c9626f', nose: 'snout' },
    panda: { zh: '熊貓', en: 'Panda', fur: WHITE, ears: 'round', back: INK, ear: '#5a5672', patch: INK },
    frog: { zh: '青蛙', en: 'Frog', fur: '#7fae5c', ears: 'frog', nose: 'none' },
    chick: { zh: '小雞', en: 'Chick', fur: '#f3c549', ears: 'tuft', nose: 'beak' },
    elephant: { zh: '大象', en: 'Elephant', fur: '#9fa9bb', ears: 'big', ear: BLUSH, nose: 'trunk' },
    lion: { zh: '獅子', en: 'Lion', fur: '#f0bd63', ears: 'mane', back: '#b9682f', muzzle: CREAM },
    fox: { zh: '狐狸', en: 'Fox', fur: '#dc6b3a', ears: 'point', ear: INK, mask: WHITE },
    penguin: { zh: '企鵝', en: 'Penguin', fur: '#3d4668', ears: 'none', face: WHITE, nose: 'beak' },
    koala: { zh: '無尾熊', en: 'Koala', fur: '#a5a9b4', ears: 'big', ear: '#f3ded2', nose: 'big' },
    monkey: { zh: '猴子', en: 'Monkey', fur: '#855536', ears: 'side', ear: '#edc49c', face: '#edc49c' },
    giraffe: { zh: '長頸鹿', en: 'Giraffe', fur: '#edb757', ears: 'giraffe', back: '#a9683a', muzzle: CREAM, spots: '#a9683a' },
    tiger: { zh: '老虎', en: 'Tiger', fur: '#ee8a45', ears: 'round', ear: CREAM, muzzle: WHITE, stripes: INK },
    cow: { zh: '牛牛', en: 'Cow', fur: WHITE, ears: 'cow', back: INK, spots: INK, nose: 'snout' },
  };

  // ---------- 剪出形狀：每個形狀都是一圈點 ----------
  const ell = (x, y, rx, ry = rx, turn = 0) => Array.from({ length: 48 }, (_, i) => {
    const a = i / 48 * TAU, u = rx * Math.cos(a), v = ry * Math.sin(a);
    return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)];
  });
  function rect(x, y, w, h, r = 0) {
    const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r];
    const corner = (cx, cy, q, from) => q
      ? Array.from({ length: 7 }, (_, i) => {
        const t = from + i / 6 * Math.PI / 2;
        return [cx + q * Math.cos(t), cy + q * Math.sin(t)];
      })
      : [[cx, cy]];
    return [...corner(x + a, y + a, a, Math.PI), ...corner(x + w - b, y + b, b, -Math.PI / 2),
      ...corner(x + w - c, y + h - c, c, 0), ...corner(x + d, y + h - d, d, Math.PI / 2)];
  }
  // 剪刀剪出的波浪邊，用在樹和獅子
  const fluffy = (x, y, rx, ry, count, depth) => Array.from({ length: count * 10 }, (_, i) => {
    const a = i / (count * 10) * TAU;
    const k = 1 + depth * Math.abs(Math.sin(a * count / 2));
    return [x + rx * k * Math.cos(a), y + ry * k * Math.sin(a)];
  });
  const star = (x, y, r, points = 5, inner = 0.5) => Array.from({ length: points * 2 }, (_, i) => {
    const a = i / points * Math.PI - Math.PI / 2, q = i % 2 ? r * inner : r;
    return [x + q * Math.cos(a), y + q * Math.sin(a)];
  });
  // 頭尾圓圓、可以彎的長條，用在耳朵、象鼻、樹幹
  function limb([ax, ay], [qx, qy], [bx, by], w0, w1 = w0) {
    const left = [], right = [];
    const cap = (x, y, w, from) => Array.from({ length: 7 }, (_, i) => {
      const t = from - i / 6 * Math.PI;
      return [x + w / 2 * Math.cos(t), y + w / 2 * Math.sin(t)];
    });
    let first = 0, end = 0;
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, u = 1 - t;
      const x = u * u * ax + 2 * u * t * qx + t * t * bx, y = u * u * ay + 2 * u * t * qy + t * t * by;
      const a = Math.atan2(u * (qy - ay) + t * (by - qy), u * (qx - ax) + t * (bx - qx));
      if (!i) first = a;
      end = a;
      const w = (w0 + (w1 - w0) * t) / 2;
      left.push([x - Math.sin(a) * w, y + Math.cos(a) * w]);
      right.unshift([x + Math.sin(a) * w, y - Math.cos(a) * w]);
    }
    return [...left, ...cap(bx, by, w1, end + Math.PI / 2), ...right, ...cap(ax, ay, w0, first - Math.PI / 2)];
  }
  function cloud(x, y, k) {
    const bumps = [[-62, 0, 34], [-20, -18, 46], [38, -8, 40], [72, 6, 26]];
    const top = [];
    for (let i = 0; i <= 50; i++) {
      const px = -94 + i * 3.84;
      const heights = bumps.filter(([bx, , r]) => Math.abs(px - bx) < r)
        .map(([bx, by, r]) => by - Math.sqrt(r * r - (px - bx) ** 2));
      top.push([x + px * k, y + Math.min(28, ...heights) * k]);
    }
    return [...top, [x + 96 * k, y + 30 * k], [x - 94 * k, y + 30 * k]];
  }

  // ---------- 色紙 ----------
  function seeded(seed) {
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  const hash = text => [...text].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

  const grain = document.createElement('canvas');
  grain.width = grain.height = 160;
  {
    const k = grain.getContext('2d');
    const rand = seeded(11);
    for (let i = 0; i < 5200; i++) {
      k.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,.075)' : 'rgba(40,20,50,.05)';
      k.fillRect(rand() * 160, rand() * 160, 1 + rand() * 2.4, 1 + rand() * 1.4);
    }
  }

  // 一張工作檯。unit 是一個設計單位等於幾個螢幕像素
  function bench(k, unit, seed) {
    const rand = seeded(seed);
    const step = 6 / unit, wobble = 0.75 / unit;
    function outline(points, pinned) {
      const rough = [];
      points.forEach(([ax, ay], i) => {
        const [bx, by] = points[(i + 1) % points.length];
        const pieces = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
        for (let j = 0; j < pieces; j++) {
          const x = ax + (bx - ax) * j / pieces, y = ay + (by - ay) * j / pieces;
          const w = pinned?.(x, y) ? 0 : wobble;
          rough.push([x + (rand() - 0.5) * 2 * w, y + (rand() - 0.5) * 2 * w]);
        }
      });
      const path = new Path2D();
      rough.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
      path.closePath();
      return path;
    }
    // lift 是這片紙浮起來多高（螢幕像素），0 就是平貼、沒有陰影
    function paper(points, color, { lift = 1.5, even = false, pinned } = {}) {
      const path = outline(points, pinned);
      k.save();
      if (lift) {
        k.shadowColor = 'rgba(29,20,48,.4)';
        k.shadowBlur = lift * 2 * RATIO;
        k.shadowOffsetX = even ? 0 : lift * 0.6 * RATIO;
        k.shadowOffsetY = even ? 0 : lift * RATIO;
      }
      k.fillStyle = color;
      k.fill(path);
      k.restore();
      if (!lift) return;
      // 紙的厚度：左上亮邊、右下暗邊
      k.save();
      k.clip(path);
      k.lineWidth = 1.6 / unit;
      for (const [tint, shift] of [['rgba(255,255,255,.42)', 0.6], ['rgba(0,0,0,.15)', -0.6]]) {
        k.save();
        k.translate(shift / unit, shift / unit);
        k.strokeStyle = tint;
        k.stroke(path);
        k.restore();
      }
      k.restore();
    }
    function line(draw, width, color = INK) {
      k.lineWidth = width;
      k.lineCap = k.lineJoin = 'round';
      k.strokeStyle = color;
      k.beginPath();
      draw(k);
      k.stroke();
    }
    return { k, paper, line, rand };
  }
  function addGrain(k, width, height) {
    k.save();
    k.setTransform(1, 0, 0, 1, 0, 0);
    k.globalCompositeOperation = 'source-atop';
    k.fillStyle = k.createPattern(grain, 'repeat');
    k.fillRect(0, 0, width, height);
    k.restore();
  }

  // 剪好的圖案收在這裡。size 是一個設計單位的大小，half 是圖案從中心往外的範圍（設計單位）
  const cut = new Map();
  function sprite(name, unit, half, draw) {
    const key = `${name}@${unit.toFixed(3)}`;
    let canvas = cut.get(key);
    if (!canvas) {
      if (cut.size > 400) cut.clear();
      canvas = document.createElement('canvas');
      canvas.width = canvas.height = Math.ceil(half * 2 * unit * RATIO);
      const k = canvas.getContext('2d');
      k.translate(canvas.width / 2, canvas.height / 2);
      k.scale(unit * RATIO, unit * RATIO);
      draw(bench(k, unit, hash(name)));
      addGrain(k, canvas.width, canvas.height);
      cut.set(key, canvas);
    }
    return canvas;
  }
  function stick(c, canvas, x, y) {
    const w = canvas.width / RATIO, h = canvas.height / RATIO;
    c.drawImage(canvas, x - w / 2, y - h / 2, w, h);
  }

  function circle(c, x, y, r, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }

  // ---------- 臉 ----------
  function dot(b, x, y, r) {
    b.paper(ell(x, y, r, r * 1.15), INK, { lift: 0 });
    b.paper(ell(x + r * 0.3, y - r * 0.4, r * 0.34), WHITE, { lift: 0 });
  }
  function bigEye(b, x, y, r, look) {
    b.paper(ell(x, y, r, r * 1.08), WHITE, { lift: 1 });
    b.paper(ell(x + r * look, y + r * 0.05, r * 0.6, r * 0.66), INK, { lift: 0 });
    b.paper(ell(x + r * (look + 0.2), y - r * 0.21, r * 0.2), WHITE, { lift: 0 });
  }
  const cheek = (b, x, y, r) => b.paper(ell(x, y, r, r * 0.68), BLUSH, { lift: 0 });

  // 動物的頭，半徑 100 單位
  function drawAnimal(b, kind, asleep) {
    const a = ANIMALS[kind];
    const back = a.back || a.fur;
    const small = { lift: 1 }, flat = { lift: 0 };
    for (const m of [-1, 1]) {
      if (a.ears === 'point') {
        b.paper([[m * 98, -122], [m * 102, -20], [m * 14, -78]], a.fur);
        b.paper([[m * 84, -92], [m * 86, -40], [m * 40, -70]], a.ear, flat);
      }
      if (a.ears === 'round') {
        b.paper(ell(m * 70, -72, 38), back);
        b.paper(ell(m * 70, -70, 20), a.ear, flat);
      }
      if (a.ears === 'long') {
        b.paper(limb([m * 36, -50], [m * 58, -120], [m * 48, -186], 52, 44), a.fur);
        b.paper(limb([m * 40, -88], [m * 55, -130], [m * 48, -176], 20, 17), a.ear, flat);
      }
      if (a.ears === 'big') {
        b.paper(ell(m * 104, -26, 58, 66, m * -0.15), a.fur);
        b.paper(ell(m * 106, -24, 34, 42, m * -0.15), a.ear, flat);
      }
      if (a.ears === 'side') {
        b.paper(ell(m * 98, -8, 34), a.fur);
        b.paper(ell(m * 98, -8, 19), a.ear, flat);
      }
      if (a.ears === 'flop') b.paper(limb([m * 70, -76], [m * 118, -50], [m * 104, 28], 38, 52), a.ear);
      if (a.ears === 'frog') b.paper(ell(m * 48, -78, 38), a.fur);
      if (a.ears === 'giraffe') {
        b.paper(limb([m * 34, -70], [m * 38, -104], [m * 46, -132], 17), back);
        b.paper(ell(m * 47, -138, 18), back);
        b.paper(ell(m * 108, -46, 42, 22, m * -0.35), a.fur);
      }
      if (a.ears === 'cow') {
        b.paper(limb([m * 50, -70], [m * 74, -96], [m * 66, -126], 24, 12), CREAM);
        b.paper(ell(m * 108, -36, 40, 24, m * 0.35), back);
      }
    }
    if (a.ears === 'mane') b.paper(fluffy(0, 0, 118, 116, 13, 0.16), back, { lift: 2 });
    if (a.ears === 'tuft') for (const m of [-1, 0, 1]) b.paper(limb([0, -80], [m * 12, -108], [m * 28, -126 + Math.abs(m) * 10], 17, 11), a.fur);
    b.paper(ell(0, 0, 100, 94), a.fur, { lift: 2 });

    if (a.spots) {
      b.paper(ell(-48, -56, 24, 18, 0.5), a.spots, flat);
      b.paper(ell(56, -50, 17, 14, -0.4), a.spots, flat);
    }
    if (a.stripes) for (const m of [-1, 0, 1]) b.paper([[m * 27 - 8, -88 + Math.abs(m) * 6], [m * 27 + 8, -88 + Math.abs(m) * 6], [m * 24, -46]], a.stripes, flat);
    if (a.face) for (const part of [ell(-32, 2, 44, 50), ell(32, 2, 44, 50), ell(0, 38, 60, 46)]) b.paper(part, a.face, flat);
    if (a.mask) for (const m of [-1, 1]) b.paper(ell(m * 40, 40, 44, 36, m * -0.45), a.mask, flat);
    if (a.patch) for (const m of [-1, 1]) b.paper(ell(m * 40, -2, 28, 34, m * 0.4), a.patch, flat);
    if (a.muzzle) b.paper(ell(0, 42, 50, 36), a.muzzle, small);

    const eyeY = a.ears === 'frog' ? -80 : -8, eyeX = a.ears === 'frog' ? 48 : 40;
    for (const m of [-1, 1]) {
      if (asleep) b.line(k => k.arc(m * eyeX, eyeY - 2, 15, 0.2, Math.PI - 0.2), 7);
      else if (a.patch || a.ears === 'frog') {
        b.paper(ell(m * eyeX, eyeY, 18, 20), WHITE, flat);
        dot(b, m * eyeX, eyeY, 11);
      } else dot(b, m * eyeX, eyeY, 13);
      cheek(b, m * 70, 30, 17);
    }
    const smile = (y, w = 18) => b.line(k => { k.moveTo(-w, y); k.quadraticCurveTo(0, y + w, w, y); }, 7);
    if (a.nose === 'snout') {
      b.paper(ell(0, 40, 42, 29), kind === 'cow' ? '#eda3a2' : '#e58084', small);
      for (const m of [-1, 1]) b.paper(ell(m * 15, 38, 6, 8), '#7d3247', flat);
    } else if (a.nose === 'beak') {
      b.paper([[-26, 20], [26, 20], [0, 54]], '#ee8a45', small);
    } else if (a.nose === 'trunk') {
      b.paper(limb([0, 12], [4, 78], [44, 82], 46, 30), a.fur);
      for (const y of [38, 56]) b.line(k => { k.moveTo(-9, y); k.quadraticCurveTo(4, y + 5, 16, y - 1); }, 5, '#6f7a92');
    } else if (a.nose === 'big') {
      b.paper(ell(0, 24, 20, 29), INK, small);
      smile(62, 14);
    } else {
      if (a.nose === 'pink') b.paper(ell(0, 18, 11, 8), '#e58084', flat);
      else if (a.nose !== 'none') b.paper(ell(0, 26, 15, 11), INK, flat);
      smile(a.nose === 'none' ? 26 : 44, a.nose === 'none' ? 34 : 18);
    }
  }
  function animal(c, kind, x, y, r, { asleep = false } = {}) {
    stick(c, sprite(`${kind}${asleep}`, r / 100, 225, b => drawAnimal(b, kind, asleep)), x, y);
  }

  // ---------- 地圖 ----------
  // 地面和格子只在換關或轉螢幕時畫一次，直接畫在底圖上
  function drawTree(b, x, y, k, color) {
    b.paper(limb([x, y - 10 * k], [x + 1, y + 14 * k], [x, y + 36 * k], 11 * k, 14 * k), WOOD);
    b.paper(fluffy(x, y - 14 * k, 29 * k, 31 * k, 11, 0.13), color, { lift: 3 });
    b.paper(ell(x - 10 * k, y - 26 * k, 8 * k, 5 * k, -0.5), 'rgba(255,255,255,.24)', { lift: 0 });
  }
  function drawFlower(b, x, y, k, color) {
    b.paper(limb([x, y], [x + 2, y + 10 * k], [x, y + 23 * k], 3.4 * k), LEAF_DARK, { lift: 0 });
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU - Math.PI / 2;
      b.paper(ell(x + 7 * k * Math.cos(a), y + 7 * k * Math.sin(a), 5.5 * k), color, { lift: 0.8 });
    }
    b.paper(ell(x, y, 4.4 * k), YELLOW, { lift: 0.8 });
  }
  function drawGrass(b, x, y, k, color = LEAF_DARK) {
    b.paper([[-16, 0], [-24, -26], [-5, -8], [4, -38], [9, -8], [26, -24], [17, 0]].map(([dx, dy]) => [x + dx * k, y + dy * k]), color, { lift: 0.8 });
  }

  function ground(c, w, h, theme) {
    c.fillStyle = THEMES[theme].ground;
    c.fillRect(0, 0, w, h);
    const b = bench(c, 1, hash(theme));
    // 邊緣的小花小草；格子稍後會蓋住中間的部分
    const count = Math.round(w * h / 15000);
    for (let i = 0; i < count; i++) {
      const x = b.rand() * w, y = 90 + b.rand() * (h - 110);
      if (i % 3) drawGrass(b, x, y, 0.55, theme === 'snow' ? WHITE : THEMES[theme].cell);
      else if (theme === 'snow') b.paper(star(x, y, 10, 6, 0.4), WHITE, { lift: 0.8 });
      else drawFlower(b, x, y, 0.95, ['#e98a8f', WHITE, '#ee8a45'][i % 9 / 3]);
    }
  }
  function tile(c, type, x, y, s, theme) {
    const t = THEMES[theme];
    c.save();
    c.translate(x, y);
    c.scale(s / 100, s / 100);
    const b = bench(c, s / 100, hash(`${type}${Math.round(x)},${Math.round(y)}`));
    b.paper(rect(-46, -46, 92, 92, 15), type === 'water' ? t.water : t.cell, { lift: 1.6 });
    if (type === 'tree') drawTree(b, 0, 4, 1, t.trees[b.rand() < 0.5 ? 0 : 1]);
    if (type === 'rock') {
      b.paper([[-34, 28], [-30, -4], [-10, -24], [14, -18], [32, 4], [35, 28]], t.rock, { lift: 3 });
      b.paper([[-22, -2], [-9, -16], [6, -12], [-8, 0]], 'rgba(255,255,255,.3)', { lift: 0 });
    }
    if (type === 'water') {
      [[-9, -20], [9, 4], [-7, 27]].forEach(([dx, dy]) => {
        const wave = [];
        for (let i = 0; i <= 20; i++) wave.push([dx - 26 + i * 2.6, dy - Math.abs(Math.sin(i / 20 * Math.PI * 2)) * 8]);
        b.paper([...wave, [dx + 26, dy + 6], [dx - 26, dy + 6]], t.wave, { lift: 1 });
      });
    }
    c.restore();
  }
  function finishGround(c) { addGrain(c, c.canvas.width, c.canvas.height); }

  function darkTile(c, x, y, s, alpha, t) {
    c.save();
    c.globalAlpha = alpha;
    stick(c, sprite('dark', s / 100, 60, b => {
      b.paper(rect(-49, -49, 98, 98, 15), '#1f2747', { lift: 2 });
      b.paper(star(-28, -28, 9), '#f3cf74', { lift: 1 });
      b.paper(star(30, 29, 6), '#f3cf74', { lift: 1 });
    }), x, y);
    if (t % 4 > 0.2) for (const m of [-1, 1]) circle(c, x + m * s * 0.12, y, s * 0.06, '#fbe7a6');
    c.restore();
  }

  // ---------- 鐵軌 ----------
  // 沿著一格鐵軌，離中心線 offset 的地方，走到 t（0 到 1）時的位置
  function along(from, to, offset, t) {
    if (from >= 0 && to >= 0 && (from + to) % 2) {
      const [ax, ay] = Logic.DIRS[from], [bx, by] = Logic.DIRS[to];
      const a0 = Math.atan2(-by, -bx);
      const sign = Math.sin(Math.atan2(-ay, -ax) - a0) > 0 ? 1 : -1;
      const a = a0 + sign * t * Math.PI / 2;
      const r = 50 - sign * offset;
      return { x: (ax + bx) * 50 + Math.cos(a) * r, y: (ay + by) * 50 + Math.sin(a) * r, angle: a + sign * Math.PI / 2 };
    }
    const [dx, dy] = Logic.DIRS[to >= 0 ? to : (from + 2) % 4];
    const d = from < 0 ? t * 50 : to < 0 ? t * 50 - 50 : t * 100 - 50;
    return { x: dx * d - dy * offset, y: dy * d + dx * offset, angle: Math.atan2(dy, dx) };
  }
  function ribbon(from, to, offset, width) {
    const side = m => Array.from({ length: 13 }, (_, i) => {
      const p = along(from, to, offset + m * width / 2, i / 12);
      return [p.x, p.y];
    });
    return [...side(-1), ...side(1).reverse()];
  }
  const atEdge = (x, y) => Math.max(Math.abs(x), Math.abs(y)) > 49; // 兩格相接的地方要對齊，不能有毛邊
  const isEnd = (from, to) => from < 0 || to < 0;

  // 整條鐵軌的陰影要先畫，才不會落在隔壁那一格上面
  function trackShadow(c, x, y, s, from, to) {
    stick(c, sprite(`shadow${from}${to}`, s / 100, 70, b => {
      b.k.shadowColor = 'rgba(29,20,48,.5)';
      b.k.shadowBlur = 5 * RATIO;
      b.k.shadowOffsetX = 2 * RATIO;
      b.k.shadowOffsetY = 3 * RATIO;
      b.paper(ribbon(from, to, 0, 54), GRAVEL, { lift: 0 });
    }), x, y);
  }
  function track(c, x, y, s, from, to) {
    stick(c, sprite(`track${from}${to}`, s / 100, 52, b => {
      const flat = { lift: 0, pinned: atEdge };
      if (isEnd(from, to)) b.paper(ell(0, 0, 27), GRAVEL, { lift: 0 });
      b.paper(ribbon(from, to, 0, 54), GRAVEL, flat);
      for (const m of [-1, 1]) b.paper(ribbon(from, to, m * 26, 2), 'rgba(255,255,255,.35)', flat);
      const ties = isEnd(from, to) ? 2 : (from + to) % 2 ? 3 : 4;
      for (let i = 0; i < ties; i++) {
        const p = along(from, to, 0, (i + 0.5) / ties);
        const cos = Math.cos(p.angle), sin = Math.sin(p.angle);
        b.paper(rect(-5.5, -21, 11, 42, 3).map(([u, v]) => [p.x + u * cos - v * sin, p.y + u * sin + v * cos]), WOOD, { lift: 0.8 });
      }
      for (const m of [-1, 1]) {
        b.paper(ribbon(from, to, m * 12 + 1, 6.5), 'rgba(29,20,48,.25)', flat);
        b.paper(ribbon(from, to, m * 12, 6), RAIL, flat);
      }
    }), x, y);
  }
  function brokenTrack(c, x, y, s, t) {
    c.save();
    c.setLineDash([s * 0.12, s * 0.08]);
    c.lineDashOffset = -t * s * 0.2;
    c.lineWidth = s * 0.06;
    c.strokeStyle = RED;
    c.beginPath();
    c.roundRect(x - s * 0.42, y - s * 0.42, s * 0.84, s * 0.84, s * 0.12);
    c.stroke();
    c.restore();
  }

  function station(c, x, y, s) {
    stick(c, sprite('station', s / 100, 60, b => {
      b.paper(rect(-47, -47, 94, 94, 14), '#ee8a45', { lift: 2 });
      b.paper(rect(-39, -39, 78, 78, 9), CREAM, { lift: 1 });
    }), x, y);
  }
  function home(c, x, y, s) {
    stick(c, sprite('home', s / 100, 75, b => {
      b.paper(rect(16, -56, 14, 30, 2), WOOD);
      b.paper(rect(-35, -24, 70, 62, 4), CREAM, { lift: 3 });
      b.paper([[-50, -14], [0, -60], [50, -14]], RED, { lift: 2.5 });
      b.paper(rect(-15, -4, 30, 42, [15, 15, 2, 2]), '#cf6a42', { lift: 1 });
      b.paper(star(0, 12, 8), YELLOW, { lift: 0.8 });
      b.paper(ell(0, -32, 8), '#fbe3a0', { lift: 0.8 });
    }), x, y);
  }

  // ---------- 從上往下看的火車 ----------
  // 火車會轉彎，所以陰影要平均往四周散開，不能固定朝一邊
  function engine(c, x, y, s, angle, lamp) {
    const canvas = sprite(`engine${lamp}`, s / 100, 60, b => {
      const body = { lift: 2, even: true }, part = { lift: 1, even: true };
      b.paper([[34, -20], [47, -8], [47, 8], [34, 20]], YELLOW, body);
      b.paper(rect(-40, -27, 80, 54, [8, 24, 24, 8]), RED, body);
      b.paper(rect(-43, -30, 34, 60, 7), RED_DARK, body);
      b.paper(rect(-36, -23, 20, 46, 5), '#e4f0ea', part);
      b.paper(rect(-5, -27, 5, 54, 1), YELLOW, part);
      b.paper(ell(9, 0, 9), YELLOW, part);
      b.paper(ell(9, 0, 5.5), '#434463', { lift: 0 });
      for (const m of [-1, 1]) {
        b.paper(ell(26, m * 12, 9.5), WHITE, part);
        b.paper(ell(29, m * 12, 5.5), INK, { lift: 0 });
        b.paper(ell(30.5, m * 12 - 2, 1.8), WHITE, { lift: 0 });
      }
      b.paper(ell(42, 0, 5.5), lamp ? '#fff3cc' : '#c99b6a', part);
    });
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    stick(c, canvas, 0, 0);
    c.restore();
  }
  function wagon(c, x, y, s, angle, kind, index, scale = 1) {
    const [color, edge] = [[BLUE, BLUE_DARK], [GREEN, GREEN_DARK], [YELLOW, '#c98f52']][index % 3];
    const canvas = sprite(`wagon${index % 3}`, s / 100, 60, b => {
      const body = { lift: 2, even: true };
      b.paper(rect(20, -4, 26, 8, 2), RAIL, { lift: 1, even: true });
      b.paper(rect(-31, -28, 62, 56, 9), edge, body);
      b.paper(rect(-25, -22, 50, 44, 6), color, { lift: 1, even: true });
    });
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.rotate(angle);
    stick(c, canvas, 0, 0);
    c.rotate(-angle);
    animal(c, kind, 0, -s * 0.04, s * 0.2);
    c.restore();
  }

  function smoke(c, x, y, r, alpha) {
    c.save();
    c.globalAlpha = alpha;
    const canvas = sprite('smoke', 0.2, 130, b => b.paper(fluffy(0, 0, 88, 84, 8, 0.12), WHITE, { lift: 1 }));
    c.drawImage(canvas, x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);
    c.restore();
  }
  function balloon(c, x, y, r, color) {
    stick(c, sprite(`balloon${color}`, r / 100, 220, b => {
      b.line(k => { k.moveTo(0, 104); k.quadraticCurveTo(16, 150, 0, 205); }, 6, WHITE);
      b.paper([[-14, 116], [0, 94], [14, 116]], color);
      b.paper(ell(0, 0, 88, 102), color, { lift: 3 });
      b.paper(ell(-32, -42, 14, 24, 0.5), 'rgba(255,255,255,.5)', { lift: 0 });
    }), x, y);
  }
  // 提示用的小手，指尖在 (x, y)
  function hand(c, x, y, s) {
    stick(c, sprite('hand', s / 100, 95, b => {
      b.paper(rect(-16, 62, 44, 24, 5), BLUE, { lift: 2 });
      for (const dx of [28, 16]) b.paper(limb([dx - 6, 50], [dx, 40], [dx, 32], 15), '#f3cfae');
      b.paper(rect(-19, 32, 50, 38, 14), '#f3cfae', { lift: 2 });
      b.paper(limb([-6, 48], [-2, 24], [0, 4], 17, 15), '#f3cfae');
    }), x, y);
  }

  // ---------- 封面 ----------
  let cover = null;
  function paintCover(w, h, u) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * RATIO);
    canvas.height = Math.round(h * RATIO);
    const k = canvas.getContext('2d');
    k.scale(u * RATIO, u * RATIO);
    const b = bench(k, u, 5);
    const W = w / u, H = h / u, rail = coverRail(H), mid = W / 2;
    const back = { lift: 4 };
    k.fillStyle = '#f7d9b4';
    k.fillRect(0, 0, W, H);
    const hill = (y, waves, height) => {
      const points = [];
      for (let x = -40; x <= W + 40; x += 30) points.push([x, y - Math.sin((x - mid) / waves + 1) * height]);
      return [...points, [W + 40, H + 40], [-40, H + 40]];
    };
    b.paper(cloud(mid - 470, rail - 530, 0.9), WHITE, back);
    b.paper(cloud(mid + 440, rail - 500, 0.75), WHITE, back);
    if (H > 1000) b.paper(cloud(mid + 180, rail - 720, 1), WHITE, back);
    for (const [x, y, size] of [[mid - 420, rail - 430, 1], [mid - 150, rail - 400, 0.95], [mid + 560, rail - 420, 1.1]]) {
      b.paper([[x - 210 * size, rail], [x, y], [x + 210 * size, rail]], '#8aa0b0', back);
      b.paper([[x, y], [x - 48 * size, y + 98 * size], [x - 20 * size, y + 82 * size], [x, y + 104 * size], [x + 22 * size, y + 80 * size], [x + 48 * size, y + 98 * size]], WHITE, { lift: 1 });
    }
    b.paper(hill(rail - 190, 260, 34), '#a8c48a', back);
    for (const [dx, dy, size, color] of [[-560, -200, 2, '#3f7f62'], [-60, -220, 1.6, '#c0b14b'], [420, -215, 1.8, '#3f7f62'], [560, -190, 2.4, '#c0b14b'], [-760, -190, 2.2, '#c0b14b'], [780, -200, 2, '#3f7f62']]) {
      drawTree(b, mid + dx, rail + dy, size, color);
    }
    b.paper(hill(rail - 110, 330, 20), '#6d9f71', back);
    b.paper(rect(-20, rail, W + 40, 64), GRAVEL, back);
    addGrain(k, canvas.width, canvas.height);
    return canvas;
  }
  const coverRail = H => Math.max(H - 170, H * 0.76);

  function drawCar(b, x, color, edge) {
    b.paper(rect(x, -162, 206, 112, [14, 14, 26, 26]), color, { lift: 3 });
    b.paper(rect(x - 8, -172, 222, 26, 12), edge, { lift: 2 });
    b.paper(star(x + 103, -98, 27), YELLOW, { lift: 1 });
  }
  // 整列火車分成三層：動物在後、車身在前，動物才能在車廂裡上下跳
  function trainBody(b) {
    b.k.translate(-540, 220);
    for (const x of [236, 500]) b.paper(rect(x, -66, 60, 14, 6), RAIL);
    drawCar(b, 50, BLUE, BLUE_DARK);
    drawCar(b, 304, GREEN, GREEN_DARK);
    b.paper(rect(556, -90, 440, 44, 14), RED, { lift: 3 });
    b.paper(rect(572, -288, 180, 212, [16, 16, 8, 8]), RED_DARK, { lift: 3 });
    b.paper(rect(550, -314, 226, 40, 20), RED, { lift: 3 });
    b.paper(rect(604, -254, 116, 88, 16), '#e4f0ea', { lift: 1 });
    // 司機小熊
    b.k.save();
    b.k.beginPath();
    b.k.roundRect(606, -252, 112, 84, 14);
    b.k.clip();
    b.k.translate(662, -192);
    b.k.scale(0.42, 0.42);
    drawAnimal(b, 'bear', false);
    b.k.restore();
    b.paper(rect(740, -228, 230, 150, [10, 70, 70, 10]), RED, { lift: 3 });
    b.paper(rect(776, -228, 18, 150, 2), YELLOW, { lift: 1 });
    b.paper([[812, -226], [804, -332], [868, -332], [860, -226]], '#434463', { lift: 2 });
    b.paper(rect(794, -350, 84, 26, 12), YELLOW, { lift: 2 });
    b.paper(rect(908, -264, 44, 38, [22, 22, 0, 0]), YELLOW, { lift: 2 });
    bigEye(b, 866, -172, 26, 0.25);
    bigEye(b, 928, -172, 26, 0.25);
    cheek(b, 842, -130, 13);
    cheek(b, 950, -132, 12);
    b.line(k => { k.moveTo(872, -128); k.quadraticCurveTo(900, -102, 928, -130); }, 7);
    b.paper([[990, -84], [1052, -14], [962, -14], [962, -84]], YELLOW, { lift: 2 });
  }
  function coverWheel(c, x, y, r, u, turn) {
    const canvas = sprite(`wheel${r}`, u, r + 8, b => {
      b.paper(ell(0, 0, r), '#434463', { lift: 2, even: true });
      b.paper(ell(0, 0, r * 0.62), YELLOW, { lift: 1, even: true });
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * TAU;
        b.paper(ell(r * 0.42 * Math.cos(a), r * 0.42 * Math.sin(a), r * 0.09), '#c98f52', { lift: 0 });
      }
      b.paper(ell(0, 0, r * 0.24), RED_DARK, { lift: 1, even: true });
    });
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    stick(c, canvas, 0, 0);
    c.restore();
  }

  function titleScene(c, w, h, t) {
    const u = Math.min(w / 1100, h / 760);
    if (!cover || cover.w !== w || cover.h !== h) cover = { w, h, canvas: paintCover(w, h, u) };
    c.drawImage(cover.canvas, 0, 0, w, h);
    const W = w / u, H = h / u, rail = coverRail(H);
    const X = v => (W / 2 - 550 + v) * u, Y = v => (rail + v) * u;
    const run = t * 90;

    // 枕木和花草往後退，火車看起來就在往前開
    const tie = sprite('tie', u, 30, b => b.paper(rect(-22, -12, 44, 24, 6), WOOD, { lift: 1 }));
    for (let x = -(run % 78); x < W + 78; x += 78) stick(c, tie, x * u, (rail + 36) * u);
    c.fillStyle = RAIL;
    c.fillRect(0, (rail + 4) * u, w, 13 * u);
    c.fillStyle = 'rgba(255,255,255,.3)';
    c.fillRect(0, (rail + 4) * u, w, 2 * u);
    const period = Math.ceil((W + 400) / 640) * 640;
    for (let i = 0; i * 160 < period; i++) {
      const x = ((i * 160 - run) % period + period) % period - 100;
      const canvas = i % 2
        ? sprite('grass', u, 60, b => drawGrass(b, 0, 20, 1.2))
        : sprite(`flower${i % 8}`, u, 60, b => drawFlower(b, 0, 0, 1.9, ['#e98a8f', WHITE, '#f6d27a', '#ee8a45'][i % 8 / 2]));
      stick(c, canvas, x * u, (rail + (i % 2 ? 112 : 104)) * u);
    }

    const bob = i => Math.sin(t * 6 + i) * 3;
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.35 + i / 4) % 1;
      smoke(c, X(836 + k * 70), Y(-365 - k * 75), u * (16 + k * 26), Math.min(1, 2.4 * (1 - k)));
    }
    const neck = sprite('neck', u, 110, b => {
      b.paper(limb([0, 95], [-4, 0], [6, -80], 56, 46), ANIMALS.giraffe.fur, { lift: 2 });
      for (const [x, y] of [[-10, -28], [12, 8], [-10, 42]]) b.paper(ell(x, y, 11, 13), ANIMALS.giraffe.spots, { lift: 0 });
    });
    stick(c, neck, X(150), Y(-220 + bob(0)));
    animal(c, 'giraffe', X(156), Y(-338 + bob(0)), 54 * u);
    animal(c, 'elephant', X(406), Y(-226 + bob(2)), 74 * u);
    stick(c, sprite('train', u, 560, trainBody), X(540), Y(-220 + bob(4) * 0.5));
    const turn = run / 34;
    for (const x of [106, 200, 360, 454]) coverWheel(c, X(x), Y(-30), 34, u, turn);
    for (const [x, y, r] of [[640, -46, 50], [778, -32, 36], [880, -32, 36]]) coverWheel(c, X(x), Y(y), r, u, turn);
    c.strokeStyle = YELLOW;
    c.lineWidth = 12 * u;
    c.lineCap = c.lineJoin = 'round';
    const dx = Math.cos(turn) * 14, dy = Math.sin(turn) * 14;
    c.beginPath();
    c.moveTo(X(640 + dx), Y(-46 + dy));
    c.lineTo(X(778 + dx), Y(-32 + dy));
    c.lineTo(X(880 + dx), Y(-32 + dy));
    c.stroke();
  }

  // 按鈕和底板也用同一張紙紋
  document.documentElement.style.setProperty('--grain', `url(${grain.toDataURL()})`);
  {
    const rand = seeded(3);
    const torn = Array.from({ length: 81 }, (_, i) => `${i * 1.25}% ${(rand() * 5).toFixed(1)}px`);
    document.documentElement.style.setProperty('--torn', `polygon(${torn.join(',')},100% 100%,0 100%)`);
  }

  return { THEMES, ANIMALS, animal, ground, tile, finishGround, darkTile, track, trackShadow, brokenTrack,
    station, home, engine, wagon, smoke, balloon, hand, titleScene, circle };
})();
