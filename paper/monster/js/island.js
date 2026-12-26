// 怪獸島：走路、吃東西、跳舞、游泳、睡覺
const FOODS = {
  apple: { zh: '蘋果', en: 'Apple' }, chili: { zh: '辣椒', en: 'Chili' }, soda: { zh: '汽水', en: 'Soda' },
  cake: { zh: '蛋糕', en: 'Cake' }, icecream: { zh: '冰淇淋', en: 'Ice cream' }, mushroom: { zh: '蘑菇', en: 'Mushroom' },
};
const UNLOCKS = [
  { at: 5, id: 'rainbow', zh: '彩虹出現了', en: 'Rainbow!' },
  { at: 12, id: 'balloon', zh: '熱氣球來了', en: 'Hot air balloon!' },
  { at: 22, id: 'castle', zh: '城堡蓋好了', en: 'Castle!' },
  { at: 35, id: 'firework', zh: '可以放煙火了，點點天空', en: 'Fireworks!' },
];
const MAX_OUT = 8;
const STEP = 60 / 116 / 2; // 舞曲每一格的秒數
const TWINKLE = [0, 0, 7, 7, 9, 9, 7, null, 5, 5, 4, 4, 2, 2, 0, null, 7, 7, 5, 5, 4, 4, 2, null, 7, 7, 5, 5, 4, 4, 2, null];

