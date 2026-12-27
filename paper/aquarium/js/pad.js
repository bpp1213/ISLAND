// 畫紙：支援多指同時畫。座標以畫紙中心為原點，轉向或換裝置大小都不會走樣
const Pad = {
  strokes: [], base: null, kind: 'fish', live: new Map(), color: 0, brush: 1, group: 0, k: 1, W: 0, H: 0,
  el: document.getElementById('paper'),

  init() {
    this.g = this.el.getContext('2d');
    try {
      const d = JSON.parse(localStorage.getItem(Isle.key('aquarium') + '.draft'));
      if (d && KIND_LIST.includes(d.kind)) { this.kind = d.kind; this.base = COLORS[d.base] ? d.base : null; this.strokes = d.strokes.filter(s => COLORS[s.c] && s.p.length > 1); }
    } catch { /* 沒有草稿 */ }
    this.el.addEventListener('pointerdown', e => {
      e.preventDefault();
      const [x, y] = this.pos(e);
      if (this.brush === 3 && this.kind !== 'free') { this.fill(); return; }
      const s = { c: this.color, w: [9, 19, 36][Math.min(2, this.brush)], p: [x, y], n: ++this.group };
      this.live.set(e.pointerId, { s, far: 0 });
      this.strokes.push(s);
      this.ink(s, 0);
      Sound.brush(0.5 - y / 300);
    });
    addEventListener('pointermove', e => {
      const d = this.live.get(e.pointerId);
      if (!d) return;
      const events = e.getCoalescedEvents?.() || [];
      for (const q of events.length ? events : [e]) this.extend(d, q);
    });
    const end = e => { if (this.live.delete(e.pointerId)) this.save(); };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
  },
  pos(e) { const r = this.el.getBoundingClientRect(); return [(clamp(e.clientX - r.left, 0, r.width) - r.width / 2) / this.k, (clamp(e.clientY - r.top, 0, r.height) - r.height / 2) / this.k].map(v => +v.toFixed(1)); },
  extend(d, e) {
    const [x, y] = this.pos(e), p = d.s.p, gap = Math.hypot(x - p[p.length - 2], y - p[p.length - 1]);
    if (gap < 3) return;
    p.push(x, y);
    this.ink(d.s, p.length / 2 - 1);
    d.far += gap;
    if (d.far > 34) { d.far = 0; Sound.brush(0.5 - y / 300); }
  },
  // 範本：顏料只會留在魚的身上，畫出去也沒關係
  ink(s, from) {
    this.g.globalCompositeOperation = this.kind === 'free' ? 'source-over' : 'source-atop';
    drawStroke(this.g, s, from);
    this.g.globalCompositeOperation = 'source-over';
  },
  fill() { this.base = this.color; this.redraw(); this.save(); Sound.splash(); },
  resize() {
    const r = this.el.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    if (!r.width) return;
    this.W = r.width; this.H = r.height; this.k = Math.min(r.width / 410, r.height / 316);
    for (const c of [this.el, document.getElementById('lines')]) { c.width = r.width * d; c.height = r.height * d; c.getContext('2d').setTransform(d * this.k, 0, 0, d * this.k, r.width / 2 * d, r.height / 2 * d); }
    this.redraw();
  },
  redraw() {
    const g = this.g, L = document.getElementById('lines').getContext('2d'), k = KINDS[this.kind];
    for (const c of [g, L]) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); }
    document.getElementById('paperWrap').classList.toggle('cutout', !!k);
    if (k) {
      const draw = (d, top) => {
        const path = new Path2D(d);
        g.fillStyle = this.base == null ? PAL.white : COLORS[this.base].hex; g.fill(path);
        L.globalCompositeOperation = 'destination-out'; L.fill(path); L.globalCompositeOperation = 'source-over';
        L.strokeStyle = 'rgba(51,48,74,.28)'; L.lineWidth = 3.5; L.lineJoin = 'round'; L.stroke(path);
        if (top && k.lines) k.lines.forEach(l => L.stroke(new Path2D(l)));
      };
      k.parts.forEach((d, i) => draw(d, i === k.parts.length - 1));
      k.flaps.forEach(f => draw(f.d));
      const r = k.r;
      for (const [x, y] of k.eyes) Fish.drawEye(L, x, y, r, 'round', 'open', [0, 0]);
      Fish.drawMouth(L, k.mouth[0], k.mouth[1], r, 0);
    }
    this.strokes.forEach(s => this.ink(s, 0));
  },
  save() { try { localStorage.setItem(Isle.key('aquarium') + '.draft', JSON.stringify({ kind: this.kind, base: this.base, strokes: this.strokes })); } catch { /* 存不下就算了 */ } },
  setKind(kind) { this.live.clear(); this.kind = kind; if (kind === 'free' && this.brush === 3) this.brush = 1; this.redraw(); this.save(); },
  undo() { if (this.live.size) return; if (this.strokes.length) this.strokes.pop(); else this.base = null; this.redraw(); this.save(); },
  clear() { this.live.clear(); this.strokes = []; this.base = null; this.redraw(); this.save(); },
  ready() {
    if (this.kind !== 'free' && this.base != null) return true;
    if (!this.strokes.length) return false;
    const b = strokesBox(this.strokes);
    return Math.max(b.w, b.h) > 45;
  },
};
