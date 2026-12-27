// 載入圖集、畫零件。座標單位是格，畫的時候乘 100
const Art = {
  images: {}, shadows: {},
  async load() {
    const get = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const names = ['room', 'attic', 'night'], all = await Promise.all([get('img/atlas.webp'), ...names.map(n => get(`img/bg-${n}.webp`))]);
    this.atlas = all[0]; names.forEach((n, i) => { this.images[n] = all[i + 1]; });
    for (const id in SPRITES) this.shadows[id] = this.shade(id);
  },
  // 影子先做好存起來。用 shadowBlur，舊的 Safari 也能畫
  shade(id) {
    const [, , w, h, u, v] = SPRITES[id], k = SPRITE_SCALE, c = document.createElement('canvas'), g = c.getContext('2d'), m = 14, far = 4000;
    c.width = w + 2 * m; c.height = h + 2 * m;
    g.shadowColor = '#1d1430'; g.shadowBlur = 7; g.shadowOffsetX = far;
    g.drawImage(this.atlas, u * k, v * k, w * k, h * k, m - far, m, w, h);
    return c;
  },
  put(g, [id, x, y, turn = 0, sx = 1, sy = 1], shadow) {
    const [bx, by, w, h, u, v] = SPRITES[id], k = SPRITE_SCALE;
    g.save(); g.translate(x * 100 + (shadow ? 4 : 0), y * 100 + (shadow ? 7 : 0)); g.rotate(turn); g.scale(sx, sy);
    if (shadow) g.drawImage(this.shadows[id], bx - 14, by - 14); else g.drawImage(this.atlas, u * k, v * k, w * k, h * k, bx, by, w, h);
    g.restore();
  },
  // 一個零件由哪些圖組成。item 有值時照物理模擬的位置畫
  parts([type, x, y, a = 0, len], item, t = 0) {
    const r = PIECES[type].flip ? 0 : rad(a), c = Math.cos(r), s = Math.sin(r), at = (dx, dy) => [x + dx * c - dy * s, y + dx * s + dy * c];
    const pos = b => { const p = b.getPosition(); return [p.x, p.y, b.getAngle()]; };
    if (type === 'domino') return [['domino-base', x, y], ...DOMINO.xs.map((dx, i) => ['domino-' + i, ...(item ? pos(item.parts[i]) : [x + dx, y - .1 - DOMINO.h / 2])])];
    if (type === 'spring') { const k = item?.kick || 0; return [['spring-coil', ...at(0, -.1 - k * .22), r, 1, .28 + k * 1.2], ['spring-base', x, y, r], ['spring-pad', ...at(0, -.2 - k * .45), r]]; }
    if (type === 'fan') return [['fan', x, y, r], ['fan-blade', ...at(-.03, 0), t * 14]];
    if (type === 'seesaw') return [['seesaw-bar', ...(item ? pos(item.parts[0]) : [x, y, a ? .3 : -.3])], ['seesaw-base', x, y]];
    if (type === 'button') return [['button-cap', ...at(0, item?.down ? .07 : 0), r], ['button-base', x, y, r]];
    if (type === 'plank') return [['plank-' + (len || 3), x, y, r]];
    if (type === 'conveyor') return [['conveyor', x, y]];
    return [[type, ...(item ? pos(item.body) : [x, y, r])]];
  },
  // 固定的機關釘上圖釘，和玩家可以動的分開
  pins: { ramp: [[-1.04, 0], [1.04, 0]], domino: [[-1.17, 0], [1.17, 0]], conveyor: [[0, .04]], fan: [[-.35, -.35], [-.35, .35]], seesaw: [[0, .52]], spring: [[-.35, .2], [.35, .2]] },
  piece(g, p, { item, t = 0, shadow = true, wind = false, pinned = false } = {}) {
    const list = this.parts(p, item, t);
    if (shadow) for (const q of list) this.put(g, q, true);
    for (const q of list) this.put(g, q);
    const [type, x, y, a = 0] = p;
    if (pinned) { const r = PIECES[type].flip ? 0 : rad(a); for (const [dx, dy] of this.pins[type] || []) this.put(g, ['pin', x + dx * Math.cos(r) - dy * Math.sin(r), y + dx * Math.sin(r) + dy * Math.cos(r)]); }
    if (type === 'conveyor') {
      const dir = a ? -1 : 1, off = ((t * 260 * dir / 100) % .4 + .4) % .4;
      g.save(); g.beginPath(); g.rect(x * 100 - 106, y * 100 - 18, 212, 10); g.clip(); g.strokeStyle = '#f6d27a'; g.lineWidth = 3.5; g.lineCap = 'round';
      for (let i = -3; i < 4; i++) { const cx = (x + i * .4 + off - .2) * 100, cy = y * 100 - 13; g.beginPath(); g.moveTo(cx - 4 * dir, cy - 4); g.lineTo(cx + 3 * dir, cy); g.lineTo(cx - 4 * dir, cy + 4); g.stroke(); }
      g.restore();
    }
    if (type === 'fan') {
      g.save(); g.translate(x * 100, y * 100); g.rotate(rad(a)); g.strokeStyle = '#fffaf0'; g.lineCap = 'round'; g.lineWidth = 5;
      for (let i = 0; i < (wind ? 9 : 3); i++) {
        const k = wind ? (t * 1.1 + i * .37) % 1 : .1 + i * .06, dx = 60 + k * 400, dy = wind ? ((i * 37) % 80) - 40 : (i - 1) * 24;
        g.globalAlpha = wind ? .75 * (1 - k) : .8; g.beginPath(); g.moveTo(wind ? dx : 58, dy); g.lineTo(wind ? dx + 34 : 82 + (i === 1 ? 16 : 0), dy); g.stroke();
      }
      g.restore();
    }
  },
  goalBack(g, [x, y], happy, bob = 0) {
    this.put(g, ['goal-back', x, y], true); this.put(g, ['goal-back', x, y]); this.put(g, ['goal-front', x, y], true);
    this.put(g, [happy ? 'cat-happy' : 'cat-wait', x, y - .16 - bob]);
  },
  goalFront(g, [x, y]) { this.put(g, ['goal-front', x, y]); },
  star(g, x, y, t = 0, k = 1) { const a = Math.sin(t * 2 + x) * .12; this.put(g, ['star', x, y, a, k, k], true); this.put(g, ['star', x, y, a, k, k]); },
  ball(g, i, x, y, a = 0) { this.put(g, ['ball-' + i, x, y, a], true); this.put(g, ['ball-' + i, x, y, a]); },
  // 整個關卡的靜態畫面，選關卡的小圖用
  level(canvas, lv, bg) {
    canvas.width = 480; canvas.height = 300;
    const g = canvas.getContext('2d'); g.scale(.4, .4);
    g.drawImage(this.images[bg], 0, 0, 1200, 750);
    this.goalBack(g, lv.goal);
    lv.fixed.forEach(p => this.piece(g, p, { pinned: true }));
    lv.balls.forEach(([x, y], i) => { this.put(g, ['clip', x, y]); this.ball(g, i, x, y); });
    this.goalFront(g, lv.goal); lv.stars.forEach(([x, y]) => this.star(g, x, y));
  },
  // 零件盒裡的小圖
  thumb(canvas, p) {
    canvas.width = 260; canvas.height = 136;
    const g = canvas.getContext('2d');
    const boxes = p[0] === 'ball' || p[0] === 'star' ? [[[-.35, -.35], [.35, .35]]] : corners([p[0], 0, 0, p[3] || 0, p[4]]);
    const xs = boxes.flat().map(v => v[0]), ys = boxes.flat().map(v => v[1]), x0 = Math.min(...xs) - .12, x1 = Math.max(...xs) + .12, y0 = Math.min(...ys) - .12, y1 = Math.max(...ys) + .12;
    const k = Math.min(260 / (x1 - x0), 136 / (y1 - y0), 130) / 100;
    g.translate(130, 68); g.scale(k, k); g.translate(-(x0 + x1) * 50, -(y0 + y1) * 50);
    if (p[0] === 'ball') this.ball(g, 0, 0, 0); else if (p[0] === 'star') this.star(g, 0, 0); else this.piece(g, [p[0], 0, 0, p[3] || 0, p[4]]);
  },
};