const Island = {
  W: 0, H: 0, actors: [], foods: [], poops: [], parts: [], clouds: [], bubbles: [], drags: new Map(),
  time: 0, night: 0, isNight: false, dance: false, step: -1, stepAt: 0, wishAt: 5, press: 0, back: [],

  resize(W, H) {
    const sx = this.W ? W / this.W : 1, sy = this.H ? H / this.H : 1;
    this.W = W; this.H = H;
    this.top = H * 0.6; this.bottom = H * (H > W ? 0.8 : 0.79);
    this.unit = Math.min(W * 0.29, H * 0.26) / 300;
    this.spots = {
      pond: { x: W * 0.78, y: H * 0.735, rx: Math.min(W * 0.16, H * 0.22), ry: H * 0.055 },
      hop: { x: W * 0.2, y: H * 0.73, r: Math.min(W * 0.1, H * 0.1) },
    };
    for (const a of [...this.actors, ...this.foods, ...this.poops]) { a.x *= sx; a.y = clamp(a.y * sy, this.top, this.bottom); a.tx = a.x; a.ty = a.y; }
    if (!this.clouds.length) this.clouds = [0.1, 0.42, 0.7].map((x, i) => ({ x, y: 0.1 + i * 0.05, r: 0.035 + i * 0.006, v: 0.004 + i * 0.002 }));
    this.repaint();
  },
  repaint() { if (this.W) this.back = Art.backgrounds(this.W, this.H, this.unlocked(), this.spots); },
  unlocked() { return UNLOCKS.filter(u => Store.data.hearts >= u.at).map(u => u.id); },

  // 讓島上的怪獸和存檔一致
  sync() {
    const out = Store.data.mons.filter(m => m.out);
    this.actors = this.actors.filter(a => out.includes(a.m));
    for (const m of out) if (!this.actors.some(a => a.m === m)) this.enter(m);
  },
  enter(m) {
    const n = this.actors.length;
    const x = this.W * (0.14 + ((n * 0.29 + 0.06) % 0.74)), y = lerp(this.top, this.bottom, x > this.W * 0.55 ? 0 : (n * 0.43 + 0.15) % 1);
    this.actors.push({ m, x, y, tx: x, ty: y, z: this.H * 0.5 + n * 40, vz: 0, vx: 0, vy: 0, st: 'fall', wait: rand(0.5, 2), phase: rand(0, 6), walk: 0, sq: 1, vsq: 0,
      hop: 0, k: 1, big: 0, small: 0, ice: 0, fire: 0, float: 0, awake: 0, joy: 0, meal: 0, ate: 0, lean: 0, look: { x: 0, y: 0 } });
  },
  scale(a) { return this.unit * (this.actors.length > 5 ? 0.85 : 1) * a.m.size * lerp(0.82, 1.1, clamp((a.y - this.top) / (this.bottom - this.top), 0, 1)) * a.k; },
  headY(a) { return a.y - a.z - (Monster.height(a.m) + (a.m.hat === 'none' ? 10 : 45)) * this.scale(a); },
  asleep(a) { return this.isNight && !this.dance && a.awake <= 0 && !a.goal && a.st === 'idle' && !a.ice; },

  setNight(on) {
    this.isNight = on;
    this.dance = false;
    this.lullAt = this.time + 0.8; this.lull = 0;
    if (on) { Sound.yawn(); Sound.say('晚安', 'Good night'); for (const a of this.actors) { a.awake = 0; a.tx = a.x; a.ty = a.y; } }
    else { Sound.magic(); Sound.say('早安', 'Good morning'); for (const a of this.actors) this.jump(a, 0.6); }
  },
  setDance(on) {
    this.dance = on; this.step = -1; this.stepAt = this.time + 0.1;
    if (on) Sound.say('跳舞囉', "Let's dance!");
  },

  jump(a, power = 1) { if (a.st === 'held' || a.ice) return; a.vz = this.H * 0.85 * power; a.z = Math.max(a.z, 1); a.st = 'fall'; a.vsq = 4; },
  gain(n, x, y) {
    const before = this.unlocked().length;
    Store.data.hearts += n;
    Store.save();
    Sound.heart();
    for (let i = 0; i < n + 2; i++) this.part('heart', x + rand(-20, 20), y, { vx: rand(-40, 40), vy: rand(-130, -70), life: 1.3, size: rand(9, 16) });
    UI.hearts();
    const now = this.unlocked();
    if (now.length > before) {
      const u = UNLOCKS[now.length - 1];
      this.repaint();
      setTimeout(() => { Sound.tada(); UI.toast(u.zh, u.en); Sound.say(u.zh, u.en); this.confetti(this.W / 2, this.H * 0.3, 70); }, 700);
    }
  },

  part(type, x, y, o = {}) {
    if (this.parts.length > 260) this.parts.shift();
    this.parts.push({ type, x, y, vx: 0, vy: 0, g: 0, life: 1, t: 0, size: 10, rot: rand(0, 6), color: pick(COLORS.slice(0, 7)).hex, ...o });
  },
  confetti(x, y, n = 40) {
    for (let i = 0; i < (calm ? n / 4 : n); i++) {
      const a = rand(0, TAU), v = rand(80, 420);
      this.part('confetti', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, g: 620, life: rand(1, 1.9), size: rand(6, 12) });
    }
  },
  firework(x, y) {
    if (this.unlocked().includes('firework')) {
      Sound.firework();
      const color = pick(COLORS.slice(0, 7)).hex;
      setTimeout(() => { for (let i = 0; i < 46; i++) { const a = i / 46 * TAU, v = rand(120, 260); this.part('spark', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 110, life: rand(0.9, 1.5), size: rand(3, 6), color }); } }, 550);
    } else {
      Sound.tone(rand(700, 1200), 0.2, { vol: 0.12 });
      for (let i = 0; i < 6; i++) this.part('star', x, y, { vx: rand(-90, 90), vy: rand(-110, 30), g: 150, life: 0.9, size: rand(6, 11), color: 'star' });
    }
  },

  // ---- 食物 ----
  spawnFood(kind, x, y) {
    const f = { kind, x, y, z: 0, vz: 0, st: 'held', by: null };
    this.foods.push(f);
    return f;
  },
  dropFood(f) {
    const near = this.actorAt(f.x, f.y);
    const ground = clamp(f.y, this.top, this.bottom);
    f.z = Math.max(0, ground - f.y); f.y = ground; f.st = 'free';
    if (near && !near.ice && near.st !== 'held') { near.awake = 9; this.eat(near, f); return; }
    if (this.foods.length > 8) this.foods.splice(this.foods.findIndex(q => q.st === 'free'), 1);
  },
  // 點一下食物按鈕：直接丟給正在想吃它的怪獸，否則丟在草地上
  tossFood(f) {
    const w = this.actors.find(a => a.wish === f.kind) || pick(this.actors);
    f.x = w ? clamp(w.x + rand(-60, 60), 30, this.W - 30) : this.W / 2;
    f.y = w ? w.y : (this.top + this.bottom) / 2; f.z = this.H * 0.3; f.st = 'free';
  },
  eat(a, f) {
    this.foods.splice(this.foods.indexOf(f), 1);
    if (a.st !== 'swim') { a.st = 'eat'; a.z = 0; }
    a.meal = 1.1; a.food = f.kind; a.goal = null;
    Sound.chomp();
    UI.word(FOODS[f.kind].zh, FOODS[f.kind].en);
    Sound.say(FOODS[f.kind].zh, FOODS[f.kind].en);
  },
  finishMeal(a) {
    const kind = a.food, y = this.headY(a), v = Monster.voice(a.m);
    a.food = null; a.ate++;
    if (a.st === 'eat') { a.st = 'idle'; a.wait = 1.2; }
    if (a.wish === kind) {
      a.wish = null; this.wishAt = this.time + 7;
      this.confetti(a.x, y, 40); Sound.tada(); a.joy = 2.5; this.jump(a, 0.7); this.gain(2, a.x, y);
    } else this.gain(1, a.x, y);
    if (kind === 'chili') { a.fire = 1.8; Sound.fire(); }
    if (kind === 'soda') { a.float = 4; Sound.burp(); }
    if (kind === 'cake') { a.big = 10; a.small = 0; Sound.grow(); }
    if (kind === 'mushroom') { a.small = 10; a.big = 0; Sound.shrink(); }
    if (kind === 'icecream') { a.ice = 9; Sound.freeze(); }
    if (kind === 'apple') { a.joy = 2; Sound.giggle(v); }
    if (a.ate % 3 === 0) setTimeout(() => this.poop(a), 2200);
  },
  poop(a) {
    if (!this.actors.includes(a) || a.st === 'held' || a.st === 'swim') return;
    if (this.poops.length > 4) this.poops.shift();
    const side = a.x > this.W / 2 ? -1 : 1;
    this.poops.push({ x: clamp(a.x + side * 95 * this.scale(a) * 1.5, 24, this.W - 24), y: clamp(a.y + 4, this.top, this.bottom), t: 0 });
    Sound.plop();
  },

  // ---- 觸控 ----
  actorAt(x, y) {
    return [...this.actors].sort((a, b) => b.y - a.y).find(a => {
      const s = this.scale(a), h = Monster.height(a.m) * s, w = Math.max(a.m.w * s / 2, 30);
      return Math.abs(x - a.x) < w + 14 && y < a.y - a.z + 14 && y > a.y - a.z - h - 18;
    });
  },
  down(id, x, y) {
    const p = this.poops.find(q => Math.hypot(q.x - x, q.y - 14 - y) < 36);
    if (p) {
      this.poops.splice(this.poops.indexOf(p), 1);
      Store.data.flowers.push({ x: +(p.x / this.W).toFixed(3), y: +(p.y / this.H).toFixed(3), c: Math.floor(Math.random() * 7) });
      if (Store.data.flowers.length > 30) Store.data.flowers.shift();
      Sound.pop(); this.confetti(p.x, p.y, 14); this.gain(1, p.x, p.y - 20);
      return;
    }
    const f = this.foods.find(q => q.st === 'free' && Math.hypot(q.x - x, q.y - q.z - 18 - y) < 38);
    if (f) { f.y -= f.z; f.z = 0; f.st = 'held'; this.drags.set(id, { food: f, x, y, far: true }); return; }
    const a = this.actorAt(x, y);
    if (a) {
      if (a.ice > 0) {
        a.ice = Math.max(0, a.ice - 3.1); Sound.crack(); a.vsq = 2;
        for (let i = 0; i < 9; i++) this.part('ice', a.x, a.y - 50, { vx: rand(-170, 170), vy: rand(-240, -40), g: 700, life: 0.9, size: rand(6, 13) });
        if (a.ice <= 0) { a.joy = 1.5; this.jump(a, 0.6); }
        return;
      }
      if ([...this.drags.values()].some(d => d.actor === a)) return;
      this.drags.set(id, { actor: a, x, y, dx: a.x - x, dy: a.y - a.z - y, far: false });
      return;
    }
    if (y < this.H * 0.45) { this.firework(x, y); return; }
    const h = this.spots.hop;
    if (Math.abs(x - h.x) < h.r && Math.abs(y - h.y + h.r * 0.4) < h.r * 0.8) { this.press = 1; Sound.boing(); return; }
    // 點草地：最近的怪獸跑過來
    Sound.tap();
    for (let i = 0; i < 4; i++) this.part('star', x, y, { vx: rand(-60, 60), vy: rand(-120, -40), g: 300, life: 0.6, size: 7, color: 'white' });
    const near = this.actors.filter(q => q.st === 'idle').sort((p1, p2) => Math.hypot(p1.x - x, p1.y - y) - Math.hypot(p2.x - x, p2.y - y))[0];
    if (near) { near.awake = 6; near.tx = clamp(x, 40, this.W - 40); near.ty = clamp(y, this.top, this.bottom); near.wait = 2; }
  },
  move(id, x, y) {
    const d = this.drags.get(id);
    if (!d) return;
    if (d.food) { d.food.x = x; d.food.y = y; if (Math.hypot(x - d.x, y - d.y) > 14) d.far = true; return; }
    const a = d.actor;
    if (!d.far && Math.hypot(x - d.x, y - d.y) > 12) {
      d.far = true; a.st = 'held'; a.goal = null; a.meal = 0; a.food = null; a.float = 0; a.awake = 8;
      Sound.wheee(Monster.voice(a.m));
    }
    if (d.far) { a.lean = clamp((x + d.dx - a.x) * 0.05, -0.8, 0.8); a.x = x + d.dx; a.y = y + d.dy; a.z = 0; }
  },
  up(id) {
    const d = this.drags.get(id);
    if (!d) return;
    this.drags.delete(id);
    if (d.food) { if (d.far) this.dropFood(d.food); else this.tossFood(d.food); return; }
    const a = d.actor;
    if (!d.far) {
      a.awake = 8; a.joy = 1.3;
      this.jump(a, 0.75);
      Sound.giggle(Monster.voice(a.m));
      UI.word(a.m.name, '');
      Sound.say(`我是${a.m.name}`, '');
      return;
    }
    // 從蘑菇或池塘上方放手，就一定會掉進去
    const spot = [[this.spots.hop, this.spots.hop.r], [this.spots.pond, this.spots.pond.rx * 0.9]].find(([p, w]) => Math.abs(a.x - p.x) < w && a.y < p.y);
    const ground = spot ? spot[0].y : clamp(a.y, this.top, this.bottom);
    a.z = Math.max(0, ground - a.y); a.y = ground; a.x = clamp(a.x, 40, this.W - 40);
    a.vz = a.vx = a.vy = 0; a.st = 'fall'; a.tx = a.x; a.ty = a.y;
  },
  release() { for (const id of [...this.drags.keys()]) this.up(id); },

  // ---- 每一格畫面 ----
  update(dt) {
    this.time += dt;
    this.night = lerp(this.night, this.isNight ? 1 : 0, 1 - Math.exp(-dt * 3));
    this.press = Math.max(0, this.press - dt * 3);
    for (const c of this.clouds) { c.x += c.v * dt; if (c.x > 1.15) c.x = -0.15; }
    this.music();

    for (const f of this.foods) if (f.st !== 'held' && f.z > 0) { f.vz -= 1700 * dt; f.z += f.vz * dt; if (f.z <= 0) { f.z = 0; f.vz = Math.abs(f.vz) > 160 ? -f.vz * 0.4 : 0; if (f.vz) f.z = 0.1; } }
    for (const p of this.poops) p.t += dt;

    if (this.time > this.wishAt && !this.isNight && !this.dance && this.actors.length && !this.actors.some(a => a.wish)) {
      const a = pick(this.actors);
      a.wish = pick(Object.keys(FOODS)); this.wishAt = this.time + 8;
      Sound.tone(600, 0.12, { to: 900, vol: 0.12 });
    }
    for (const a of this.actors) this.think(a, dt);

    for (const p of this.parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 4; }
    this.parts = this.parts.filter(p => p.t < p.life);
  },

  think(a, dt) {
    for (const key of ['big', 'small', 'fire', 'float', 'awake', 'joy', 'hop']) a[key] = Math.max(0, a[key] - dt * (key === 'hop' ? 4 : 1));
    if (a.ice > 0) { a.ice = Math.max(0, a.ice - dt); if (!a.ice) { Sound.crack(); a.joy = 1; } }
    a.k = lerp(a.k, a.big ? 1.6 : a.small ? 0.5 : 1, 1 - Math.exp(-dt * 5));
    a.vsq += ((1 - a.sq) * 260 - a.vsq * 11) * dt; a.sq = clamp(a.sq + a.vsq * dt, 0.55, 1.45);
    if (a.st !== 'held') a.lean = lerp(a.lean, 0, 1 - Math.exp(-dt * 6));
    if (a.ice > 0 && a.z <= 0) { a.walk = 0; return; }

    if (a.fire > 0 && Math.random() < dt * 60) {
      const s = this.scale(a), b = Monster.body(a.m), dir = a.x > this.W / 2 ? -1 : 1;
      this.part('fire', a.x + b.eye.x * s, a.y - a.z + (b.eye.y - LEG_HEIGHT[a.m.legs] + b.eyeR * 1.8) * s, { vx: dir * rand(190, 330), vy: rand(-70, 40), life: rand(0.4, 0.75), size: rand(10, 20) * (a.k + 0.3) });
    }
    if (a.meal > 0) { a.meal -= dt; if (a.meal <= 0) this.finishMeal(a); }

    if (a.float > 0 && a.st !== 'held') {
      a.z = lerp(a.z, this.H * 0.2, 1 - Math.exp(-dt * 1.6)); a.vz = 0; a.st = 'fall';
      if (Math.random() < dt * 9) this.part('bubble', a.x + rand(-30, 30), a.y - a.z, { vy: rand(-70, -30), vx: rand(-20, 20), life: 1.6, size: rand(5, 12) });
      return;
    }
    if (a.st === 'fall') {
      a.vz -= this.H * 2.6 * dt; a.z += a.vz * dt; a.x += a.vx * dt; a.y += a.vy * dt;
      if (a.z <= 0) this.land(a);
      return;
    }
    if (a.st === 'swim') {
      a.swim -= dt; a.x = this.spots.pond.x + Math.sin(this.time * 0.9) * this.spots.pond.rx * 0.4;
      if (Math.random() < dt * 3) this.part('bubble', a.x + rand(-40, 40), a.y, { vy: -40, life: 1, size: rand(4, 9) });
      // 游完跳回岸上
      if (a.swim <= 0) { this.jump(a, 0.8); a.vx = -(a.x - this.spots.pond.x + this.spots.pond.rx * 1.35) / 0.52; a.vy = (this.bottom - a.y) / 0.52; }
      return;
    }
    if (a.st === 'held' || a.st === 'eat') { a.walk = 0; return; }

    // 閒晃、找食物
    const food = this.foods.filter(f => f.st === 'free' && f.z < 5 && (!f.by || f.by === a || !this.actors.includes(f.by)))
      .sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
    if (a.goal && !this.foods.includes(a.goal)) a.goal = null;
    if (food && !a.goal && this.closest(food) === a) { a.goal = food; food.by = a; a.awake = Math.max(a.awake, 8); }
    if (this.asleep(a)) {
      a.walk = lerp(a.walk, 0, 0.2);
      if (Math.random() < dt * 0.7) this.part('z', a.x + 25, this.headY(a), { vx: 14, vy: -34, life: 2, size: rand(14, 24), color: '#fff' });
      return;
    }
    if (a.goal) { a.tx = a.goal.x; a.ty = a.goal.y; }
    else if (this.dance) { a.walk = lerp(a.walk, 0, 0.2); return; }

    // 太擠的時候互相讓開一點
    for (const o of this.actors) {
      const need = (a.m.w * this.scale(a) + o.m.w * this.scale(o)) * 0.42, gx = a.x - o.x;
      if (o === a || a.goal || o.st !== 'idle' || Math.abs(a.y - o.y) > this.H * 0.07 || Math.abs(gx) > need) continue;
      const push = (gx || (a.m.id > o.m.id ? 1 : -1)) > 0 ? 1 : -1, nx = clamp(a.x + push * this.unit * 70 * dt, 40, this.W - 40);
      a.tx += nx - a.x; a.x = nx;
    }

    const dx = a.tx - a.x, dy = a.ty - a.y, dist = Math.hypot(dx, dy), reach = a.goal ? 34 + a.m.w * this.scale(a) * 0.3 : 6;
    if (dist > reach) {
      const speed = this.unit * (a.goal ? 330 : 135) * dt;
      a.x += dx / dist * Math.min(speed, dist); a.y += dy / dist * Math.min(speed, dist);
      a.phase += dt * (a.goal ? 15 : 8); a.walk = lerp(a.walk, 1, 0.15);
      a.lean = lerp(a.lean, dx / dist * 0.22, 0.12); a.look = { x: dx / dist, y: dy / dist };
    } else {
      a.walk = lerp(a.walk, 0, 0.2);
      if (a.goal) { this.eat(a, a.goal); return; }
      a.wait -= dt;
      a.look.x = lerp(a.look.x, Math.sin(this.time * 0.7 + a.m.seed), 0.05); a.look.y = lerp(a.look.y, 0, 0.05);
      if (a.wait <= 0) { a.tx = this.W * rand(0.1, 0.9); a.ty = rand(this.top, this.bottom); a.wait = rand(1, 4); this.avoidPond(a); }
    }
  },
  avoidPond(a) { const p = this.spots.pond; if (Math.abs(a.tx - p.x) < p.rx * 1.3 && Math.abs(a.ty - p.y) < p.ry * 1.5) a.tx = this.W * rand(0.12, 0.5); },
  closest(f) {
    return this.actors.filter(a => ['idle'].includes(a.st) && !a.goal && !a.ice)
      .sort((p, q) => (q.wish === f.kind) - (p.wish === f.kind) || Math.hypot(p.x - f.x, p.y - f.y) - Math.hypot(q.x - f.x, q.y - f.y))[0];
  },
  land(a) {
    a.z = 0; a.vx = a.vy = 0; a.x = clamp(a.x, 40, this.W - 40);
    const speed = Math.abs(a.vz), p = this.spots.pond, h = this.spots.hop;
    a.vz = 0; a.sq = clamp(1 - speed / this.H * 0.32, 0.6, 1); a.vsq = 0;
    if (((a.x - p.x) / p.rx) ** 2 + ((a.y - p.y) / (p.ry * 1.3)) ** 2 < 1) {
      a.st = 'swim'; a.swim = 5; a.y = p.y + p.ry * 0.3; a.joy = 5;
      Sound.splash(); UI.word('游泳', 'Swim'); Sound.say('游泳', 'Swim');
      for (let i = 0; i < 22; i++) this.part('drop', a.x + rand(-40, 40), a.y, { vx: rand(-190, 190), vy: rand(-430, -140), g: 900, life: 0.9, size: rand(5, 11), color: PAL.sky });
      return;
    }
    if (Math.abs(a.x - h.x) < h.r * 1.05 && Math.abs(a.y - h.y) < this.H * 0.045 && speed > this.H * 0.05) {
      a.bounces = (a.bounces || 0) + 1; this.press = 1; Sound.boing(); a.joy = 1.5;
      if (a.bounces < 4) { a.st = 'fall'; a.z = 1; a.vz = this.H * 1.25; return; }
      a.st = 'fall'; a.z = 1; a.vz = this.H * 0.8; a.vx = h.r * 3.2; a.bounces = 0; return;
    }
    a.bounces = 0;
    a.st = 'idle'; a.tx = a.x; a.ty = a.y; a.wait = rand(0.8, 2.5);
    if (speed > this.H * 0.4) Sound.land();
  },

  // ---- 音樂：每隻怪獸負責一段旋律，越多隻越熱鬧 ----
  music() {
    if (this.dance && this.time >= this.stepAt) {
      if (this.time - this.stepAt > 1) this.stepAt = this.time;
      this.step++; this.stepAt += STEP;
      const i = this.step % 16, chord = [0, 0, 5, 7][Math.floor(this.step / 16) % 4], hz = n => 130.8 * 2 ** (n / 12);
      if (i % 4 === 0) Sound.tone(140, 0.16, { to: 45, vol: 0.5 });
      if (i % 8 === 4) Sound.noise(0.14, { freq: 1900, vol: 0.28 });
      if (i % 2) Sound.noise(0.04, { freq: 7000, vol: 0.12, type: 'highpass' });
      if ([0, 3, 6, 8, 11, 14].includes(i)) Sound.tone(hz(chord - 12), 0.2, { type: 'triangle', vol: 0.3 });
      this.actors.forEach((a, n) => {
        const r = seeded(a.m.seed + i * 31 + n), plays = r() < (n < 3 ? 0.42 : 0.26);
        if (!plays) return;
        const note = [0, 4, 7, 12, 16][Math.floor(r() * 5)] + chord + (n % 3 === 1 ? 12 : 0) + 12;
        Sound.tone(hz(note), 0.17, { type: ['triangle', 'square', 'sine'][n % 3], vol: n % 3 === 1 ? 0.05 : 0.13 });
        a.hop = 1;
        if (Math.random() < 0.35) this.part('note', a.x + rand(-20, 20), this.headY(a), { vx: rand(-20, 20), vy: -70, life: 1.1, size: 13 });
      });
    }
    if (this.isNight && !this.dance && this.lull < TWINKLE.length && this.time >= this.lullAt) {
      const n = TWINKLE[this.lull++];
      this.lullAt = this.time + 0.62;
      if (n !== null) Sound.tone(392 * 2 ** (n / 12), 0.8, { vol: 0.13, attack: 0.03 });
    }
  },

  draw(g) {
    const { W, H, time: t } = this, n = this.night;
    g.drawImage(this.back[0], 0, 0, W, H);
    if (n > 0.01) { g.globalAlpha = n; g.drawImage(this.back[1], 0, 0, W, H); g.globalAlpha = 1; }
    const size = Math.min(W, H);
    for (const c of this.clouds) { g.globalAlpha = 1 - n * 0.55; Paper.put(g, Art.cloudSprite(), c.x * W, c.y * H, c.r * size * 0.021); }
    g.globalAlpha = 1;
    if (this.unlocked().includes('balloon')) Paper.put(g, Art.balloonSprite(), W * (0.3 + Math.sin(t * 0.07) * 0.2), H * (0.18 + Math.sin(t * 0.5) * 0.015), size * 0.00056);
    if (this.dance) this.lights(g);

    const things = [
      ...Store.data.flowers.map(f => ({ y: f.y * H, draw: () => Paper.put(g, Art.flower(f.c), f.x * W, f.y * H, size * 0.0011) })),
      { y: this.spots.hop.y, draw: () => Art.trampoline(g, this.spots.hop.x, this.spots.hop.y, this.spots.hop.r, this.press) },
      ...this.poops.map(p => ({ y: p.y, draw: () => Paper.put(g, Art.poop(), p.x, p.y, Math.min(1, p.t * 4) * size * 0.00085 * (1 + Math.sin(t * 4) * 0.03)) })),
      ...this.foods.filter(f => f.st !== 'held').map(f => ({ y: f.y, draw: () => this.drawFood(g, f) })),
      ...this.actors.filter(a => a.st !== 'held').map(a => ({ y: a.y, draw: () => this.drawActor(g, a) })),
    ];
    things.sort((a, b) => a.y - b.y).forEach(q => q.draw());
    this.actors.filter(a => a.st === 'held').forEach(a => this.drawActor(g, a));
    this.foods.filter(f => f.st === 'held').forEach(f => this.drawFood(g, f));
    this.actors.forEach(a => a.wish && a.st !== 'held' && !this.asleep(a) && this.drawWish(g, a));
    this.drawParts(g);
  },
  lights(g) {
    const { W, H } = this;
    g.save();
    g.globalCompositeOperation = 'lighter';
    [PAL.pink, PAL.sky, PAL.yellow, PAL.leafL].forEach((c, i) => {
      const x = W * (0.2 + i * 0.2), a = Math.sin(this.time * 1.6 + i * 1.7) * 0.35;
      g.globalAlpha = 0.2; g.fillStyle = c;
      g.beginPath(); g.moveTo(x, -10); g.lineTo(x + Math.sin(a - 0.13) * H * 1.2, H); g.lineTo(x + Math.sin(a + 0.13) * H * 1.2, H); g.fill();
    });
    g.restore();
  },
  drawFood(g, f) {
    const s = Math.min(this.W, this.H) * 0.085 / 100 * (f.st === 'held' ? 1.35 : 1);
    if (f.st !== 'held') { g.fillStyle = 'rgba(20,50,30,.2)'; g.beginPath(); g.ellipse(f.x, f.y, 34 * s, 9 * s, 0, 0, TAU); g.fill(); }
    Paper.put(g, Art.food(f.kind), f.x, f.y - f.z - (f.st === 'held' ? 0 : 42 * s), s);
  },
  drawActor(g, a) {
    const s = this.scale(a), y = a.y - a.z, asleep = this.asleep(a), b = Monster.body(a.m);
    if (a.st !== 'swim') {
      const k = clamp(1 - a.z / (this.H * 0.6), 0.3, 1);
      g.fillStyle = 'rgba(20,40,40,.22)';
      g.beginPath(); g.ellipse(a.x, a.st === 'held' ? clamp(a.y + 20, this.top, this.bottom) : a.y, a.m.w * s * 0.42 * k, a.m.w * s * 0.1 * k, 0, 0, TAU); g.fill();
    }
    g.save();
    let dy = 0, sq = a.sq, arms = 'idle', mouth = 0, lids = 'open';
    if (a.st === 'swim') {
      dy = (LEG_HEIGHT[a.m.legs] + a.m.h * 0.32) * s + Math.sin(this.time * 3) * 5;
      g.beginPath(); g.rect(0, 0, this.W, a.y); g.clip();
      arms = 'flail'; lids = 'happy';
    }
    if (asleep) { sq *= 0.9 + Math.sin(this.time * 1.7 + a.m.seed) * 0.03; lids = 'closed'; }
    if (a.joy > 0) { lids = 'happy'; arms = 'up'; mouth = 0.6; }
    if (a.st === 'held' || a.st === 'fall') { arms = 'flail'; mouth = 0.7; }
    if (a.meal > 0) { arms = 'eat'; mouth = 0.5 + Math.sin(this.time * 24) * 0.5; }
    if (a.fire > 0) mouth = 1;
    const dancing = this.dance && a.st === 'idle' && !a.ice;
    let lean = a.lean;
    if (dancing) { const beat = (this.time - this.stepAt) / STEP * Math.PI / 2; lean = Math.sin(this.time * Math.PI / (STEP * 4)) * 0.45; sq *= 1 + Math.cos(beat) * 0.06; arms = 'dance'; mouth = a.hop; lids = a.m.seed % 2 ? 'happy' : 'open'; }
    Monster.draw(g, a.m, a.x, y + dy - (dancing ? a.hop * 26 * s : 0), {
      s, t: a.ice > 0 ? 1 : this.time, walk: a.walk, phase: a.st === 'held' ? this.time * 14 : a.phase, sq, lean, arms: a.ice > 0 ? 'idle' : arms, mouth, lids, look: a.look, jelly: a.ice > 0 ? 0 : 1,
    });
    g.restore();
    if (a.st === 'swim') { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.ellipse(a.x, a.y, a.m.w * s * 0.5 + Math.sin(this.time * 4) * 4, 8, 0, 0, TAU); g.stroke(); }
    if (a.ice > 0) {
      const w = a.m.w * s * 0.5 + 24, h = Monster.height(a.m) * s + 34;
      g.fillStyle = 'rgba(190,226,232,.62)'; g.strokeStyle = 'rgba(255,250,240,.95)'; g.lineWidth = 6; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(a.x - w, y + 8); g.lineTo(a.x - w * 0.94, y - h * 0.94); g.lineTo(a.x - w * 0.4, y - h); g.lineTo(a.x + w * 0.9, y - h * 0.97); g.lineTo(a.x + w, y + 8); g.closePath(); g.fill(); g.stroke();
      limb(g, 'rgba(255,255,255,.8)', 7, a.x - w * 0.7, y - h * 0.8, a.x - w * 0.74, y - h * 0.6, a.x - w * 0.72, y - h * 0.45);
    }
    if (a.meal > 0 && a.food) {
      const q = s * 0.55;
      Paper.put(g, Art.food(a.food), a.x + b.eye.x * s, y + dy + (b.eye.y - LEG_HEIGHT[a.m.legs] + b.eyeR * 2.6) * s, q);
    }
  },
  drawWish(g, a) {
    const r = clamp(Math.min(this.W, this.H) * 0.055, 26, 46), y = Math.max(r + 80, this.headY(a) - r - 14 + Math.sin(this.time * 2.5) * 4), x = clamp(a.x + r * 0.9, r + 6, this.W - r - 6);
    Paper.put(g, Art.bubble(), x, y, r / 62); Paper.put(g, Art.food(a.wish), x, y, r / 72);
  },
  drawParts(g) {
    for (const p of this.parts) {
      const f = 1 - p.t / p.life;
      g.globalAlpha = clamp(f * 2, 0, 1);
      if (p.type === 'heart') Paper.put(g, Art.heart(), p.x, p.y, p.size / 18);
      else if (p.type === 'star') Paper.put(g, Art.star(p.color), p.x, p.y, p.size / 20);
      else if (p.type === 'confetti') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.color; g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66 * Math.abs(Math.cos(p.rot * 1.3))); g.restore(); }
      else if (p.type === 'bubble') { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(p.x, p.y, p.size, 0, TAU); g.stroke(); }
      else if (p.type === 'fire') disc(g, f > 0.7 ? PAL.yellow2 : f > 0.35 ? PAL.orange : PAL.red, p.x, p.y, p.size * (0.5 + p.t / p.life));
      else if (p.type === 'ice') { g.fillStyle = PAL.window; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size); g.restore(); }
      else if (p.type === 'z') { g.fillStyle = '#fff'; g.font = `900 ${p.size}px ui-rounded, sans-serif`; g.fillText('Z', p.x, p.y); }
      else if (p.type === 'note') { disc(g, p.color, p.x, p.y, p.size * 0.5); g.strokeStyle = p.color; g.lineWidth = 3.5; g.beginPath(); g.moveTo(p.x + p.size * 0.42, p.y); g.lineTo(p.x + p.size * 0.42, p.y - p.size * 1.6); g.lineTo(p.x + p.size, p.y - p.size * 1.2); g.stroke(); }
      else disc(g, p.color, p.x, p.y, p.size * (p.type === 'spark' ? f : 1));
    }
    g.globalAlpha = 1;
  },
};
