// 跑步的規則：產生路線、移動、碰撞、計分。不碰畫面，所以可以單獨測試。單位是公尺和秒。
const Run = (() => {
  const LANE = 1.7, JUMP_H = 1.35, JUMP_T = .66, G = 8 * JUMP_H / JUMP_T ** 2, V0 = G * JUMP_T / 2, SLIDE_T = .62, VIEW = 72, RIDER_V = 4.5;
  const SNACKS = ['beef', 'shrimp', 'toast', 'mango', 'tofu', 'ricecake', 'noodle', 'tea'], POWERS = ['shield', 'magnet', 'double'];
  const POWER_T = { magnet: 8, double: 10 };
  // tall 只能閃，low 可以跳，high 要蹲
  const OBST = {
    scooter: { type: 'tall' }, truck: { type: 'tall' }, cart: { type: 'tall' }, rider: { type: 'tall' },
    stools: { type: 'low' }, cones: { type: 'low' }, crates: { type: 'low' }, plants: { type: 'low' },
    lowsign: { type: 'high' }, laundry: { type: 'high', wide: true },
  };
  const TALL = ['scooter', 'truck', 'cart'], LOW = ['stools', 'cones', 'crates', 'plants'];
  const MODES = {
    stroll: { goal: 800, zone: 200, hearts: 0, v0: 8.5, v1: 11, ramp: 500, gap0: 2.1, gap1: 1.7 },
    sprint: { goal: 0, zone: 350, hearts: 3, v0: 12, v1: 25, ramp: 1900, gap0: 1.5, gap1: .92 },
  };
  const ZONES = 4;

  const create = (mode = 'sprint', rnd = Math.random) => {
    const m = MODES[mode];
    const s = { mode, m, rnd, z: 0, x: 0, lane: 0, y: 0, vy: 0, air: false, slide: 0, buffer: 0, pace: .4, speed: m.v0, hearts: m.hearts, safe: 0, invul: 0, stumble: 0, shield: false, magnet: 0, double: 0,
      items: [], nextRow: 26, nextPower: 90, rows: 0, snacks: 0, eaten: {}, score: 0, order: null, orders: 0, over: false, won: false, events: [], id: 0 };
    newOrder(s); fill(s);
    return s;
  };
  const pick = (s, a) => a[Math.floor(s.rnd() * a.length) % a.length];
  const speedAt = (m, z) => m.v0 + (m.v1 - m.v0) * (1 - Math.exp(-z / m.ramp));
  const hard = (m, z) => 1 - Math.exp(-z / m.ramp);
  const newOrder = s => { const kind = pick(s, SNACKS.filter(k => k !== s.order?.kind)); s.order = { kind, need: s.mode === 'stroll' ? 8 : Math.min(15, 8 + s.orders * 2), got: 0 }; };
  const add = (s, o) => { s.items.push({ id: s.id++, y: 0, ...o }); };
  const trail = (s, lane, from, to, over) => { // over：跳躍物的位置，小吃排成弧線
    const kind = s.rnd() < .42 ? s.order.kind : pick(s, SNACKS), v = speedAt(s.m, from);
    if (over) for (let i = -2; i <= 2; i++) { const t = i * JUMP_T / 5.2; add(s, { snack: kind, lane, z: over + t * v, y: JUMP_H - G * t * t / 2 }); }
    else { const n = Math.max(2, Math.min(6, Math.floor((to - from) / 2.1))), mid = (from + to) / 2; for (let i = 0; i < n; i++) add(s, { snack: kind, lane, z: mid + (i - (n - 1) / 2) * 2.1 }); }
  };
  const put = (s, kind, lane, z) => add(s, { obst: kind, lane, z });

  function row(s) {
    const { m } = s, d = hard(m, s.nextRow), z = s.nextRow, v = speedAt(m, z), gap = v * (m.gap0 + (m.gap1 - m.gap0) * d);
    s.nextRow += gap; s.rows++;
    if (m.goal && z > m.goal - 14) return;
    const near = z % m.zone; // 牌樓前後留空，讓人看得到新街區
    if (z > m.zone / 2 && (near < 7 || near > m.zone - 7)) { trail(s, s.safe, z - 6, z + 6); return; }
    const move = s.rnd();
    s.safe = Math.max(-1, Math.min(1, s.safe + (move < .38 ? -1 : move < .76 ? 1 : 0)));
    const safe = s.safe, others = [-1, 0, 1].filter(l => l !== safe), k = s.rnd();
    let arc = false;
    if (s.rows < 3 || k < .28 - d * .16) put(s, pick(s, TALL), pick(s, others), z);
    else if (k < .52) { const a = pick(s, TALL); put(s, a, others[0], z); put(s, pick(s, TALL.filter(t => t !== a)), others[1], z); }
    else if (k < .68) { put(s, pick(s, LOW), safe, z); others.forEach(l => s.rnd() < .6 && put(s, pick(s, TALL), l, z)); arc = true; }
    else if (k < .77) { const a = pick(s, LOW); [-1, 0, 1].forEach(l => put(s, a, l, z)); arc = true; }
    else if (k < .88) put(s, 'laundry', 0, z);
    else if (k < .95 || s.mode === 'stroll') { put(s, 'lowsign', safe, z); others.forEach(l => put(s, pick(s, TALL), l, z)); }
    else { const lane = pick(s, others); put(s, 'rider', lane, z + 12); s.nextRow += 14; } // 對向機車會騎過來，前面多留一段空地
    if (arc) trail(s, safe, 0, 0, z); else trail(s, safe, z - gap * .72, z - gap * .12);
    if (z > s.nextPower) { add(s, { power: pick(s, s.mode === 'stroll' ? ['magnet', 'double'] : POWERS), lane: safe, z: z + gap * .45, y: .1 }); s.nextPower = z + 130 + s.rnd() * 70; }
  }
  function fill(s) { while (s.nextRow < s.z + VIEW + 10) row(s); }

  const move = (s, d) => { const l = Math.max(-1, Math.min(1, s.lane + d)); if (l !== s.lane) { s.lane = l; s.events.push({ t: 'move' }); } };
  const jump = s => { if (s.air) { s.buffer = .16; return; } s.air = true; s.vy = V0; s.slide = 0; s.events.push({ t: 'jump' }); };
  const duck = s => { if (s.air) s.vy = Math.min(s.vy, -13); s.slide = SLIDE_T; s.events.push({ t: 'slide' }); };

  function step(s, dt) {
    if (s.over) return;
    s.pace = Math.min(1, s.pace + dt * .75);
    s.speed = speedAt(s.m, s.z) * s.pace;
    const from = s.z; s.z += s.speed * dt;
    const tx = s.lane * LANE, dx = (s.mode === 'stroll' ? 8.5 : 11) * dt; s.x += Math.max(-dx, Math.min(dx, tx - s.x));
    s.buffer = Math.max(0, s.buffer - dt);
    if (s.air) { s.y += s.vy * dt - G * dt * dt / 2; s.vy -= G * dt; if (s.y <= 0) { s.y = 0; s.vy = 0; s.air = false; s.events.push({ t: 'land' }); if (s.buffer > 0) { s.buffer = 0; jump(s); } } }
    else s.slide = Math.max(0, s.slide - dt);
    for (const k of ['invul', 'stumble', 'magnet', 'double']) s[k] = Math.max(0, s[k] - dt);
    s.score += (s.z - from);

    for (const o of s.items) {
      if (o.done) continue;
      const was = o.z;
      if (o.obst === 'rider' && o.z - s.z < 45) o.z -= RIDER_V * dt;
      if (o.snack && s.magnet > 0 && o.z - s.z < 11 && o.z > s.z - .5) o.pull = true;
      if (o.pull) { o.px ??= o.lane * LANE; const k = Math.min(1, dt * 9); o.px += (s.x - o.px) * k; o.y += (s.y + .4 - o.y) * k; o.z += (s.z + s.speed * dt - o.z) * k; }
      const pad = o.obst ? .3 : .6;
      if (o.z - pad > s.z || Math.max(o.z, was) + pad < from) { if (o.z < s.z - 6) o.done = true; continue; }
      const side = Math.abs((o.px ?? o.lane * LANE) - s.x);
      if (o.obst) {
        const { type, wide } = OBST[o.obst];
        if (!wide && side > LANE * .56) continue;
        if (type === 'low' && s.y > .5) continue;
        if (type === 'high' && s.slide > 0 && s.y < .35) continue;
        if (s.invul > 0) continue;
        o.done = true; hit(s, o);
        if (s.over) return;
      } else if (side < LANE * .62 && Math.abs(o.y - s.y) < 1.05) { o.done = true; take(s, o); }
    }
    s.items = s.items.filter(o => !o.done);
    if (s.m.goal && s.z >= s.m.goal) { s.over = s.won = true; s.events.push({ t: 'win' }); return; }
    fill(s);
  }
  function hit(s, o) {
    if (s.shield) { s.shield = false; s.invul = 1; s.events.push({ t: 'block', o }); return; }
    s.invul = 1.7; s.stumble = .7; s.pace = s.mode === 'stroll' ? .45 : .5;
    if (s.m.hearts) s.hearts--;
    s.events.push({ t: 'hit', o });
    if (s.m.hearts && s.hearts <= 0) { s.over = true; s.events.push({ t: 'over' }); }
  }
  function take(s, o) {
    const k = s.double > 0 ? 2 : 1;
    if (o.power) { if (o.power === 'shield') s.shield = true; else s[o.power] = POWER_T[o.power]; s.events.push({ t: 'power', o }); return; }
    s.snacks += k; s.eaten[o.snack] = (s.eaten[o.snack] || 0) + k; s.score += 10 * k; s.events.push({ t: 'snack', o });
    if (o.snack === s.order.kind && (s.order.got += k) >= s.order.need) {
      s.orders++; s.score += 200;
      const heal = s.m.hearts && s.hearts < s.m.hearts; if (heal) s.hearts++;
      s.events.push({ t: 'order', kind: o.snack, heal }); newOrder(s);
    }
  }
  // 接下來會撞到的東西該怎麼躲，給提示和測試用
  function advise(s, secs) {
    const reach = s.speed * secs; let best = null;
    for (const o of s.items) { if (!o.obst || o.z < s.z || o.z > s.z + reach || (!OBST[o.obst].wide && o.lane !== s.lane)) continue; if (!best || o.z < best.z) best = o; }
    if (!best) return null;
    const { type } = OBST[best.obst];
    if (type !== 'tall') return { how: type === 'low' ? 'jump' : 'slide', o: best };
    const cost = l => { const o = s.items.find(q => q.obst && Math.abs(q.z - best.z) < 1 && q.lane === l); return (o ? (OBST[o.obst].type === 'tall' ? 100 : 5) : 0) + Math.abs(l - s.lane); };
    const to = [-1, 0, 1].filter(l => l !== s.lane).sort((a, b) => cost(a) - cost(b))[0];
    return { how: to < s.lane ? 'left' : 'right', o: best };
  }
  const zoneAt = (m, z) => { const i = Math.floor(Math.max(0, z) / m.zone); return m.goal && !m.loop ? Math.min(i, ZONES - 1) : i % ZONES; };
  return { LANE, SNACKS, OBST, MODES, POWER_T, VIEW, create, step, move, jump, duck, advise, zoneAt, speedAt };
})();
if (typeof module !== 'undefined') module.exports = Run;
