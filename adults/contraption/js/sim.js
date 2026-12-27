// 物理模擬。固定的時間步長，同樣的擺法每次結果都一樣
if (typeof require !== 'undefined') { globalThis.planck = require('../lib/planck.min.js'); Object.assign(globalThis, require('./pieces.js')); }

const DT = 1 / 60, MAX_STEPS = 60 * 20;
const SPRING_SPEED = 8.6, FAN = { reach: 5, half: .6, push: 36 }, BELT = 2.6;

class Sim {
  constructor(lv, placed = []) {
    const pl = planck;
    this.world = new pl.World({ gravity: pl.Vec2(0, 10), allowSleep: true });
    this.n = 0; this.over = false; this.won = false; this.events = [];
    this.goal = lv.goal; this.inGoal = 0; this.quiet = 0;
    this.stars = (lv.stars || []).map(([x, y]) => ({ x, y, got: false }));
    this.balls = []; this.items = []; this.gates = []; this.fans = []; this.springs = []; this.slams = []; this.pressed = false;
    const room = this.world.createBody();
    const edge = (x, y, w, h) => room.createFixture({ shape: pl.Box(w / 2, h / 2, pl.Vec2(x, y)), friction: .6, restitution: .1 });
    edge(6, 8.2, 14, 2); edge(6, -.8, 14, 2); edge(-.8, 4, 2, 12); edge(12.8, 4, 2, 12);
    const [gx, gy] = lv.goal, g = this.world.createBody(pl.Vec2(gx, gy));
    for (const s of [-1, 1]) g.createFixture({ shape: pl.Box(GOAL.wall / 2, GOAL.h / 2, pl.Vec2(s * (GOAL.w - GOAL.wall) / 2, 0)), friction: .4 });
    g.createFixture({ shape: pl.Box(GOAL.w / 2, GOAL.wall / 2, pl.Vec2(0, (GOAL.h - GOAL.wall) / 2)), friction: .9 });
    for (const [x, y] of lv.balls) {
      const b = this.world.createDynamicBody({ position: pl.Vec2(x, y), bullet: true, angularDamping: 1.2 });
      b.createFixture({ shape: pl.Circle(BALL_R), density: 1, friction: .6, restitution: .2 });
      this.balls.push({ body: b, r: BALL_R });
    }
    // 照位置排序，先放後放都不影響結果
    [...lv.fixed.map(p => [p, true]), ...placed.map(p => [p, false])].sort(([a], [b]) => a[1] - b[1] || a[2] - b[2] || (a[0] < b[0] ? -1 : 1)).forEach(([p, fixed]) => this.add(p, fixed));
    this.world.on('begin-contact', c => this.touch(c, 1));
    this.world.on('pre-solve', c => {
      for (const f of [c.getFixtureA(), c.getFixtureB()]) { const u = f.getUserData(); if (u?.belt) c.setTangentSpeed(f === c.getFixtureA() ? u.belt : -u.belt); }
    });
    this.world.on('post-solve', (c, imp) => { const v = imp.normalImpulses[0]; if (v > .25) this.events.push(['knock', Math.min(1, v)]); });
  }

  add([type, x, y, a = 0, len], fixed) {
    const pl = planck, V = pl.Vec2, item = { type, x, y, a, len, fixed, parts: [] };
    const flip = PIECES[type].flip, dyn = type === 'crate';
    const body = this.world.createBody({ type: dyn ? 'dynamic' : type === 'gate' ? 'kinematic' : 'static', position: V(x, y), angle: flip ? 0 : rad(a) });
    item.body = body; item.hit = false; body.setUserData(item);
    const box = (w, h, cx = 0, cy = 0, o = {}) => body.createFixture({ shape: pl.Box(w / 2, h / 2, V(cx, cy)), friction: .5, restitution: .1, ...o });
    if (type === 'ramp') box(2.4, .24, 0, 0, { friction: .35 });
    if (type === 'plank') box(len || 3, .24);
    if (type === 'box') box(1, 1);
    if (type === 'crate') box(.6, .6, 0, 0, { density: .35, friction: .5 });
    if (type === 'fan') { box(.9, .9); this.fans.push(item); }
    if (type === 'gate') { box(.24, 1.6, 0, 0, { friction: 0 }); this.gates.push(item); }
    if (type === 'conveyor') box(2.4, .4, 0, 0, { friction: 1, userData: { belt: a ? BELT : -BELT } });
    if (type === 'button') { box(.8, .1, 0, .07); body.createFixture({ shape: pl.Box(.32, .12, V(0, -.02)), isSensor: true, userData: { button: item } }); }
    if (type === 'spring') { box(.9, .36, 0, .12); body.createFixture({ shape: pl.Box(.42, .1, V(0, -.2)), userData: { spring: item } }); item.kick = 0; }
    if (type === 'domino') {
      box(2.6, .2);
      for (const dx of DOMINO.xs) {
        const d = this.world.createDynamicBody({ position: V(x + dx, y - .1 - DOMINO.h / 2), bullet: true });
        d.createFixture({ shape: pl.Box(DOMINO.w / 2, DOMINO.h / 2), density: .9, friction: .45, restitution: .05, userData: { domino: 1 } });
        d.setUserData(item); item.parts.push(d);
      }
    }
    if (type === 'seesaw') {
      body.createFixture({ shape: pl.Polygon([V(0, .1), V(.32, .62), V(-.32, .62)]), friction: .5 });
      const lean = a ? .3 : -.3; // 沒翻面時右邊翹起
      const d = this.world.createDynamicBody({ position: V(x, y), angle: lean, bullet: true });
      d.createFixture({ shape: pl.Box(1.3, .08), density: 1, friction: .5 });
      for (const e of [-1, 1]) d.createFixture({ shape: pl.Box(.05, .1, V(e * 1.25, -.16)), density: .1, friction: .3 }); // 兩端的小擋板，球才不會滑掉
      this.world.createJoint(pl.RevoluteJoint({ enableLimit: true, lowerAngle: -.3 - lean, upperAngle: .3 - lean, enableMotor: true, maxMotorTorque: .05, motorSpeed: 0 }, body, d, V(x, y)));
      d.setUserData(item); item.parts.push(d);
    }
    this.items.push(item);
  }

