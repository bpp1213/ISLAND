// 小鋼珠規則與物理。座標 360 x 480，不碰畫面，瀏覽器和 node 都能用。
const Pachinko = (() => {
  const R = 5, PIN = 2, G = 620, DT = 1 / 240;
  const ARC = { x: 180, y: 180, r: 172 }, LEFT = 8, RIGHT = 352, BOTTOM = 480;
  const EXIT = -2.25; // 球離開軌道、進入檯面的角度
  const SCREEN = { x: 122, y: 118, w: 116, h: 82 };
  const REWARD = { start: 3, side: 1, big: 7 };
  const ODDS = { normal: 28, hot: 8, hotSpins: 20 };
  const ROUNDS = 3, ROUND_BALLS = 8, ROUND_TIME = 14, QUEUE = 4, FIRE_GAP = .45;

  const POCKETS = [
    { id: 'start', x: 180, y: 318, w: 30 },
    { id: 'side', x: 62, y: 352, w: 19 },
    { id: 'side', x: 112, y: 398, w: 19 },
    { id: 'side', x: 248, y: 398, w: 19 },
    { id: 'big', x: 296, y: 350, w: 58 },
  ];
  const WHEELS = [{ x: 84, y: 232, r: 11 }, { x: 276, y: 232, r: 11 }];

  // 釘子
  const PINS = [];
  const pin = (x, y) => PINS.push({ x, y });
  const row = (y, xs) => xs.forEach(x => pin(x, y));
  row(62, [120, 146, 172, 198, 224, 250]);
  row(84, [82, 107, 133, 227, 253, 278]);
  row(108, [58, 84, 109, 251, 276, 302]);
  row(132, [44, 70, 96, 264, 290]);
  row(156, [57, 83, 107, 253, 277, 303]);
  row(180, [42, 68, 95, 265, 292]);
  row(204, [54, 105, 255, 306]);
  row(258, [48, 70, 102, 124, 236, 258, 290, 312]);
  // 中央：兩側斜排把球帶向起動口
  row(228, [140, 163, 197, 220]);
  row(252, [150, 172, 188, 210]);
  row(276, [136, 160, 200, 224]);
  row(300, [147, 165, 195, 213]);
  row(284, [36, 60, 84, 110, 250, 276]);
  row(312, [46, 74, 98, 124, 236]);
  row(336, [50, 74, 104, 132, 228, 254]);
  // 右側導流：打右邊的球會被帶到大獎口上方
  [[348, 290], [341, 300], [334, 310], [327, 320]].forEach(p => pin(...p));
  row(362, [28, 86, 110, 146, 180, 214, 250]);
  row(384, [44, 72, 100, 124, 164, 196, 236, 260, 292, 320]);
  row(410, [30, 58, 88, 140, 180, 220, 274, 306, 332]);

  // 每 10 單位高度分一格，球只需要檢查附近的釘子
  const nearPins = [...Array(48)].map((_, i) => PINS.filter(p => p.y > i * 10 - R - PIN && p.y < i * 10 + 10 + R + PIN));

  const speedOf = power => 662 + power * 1.3; // 力道 0..100 換成初速

  function create(rng = Math.random) {
    const g = { balls: [], queue: [], draw: null, big: null, hot: 0, time: 0, events: [], doorOpen: 0 };
    const emit = (type, data = {}) => g.events.push({ type, ...data });

    // 軌道：先直直往上，再沿著圓弧到 EXIT。s 是走過的距離。
    const LANE_R = ARC.r - R, straight = 240, total = straight + LANE_R * (EXIT + Math.PI);
    const lanePos = s => {
      if (s < straight) return { x: ARC.x - LANE_R, y: ARC.y + straight - s, slope: 1 };
      const a = -Math.PI + (s - straight) / LANE_R;
      return { x: ARC.x + LANE_R * Math.cos(a), y: ARC.y + LANE_R * Math.sin(a), slope: -Math.cos(a) };
    };

    g.fire = (power, price = 1) => {
      const b = { s: 0, v: speedOf(power) * (1 + (rng() - .5) * .022), lane: true, price, still: 0, ...lanePos(0) };
      g.balls.push(b);
      return b;
    };

    const bounce = (b, x, y, min, e, spin = 0) => {
      const dx = b.x - x, dy = b.y - y, d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) return false;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
      b.x = x + nx * min; b.y = y + ny * min;
      if (vn < 0) {
        b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
        b.vx += (rng() - .5) * 24 + spin;
        if (vn < -45) emit('tick', { v: -vn });
      }
      return true;
    };

    function enter(b, p) {
      const pay = REWARD[p.id] * b.price;
      emit('pocket', { id: p.id, x: p.x, y: p.y, pay });
      if (p.id === 'start') {
        if (g.queue.length < QUEUE) g.queue.push(b.price); else emit('full');
      }
      if (p.id === 'big' && g.big) { g.big.balls++; g.big.won += pay; }
    }

    function step(b) {
      if (b.lane) {
        const p = lanePos(b.s);
        b.v -= G * p.slope * DT; b.s += b.v * DT;
        if (b.s < 0) { emit('foul', { pay: b.price }); return false; } // 力道不夠，退球
        Object.assign(b, lanePos(b.s));
        if (b.s >= total) { b.lane = false; b.vx = -Math.sin(EXIT) * b.v; b.vy = Math.cos(EXIT) * b.v; }
        return true;
      }
      const oy = b.y;
      b.vy += G * DT; b.x += b.vx * DT; b.y += b.vy * DT;
      // 外框：上半圓、兩側直牆
      if (b.y < ARC.y) {
        const dx = b.x - ARC.x, dy = b.y - ARC.y, d = Math.hypot(dx, dy), max = ARC.r - R;
        if (d > max) {
          const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
          b.x = ARC.x + nx * max; b.y = ARC.y + ny * max;
          if (vn > 0) { const e = vn > 60 ? 1.35 : 1; b.vx -= e * vn * nx; b.vy -= e * vn * ny; }
        }
      }
      const lo = LEFT + 18 + R; // 左邊留給發射軌道
      if (b.x < lo && b.y > 110) { b.x = lo; b.vx = Math.abs(b.vx) * .5; }
      if (b.x > RIGHT - R) { b.x = RIGHT - R; b.vx = -Math.abs(b.vx) * .5; }
      // 中央螢幕：圓角方塊，屋頂往兩側斜
      const s = SCREEN, cx = Math.max(s.x, Math.min(s.x + s.w, b.x));
      const roof = s.y - 22 * (1 - Math.abs(cx - ARC.x) / (s.w / 2));
      const cy = Math.max(roof, Math.min(s.y + s.h, b.y));
      if (cx === b.x && cy === b.y) { b.y = roof - R; b.vy = -Math.abs(b.vy) * .4; b.vx += b.x < ARC.x ? -30 : 30; }
      else if (bounce(b, cx, cy, R, .4) && b.y < s.y) b.vx += (b.x < ARC.x ? -1 : 1) * 2;

      for (const w of WHEELS) if (bounce(b, w.x, w.y, w.r + R, .6, (rng() - .5) * 120)) w.spin = (b.vx > 0 ? 1 : -1) * 14;
      for (const p of nearPins[Math.max(0, Math.min(47, Math.floor(b.y / 10)))]) if (Math.abs(p.y - b.y) < R + PIN && Math.abs(p.x - b.x) < R + PIN) bounce(b, p.x, p.y, R + PIN, .52);
      for (const p of POCKETS) {
        const half = p.w / 2, shut = p.id === 'big' && !(g.big && g.big.open);
        if (shut) { // 關著的大獎口是一片斜板，球會滑開
          const top = p.y - 5 * (1 - Math.abs(b.x - p.x) / half);
          if (Math.abs(b.x - p.x) < half && oy + R <= top + 4 && b.y + R > top) { b.y = top - R; b.vy = -Math.abs(b.vy) * .35; b.vx += (b.x < p.x ? -1 : 1) * 22; }
        } else if (oy <= p.y && b.y > p.y && Math.abs(b.x - p.x) < half) { enter(b, p); return false; }
        for (const side of [-1, 1]) bounce(b, p.x + side * (half + 2), p.y, R + 2, .35);
      }
      const v2 = b.vx * b.vx + b.vy * b.vy;
      b.still = v2 < 400 ? b.still + DT : 0;
      if (b.still > .5) { b.vx += (rng() - .5) * 160; b.vy -= 60; b.still = 0; } // 卡住就輕推一下
      return b.y < BOTTOM - 8;
    }

    function lottery() {
      if (g.big) {
        const k = g.big;
        k.t += DT;
        if (!k.open) { if (k.t > 1.4) { k.open = true; k.t = 0; k.round++; k.balls = 0; emit('round', { round: k.round }); } }
        else if (k.balls >= ROUND_BALLS || k.t > ROUND_TIME) {
          k.open = false; k.t = .4;
          if (k.round >= ROUNDS) { g.big = null; g.hot = k.hot ? ODDS.hotSpins : 0; emit('bigEnd', { won: k.won, hot: k.hot }); }
        }
        return;
      }
      if (g.draw) {
        g.draw.t += DT;
        if (g.draw.t >= g.draw.len) {
          const d = g.draw; g.draw = null;
          if (d.win) { g.big = { t: 0, open: false, round: 0, balls: 0, won: 0, hot: d.hot }; emit('bigStart', { hot: d.hot }); }
          else emit('miss');
        }
        return;
      }
      if (g.queue.length) {
        g.queue.shift();
        const win = rng() < 1 / (g.hot ? ODDS.hot : ODDS.normal), hot = win && rng() < .5;
        const reach = win || rng() < .12; // 前兩格相同，第三格慢慢停
        if (g.hot) g.hot--;
        g.draw = { win, hot, reach, t: 0, len: reach ? 5 : g.hot ? 1.4 : 2.2, seed: rng() };
        emit('draw', g.draw);
      }
    }

    g.step = () => {
      g.time += DT;
      for (let i = g.balls.length; i--;) if (!step(g.balls[i])) g.balls.splice(i, 1);
      for (const w of WHEELS) { w.angle = (w.angle || 0) + (w.spin || 0) * DT; w.spin = (w.spin || 0) * .996; }
      lottery();
    };
    g.take = () => g.events.splice(0);
    return g;
  }
  const api = { R, PIN, DT, ARC, LEFT, RIGHT, BOTTOM, EXIT, SCREEN, REWARD, ODDS, ROUNDS, ROUND_BALLS, QUEUE, FIRE_GAP, POCKETS, WHEELS, PINS, create };
  if (typeof module !== 'undefined') module.exports = api;
  return api;
})();
