// 水族箱：魚怎麼游、怎麼吃，還有擦玻璃、貝殼和訪客
const Tank = {
  W: 0, H: 0, actors: [], foods: [], parts: [], drags: new Map(), time: 0, night: 0, isNight: false, food: 'pellet',
  layers: null, guest: null, guestAt: 9, clamT: 0, clamOpen: 0, gather: 0, chimeAt: 2, bubbleAt: 1, wishAt: 4, idle: 0, snail: { x: 0.22, dir: -1, eat: 0 }, wob: {},

  resize(W, H) {
    const sx = this.W ? W / this.W : 1, sy = this.H ? H / this.H : 1;
    this.W = W; this.H = H; this.u = Math.min(W, H) / 800;
    this.box = { x0: W * 0.09, x1: W * 0.91, y0: H * (H > W ? 0.2 : 0.19), y1: H * 0.68 };
    for (const a of [...this.actors, ...this.foods]) { a.x *= sx; a.y *= sy; a.tx *= sx; a.ty *= sy; if (a.floor) a.floor *= sy; }
    this.layers = Art.scene(W, H);
  },
  floor(k = 0) { return this.H * (0.765 + k * 0.06); },
  clam() { return { x: this.W * 0.43, y: this.H * 0.815, k: this.u }; },
  scale(a) {
    const base = Math.min(this.W * 0.3, this.H * 0.27) / 300;
    return base * (this.actors.length > 6 ? 0.82 : 1) * Daily.size(a.f) * a.z * a.grow;
  },

  sync() {
    const out = Daily.out(Store.data);
    this.actors = this.actors.filter(a => out.includes(a.f));
    for (const f of out) if (!this.actors.some(a => a.f === f)) this.enter(f);
  },
  enter(f, drop = false) {
    const n = this.actors.length, b = this.box, x = drop ? this.W / 2 : lerp(b.x0, b.x1, (n * 0.37 + 0.24) % 1), y = drop ? -60 : lerp(b.y0, b.y1, (n * 0.41 + 0.3) % 1);
    const a = { f, x, y, vx: 0, vy: drop ? this.H * 0.9 : 0, tx: x, ty: y, wait: drop ? 2 : rand(0, 1), dir: 1, face: 1, ph: rand(0, 6), z: 0.88 + ((n * 0.29) % 0.26), grow: 1, mouth: 0, joy: drop ? 3 : 0, tilt: 0, act: null, actT: 0, awake: 0, wish: null, dive: drop ? 1.1 : 0 };
    this.actors.push(a);
    return a;
  },
  asleep(a) { return this.isNight && a.awake <= 0; },

  setNight(on) {
    this.isNight = on;
    if (on) { Sound.yawn(); Sound.say('晚安，小魚', 'Good night'); for (const a of this.actors) { a.awake = 0; a.wish = null; } }
    else { Sound.magic(); Sound.say('早安', 'Good morning'); for (const a of this.actors) a.joy = 2; }
  },

  part(type, x, y, o = {}) {
    if (this.parts.length > 240) this.parts.shift();
    this.parts.push({ type, x, y, vx: 0, vy: 0, g: 0, life: 1, t: 0, size: 10, rot: rand(0, 6), color: pick(COLORS.slice(0, 7)).hex, ...o });
  },
  bubbles(x, y, n = 6, spread = 20) { for (let i = 0; i < n; i++) this.part('bubble', x + rand(-spread, spread), y + rand(-10, 10), { vy: rand(-110, -55), life: rand(1.6, 3.4), size: rand(4, 13) * Math.max(0.7, this.u) }); },
  hearts(x, y, n = 3) { for (let i = 0; i < n; i++) this.part('heart', x + rand(-24, 24), y, { vx: rand(-34, 34), vy: rand(-120, -60), life: 1.4, size: rand(10, 18) }); },
  confetti(x, y, n = 40) {
    for (let i = 0; i < (calm ? n / 4 : n); i++) { const a = rand(0, TAU), v = rand(80, 420); this.part('confetti', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, g: 480, life: rand(1, 2), size: rand(6, 12) }); }
  },

  // ---- 餵魚 ----
  sprinkle(x, y) {
    if (this.foods.length > 26) return;
    const kind = this.food, n = FOODS[kind].n;
    y = clamp(y, this.H * 0.13, this.H * 0.7);
    for (let i = 0; i < n; i++) this.foods.push({ kind, i: i % 4, x: clamp(x + rand(-26, 26), 16, this.W - 16), y: y + rand(-14, 14), tx: 0, ty: 0, t: rand(0, 6), floor: this.floor(Math.random()), rest: 0, rot: rand(-0.5, 0.5) });
    Sound.bubble();
    this.idle = 0;
  },
  eat(a, q) {
    this.foods.splice(this.foods.indexOf(q), 1);
    a.meal = 0.45; a.joy = Math.max(a.joy, 0.8);
    const wished = a.wish === q.kind, got = Daily.feed(Store.data, a.f), top = a.y - 60 * this.u;
    a.wish = null;
    Sound.chomp();
    if (wished) this.hearts(a.x, top, 4);
    if (got === 'full') {
      a.pop = 0.7; a.joy = 3;
      this.hearts(a.x, top, 7); Sound.heart();
      const first = Daily.stage(a.f);
      UI.word(`${a.f.name}長大了`, a.f.days === 3 || a.f.days === 6 ? first : 'Growing!');
      Sound.say(`${a.f.name}吃飽了，長大一點點`, 'Yummy!');
    }
    Store.save(); UI.tasks();
  },

  // ---- 摸摸魚：每一種朋友的反應都不一樣 ----
  pet(a) {
    const d = Store.data, first = !d.pet[a.f.id];
    d.pet[a.f.id] = true; a.awake = 5; a.joy = 2.2; a.actT = 0;
    a.act = { fish: 'loop', shark: 'dash', puffer: 'puff', turtle: 'spin', jelly: 'glow', octopus: 'ink', seahorse: 'hop' }[a.f.kind] || 'loop';
    this.hearts(a.x, a.y - 50 * this.u, first ? 5 : 2);
    if (a.act === 'puff') { Sound.puff(); this.bubbles(a.x, a.y, 10, 60); }
    else if (a.act === 'dash') { Sound.whoosh(); a.vx = a.face * this.W * 0.75; }
    else if (a.act === 'ink') { Sound.puff(); const c = Fish.mainColor(a.f); for (let i = 0; i < 14; i++) this.part('ink', a.x + rand(-20, 20), a.y + 40 * this.u, { vx: rand(-90, 90), vy: rand(-20, 80), life: rand(1.2, 2.2), size: rand(16, 34) * this.u * 1.4, color: c }); }
    else if (a.act === 'glow') Sound.shine();
    else { Sound.giggle(Fish.voice(a.f)); this.bubbles(a.x, a.y, 5); }
    UI.word(a.f.name, KINDS[a.f.kind]?.en || 'Hello!');
    Sound.say(a.f.name, KINDS[a.f.kind]?.en || 'Hello');
    Store.save(); UI.tasks();
  },

  // ---- 貝殼的禮物 ----
  tapClam() {
    const c = this.clam();
    this.wob.clam = 1;
    if (Store.data.gift) { this.bubbles(c.x, c.y - 40 * c.k, 5); Sound.bubble(); UI.word('貝殼', 'Clam'); Sound.say('明天會有新的禮物', 'See you tomorrow'); return; }
    const got = Daily.open(Store.data);
    if (!got) { this.bubbles(c.x, c.y - 40 * c.k, 3); Sound.say('照顧好小魚，貝殼就會打開', 'Take care of the fish'); UI.hint(); return; }
    Store.save();
    Isle.done(); this.clamOpen = 1; this.giftT = 0; this.giftId = got;
    Sound.tada();
    this.confetti(c.x, c.y - 70 * c.k, 60); this.bubbles(c.x, c.y - 40 * c.k, 14, 50);
    const d = got === 'pearl' ? { zh: '珍珠', en: 'Pearl' } : DECOR[got];
    UI.toast(`得到${d.zh}`, d.en); Sound.say(`得到${d.zh}，明天再來看小魚喔`, d.en);
    UI.tasks();
    clearTimeout(this.restTimer);
    this.restTimer = setTimeout(() => { if (!this.isNight && UI.screen === 'tank') { $('night').classList.add('call'); UI.toast('眼睛休息一下吧', '按月亮，跟小魚說晚安'); Sound.say('小魚想睡覺了，按月亮跟牠們說晚安', 'Good night'); } }, 9000);
  },

  // ---- 手指 ----
  mossAt(x, y) { return Store.data.dirt.find(m => Math.hypot(x - m.x * this.W, y - m.y * this.H) < 78 * m.r * this.u * 1.15); },
  fishAt(x, y) {
    return this.actors.slice().sort((p, q) => q.z - p.z).find(a => { const s = this.scale(a), b = Fish.body(a.f), k = Fish.upright(a.f) ? 0.4 : 0.46; return Math.abs(x - a.x) < Math.max(34, b.W * s * k) && Math.abs(y - a.y) < Math.max(34, b.H * s * 0.46); });
  },
  decorPos(d) { const q = DECOR[d.id]; return { x: (d.x ?? q.x) * this.W, y: (d.y ?? q.y) * this.H, k: this.u * (this.H > this.W ? 0.8 : 0.95) }; },
  decorAt(x, y) { return Store.data.decor.filter(d => d.on).sort((p, q) => this.decorPos(q).y - this.decorPos(p).y).find(d => { const p = this.decorPos(d); return Math.abs(x - p.x) < 82 * p.k && y > p.y - 130 * p.k && y < p.y + 16 * p.k; }); },

  down(id, x, y) {
    this.idle = 0;
    if (this.mossAt(x, y)) { this.drags.set(id, { type: 'wipe', x, y, wet: 0 }); this.wipe(this.drags.get(id), x, y); return; }
    const a = this.fishAt(x, y);
    if (a) { this.pet(a); return; }
    if (this.guest) { const g = this.guest; if (Math.abs(x - g.x) < 200 * g.k && Math.abs(y - g.y) < 110 * g.k) { this.greet(); return; } }
    const c = this.clam();
    if (Math.abs(x - c.x) < 92 * c.k && y > c.y - 120 * c.k && y < c.y + 34 * c.k) { this.tapClam(); return; }
    const d = this.decorAt(x, y);
    if (d) { this.drags.set(id, { type: 'decor', d, x, y, far: 0 }); return; }
    this.drags.set(id, { type: 'food', x, y });
    this.sprinkle(x, y);
  },
  move(id, x, y) {
    const q = this.drags.get(id);
    if (!q) return;
    if (q.type === 'wipe') this.wipe(q, x, y);
    else if (q.type === 'food') { if (Math.hypot(x - q.x, y - q.y) > 90 * Math.max(0.6, this.u)) { q.x = x; q.y = y; this.sprinkle(x, y); } }
    else {
      q.far += Math.hypot(x - q.x, y - q.y);
      if (q.far > 12) { const p = this.decorPos(q.d); q.d.x = clamp((p.x + x - q.x) / this.W, 0.05, 0.95); q.d.y = clamp((p.y + y - q.y) / this.H, 0.7, 0.86); }
      q.x = x; q.y = y;
    }
  },
  up(id) {
    const q = this.drags.get(id);
    this.drags.delete(id);
    if (q?.type !== 'decor') return;
    if (q.far <= 12) {
      const p = this.decorPos(q.d), n = DECOR[q.d.id];
      this.wob[q.d.id] = 1; this.bubbles(p.x, p.y - 100 * p.k, 8); Sound.pop(); UI.word(n.zh, n.en); Sound.say(n.zh, n.en);
    } else Sound.tap();
    Store.save();
  },
  wipe(q, x, y) {
    const far = Math.hypot(x - q.x, y - q.y);
    q.x = x; q.y = y; q.wet += far;
    const m = this.mossAt(x, y);
    if (q.wet > 34) { q.wet = 0; Sound.wipe(); this.part('bubble', x + rand(-20, 20), y + rand(-20, 20), { vy: rand(-50, -20), life: 0.9, size: rand(5, 11) }); }
    if (!m) return;
    m.life -= Math.min(far, 60) / (330 * this.u) + 0.02;
    if (m.life > 0) return;
    Store.data.dirt.splice(Store.data.dirt.indexOf(m), 1);
    Sound.shine();
    for (let i = 0; i < 6; i++) this.part('star', m.x * this.W, m.y * this.H, { vx: rand(-120, 120), vy: rand(-120, 60), life: 0.9, size: rand(8, 15) });
    if (!Store.data.dirt.length) { UI.word('亮晶晶', 'So clean!'); Sound.say('玻璃亮晶晶', 'So clean!'); }
    Store.save(); UI.tasks();
  },

  // ---- 訪客 ----
  callGuest() {
    const id = GUEST_LIST[(Store.data.visits - 1 + (this.guestCount || 0)) % GUEST_LIST.length], dir = Math.random() < 0.5 ? 1 : -1, k = this.u * (id === 'whale' ? 1.15 : 0.9);
    this.guestCount = (this.guestCount || 0) + 1;
    this.guest = { id, dir, k, x: dir > 0 ? -320 * k : this.W + 320 * k, y: this.H * rand(0.3, 0.42), hello: 0 };
    if (id === 'whale') Sound.whale();
  },
  greet() {
    const g = this.guest, n = GUESTS[g.id], first = !Store.data.guests.includes(g.id);
    g.hello = 1.6;
    if (g.id === 'whale') Sound.whale(); else Sound.magic();
    this.hearts(g.x, g.y - 60 * g.k, 6); this.bubbles(g.x, g.y, 10, 80);
    if (first) { Store.data.guests.push(g.id); Store.save(); UI.toast(`認識新朋友：${n.zh}`, n.en); } else UI.word(n.zh, n.en);
    Sound.say(`你好，${n.zh}`, n.en);
  },

  // ---- 每一格 ----
  update(dt) {
    const { W, H, u, box: b } = this, title = UI.screen === 'title';
    this.time += dt; this.idle += dt; this.gather = Math.max(0, this.gather - dt);
    this.night += ((this.isNight ? 1 : 0) - this.night) * Math.min(1, dt * 2.2);
    for (const k in this.wob) this.wob[k] = Math.max(0, this.wob[k] - dt * 1.3);
    this.clamOpen = Math.max(0, this.clamOpen - dt / 7); this.giftT = (this.giftT || 0) + dt;
    if (this.time > this.chimeAt) { this.chimeAt = this.time + rand(1.4, 3.6); if (!title) Sound.chime(this.isNight); }
    if (this.time > this.bubbleAt) { this.bubbleAt = this.time + rand(1.2, 3); this.bubbles(pick([W * 0.12, W * 0.88, W * rand(0.2, 0.8)]), this.floor(), 3, 8); }

    // 沒事做的時候，讓肚子餓的魚提醒一下
    if (!title && !this.isNight && this.time > this.wishAt) {
      this.wishAt = this.time + 5;
      const hungry = this.actors.filter(a => Daily.hungry(Store.data, a.f) && !a.wish);
      if (hungry.length && this.actors.filter(a => a.wish).length < 2) pick(hungry).wish = pick(Object.keys(FOODS));
    }

    for (const q of this.foods) {
      q.t += dt;
      if (q.y < q.floor) { q.y = Math.min(q.floor, q.y + dt * (30 + 26 * u)); q.x += Math.sin(q.t * 2) * 12 * dt; } else q.rest += dt;
    }
    // 蝸牛會把掉在地上的食物清乾淨
    const s = this.snail, left = this.foods.filter(q => q.rest > 3).sort((p, q) => Math.abs(p.x - s.x * W) - Math.abs(q.x - s.x * W))[0];
    s.eat = Math.max(0, s.eat - dt);
    if (left) { const d = left.x - s.x * W; s.dir = Math.sign(d) || 1; s.x += clamp(d / W, -dt * 0.13, dt * 0.13); if (Math.abs(d) < 16) { this.foods.splice(this.foods.indexOf(left), 1); s.eat = 0.6; } }
    else if (!this.isNight) { s.x += s.dir * dt * 0.008; if (s.x > 0.85) s.dir = -1; if (s.x < 0.15) s.dir = 1; }

    for (const a of this.actors) this.swim(a, dt);

    if (!title && !this.isNight && !this.guest && this.time > this.guestAt) this.callGuest();
    if (this.guest) {
      const g = this.guest;
      g.hello = Math.max(0, g.hello - dt);
      g.x += g.dir * dt * (g.hello ? 8 : 62) * Math.max(0.7, u);
      if (g.dir > 0 ? g.x > W + 330 * g.k : g.x < -330 * g.k) { this.guest = null; this.guestAt = this.time + 38; }
    }
    for (const p of this.parts) { p.t += dt; p.vy += p.g * dt; p.x += (p.vx + (p.type === 'bubble' ? Math.sin(p.t * 4 + p.rot) * 14 : 0)) * dt; p.y += p.vy * dt; p.rot += dt * (p.type === 'confetti' ? 4 : 0); if (p.type === 'ink') { p.vx *= 1 - dt; p.vy *= 1 - dt; } }
    this.parts = this.parts.filter(p => p.t < p.life && p.y > -40);
  },

  swim(a, dt) {
    const { W, H, box: b } = this, up = Fish.upright(a.f), sleeping = this.asleep(a), s = this.scale(a), size = Math.min(W, H);
    for (const k of ['awake', 'joy', 'meal', 'dive', 'pop', 'wait']) a[k] = Math.max(0, (a[k] || 0) - dt);
    if (a.act) { a.actT += dt; if (a.actT > (a.act === 'puff' ? 2.4 : 1.2)) a.act = null; }
    a.grow = 1 + (a.pop > 0 ? Math.sin((0.7 - a.pop) / 0.7 * Math.PI) * 0.22 : 0);

    let speed = size * (up ? 0.07 : 0.13), hunting = null;
    if (a.dive > 0) { a.tx = W / 2; a.ty = H * 0.42; speed = size * 0.3; }
    else if (this.gather > 0) { const i = this.actors.indexOf(a), n = this.actors.length; a.tx = W * (0.5 + (i - (n - 1) / 2) * Math.min(0.2, 0.72 / n)); a.ty = H * (0.42 + (i % 2) * 0.13); speed = size * 0.35; }
    else if (sleeping) { a.ty = b.y1 - ((a.f.seed % 5) / 5) * H * 0.12; a.tx = a.x; speed = size * 0.05; }
    else {
      const hungry = Daily.hungry(Store.data, a.f), near = this.foods.slice().sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
      // 吃飽的魚讓別人先吃；大家都飽了，就當點心
      if (near && (hungry || !this.actors.some(q => Daily.hungry(Store.data, q.f)))) hunting = near;
      if (hunting) {
        const m = Fish.body(a.f).mouth, side = hunting.x > a.x ? 1 : -1;
        a.tx = hunting.x - m[0] * s * side; a.ty = hunting.y - m[1] * s; speed = size * (up ? 0.26 : 0.38);
        const [mx, my] = Fish.mouthAt(a.f, a.x, a.y, s, a.face);
        if (Math.hypot(hunting.x - mx, hunting.y - my) < Math.max(24, 46 * s)) { this.eat(a, hunting); hunting = null; a.wait = 0.2; }
      } else if (a.wait <= 0 && Math.hypot(a.tx - a.x, a.ty - a.y) < 40) {
        a.wait = rand(0.6, 3);
        a.tx = rand(b.x0, b.x1); a.ty = clamp(a.y + rand(-0.2, 0.2) * H, b.y0, b.y1);
        if (Math.random() < 0.3) this.bubbles(a.x + a.face * 60 * this.u, a.y, 2, 4);
      }
    }
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy) || 1, go = a.wait > 0 && !hunting && this.gather <= 0 ? 0.12 : Math.min(1, d / 50), ease = Math.min(1, dt * (hunting ? 4 : 1.8));
    if (a.act !== 'dash') a.vx += (dx / d * speed * go - a.vx) * ease; else a.vx *= 1 - dt * 1.4;
    a.vy += (dy / d * speed * go - a.vy) * ease;
    // 不要全部擠在一起
    for (const q of this.actors) if (q !== a) { const ex = a.x - q.x, ey = a.y - q.y, e = Math.hypot(ex, ey) || 1, r = size * 0.17; if (e < r) { a.vx += ex / e * (r - e) * dt * 2.4; a.vy += ey / e * (r - e) * dt * 2.4; } }
    a.x = clamp(a.x + a.vx * dt, W * 0.05, W * 0.95); a.y += a.vy * dt;
    if (a.dive <= 0) a.y = clamp(a.y, b.y0 * 0.8, H * 0.8);
    if (hunting ? Math.abs(hunting.x - a.x) > 12 : Math.abs(a.vx) > 7) a.face = (hunting ? hunting.x - a.x : a.vx) > 0 ? 1 : -1;
    if (this.gather > 0 && this.gather < 3) a.face = a.x < W / 2 ? 1 : -1;
    a.dir += clamp(a.face - a.dir, -dt * 5, dt * 5);
    a.ph += dt * (sleeping ? 1.1 : 2.6 + Math.hypot(a.vx, a.vy) / size * 26);
    a.tilt += ((up ? clamp(a.vx / size, -0.3, 0.3) * 0.5 : clamp(a.vy / size, -0.5, 0.5) * 0.9) - a.tilt) * Math.min(1, dt * 4);
    a.near = hunting && Math.hypot(hunting.x - a.x, hunting.y - a.y) < 210 * s + 60;
    a.look = hunting ? [1, clamp((hunting.y - a.y) / 100, -1, 1)] : [Math.sin(this.time * 0.6 + a.z * 40) * 0.6 + 0.3, Math.sin(this.time * 0.4 + a.z * 70) * 0.5];
  },

  draw(g) {
    const { W, H, u, time: t } = this;
    if (!this.layers) return;
    g.drawImage(this.layers[0], 0, 0, W, H);
    this.rays(g);
    if (this.guest) {
      const q = this.guest;
      g.save(); g.globalAlpha = 0.82; g.translate(q.x, q.y + Math.sin(t * 1.1) * 10); g.rotate(Math.sin(t * 1.1 + 1) * 0.04 + (q.hello ? Math.sin(t * 12) * 0.06 : 0)); g.scale(q.dir, 1);
      Paper.put(g, Art.guest(q.id), 0, 0, q.k); g.restore();
    }
    const tall = H > W;
    for (const [i, x, y, k] of [[0, 0.17, 0.775, 1], [1, 0.225, 0.79, 0.9], [2, 0.83, 0.775, 1], [1, 0.775, 0.785, 0.8], [3, 0.51, 0.745, 0.7]]) {
      const p = Art.kelp(i);
      g.save(); g.translate(W * x, H * y); g.transform(1, 0, calm ? 0 : Math.sin(t * 0.8 + x * 9) * 0.11, 1, 0, 0); Paper.put(g, p, 0, 0, u * k * (tall ? 0.8 : 1.05)); g.restore();
    }
    const things = Store.data.decor.filter(d => d.on).map(d => ({ y: this.decorPos(d).y, draw: () => { const p = this.decorPos(d), w = this.wob[d.id] || 0; g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(w * 20) * w * 0.09); Paper.put(g, Art.decor(d.id), 0, 0, p.k); g.restore(); if (d.id === 'train' && !calm && Math.random() < 0.012) this.bubbles(p.x - 38 * -p.k, p.y - 110 * p.k, 1, 3); } }));
    const c = this.clam(), s = this.snail;
    if (UI.screen === 'tank') things.push({ y: c.y, draw: () => this.drawClam(g, c) });
    things.push({ y: H * 0.8, draw: () => { g.save(); g.translate(s.x * W, H * 0.8); g.scale(s.dir * (1 + Math.sin(t * 3) * 0.03), 1 + (s.eat ? Math.sin(t * 22) * 0.07 : 0)); Paper.put(g, Art.snail(), 0, 0, u * 0.82); g.restore(); } });
    for (const p of Store.data.pearls ? Array.from({ length: Math.min(12, Store.data.pearls) }, (_, i) => i) : []) { const x = c.x + (100 + p * 24) * c.k, y = c.y + (p % 2 ? 8 : 20) * c.k; things.push({ y, draw: () => { disc(g, PAL.white, x, y, 9 * c.k, 3); disc(g, '#fff', x - 3 * c.k, y - 3 * c.k, 3 * c.k); } }); }
    things.sort((p, q) => p.y - q.y).forEach(q => q.draw());

    for (const q of this.foods) { g.save(); g.translate(q.x, q.y); g.rotate(q.rot + Math.sin(q.t * 2) * 0.3); Paper.put(g, Art.food(q.kind, q.i), 0, 0, Math.max(0.72, u * 1.05)); g.restore(); }
    this.actors.slice().sort((p, q) => p.z - q.z).forEach(a => this.drawFish(g, a));
    g.drawImage(this.layers[1], 0, 0, W, H);
    this.drawParts(g);

    if (UI.screen === 'tank') {
      Store.data.dirt.forEach((m, i) => { g.save(); g.globalAlpha = clamp(m.life * 1.3, 0.25, 0.94); g.translate(m.x * W, m.y * H); g.rotate(m.turn); const k = u * m.r * (0.75 + m.life * 0.25); Paper.put(g, Art.moss(i % 3), 0, 0, k); g.restore(); });
      for (const q of this.drags.values()) if (q.type === 'wipe') { g.save(); g.translate(q.x, q.y); g.rotate(Math.sin(q.wet * 0.12) * 0.25); Paper.put(g, Art.sponge(), 0, 0, Math.max(0.7, u * 1.1)); g.restore(); }
    }
    if (this.night > 0.02) this.drawNight(g);
  },
  drawFish(g, a) {
    const s = this.scale(a), sleeping = this.asleep(a), act = a.act, k = a.actT, blink = (this.time * 0.9 + a.z * 31) % 4 < 0.13;
    let y = a.y + Math.sin(this.time * 1.3 + a.z * 50) * 5, tilt = a.tilt, puff = 0, x = a.x;
    if (act === 'loop' || act === 'spin') tilt -= Math.min(1, k / 0.9) ** 0.7 * TAU;
    if (act === 'hop') y -= Math.abs(Math.sin(k * 8)) * 46 * this.u;
    if (act === 'puff') puff = Math.min(1, k * 6) * clamp((2.4 - k) * 2, 0, 1) * (1 + Math.sin(k * 14) * 0.05);
    if (sleeping) tilt += 0.06;
    Fish.draw(g, a.f, x, y, { s, ph: a.ph, dir: a.dir, tilt, puff, amp: sleeping ? 0.5 : 1, look: a.look,
      mouth: a.meal > 0 ? Math.abs(Math.sin(a.meal * 20)) * 0.6 : a.near ? 0.9 : act === 'puff' ? 0.4 : 0, lids: sleeping ? 'shut' : a.joy > 0 && !a.near ? 'happy' : blink ? 'shut' : 'open' });
    if (a.wish && !sleeping && UI.screen === 'tank') { const b = Fish.body(a.f); Paper.put(g, Art.wish(a.wish), x + a.face * b.W * s * 0.3, y - b.H * s * 0.42 + Math.sin(this.time * 3) * 3, Math.max(0.62, this.u * 0.85)); }
  },
  drawClam(g, c) {
    const ready = !Store.data.gift && Daily.tasks(Store.data).done, w = this.wob.clam || 0, open = this.clamOpen > 0;
    if (ready) { g.save(); g.globalAlpha = 0.45 + Math.sin(this.time * 4) * 0.15; g.fillStyle = PAL.moon; g.translate(c.x, c.y - 40 * c.k); g.rotate(this.time * 0.3); g.fill(new Path2D(S.star(0, 0, 150 * c.k, 14, 0.72))); g.restore(); }
    g.save(); g.translate(c.x, c.y); g.rotate((ready ? Math.sin(this.time * 9) * 0.05 : 0) + Math.sin(w * 20) * w * 0.08);
    Paper.put(g, Art.clam(open), 0, 0, c.k); g.restore();
    if (open && this.giftT < 4) {
      const e = Math.min(1, this.giftT / 0.8), y = c.y - (60 + 190 * (1 - (1 - e) ** 3)) * c.k;
      g.save(); g.globalAlpha = clamp((4 - this.giftT) * 2, 0, 1);
      if (this.giftId === 'pearl') { disc(g, PAL.white, c.x, y, 34 * c.k, 6); disc(g, '#fff', c.x - 11 * c.k, y - 12 * c.k, 9 * c.k); } else Paper.put(g, Art.decor(this.giftId), c.x, y + 60 * c.k, c.k * (0.5 + e * 0.6));
      g.restore();
    }
  },
  rays(g) {
    const { W, H, time: t } = this;
    g.save(); g.fillStyle = PAL.white;
    [0.24, 0.42, 0.6, 0.78].forEach((x, i) => {
      g.globalAlpha = 0.075 + (calm ? 0 : Math.sin(t * 0.5 + i * 1.7) * 0.035);
      const w = W * (0.035 + i % 2 * 0.02), d = (x - 0.5) * W * 0.35 + (calm ? 0 : Math.sin(t * 0.22 + i) * 18);
      g.beginPath(); g.moveTo(W * x - w * 0.5, -5); g.lineTo(W * x + w * 0.5, -5); g.lineTo(W * x + d + w * 1.7, H * 0.78); g.lineTo(W * x + d - w * 1.4, H * 0.78); g.fill();
    });
    g.restore();
  },
  drawParts(g) {
    for (const p of this.parts) {
      const k = 1 - p.t / p.life;
      g.save(); g.globalAlpha = Math.min(1, k * 2.5) * (p.type === 'ink' ? 0.5 : 1); g.translate(p.x, p.y);
      if (p.type === 'bubble') Paper.put(g, Art.bubble(), 0, 0, p.size / 17);
      else if (p.type === 'heart') Paper.put(g, Art.heart(), 0, 0, p.size / 18);
      else if (p.type === 'star') { g.rotate(p.rot); Paper.put(g, Art.star(), 0, 0, p.size / 22); }
      else if (p.type === 'ink') disc(g, p.color, 0, 0, p.size * (1.7 - k * 0.7));
      else { g.rotate(p.rot); g.fillStyle = p.color; g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66 * Math.abs(Math.cos(p.t * 7)) + 1); }
      g.restore();
    }
  },
  drawNight(g) {
    const { W, H, u, time: t, night: n } = this;
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = n; g.fillStyle = '#4a5596'; g.fillRect(0, 0, W, H); g.restore();
    g.save(); g.globalAlpha = n;
    const r = seeded(21);
    for (let i = 0; i < 30; i++) { const x = r() * W, y = r() * H * 0.75 + Math.sin(t * 0.4 + i) * 8, q = 1.5 + r() * 2.6; g.globalAlpha = n * (0.35 + 0.35 * Math.sin(t * 1.4 + i * 2)); g.fillStyle = PAL.moon; g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); }
    // 水母晚上會發光
    g.globalCompositeOperation = 'screen';
    for (const a of this.actors) if (a.f.kind === 'jelly') { const R = 210 * this.scale(a), y = a.y - 20 * this.scale(a), q = g.createRadialGradient(a.x, y, 0, a.x, y, R); q.addColorStop(0, 'rgba(250,215,150,.75)'); q.addColorStop(1, 'rgba(250,215,150,0)'); g.globalAlpha = n * (0.75 + Math.sin(t * 1.5) * 0.2); g.fillStyle = q; g.fillRect(a.x - R, y - R, R * 2, R * 2); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = n; g.fillStyle = PAL.white; g.textAlign = 'center';
    for (const a of this.actors) if (this.asleep(a)) for (let i = 0; i < 2; i++) { const q = (t * 0.35 + a.z * 7 + i * 0.5) % 1; g.globalAlpha = n * Math.sin(q * Math.PI) * 0.9; g.font = `${(18 + q * 16) * Math.max(0.8, u)}px Huninn, sans-serif`; g.fillText('Z', a.x + a.face * (50 + q * 26) * u, a.y - (50 + q * 70) * u); }
    g.restore();
  },
};
