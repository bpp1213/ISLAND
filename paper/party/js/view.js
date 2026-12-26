// 把遊戲狀態畫到 canvas。場地座標 1200 x 900，置中；角落按鈕貼著真正的螢幕角落。
const View = (() => {
  const canvas = document.getElementById('stage'), c = canvas.getContext('2d');
  const HERO = ['bear', 'bunny', 'chick', 'mon'], COLOR = ['#d9503f', '#4a7fa8', '#f3bf4f', '#6b9e63'], DARK = ['#ae3a38', '#345f86', '#c96a2b', '#3f7f62'], ON = ['#fffaf0', '#fffaf0', '#33304a', '#fffaf0'];
  const CREAM = '#fffaf0', INK = '#33304a', FONT = '"Noto Sans TC", "PingFang TC", sans-serif';
  const img = {};
  const names = [...HERO.flatMap(h => ['ok', 'win', 'sad'].map(m => `${h}-${m}`)), 'ele-back', 'ele-front', 'ele-ok', ...[0, 1, 2, 3].flatMap(i => ['boat-' + i, 'pillow-' + i]), 'basket', 'melon', 'mango', 'guava', 'pine', 'chili', 'bucket', 'star', 'splash', 'grain', ...['party', ...Party.GAMES.map(g => g.id)].map(n => 'bg-' + n)];
  const load = Promise.all(names.map(n => new Promise(done => { const i = img[n] = new Image(); i.onload = i.onerror = done; i.src = `img/${n}.webp`; })));

  let W, H, S, ox, oy, pads = [], paintLayer, inks = [];
  const bits = []; // 飄起來的字、紙花
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr; canvas.dpr = dpr;
    S = Math.min(W / 1200, H / 900); ox = (W - 1200 * S) / 2; oy = (H - 900 * S) / 2;
    pads = [];
  }
  const ready = i => img[i]?.naturalWidth;
  const pic = (n, x, y, w, h) => { if (ready(n)) c.drawImage(img[n], x, y, w, h); };
  const text = (s, x, y, size, color = CREAM, edge = '#1d143099') => { c.font = `900 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (edge) { c.lineWidth = size * .16; c.lineJoin = 'round'; c.strokeStyle = edge; c.strokeText(s, x, y); } c.fillStyle = color; c.fillText(s, x, y); };

  // 座位：0 左下、1 右下、2 左上、3 右上
  const corner = seat => [seat % 2 ? W : 0, seat < 2 ? H : 0];
  const hero = (seat, mood, x, y, h, { flip, rot = 0, sq = 0, alpha = 1 } = {}) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale((flip ? -1 : 1) * (1 + sq), 1 - sq); c.globalAlpha = alpha;
    const w = h / 1.2; pic(`${HERO[seat]}-${mood}`, -w / 2, -h * .965, w, h); c.restore();
  };
  // 俯視遊戲用的腳底圓盤和方向箭頭
  const base = (seat, x, y, a, r, on) => {
    c.save(); c.translate(x, y);
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = CREAM; c.shadowColor = '#1d143080'; c.shadowBlur = 8 * S; c.shadowOffsetY = 4 * S; c.fill(); c.shadowColor = 'transparent';
    c.beginPath(); c.arc(0, 0, r - 7, 0, 7); c.fillStyle = COLOR[seat]; c.fill();
    c.rotate(a); c.beginPath(); c.moveTo(r + (on ? 44 : 34), 0); c.lineTo(r + 2, -24); c.lineTo(r + 2, 24); c.closePath();
    c.lineJoin = 'round'; c.lineWidth = 10; c.strokeStyle = CREAM; c.stroke(); c.fillStyle = COLOR[seat]; c.fill(); c.restore();
  };

  function drawPad(seat, { down, label, mood = 'ok', sign }) {
    const r = 186 * S, top = seat > 1, right = seat % 2;
    pads[seat] ??= (() => {
      const k = canvas.dpr, size = Math.ceil((r + 16) * k), o = document.createElement('canvas'); o.width = o.height = size;
      const g = o.getContext('2d'); g.scale(k, k);
      const circle = (rad, fill) => { g.beginPath(); g.arc(0, 0, rad, 0, 7); g.fillStyle = fill; g.fill(); };
      g.shadowColor = '#1d143090'; g.shadowBlur = 10 * k; circle(r, CREAM); g.shadowColor = 'transparent'; circle(r - 9 * S, COLOR[seat]);
      if (ready('grain')) { g.globalCompositeOperation = 'multiply'; circle(r, g.createPattern(img.grain, 'repeat')); }
      return o;
    })();
    const [x, y] = corner(seat), z = down ? .93 : 1;
    c.save(); c.translate(x, y); c.save(); c.scale((right ? -1 : 1) * z, (top ? 1 : -1) * z);
    c.drawImage(pads[seat], 0, 0, r + 16, r + 16); c.restore();
    if (top) c.rotate(Math.PI); // 坐對面的人看到的是正的
    c.scale(S * z, S * z);
    const m = top ? (right ? 1 : -1) : (right ? -1 : 1);
    const px = m * 74;
    hero(seat, mood, px, -44, 104);
    text(sign ?? label ?? '', px, -24, 29, ON[seat], null);
    c.restore();
  }

  const backdrop = id => { c.fillStyle = { boat: '#2f8f95', bump: '#5b4a6b', fruit: '#a8734e', rope: '#c96a2b', statue: '#6b9e63', pillow: '#1f2747', paint: '#c99b6a', party: '#d9503f' }[id]; c.fillRect(0, 0, W, H);
    // 畫面比 4:3 還高時，首頁背景放大蓋滿
    const k = id === 'party' ? Math.max(S, H / 900, W / 1960) : S; if (ready('bg-' + id)) c.drawImage(img['bg-' + id], W / 2 - 980 * k, H / 2 - 450 * k, 1960 * k, 900 * k); };

  const moodOf = (fx, i) => fx.happy[i] > 0 ? 'win' : 'ok';
  const spinStars = (x, y, t) => { for (let k = 0; k < 3; k++) { const a = t * 5 + k * 2.1; pic('star', x + 42 * Math.cos(a) - 13, y + 12 * Math.sin(a) - 13, 26, 26); } };

  const draw = {
    boat(g, seats, fx) {
      const lane = i => [291, 413, 535, 656][g.n === 2 ? i + 1 : i];
      g.p.forEach((b, i) => {
        const y = lane(i) + Math.sin(g.t * 3 + i) * 4, x = 150 + Math.min(1.04, b.x) * 664, pull = Math.max(0, 1 - (g.t - b.last) * 5);
        hero(seats[i], b.done ? 'win' : moodOf(fx, i), x + 100 - pull * 8, y + 28, 112, { rot: pull * .12 });
        // 槳：每划一下就往後掃
        c.save(); c.translate(x + 124, y + 6); c.rotate(.75 - pull * 1.3); c.lineCap = 'round'; c.strokeStyle = '#8e6248'; c.lineWidth = 9; c.beginPath(); c.moveTo(0, -26); c.lineTo(0, 50); c.stroke(); c.fillStyle = '#c99b6a'; c.beginPath(); c.ellipse(0, 60, 11, 20, 0, 0, 7); c.fill(); c.restore();
        pic('boat-' + seats[i], x, y - 38, 250, 94);
        if (b.v > .02) { c.strokeStyle = '#fffaf0b0'; c.lineWidth = 6; c.lineCap = 'round'; for (let k = 0; k < 3; k++) { const l = 16 + b.v * 420 - k * 9; c.beginPath(); c.moveTo(x - 8 - k * 6, y + 20 + k * 12); c.lineTo(x - 8 - k * 6 - Math.max(4, l), y + 20 + k * 12); c.stroke(); } }
        if (b.done) text(String(b.done), x + 100, y - 104, 44, '#f3bf4f');
      });
    },
    bump(g, seats, fx) {
      const live = g.p.map((b, i) => ({ b, i })).sort((a, z) => a.b.y - z.b.y);
      for (const { b, i } of live) {
        if (b.out) { const u = (1.5 - b.out) * 1.6; if (u < 1) hero(seats[i], 'sad', b.x + b.vx * u * .3, b.y + 50 + b.vy * u * .3, 118 * (1 - u), { rot: u * 7 }); continue; }
        base(seats[i], b.x, b.y, b.a, b.r, g.held[i]);
        hero(seats[i], g.t - b.byT < .4 ? 'sad' : moodOf(fx, i), b.x, b.y + 30, 112, { sq: g.held[i] ? .06 * Math.sin(g.t * 26) : 0, flip: Math.cos(b.a) < 0, alpha: b.safe && Math.sin(g.t * 22) > .2 ? .55 : 1 });
      }
    },
    fruit(g, seats, fx) {
      g.p.forEach((b, i) => {
        const y = 720 - (b.dizzy ? 0 : Math.abs(Math.sin(g.t * 10 + i)) * 9), w = g.reach(i) * 1.75;
        hero(seats[i], b.dizzy ? 'sad' : moodOf(fx, i), b.x, y, 158, { flip: b.dir < 0, rot: b.dizzy ? Math.sin(g.t * 9) * .12 : 0 });
        pic('basket', b.x - w / 2, y - 188, w, 66);
        if (b.dizzy) spinStars(b.x, y - 185, g.t);
      });
      for (const it of g.items) { c.save(); c.translate(it.x, it.y); c.rotate(it.spin * it.y / 160); const s = it.kind === 'pine' ? 96 : 82; pic(it.kind, -s / 2, -s / 2, s, it.kind === 'pine' ? s * 1.25 : s); c.restore(); }
    },
    rope(g, seats, fx) {
      const th = g.phase * Math.PI * 2, mid = 410 + 262 * Math.cos(th), front = Math.sin(th) < 0;
      const line = () => { for (const [dy, col, w] of [[7, '#1d143050', 13], [0, CREAM, 13], [0, '#d9503f', 6]]) { c.beginPath(); c.moveTo(238, 522 + dy); c.quadraticCurveTo(600, 2 * mid - 522 + dy, 962, 522 + dy); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); } };
      pic('ele-ok', 60, 370, 206, 270); c.save(); c.translate(1140, 370); c.scale(-1, 1); pic('ele-ok', 0, 0, 206, 270); c.restore();
      if (!front) line();
      g.p.forEach((b, i) => {
        const h = g.height(i);
        c.fillStyle = '#1d143040'; c.beginPath(); c.ellipse(b.x, 664, 50 - h * .15, 13, 0, 0, 7); c.fill();
        hero(seats[i], b.trip ? 'sad' : h ? 'win' : moodOf(fx, i), b.x, 668 - h, 170, { sq: h ? -.05 : .02 * Math.sin(g.t * 5 + i), rot: b.trip ? .3 : 0 });
        if (b.trip) spinStars(b.x, 495, g.t);
      });
      if (front) line();
    },
    statue(g, seats) {
      g.p.forEach((b, i) => {
        const y = 312 + (g.n === 2 ? i + 1 : i) * 124, x = 214 + b.x * 690;
        hero(seats[i], b.done ? 'win' : b.caught ? 'sad' : 'ok', x, y - (b.walking ? Math.abs(Math.sin(b.walk * 12)) * 9 : 0), 118, { rot: b.walking ? Math.sin(b.walk * 12) * .09 : 0 });
        if (b.done) text(String(b.done), x, y - 130, 40, '#f3bf4f');
      });
      const look = g.state === 'look', tell = look ? 0 : Math.sin(g.t * 4) * .02;
      c.save(); c.translate(1024, 716); c.rotate(tell); pic(look ? 'ele-front' : 'ele-back', -140, -366, 280, 366); c.restore();
      const s = look ? '木頭人！' : ['', '一', '二', '三'][g.step];
      if (s) text(s, 490, 132, look ? 92 : 112, look ? '#f3bf4f' : CREAM, look ? '#ae3a38' : '#1f6a74');
    },
    pillow(g, seats, fx) {
      g.p.map((b, i) => ({ b, i })).sort((a, z) => a.b.y - z.b.y).forEach(({ b, i }) => {
        base(seats[i], b.x, b.y, b.a, 42, false);
        hero(seats[i], b.dizzy ? 'sad' : moodOf(fx, i), b.x, b.y + 30, 112, { flip: Math.cos(b.a) < 0, sq: b.cool > .4 ? .08 : 0, alpha: b.safe && !b.dizzy && Math.sin(g.t * 22) > .2 ? .55 : 1 });
        if (!b.cool && !b.dizzy) pic('pillow-' + seats[i], b.x - 26 + Math.cos(b.a) * 34, b.y - 22 + Math.sin(b.a) * 34, 52, 43);
        if (b.dizzy) spinStars(b.x, b.y - 88, g.t);
      });
      for (const s of g.fly) { c.save(); c.translate(s.x, s.y); c.rotate(s.t * 14); const w = s.r * 2.6; pic('pillow-' + seats[s.i], -w / 2, -w * .42, w, w * .84); c.restore(); }
    },
    paint(g, seats, fx) {
      if (g.layer !== paintLayer || !g.layer) {
        const o = g.layer = paintLayer = document.createElement('canvas'); o.width = g.W * g.CELL; o.height = g.H * g.CELL; g.brush = o.getContext('2d');
        inks = COLOR.map(col => { const p = document.createElement('canvas'); p.width = p.height = 200; const q = p.getContext('2d'); q.fillStyle = col; q.fillRect(0, 0, 200, 200); if (ready('grain')) { q.globalCompositeOperation = 'multiply'; q.drawImage(img.grain, 0, 0, 200, 200); } return g.brush.createPattern(p, 'repeat'); });
      }
      // 兩張畫面之間連成一條線，掉格時也不會變成一點一點
      g.p.forEach((b, i) => { const q = g.brush, r = g.radius(i); q.strokeStyle = inks[seats[i]]; q.lineCap = 'round'; q.lineWidth = r * 2; q.beginPath(); q.moveTo((b.px ?? b.x) - g.X, (b.py ?? b.y) - g.Y); q.lineTo(b.x - g.X + .01, b.y - g.Y); q.stroke(); b.px = b.x; b.py = b.y; });
      c.drawImage(g.layer, g.X, g.Y);
      for (const k of g.buckets) { const s = 78 + Math.sin(g.t * 6) * 6; pic('bucket', k.x - s / 2, k.y - s / 2, s, s); }
      g.p.forEach((b, i) => { base(seats[i], b.x, b.y, b.a, b.big ? 54 : 38, g.held[i]); hero(seats[i], b.big ? 'win' : moodOf(fx, i), b.x, b.y + 30, b.big ? 136 : 108, { flip: Math.cos(b.a) < 0, rot: Math.sin(g.t * 11 + i) * .07 }); });
    },
  };

  function pop(kind, x, y, s, color) { bits.push({ kind, x, y, s, color, t: 0, vx: 0, vy: -90, life: .9 }); }
  function burst(x, y, n = 12) { if (calm) return; for (let k = 0; k < n; k++) { const a = Math.random() * 6.3, v = 120 + Math.random() * 260; bits.push({ kind: 'paper', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 500, color: COLOR[k % 4], t: 0, life: .9, rot: a }); } }
  function confetti() { if (calm) return; for (let k = 0; k < 3; k++) bits.push({ kind: 'paper', x: Math.random() * W / S - ox / S, y: -oy / S - 20, vx: Math.random() * 80 - 40, vy: 150 + Math.random() * 130, color: ['#d9503f', '#4a7fa8', '#fffaf0', '#6b9e63', '#e98a8f'][k + (Math.random() * 3 | 0)], t: 0, life: 6, rot: Math.random() * 6 }); }
  function drawBits(dt) {
    for (const b of bits) {
      b.t += dt; b.vy += (b.g || 0) * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      c.globalAlpha = Math.max(0, Math.min(1, (b.life - b.t) * 3));
      if (b.kind === 'text') text(b.s, b.x, b.y, 46, b.color, INK);
      else if (b.kind === 'splash') pic('splash', b.x - 50, b.y - 40, 100, 67);
      else { c.save(); c.translate(b.x, b.y); c.rotate(b.rot + b.t * 5); c.scale(1, Math.cos(b.t * 9 + b.rot)); c.fillStyle = b.color; c.fillRect(-9, -7, 18, 14); c.restore(); }
    }
    c.globalAlpha = 1;
    for (let k = bits.length; k--;) if (bits[k].t > bits[k].life) bits.splice(k, 1);
  }

  // 一張畫面。scene: { id, g, seats, fx, pads, left }
  function frame(scene, dt) {
    c.setTransform(canvas.dpr, 0, 0, canvas.dpr, 0, 0);
    backdrop(scene.id);
    c.save(); c.translate(ox, oy); c.scale(S, S);
    if (scene.g) { draw[scene.id](scene.g, scene.seats, scene.fx); }
    if (scene.left !== undefined) { c.beginPath(); c.arc(600, 44, 40, 0, 7); c.fillStyle = CREAM; c.fill(); text(String(Math.ceil(scene.left)), 600, 47, 42, scene.left < 6 ? '#d9503f' : INK, null); }
    drawBits(dt); c.restore();
    scene.pads?.forEach(p => drawPad(p.seat, p));
  }
  addEventListener('resize', resize); resize();
  return { load, frame, corner, pop, burst, confetti, clear: () => { bits.length = 0; }, HERO, COLOR, ON };
})();
