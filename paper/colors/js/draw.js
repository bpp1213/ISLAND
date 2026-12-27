// 把顏色乘到白紙圖上，以及「用手指塗開」的畫布。
const Draw = (() => {
  const images = new Map();
  function image(name) {
    if (!images.has(name)) images.set(name, new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = `img/${name}.webp`; }));
    return images.get(name);
  }
  const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

  // 白紙 × 顏色：紙紋、陰影和摺痕都會留著
  function tint(img, color, w = img.width, h = img.height, out = sheet(w, h)) {
    const g = out.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(img, 0, 0, w, h);
    return out;
  }

  // 一樣可以上色的東西。座標都用 0 到 400
  class Piece {
    constructor(canvas, id, size) {
      Object.assign(this, { canvas, id, size, cells: [] });
      canvas.width = canvas.height = size;
      this.mask = sheet(size, size);
      this.temp = sheet(size, size);
      this.base = null;   // 原本的顏色；沒有就是白紙
      this.ready = Promise.all(['under', 'tint', 'over'].map(k => image(`${id}-${k}`))).then(list => { this.layers = list; this.draw(); });
    }
    clear() { this.mask.getContext('2d').clearRect(0, 0, this.size, this.size); this.left = this.goal = [...MASKS[this.id]].filter(b => b === '1').length; this.cells = [...MASKS[this.id]].map(Number); }
    // 換一種新顏色，等著被塗上去
    load(color) { if (this.color) this.base = this.color; this.color = color; this.clear(); this.fresh = null; this.draw(); }
    fill(color) { this.base = null; this.color = color; this.whole = true; this.fresh = null; this.draw(); }
    // 從一點塗到另一點，回傳塗好的比例
    stroke(x0, y0, x1, y1, r) {
      const g = this.mask.getContext('2d'), k = this.size / 400;
      g.lineWidth = r * 2 * k; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0 * k, y0 * k); g.lineTo(x1 * k + .01, y1 * k); g.stroke();
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 12));
      for (let s = 0; s <= steps; s++) {
        const x = x0 + (x1 - x0) * s / steps, y = y0 + (y1 - y0) * s / steps;
        for (let i = 0; i < 625; i++) if (this.cells[i] && Math.hypot(i % 25 * 16 + 8 - x, (i / 25 | 0) * 16 + 8 - y) < r) { this.cells[i] = 0; this.left--; }
      }
      this.draw();
      return 1 - this.left / this.goal;
    }
    // 顏色從一點往外暈開到全部
    spread(x = 200, y = 180, ms = 550) {
      return new Promise(done => {
        const start = performance.now(), step = now => {
          const t = Math.min(1, (now - start) / ms), g = this.mask.getContext('2d'), k = this.size / 400;
          g.beginPath(); g.arc(x * k, y * k, (30 + 420 * t) * k, 0, 7); g.fill();
          if (t === 1) { this.fill(this.color); done(); } else { this.draw(); requestAnimationFrame(step); }
        };
        this.whole = false;
        requestAnimationFrame(step);
      });
    }
    draw() {
      if (!this.layers) return;
      const [under, paper, over] = this.layers, s = this.size, g = this.canvas.getContext('2d');
      if (!paper) return;
      g.clearRect(0, 0, s, s);
      if (under) g.drawImage(under, 0, 0, s, s);
      if (this.color && !this.fresh) this.fresh = tint(paper, this.color, s, s);
      if (this.color && this.whole) g.drawImage(this.fresh, 0, 0);
      else {
        if (this.base && this.baseOf !== this.base) { this.old = tint(paper, this.base, s, s); this.baseOf = this.base; }
        g.drawImage(this.base ? this.old : paper, 0, 0, s, s);
        if (this.color) {
          const t = this.temp.getContext('2d');
          t.globalCompositeOperation = 'copy'; t.drawImage(this.mask, 0, 0);
          t.globalCompositeOperation = 'source-in'; t.drawImage(this.fresh, 0, 0);
          g.drawImage(this.temp, 0, 0);
        }
      }
      if (over) g.drawImage(over, 0, 0, s, s);
    }
  }
  return { image, tint, Piece };
})();