  touch(c) {
    const A = c.getFixtureA(), B = c.getFixtureB();
    for (const [f, o] of [[A, B], [B, A]]) {
      const it = f.getBody().getUserData();
      if (it && this.n > 2 && o.getBody().isDynamic() && o.getBody().getUserData() !== it) it.hit = true; // 這個機關有派上用場
      const u = f.getUserData(), body = o.getBody();
      if (it?.type === 'seesaw' && it.parts.includes(f.getBody()) && body.isDynamic()) this.slams.push([it, body, body.getLinearVelocity().y]);
      if (!u || !body.isDynamic()) continue;
      if (u.button && !this.pressed) { this.pressed = true; u.button.down = true; this.events.push(['click', 1]); for (const g of this.gates) g.open = 0; }
      if (u.spring) this.springs.push([u.spring, body]);
      if (u.domino && o.getUserData()?.domino) this.events.push(['tick', .5]);
    }
  }

  step() {
    if (this.over) return;
    const V = planck.Vec2;
    for (const f of this.fans) {
      const dx = Math.cos(rad(f.a)), dy = Math.sin(rad(f.a));
      for (let b = this.world.getBodyList(); b; b = b.getNext()) {
        if (!b.isDynamic()) continue;
        const p = b.getPosition(), rx = p.x - f.x, ry = p.y - f.y, along = rx * dx + ry * dy, side = -rx * dy + ry * dx;
        if (along < .3 || along > FAN.reach || Math.abs(side) > FAN.half) continue;
        f.hit = true;
        const k = b.getMass() * FAN.push * (1 - along / FAN.reach), v = b.getLinearVelocity(), drag = b.getMass() * (-side * 8 - (-v.x * dy + v.y * dx) * 2);
        b.applyForceToCenter(V(dx * k - dy * drag, dy * k + dx * drag), true);
      }
    }
    for (const g of this.gates) if (g.open !== undefined) {
      g.open = Math.min(1, g.open + DT * 2.5);
      const v = g.open < 1 ? 1.6 * 2.5 : 0;
      g.body.setLinearVelocity(V(Math.sin(rad(g.a)) * v, -Math.cos(rad(g.a)) * v));
    }
    this.world.step(DT, 8, 4);
    for (const [s, body] of this.springs) {
      const nx = Math.sin(rad(s.a)), ny = -Math.cos(rad(s.a)), v = body.getLinearVelocity(), p = body.getPosition();
      if ((p.x - s.x) * nx + (p.y - s.y) * ny < .2) continue;
      const k = SPRING_SPEED - (v.x * nx + v.y * ny);
      body.setLinearVelocity(V(v.x + nx * k, v.y + ny * k)); body.setAwake(true);
      s.kick = 1; this.events.push(['boing', 1]);
    }
    this.springs.length = 0;
    for (const [s, body, vy] of this.slams) { // 重重掉在翹起來的那一邊，另一邊就會彈起來
      const side = body.getPosition().x - s.x, up = -Math.sin(s.parts[0].getAngle()) * Math.sign(side);
      if (vy < 2.5 || Math.abs(side) < .4 || up < .15) continue;
      s.slam = [Math.sign(side) * Math.min(7, vy), 5]; this.events.push(['thud', 1]);
    }
    this.slams.length = 0;
    for (const s of this.items) if (s.slam && s.slam[1]-- > 0) s.parts[0].setAngularVelocity(s.slam[0]);
    this.n++;
    let caught = false, moving = false;
    for (const { body } of this.balls) {
      const p = body.getPosition();
      for (const s of this.stars) if (!s.got && Math.hypot(p.x - s.x, p.y - s.y) < BALL_R + STAR_R) { s.got = true; this.events.push(['star', 1]); }
      if (Math.abs(p.x - this.goal[0]) < .5 && p.y - this.goal[1] > -.2 && p.y - this.goal[1] < .5) caught = true;
    }
    this.inGoal = caught ? this.inGoal + 1 : 0;
    if (this.inGoal > 15) { this.won = this.over = true; this.events.push(['win', 1]); return; }
    for (let b = this.world.getBodyList(); b && !moving; b = b.getNext()) {
      if (b.isDynamic() && b.isAwake()) { const v = b.getLinearVelocity(); moving = Math.hypot(v.x, v.y) + Math.abs(b.getAngularVelocity()) * .3 > .12; }
    }
    this.quiet = moving || this.gates.some(g => g.open > 0 && g.open < 1) ? 0 : this.quiet + 1;
    if (this.quiet > 45 || this.n > MAX_STEPS) this.over = true;
  }

  run() { while (!this.over) this.step(); return this; }
}

if (typeof module !== 'undefined') module.exports = { Sim, DT };
