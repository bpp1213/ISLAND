// 畫紙：支援多指同時畫，兩個孩子可以一起畫
const Pad = {
  strokes: [], live: new Map(), color: 0, brush: 1, mirror: false, W: 0, H: 0, group: 0,
  el: document.getElementById('paper'),

  init() {
    this.g = this.el.getContext('2d');
    try { this.strokes = (JSON.parse(localStorage.getItem('monster-draft')) || []).filter(s => COLORS[s.c] && s.p.length > 1); } catch { this.strokes = []; }
    this.el.addEventListener('pointerdown', e => {
      e.preventDefault();
      const [x, y] = this.pos(e), w = [12, 22, 40][this.brush] * clamp(this.H / 560, 0.7, 1.3), n = ++this.group;
      const make = px => ({ c: this.color, w, p: [px, y], n });
      const list = [make(x)];
      if (this.mirror) list.push(make(this.W - x));
      this.live.set(e.pointerId, { list, x, y, far: 0 });
      this.strokes.push(...list);
      list.forEach(s => drawStroke(this.g, s));
      Sound.brush(1 - y / this.H);
      UI.gaze(e.clientX, e.clientY);
    });
    addEventListener('pointermove', e => {
      const d = this.live.get(e.pointerId);
      if (!d) return;
      const events = e.getCoalescedEvents?.() || [];
      for (const q of events.length ? events : [e]) this.extend(d, q);
      UI.gaze(e.clientX, e.clientY);
    });
    const end = e => { if (this.live.delete(e.pointerId)) { this.save(); UI.gaze(); } };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  },
  pos(e) {
    const r = this.el.getBoundingClientRect();
    return [clamp(e.clientX - r.left, 0, r.width), clamp(e.clientY - r.top, 0, r.height)];
  },
  extend(d, e) {
    const [x, y] = this.pos(e), gap = Math.hypot(x - d.x, y - d.y);
    if (gap < 5) return;
    d.list.forEach((s, i) => {
      s.p.push(+(i ? this.W - x : x).toFixed(1), +y.toFixed(1));
      drawStroke(this.g, s, s.p.length / 2 - 1);
    });
    d.x = x; d.y = y; d.far += gap;
    if (d.far > 46) { d.far = 0; Sound.brush(1 - y / this.H); }
  },
  resize() {
    const r = this.el.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    if (!r.width) return;
    if (this.W && (this.W !== r.width || this.H !== r.height)) {
      const k = Math.min(1, r.width / this.W, r.height / this.H), ox = (r.width - this.W * k) / 2, oy = (r.height - this.H * k) / 2;
      for (const s of this.strokes) { s.w *= k; s.p = s.p.map((v, i) => v * k + (i % 2 ? oy : ox)); }
    }
    this.W = r.width; this.H = r.height;
    this.el.width = r.width * d; this.el.height = r.height * d;
    this.g.setTransform(d, 0, 0, d, 0, 0);
    this.redraw();
  },
  redraw() { this.g.clearRect(0, 0, this.W, this.H); this.strokes.forEach(s => drawStroke(this.g, s)); },
  save() { try { localStorage.setItem('monster-draft', JSON.stringify(this.strokes)); } catch { /* 存不下就算了 */ } },
  undo() {
    if (!this.strokes.length || this.live.size) return;
    const last = this.strokes.pop();
    if (this.strokes.length && last.n && this.strokes[this.strokes.length - 1].n === last.n) this.strokes.pop();
    this.redraw(); this.save();
  },
  clear() { this.live.clear(); this.strokes = []; this.redraw(); this.save(); },

  // 是否已經畫了足夠的東西
  ready() {
    if (!this.strokes.length) return false;
    const b = strokesBox(this.strokes);
    return Math.max(b.w, b.h) > this.H * 0.09;
  },

  // 把畫面分成幾隻怪獸：離很遠、大小接近的圖案會各自活過來
  split() {
    const k = 150 / Math.max(this.W, this.H), w = Math.ceil(this.W * k), h = Math.ceil(this.H * k);
    const c = makeCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.scale(k, k);
    this.strokes.forEach(s => drawStroke(g, s, 0, '#000'));
    const a = g.getImageData(0, 0, w, h).data, near = distanceTo(i => a[i * 4 + 3] > 90, w, h), label = new Int16Array(w * h);
    let count = 0;
    for (let start = 0; start < label.length; start++) {
      if (label[start] || near[start] > 3.5) continue;
      label[start] = ++count;
      const stack = [start];
      while (stack.length) {
        const i = stack.pop(), x = i % w;
        for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < w - 1], [i - w, i >= w], [i + w, i < label.length - w]]) {
          if (ok && !label[j] && near[j] <= 3.5) { label[j] = count; stack.push(j); }
        }
      }
    }
    const groups = new Map();
    for (const s of this.strokes) {
      const x = clamp(Math.floor(s.p[0] * k), 0, w - 1), y = clamp(Math.floor(s.p[1] * k), 0, h - 1), id = label[y * w + x];
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(s);
    }
    const list = [...groups.values()].map(strokes => ({ strokes, box: strokesBox(strokes) }))
      .sort((p, q) => Math.max(q.box.w, q.box.h) - Math.max(p.box.w, p.box.h));
    const mains = [], biggest = Math.max(list[0].box.w, list[0].box.h);
    for (const part of list) {
      const cx = part.box.x + part.box.w / 2, cy = part.box.y + part.box.h / 2;
      const inside = mains.find(({ box: b }) => cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h);
      if (!inside && mains.length < 4 && Math.max(part.box.w, part.box.h) >= biggest * 0.5) { mains.push(part); continue; }
      const home = inside || mains.slice().sort((p, q) => gapTo(p.box, cx, cy) - gapTo(q.box, cx, cy))[0];
      home.strokes = home.strokes.concat(part.strokes);
    }
    // 保留原本的先後順序，後畫的才會蓋在上面
    return mains.sort((p, q) => p.box.x - q.box.x).map(m => this.strokes.filter(s => m.strokes.includes(s)));
  },
};
function gapTo(b, x, y) { return Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)); }
