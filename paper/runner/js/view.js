// 畫面：把剪紙圖擺進有景深的巷子。牆和地面切成細條，其他東西都是面向鏡頭的紙板。
const View = (() => {
  const { LANE, OBST, SNACKS } = Run;
  const ZONES = [
    { name: '神農街', walls: ['old1', 'old2', 'old3'], sky: 'sky1', ground: 'ground1', haze: '169,216,220', town: '#6ea9a4', over: 'lanterns', side: ['pots', 'cat', 'postbox', 'lamp'] },
    { name: '國華街', walls: ['food1', 'food2', 'food3'], sky: 'sky2', ground: 'ground2', haze: '247,217,180', town: '#cf8f68', over: 'flags', side: ['pots', 'cat2', 'lamp', 'cat'] },
    { name: '安平', walls: ['anp1', 'anp2', 'anp3'], sky: 'sky3', ground: 'ground3', haze: '239,159,124', town: '#96495f', over: 'flags', side: ['pots', 'cat', 'lamp', 'pots'] },
    { name: '孔廟', walls: ['tem1', 'tem2', 'tem3'], sky: 'sky4', ground: 'ground4', haze: '44,55,99', town: '#3b355c', over: 'lanterns', side: ['lamp', 'pots', 'lamp', 'cat2'], night: true },
  ];
  const WHO = ['girl', 'boy', 'cat'], POSES = [0, 1, 2, 3, 4, 5, 6, 7, 'jump', 'slide', 'front'];
  const names = [...ZONES.flatMap(z => [...z.walls, z.sky, z.ground]), ...Object.keys(OBST), 'lamp', 'tree', 'pots', 'cat', 'cat2', 'postbox', 'lanterns', 'flags', 'gate', ...SNACKS, 'shield', 'magnet', 'double', ...WHO.flatMap(w => POSES.map(q => `${w}-${q}`))];
  const img = {}, mips = {}, gates = {};
  const HOUSE = 5, WALL = 4.2, WALLH = 6.25, ROAD = 8.4, BACK = 4.2, NEAR = 1.15, FAR = Run.VIEW, DROP = .0005;
  const CAM = 3.6, PLATE = '900 1px "Noto Sans TC", "PingFang TC", sans-serif';

  const load = onStep => {
    let n = 0;
    return Promise.all(names.map(k => new Promise((ok, no) => { const i = new Image(); i.onload = () => { img[k] = i; onStep(++n / names.length); ok(); }; i.onerror = () => no(new Error(`圖片載入失敗：${k}`)); i.src = `img/${k}.webp`; })))
      .then(() => { for (const z of ZONES) for (const k of [...z.walls, z.ground]) mips[k] = shrink(img[k]); plates(); });
  };
  // 遠處改用縮小的版本，才不會閃
  const shrink = i => { const out = []; for (let s = 1; s >= .125; s /= 2) { const c = document.createElement('canvas'); c.width = Math.round(i.width * s); c.height = Math.round(i.height * s); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(out.at(-1) || i, 0, 0, c.width, c.height); out.push(c); } return out; };
  const plates = () => { for (const t of [...ZONES.map(z => z.name), '回到家了']) { const c = document.createElement('canvas'); c.width = 1240; c.height = 1100; const g = c.getContext('2d'); g.drawImage(img.gate, 0, 0); g.font = PLATE.replace('1px', t.length > 3 ? '92px' : '112px'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1d143066'; g.fillText(t, 623, 294); g.fillStyle = '#f6d27a'; g.fillText(t, 620, 289); gates[t] = c; } };

  const cv = document.getElementById('scene'), g = cv.getContext('2d', { alpha: false });
  let W = 0, H = 0, f = 0, hz = 0, detail = 1, cam = { x: 0, z: 0 }, shown = 0, fade = 1, before = 0, bits = [], junk = [], shake = 0, clock = 0;
  const resize = () => {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.7e6 / (w * h))) * detail;
    W = cv.width = Math.round(w * d); H = cv.height = Math.round(h * d);
    f = Math.min(.76 * W, .56 * H); hz = H * (W < H ? .43 : .38);
  };
  const hash = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const curveAt = d => .0017 * Math.sin(d / 83) + .0011 * Math.sin(d / 37 + 1);
  let bend = 0;
  const X = (x, q) => W / 2 + ((x - cam.x) * q + bend / q) * f + shake;
  const Y = (y, q) => hz + ((CAM - y) * q + DROP / q) * f;
  const mod = (a, n) => ((a % n) + n) % n;

  // 每一側的房子排法：同一種不會連續出現
  const row = [0, 1].map(side => { const a = [side]; for (let i = 1; i < 997; i++) a.push((a[i - 1] + 1 + Math.floor(hash(i, side + 5) * 2)) % 3); return a; });
  const zoneOf = (m, z) => ZONES[Run.zoneAt(m, z)];
  const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,214,130,.6)'); r.addColorStop(.4, 'rgba(255,196,110,.2)'); r.addColorStop(1, 'rgba(255,190,100,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); return c; })();

  const board = (im, x, y, depth, w, h, { alpha = 1, near = 2.6, shadow = 0, spin = 0, sx = 1, sy = 1 } = {}) => {
    const q = 1 / depth, k = f * q, dw = w * k * sx, dh = h * k * sy, px = X(x, q), py = Y(y, q);
    if (px + dw < 0 || px - dw > W || dh < 1.5) return;
    const a = alpha * Math.min(1, (FAR - depth) / 8, Math.max(0, (depth - near + 1.1) / 1.1)); if (a <= .01) return;
    g.globalAlpha = a;
    if (shadow) { g.fillStyle = `rgba(29,20,48,${.3 / (1 + y)})`; g.beginPath(); g.ellipse(px, Y(0, q), shadow * k / (1 + y * .3), shadow * k * .2, 0, 0, 7); g.fill(); }
    if (spin) { g.save(); g.translate(px, py - dh / 2); g.rotate(spin); g.drawImage(im, -dw / 2, -dh / 2, dw, dh); g.restore(); } else g.drawImage(im, px - dw / 2, py - dh, dw, dh);
    g.globalAlpha = 1;
  };
  const SIZE = { rider: 178, truck: 172, cart: 168, scooter: 172 };
  const sprite = (k, x, y, depth, o) => { const i = img[k], s = SIZE[k] || 160; board(i, x, y, depth, i.width / s, i.height / s, o); };
  const haze = (rgb, depth, a) => { const q = 1 / depth, cx = X(0, q), cy = hz, r = WALLH * f * q * 1.7, gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(.45, `rgba(${rgb},${a * .7})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2); };

  // s 是遊戲狀態；who 沒給就只畫街景
  function draw(s, who, dt, still) {
    const { m } = s; clock += dt; if (!W) resize(); if (!W) return;
    cam.z = s.z - BACK; cam.x += (s.x * (W < H ? .55 : .4) - cam.x) * Math.min(1, dt * 9); bend = curveAt(s.z);
    shake = s.stumble > 0 && !still ? Math.sin(clock * 70) * s.stumble * W * .012 : 0;
    const now = Run.zoneAt(m, s.z - 2);
    if (now !== shown) { before = shown; shown = now; fade = 0; } fade = Math.min(1, fade + dt * 1.4);
    const paintSky = k => { const i = img[k], sc = Math.max((hz + 6) / i.height, W * 1.14 / i.width), w = i.width * sc, h = i.height * sc; g.drawImage(i, W / 2 - w / 2 + Math.max(-1, Math.min(1, bend * 360)) * (w - W) / 2, hz + 6 - h, w, h); };
    if (fade < 1) paintSky(ZONES[before].sky);
    g.globalAlpha = fade; paintSky(ZONES[shown].sky); g.globalAlpha = 1;
    const zone = ZONES[shown]; g.fillStyle = zone.town; g.fillRect(0, hz, W, H - hz);

    // 地面，由遠到近
    const pxStep = 2, q0 = 1 / FAR, q1 = Math.min(1 / NEAR, (H - hz) / (CAM * f) + .02), dg = pxStep / (CAM * f);
    for (let q = q0; q < q1; q += dg) {
      const z0 = 1 / (q + dg), z1 = 1 / q, y1 = Y(0, q), y0 = Y(0, q + dg), wz = cam.z + (z0 + z1) / 2, set = mips[zoneOf(m, wz).ground];
      const w = ROAD * f * q, rows = (z1 - z0) / ROAD * 900, l = Math.max(0, Math.min(3, Math.round(Math.log2(Math.max(rows / pxStep, 900 / w))))), t = set[l];
      const sh = Math.min(t.height, Math.max(1, rows * t.height / 900)), sy = Math.min(t.height - sh, (1 - mod(wz, ROAD) / ROAD) * t.height);
      g.drawImage(t, 0, sy, t.width, sh, X(-WALL, q), y1, w, y0 - y1 + 1);
    }
    // 要擺的紙板
    const list = [];
    for (const o of s.items) { const d = o.z - cam.z; if (d > 1.5 && d < FAR) list.push([d, 0, o]); }
    for (let i = Math.floor(cam.z / 9); i * 9 < cam.z + FAR; i++) for (const side of [0, 1]) { const d = i * 9 + 3 + side * 4 - cam.z; if (d > 1.5 && d < FAR && hash(i, side + 9) < .72) list.push([d, 1, i, side]); }
    for (let i = Math.floor(cam.z / 24); i * 24 < cam.z + FAR; i++) { const d = i * 24 + 13 - cam.z; if (d > 1.5 && d < FAR) list.push([d, 2, i * 24 + 13]); }
    for (let k = Math.max(0, Math.floor(cam.z / m.zone)); k * m.zone < cam.z + FAR; k++) { const at = k ? k * m.zone : 7, d = at - cam.z; if (d > 1.5 && d < FAR && (!m.goal || at <= m.goal)) list.push([d, 3, m.goal && at === m.goal ? '回到家了' : zoneOf(m, at + 1).name]); }
    for (const j of junk) list.push([Math.max(1.6, j.z - cam.z), 5, j]);
    if (who) list.push([BACK - .02, 4]);
    list.sort((a, b) => b[0] - a[0]);

    // 牆和紙板一起由遠到近
    const dq = pxStep / (WALL * f); let n = 0, hazed = 0;
    const put = ([d, type, a, side]) => {
      if (type === 0) {
        if (a.obst) { const x = OBST[a.obst].wide ? 0 : a.lane * LANE; if (a.obst === 'rider') light(x, .5, d, 1.8); if (OBST[a.obst].wide) sprite(a.obst, x, 0, d, { near: 3.6 }); else sprite(a.obst, x, 0, d, { shadow: .7, near: 3.5 }); }
        else { const bob = Math.sin(clock * 4 + a.z * .5) * .06, big = a.power ? 1.15 : .82, x = a.px ?? a.lane * LANE; if (a.power) light(x, .7, d, 2.6); board(img[a.snack || a.power], x, a.y + .28 + bob, d, big, big, { shadow: .3 }); }
      } else if (type === 1) { const z = zoneOf(m, cam.z + d), kind = z.walls[0] === 'anp1' && hash(a, side + 3) < .3 ? 'tree' : z.side[Math.floor(hash(a, side) * 4)], x = (side ? 1 : -1) * (kind === 'tree' ? 3.75 : 3.5); sprite(kind, x, 0, d, { shadow: .5, sx: side ? 1 : -1 }); if (kind === 'lamp' && z.night) light(x + (side ? .2 : -.2), 3.1, d, 3); }
      else if (type === 2) { const z = zoneOf(m, a), i = img[z.over]; board(i, 0, 4.5, d, 8.6, 8.6 * i.height / i.width); if (z.night) for (let k = 0; k < 7; k++) light(-3.6 + k * 1.2, 4.9 - Math.abs(k - 3) * -.08, d, 1.3); }
      else if (type === 3) board(gates[a], 0, 0, d, 8.8, 8.8 * 1100 / 1240, { near: 3.4 });
      else if (type === 5) board(img[a.k], a.x, a.y, d, img[a.k].width / 160, img[a.k].height / 160, { spin: a.r });
      else player(s, who, still);
    };
    for (let q = q0; q < 1 / NEAR; q += dq) {
      const z1 = 1 / q, z0 = 1 / (q + dq);
      if (hazed === 0 && z1 < 38) { haze(zone.haze, 38, .55); hazed = 1; } else if (hazed === 1 && z1 < 22) { haze(zone.haze, 22, .28); hazed = 2; }
      while (n < list.length && list[n][0] >= z1) put(list[n++]);
      const lx0 = X(-WALL, q + dq), lx1 = X(-WALL, q), rx1 = X(WALL, q), rx0 = X(WALL, q + dq), vl = lx1 > 0 && lx1 > lx0, vr = rx1 < W && rx0 > rx1;
      if (vl || vr) {
        const wz = cam.z + (z0 + z1) / 2, i = Math.floor(wz / HOUSE), u = wz / HOUSE - i, z = zoneOf(m, i * HOUSE + 2.5), h = WALLH * f * q, y = Y(0, q) + 1, l = Math.max(0, Math.min(3, Math.round(Math.log2(Math.max(800 / h, (z1 - z0) / HOUSE * 640 / pxStep)))));
        for (const side of [0, 1]) {
          if (!(side ? vr : vl)) continue;
          const t = mips[z.walls[row[side][mod(i, 997)]]][l], sw = Math.min(t.width, Math.max(1, (z1 - z0) / HOUSE * t.width)), sx = Math.max(0, Math.min(t.width - sw, (.014 + .972 * (side ? 1 - u : u)) * t.width - sw / 2)), a = side ? rx1 : lx0, b = side ? rx0 : lx1;
          g.drawImage(t, sx, 0, sw, t.height, a, y - h, b - a + .8, h);
        }
      } else if (n >= list.length && z1 < 5) break;
    }
    while (n < list.length) put(list[n++]);
    if (zone.night) { g.fillStyle = `rgba(31,39,71,${.16 * fade})`; g.fillRect(0, 0, W, H); }

    for (const j of junk) { j.t += dt; j.x += j.vx * dt; j.y += j.vy * dt; j.vy -= 14 * dt; j.z += j.vz * dt; j.r += j.vr * dt; } junk = junk.filter(j => j.t < 1.1);
    for (const b of bits) { b.t += dt; b.x += b.vx * dt * W; b.y += b.vy * dt * W; b.vy += 1.5 * dt; g.save(); g.translate(b.x, b.y); g.rotate(b.r + b.t * b.vr); g.globalAlpha = Math.max(0, 1 - b.t / b.life); g.fillStyle = b.c; g.fillRect(-b.s * W / 2, -b.s * W / 3, b.s * W, b.s * W * .66); g.restore(); } bits = bits.filter(b => b.t < b.life);
  }
  const light = (x, y, d, r) => { const q = 1 / d, k = r * f * q; if (d > 45) return; g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, (d - 1.5) / 1.5); g.drawImage(glow, X(x, q) - k, Y(y, q) - k, k * 2, k * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  const player = (s, who, still) => {
    if (s.magnet > 0) light(s.x, .8, BACK, 1.9 + Math.sin(clock * 9) * .2);
    const pose = s.air ? 'jump' : s.slide > 0 ? 'slide' : still ? 0 : Math.floor(s.z * 1.35 + 0) % 8;
    if (s.invul > 0 && Math.floor(clock * 12) % 2) return;
    board(img[`${who}-${pose}`], s.x, s.y - .06, BACK, 1.5, 1.9, { shadow: .5 });
    if (s.shield) { const q = 1 / BACK; g.globalAlpha = .28; g.fillStyle = '#f6d27a'; g.beginPath(); g.ellipse(X(s.x, q), Y(s.y + .85, q), 1.05 * f * q, 1.2 * f * q, 0, 0, 7); g.fill(); g.globalAlpha = 1; board(img.shield, s.x + .82, s.y + 1.3, BACK, .55, .55); }
  };
  const COL = ['#d9503f', '#f3bf4f', '#2f8f95', '#fffaf0', '#e98a8f', '#ee8a45'];
  const burst = (s, n, up = 1) => { const q = 1 / BACK, x = X(s.x, q), y = Y(s.y + .8, q); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = .15 + Math.random() * .4; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .25 * up, r: a, vr: 6 - Math.random() * 12, s: .01 + Math.random() * .014, c: COL[i % 6], t: 0, life: .5 + Math.random() * .5 }); } };
  const knock = (s, o) => { const wide = OBST[o.obst].wide; if (!wide) junk.push({ k: o.obst, x: o.lane * LANE, y: .1, z: s.z + .4, vx: (Math.random() < .5 ? -1 : 1) * 5, vy: 7, vz: 14, r: 0, vr: 9 - Math.random() * 18, t: 0 }); };
  const reset = () => { bits = []; junk = []; cam.x = 0; shown = before = 0; fade = 1; };
  return { load, plates, resize, draw, burst, knock, reset, ZONES, img, slower() { if (detail > .6) { detail -= .2; resize(); } } };
})();
