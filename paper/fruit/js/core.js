// 三消規則，不碰畫面。每個動作回傳一串步驟（swap、blast、fall、mix），畫面照著播就好。
// blast 裡的 t 是毫秒，fall 裡的 tick 是第幾格。
const Core = (() => {
  // 果物種類：f 水果，h 橫甘蔗，v 直甘蔗，bomb 榴槤，ice 彩虹剉冰，bee 蜜蜂，chick 小雞
  const LINE_GAP = 32, BEE_TIME = 620;
  const special = p => !!p && p.k !== 'f' && p.k !== 'chick';

  class Game {
    constructor(level, rnd = Math.random) {
      this.level = level; this.rnd = rnd; this.nextId = 1; this.used = 0;
      this.H = level.map.length; this.W = level.map[0].length;
      this.cells = [...level.map.join('')].map(ch => ({
        hole: ch === '#', box: ch === 'x' ? 1 : ch === 'X' ? 2 : 0, net: 'nN'.includes(ch), leaf: 'lN'.includes(ch) ? 1 : ch === 'L' ? 2 : 0, p: null, chick: ch === 'c',
      }));
      this.exit = this.cells.map((c, i) => { // 小雞走到這一格就到家
        if (c.hole) return false;
        for (let j = i + this.W; j < this.cells.length; j += this.W) if (!this.cells[j].hole) return false;
        return true;
      });
      this.top = [...Array(this.W).keys()].map(x => this.cells.findIndex((c, i) => i % this.W === x && !c.hole));
      this.left = { ...level.goals };
      const sum = f => this.cells.reduce((n, c) => n + f(c), 0);
      for (const [key, n] of [['box', sum(c => c.box > 0)], ['leaf', sum(c => c.leaf)], ['chick', sum(c => c.chick)]]) if (n) this.left[key] = n;
      do {
        this.cells.forEach((c, i) => {
          if (c.hole || c.box) return;
          if (c.chick) { c.p = this.make('chick'); return; }
          let tries = 0;
          do c.p = this.make('f', this.color()); while (this.shape(i) && ++tries < 40);
        });
      } while (this.groups().length || !this.moves().length);
      this.cells.forEach(c => delete c.chick);
    }

    make(k, c = -1) { return { id: this.nextId++, k, c }; }
    color() { const a = this.level.colors; return a[Math.floor(this.rnd() * a.length)]; }
    pick(a) { return a[Math.floor(this.rnd() * a.length)]; }
    get done() { return Object.values(this.left).every(n => n <= 0); }
    goal(key) { if (this.left[key] > 0) this.left[key]--; }
    movable(i) { const c = this.cells[i]; return !!c && !!c.p && !c.net; }
    near(i, j) { return (Math.abs(i - j) === 1 && Math.floor(i / this.W) === Math.floor(j / this.W)) || Math.abs(i - j) === this.W; }
    around(i) { const x = i % this.W, y = Math.floor(i / this.W); return [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < this.W && b < this.H).map(([a, b]) => b * this.W + a); }

    // 某一格的水果顏色，不是水果就回傳 -1
    at(x, y) { if (x < 0 || y < 0 || x >= this.W || y >= this.H) return -1; const p = this.cells[y * this.W + x].p; return p && p.k === 'f' ? p.c : -1; }

    // 經過這一格的連線有多好：0 沒有，1 三連，2 方塊，3 四連，4 轉角，5 五連
    shape(i) {
      const x = i % this.W, y = Math.floor(i / this.W), c = this.at(x, y);
      if (c < 0) return 0;
      const run = (dx, dy) => { let n = 0; while (this.at(x + dx * (n + 1), y + dy * (n + 1)) === c) n++; return n; };
      const l = run(-1, 0), r = run(1, 0), u = run(0, -1), d = run(0, 1), h = l + r + 1, v = u + d + 1;
      if (h >= 5 || v >= 5) return 5;
      if (h >= 3 && v >= 3) return 4;
      if (h === 4 || v === 4) return 3;
      const s = (dx, dy) => this.at(x + dx, y + dy) === c;
      if ((l && u && s(-1, -1)) || (l && d && s(-1, 1)) || (r && u && s(1, -1)) || (r && d && s(1, 1))) return 2;
      return h >= 3 || v >= 3 ? 1 : 0;
    }

    // 盤面上所有連線，互相重疊的併成一組
    groups() {
      const { W, H } = this, found = [];
      const scan = (n, m, idx, dir) => {
        for (let a = 0; a < n; a++) for (let b = 0; b < m;) {
          const [x, y] = idx(a, b), c = this.at(x, y); let e = b + 1;
          while (c >= 0 && e < m && this.at(...idx(a, e)) === c) e++;
          if (c >= 0 && e - b >= 3) found.push({ dir, len: e - b, cells: Array.from({ length: e - b }, (_, k) => { const [p, q] = idx(a, b + k); return q * W + p; }) });
          b = e;
        }
      };
      scan(H, W, (a, b) => [b, a], 'h'); scan(W, H, (a, b) => [a, b], 'v');
      for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
        const c = this.at(x, y);
        if (c >= 0 && this.at(x + 1, y) === c && this.at(x, y + 1) === c && this.at(x + 1, y + 1) === c) { const i = y * W + x; found.push({ dir: 'sq', len: 2, cells: [i, i + 1, i + W, i + W + 1] }); }
      }
      const out = [];
      for (const f of found) {
        const g = { cells: new Set(f.cells), parts: [f] };
        for (let k = out.length - 1; k >= 0; k--) if (f.cells.some(i => out[k].cells.has(i))) { out[k].cells.forEach(i => g.cells.add(i)); g.parts.push(...out[k].parts); out.splice(k, 1); }
        out.push(g);
      }
      return out;
    }
    kind(g) {
      const line = g.parts.filter(p => p.dir !== 'sq').sort((a, b) => b.len - a.len)[0];
      if (line && line.len >= 5) return 'ice';
      if (g.parts.some(p => p.dir === 'h') && g.parts.some(p => p.dir === 'v')) return 'bomb';
      if (line && line.len === 4) return line.dir === 'h' ? 'v' : 'h';
      return g.parts.some(p => p.dir === 'sq') ? 'bee' : null;
    }
    // 新道具要出現在哪一格：優先放在玩家動的那一格
    anchor(g, focus) {
      const ok = i => !this.cells[i].net, hit = focus.find(i => g.cells.has(i) && ok(i));
      if (hit !== undefined) return hit;
      const h = g.parts.find(p => p.dir === 'h'), v = g.parts.find(p => p.dir === 'v');
      const cross = h && v && h.cells.find(i => v.cells.includes(i) && ok(i));
      if (cross !== undefined && cross !== false) return cross;
      const long = [...g.parts].sort((a, b) => b.len - a.len)[0].cells;
      return [long[long.length >> 1], ...g.cells].find(ok);
    }

    // ---- 消除：把所有連鎖按時間順序跑完 ----
    begin() { this.q = []; this.aim = new Set(); this.out = { type: 'blast', gone: [], made: [], turn: [], box: [], net: [], leaf: [], fx: [] }; }
    later(t, fn) { let k = this.q.length; while (k && this.q[k - 1].t > t) k--; this.q.splice(k, 0, { t, fn }); }
    finish() {
      while (this.q.length) { const e = this.q.shift(); e.fn(); }
      this.cells.forEach(c => { if (c.p) delete c.p.fresh; });
      return this.out;
    }
    take(i, t, extra) { // 把這一格的東西拿走
      const c = this.cells[i], p = c.p; c.p = null;
      this.out.gone.push({ id: p.id, i, t, k: p.k, c: p.c, ...extra });
      if (p.k === 'f') this.goal(p.c);
      return p;
    }
    hit(i, t, seen, extra) {
      const c = this.cells[i];
      if (!c || c.hole || seen.has(i)) return;
      seen.add(i);
      if (c.box) { c.box--; this.out.box.push({ i, t, left: c.box }); if (!c.box) this.goal('box'); return; }
      if (c.net) { c.net = false; this.out.net.push({ i, t }); return; }
      if (c.p && !c.p.fresh && c.p.k !== 'chick') { if (special(c.p)) this.fire(i, t); else this.take(i, t, extra); }
      if (c.leaf) { c.leaf--; this.out.leaf.push({ i, t, left: c.leaf }); this.goal('leaf'); }
    }
    fire(i, t, color) { const p = this.take(i, t); this.effect(p.k, i, t, color); }
    effect(k, i, t, color, load) {
      const { W, H } = this, x = i % W, y = Math.floor(i / W), seen = new Set();
      const go = (a, b, dt) => { if (a >= 0 && b >= 0 && a < W && b < H) this.later(t + dt, () => this.hit(b * W + a, t + dt, seen)); };
      this.out.fx.push({ type: k, i, t });
      if (k === 'h') for (let d = 0; d < W; d++) { go(x - d, y, d * LINE_GAP); go(x + d, y, d * LINE_GAP); }
      if (k === 'v') for (let d = 0; d < H; d++) { go(x, y - d, d * LINE_GAP); go(x, y + d, d * LINE_GAP); }
      if (k === 'bomb' || k === 'boom') {
        const r = k === 'bomb' ? 2 : 3;
        for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.abs(a) + Math.abs(b) < r * 2) go(x + a, y + b, Math.hypot(a, b) * 45);
      }
      if (k === 'bee') {
        [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => go(x + a, y + b, 0));
        this.later(t + 1, () => {
          const to = this.target(i);
          Object.assign(this.out.fx.find(f => f.type === 'bee' && f.i === i && f.t === t && f.to === undefined), { to, load, ms: BEE_TIME });
          this.later(t + BEE_TIME, () => load ? this.effect(load, to, t + BEE_TIME) : this.hit(to, t + BEE_TIME, new Set()));
        });
      }
      if (k === 'ice') {
        const c = color ?? this.common(), list = this.cells.map((q, j) => j).filter(j => this.cells[j].p?.k === 'f' && this.cells[j].p.c === c);
        Object.assign(this.out.fx.at(-1), { list });
        go(x, y, 0);
        list.forEach((j, n) => { const dt = 220 + n * 34; this.later(t + dt, () => { if (load) this.turn(j, load, t + dt, t + 560 + n * 70); else this.hit(j, t + dt, seen); }); });
      }
    }
    turn(i, k, t, fireAt) { // 水果變成道具，等一下引爆
      const c = this.cells[i];
      if (!c.p || c.p.k !== 'f') return;
      if (c.net) { c.net = false; this.out.net.push({ i, t }); }
      this.goal(c.p.c);
      if (k === 'h' || k === 'v') k = this.pick(['h', 'v']);
      c.p = { id: c.p.id, k, c: -1 }; const id = c.p.id;
      this.out.turn.push({ id, i, t, k });
      this.later(fireAt, () => { if (c.p?.id === id) { const seen = new Set(); if (c.leaf) { c.leaf--; this.out.leaf.push({ i, t: fireAt, left: c.leaf }); this.goal('leaf'); seen.add(i); } this.fire(i, fireAt); } });
    }
    common() { // 最多的水果；目標水果優先
      const n = {};
      this.cells.forEach(({ p }) => { if (p?.k === 'f') n[p.c] = (n[p.c] || 0) + 1 + (this.left[p.c] > 0 ? .5 : 0); });
      return +Object.keys(n).sort((a, b) => n[b] - n[a])[0];
    }
    target(from) { // 蜜蜂飛去最有用的地方
      const free = this.cells.map((c, i) => i).filter(i => i !== from && !this.cells[i].hole && !this.aim.has(i));
      const under = new Set();
      if (this.left.chick > 0) this.cells.forEach((c, i) => { if (c.p?.k === 'chick') for (let j = i + this.W; j < this.cells.length; j += this.W) under.add(j); });
      const good = i => { const c = this.cells[i], p = c.p; return (this.left.box > 0 && c.box) || (this.left.leaf > 0 && c.leaf) || (p?.k === 'f' && this.left[p.c] > 0) || (under.has(i) && (c.box || p?.k === 'f')); };
      const fruit = i => this.cells[i].p?.k === 'f' || this.cells[i].net;
      const list = [free.filter(good), free.filter(fruit), free].find(a => a.length) || [from], i = this.pick(list);
      this.aim.add(i);
      return i;
    }
    combo(i, a, b, t) { // 兩個道具換在一起
      const has = k => a === k || b === k, cane = k => k === 'h' || k === 'v', other = k => a === k ? b : a;
      const x = i % this.W, y = Math.floor(i / this.W);
      if (a === 'ice' && b === 'ice') {
        const seen = new Set(); this.out.fx.push({ type: 'all', i, t });
        this.cells.forEach((c, j) => { const dt = Math.hypot(j % this.W - x, Math.floor(j / this.W) - y) * 70; this.later(t + dt, () => this.hit(j, t + dt, seen)); });
      } else if (has('ice')) this.effect('ice', i, t, undefined, other('ice'));
      else if (a === 'bee' && b === 'bee') for (let n = 0; n < 3; n++) this.effect('bee', i, t + n * 90);
      else if (has('bee')) this.effect('bee', i, t, undefined, other('bee'));
      else if (cane(a) && cane(b)) { this.effect('h', i, t); this.effect('v', i, t); }
      else if (a === 'bomb' && b === 'bomb') this.effect('boom', i, t);
      else for (let d = -1; d <= 1; d++) {
        if (y + d >= 0 && y + d < this.H) this.effect('h', i + d * this.W, t);
        if (x + d >= 0 && x + d < this.W) this.effect('v', i + d, t);
      }
    }
    matches(focus = []) { // 把目前的連線排進消除，沒有連線就回傳 false
      const list = this.groups();
      for (const g of list) {
        const k = this.kind(g), to = k ? this.anchor(g, focus) : undefined, seen = new Set(), boxes = new Set();
        for (const i of g.cells) {
          this.hit(i, 0, seen, to !== undefined ? { to } : {});
          for (const j of this.around(i)) if (this.cells[j].box) boxes.add(j);
        }
        boxes.forEach(j => this.hit(j, 0, seen));
        if (to !== undefined) { const p = this.make(k); p.fresh = true; this.cells[to].p = p; this.out.made.push({ id: p.id, i: to, k }); }
      }
      return list.length > 0;
    }

    // ---- 掉落 ----
    fed(i) { // 正上方有沒有東西掉得下來
      for (let j = i - this.W; ; j -= this.W) {
        if (j < 0 || i === this.top[i % this.W]) return i === this.top[i % this.W] || this.top[i % this.W] > j;
        const c = this.cells[j];
        if (c.hole) return this.top[i % this.W] > j;
        if (c.box || c.net) return false;
        if (c.p) return true;
      }
    }
    fall() {
      const { W, H, cells } = this, path = new Map(), spawn = [];
      let tick = 0;
      const go = (p, i, n) => { if (!path.has(p.id)) path.set(p.id, []); path.get(p.id).push([n, i]); };
      for (;;) {
        const n = tick + 1, moved = new Set();
        const pull = (i, j) => { const p = cells[j].p; cells[j].p = null; cells[i].p = p; moved.add(p.id); go(p, i, n); };
        for (let y = H - 1; y >= 0; y--) for (let k = 0; k < W; k++) {
          const x = tick % 2 ? k : W - 1 - k, i = y * W + x, c = cells[i];
          if (c.hole || c.box || c.p) continue;
          if (this.top[x] === i) { c.p = this.make('f', this.color()); moved.add(c.p.id); spawn.push({ id: c.p.id, k: 'f', c: c.p.c, i, tick: n }); go(c.p, i, n); continue; }
          if (this.movable(i - W)) { if (!moved.has(cells[i - W].p.id)) pull(i, i - W); continue; }
          if (this.fed(i)) continue;
          for (const dx of tick % 2 ? [-1, 1] : [1, -1]) {
            if (x + dx < 0 || x + dx >= W) continue;
            const j = i - W + dx, below = cells[j + W];
            if (this.movable(j) && !moved.has(cells[j].p.id) && (below.p || below.box || below.hole)) { pull(i, j); break; }
          }
        }
        if (!moved.size) break;
        tick = n;
      }
      return tick ? { type: 'fall', ticks: tick, path, spawn } : null;
    }
    home() { // 走到底的小雞回家
      let any = false;
      this.cells.forEach((c, i) => { if (c.p?.k === 'chick' && this.exit[i] && !c.net) { this.take(i, 0, { home: true }); this.goal('chick'); any = true; } });
      return any;
    }
    settle(steps) {
      if (this.peek) { this.fall(); return steps; } // 試玩用：只看第一波和掉落，不管後面的連鎖
      for (let chain = 1; ; chain++) {
        const f = this.fall(); if (f) steps.push(f);
        this.begin();
        const a = this.home(), b = this.matches();
        if (!a && !b) break;
        steps.push(Object.assign(this.finish(), { chain }));
      }
      if (!this.done && !this.moves().length) steps.push(this.mix());
      return steps;
    }

    // ---- 玩家的動作 ----
    swap(i, j) {
      if (!this.movable(i) || !this.movable(j) || !this.near(i, j)) return null;
      const A = this.cells[i], B = this.cells[j], step = { type: 'swap', a: A.p.id, b: B.p.id, i, j };
      [A.p, B.p] = [B.p, A.p];
      const a = B.p, b = A.p; // a 換到 j，b 換到 i
      if (!special(a) && !special(b) && !this.shape(i) && !this.shape(j)) { [A.p, B.p] = [B.p, A.p]; return { ok: false, steps: [{ ...step, back: true }] }; }
      this.used++; this.begin();
      if (special(a) && special(b)) { this.take(i, 0, { to: j }); this.take(j, 0); this.combo(j, a.k, b.k, 0); const s = new Set(); this.hit(i, 0, s); this.hit(j, 0, s); }
      else {
        this.matches([j, i]);
        for (const [n, p, o] of [[j, a, b], [i, b, a]]) if (special(p)) { this.fire(n, 0, p.k === 'ice' && o.k === 'f' ? o.c : undefined); this.hit(n, 0, new Set()); }
      }
      return { ok: true, steps: this.settle([step, Object.assign(this.finish(), { chain: 0 })]) };
    }
    tap(i) { // 點道具直接發動
      if (!this.movable(i) || !special(this.cells[i].p)) return null;
      this.used++; this.begin(); this.hit(i, 0, new Set());
      return { ok: true, steps: this.settle([Object.assign(this.finish(), { chain: 0 })]) };
    }
    fork(i) { // 叉子：打掉一格，不花步數
      const c = this.cells[i];
      if (!c || c.hole || c.p?.k === 'chick' && !c.net) return null;
      this.begin(); this.hit(i, 0, new Set());
      return { ok: true, steps: this.settle([Object.assign(this.finish(), { chain: 0 })]) };
    }
    plant(i) { // 把一顆水果換成榴槤，不花步數
      const c = this.cells[i];
      if (!this.movable(i) || c.p.k !== 'f') return null;
      this.begin(); this.goal(c.p.c); c.p = { id: c.p.id, k: 'bomb', c: -1 }; this.out.turn.push({ id: c.p.id, i, t: 0, k: 'bomb' });
      return { ok: true, steps: this.settle([this.finish()]) };
    }
    mix() { // 重新排水果
      const list = this.cells.map((c, i) => i).filter(i => this.movable(i) && this.cells[i].p.k === 'f'), put = {};
      let tries = 0;
      do {
        const ps = list.map(i => this.cells[i].p);
        for (let n = ps.length - 1; n > 0; n--) { const m = Math.floor(this.rnd() * (n + 1)); [ps[n], ps[m]] = [ps[m], ps[n]]; }
        if (++tries > 60) ps.forEach(p => { p.c = this.color(); });
        list.forEach((i, n) => { this.cells[i].p = ps[n]; });
      } while (tries < 400 && (this.groups().length || !this.moves().length));
      list.forEach(i => { const p = this.cells[i].p; put[p.id] = { i, c: p.c }; });
      return { type: 'mix', put };
    }
    shuffle() { return { ok: true, steps: this.settle([this.mix()]) }; }

    // 過關後，剩下的步數變成甘蔗一起放
    party(n) {
      const steps = [];
      for (let round = 0; round < 6; round++) {
        const at = this.cells.map((c, i) => i).filter(i => this.movable(i));
        const ready = at.filter(i => special(this.cells[i].p)), fruit = at.filter(i => this.cells[i].p.k === 'f');
        const add = round ? 0 : Math.min(n, 12, fruit.length);
        if (!ready.length && !add) break;
        this.begin();
        for (let k = 0; k < add; k++) { const i = fruit.splice(Math.floor(this.rnd() * fruit.length), 1)[0]; this.later(k * 90, () => this.turn(i, 'h', k * 90, add * 90 + 260 + k * 110)); }
        ready.forEach((i, k) => { const t = (add ? add * 90 + 260 : 0) + k * 110, id = this.cells[i].p.id; this.later(t, () => { if (this.cells[i].p?.id === id) this.fire(i, t); }); });
        steps.push(Object.assign(this.finish(), { chain: 0 })); this.settle(steps);
      }
      return steps;
    }

    // 所有能走的步，越好的排越前面
    moves() {
      const out = [], { W, cells } = this;
      for (let i = 0; i < cells.length; i++) {
        if (!this.movable(i)) continue;
        if (special(cells[i].p)) out.push({ i, score: 3 });
        for (const j of [i + 1, i + W]) {
          if (j >= cells.length || !this.near(i, j) || !this.movable(j)) continue;
          const sa = special(cells[i].p), sb = special(cells[j].p);
          if (sa && sb) { out.push({ i, j, score: 8 }); continue; }
          if (sa || sb) { out.push({ i, j, score: 3 }); continue; }
          if (cells[i].p.c === cells[j].p.c) continue;
          [cells[i].p, cells[j].p] = [cells[j].p, cells[i].p];
          const a = this.shape(i), b = this.shape(j);
          [cells[i].p, cells[j].p] = [cells[j].p, cells[i].p];
          if (a || b) out.push({ i, j, score: Math.max(a, b), at: a >= b ? i : j });
        }
      }
      return out.sort((a, b) => b.score - a.score);
    }
    clone(rnd = this.rnd) {
      const g = Object.create(Game.prototype);
      Object.assign(g, this, { rnd, left: { ...this.left }, cells: this.cells.map(c => ({ ...c, p: c.p && { ...c.p } })) });
      return g;
    }
  }
  // 星星：剩越多步越多顆
  const stars = (level, used) => { const left = level.moves - used; return left >= level.star3 ? 3 : left >= level.star2 ? 2 : 1; };
  return { Game, special, stars };
})();
if (typeof module !== 'undefined') module.exports = Core;
