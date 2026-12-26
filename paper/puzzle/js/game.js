'use strict';
const $ = id => document.getElementById(id);
const stage = $('stage'), ctx = stage.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k) { try { return localStorage.getItem(Isle.key('puzzle') + '.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(Isle.key('puzzle') + '.' + k, v); } catch { /* 不能儲存也能玩 */ } } };
const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pickOne = list => list[Math.floor(Math.random() * list.length)];
const ease = x => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

const PRAISE = ['好棒喔！', '找到了！', '放對了！', '好厲害！'];
const CELEBRATE = 3.8, LEAVE = 1.7;

// ---------- 畫面大小 ----------
// 橫放用 1200x800、直放用 800x1160 的座標，置中放大到整個螢幕
let view = { w: 1200, h: 800, k: 1, x: 0, y: 0, dpr: 1 };
function resize() {
  const W = innerWidth, H = innerHeight, tall = H > W, w = tall ? 800 : 1200, h = tall ? 1160 : 800;
  const k = Math.min(W / w, H / h), dpr = Math.min(devicePixelRatio || 1, 2);
  view = { w, h, k, x: (W - w * k) / 2, y: (H - h * k) / 2, dpr, W, H };
  stage.width = Math.round(W * dpr); stage.height = Math.round(H * dpr);
  layout();
}
const toStage = e => ({ x: (e.clientX - view.x) / view.k, y: (e.clientY - view.y) / view.k });

// ---------- 狀態 ----------
let mode = null;              // 'match' 找影子, 'build' 拼一拼
let phase = 'home';           // home, load, play, party, leave, rest
let clock = 0, since = 0;     // since: 這個階段開始的時間
let bg = null, paper = null;
let puzzle = null;            // { scene, objs, slots, pieces, tray }
let round = [], step = 0, finished = [], parade = null;
let idle = 0, bits = [], ticket = 0;
const rounds = { match: 0, build: 0 };
const queues = {};

const setPhase = p => { phase = p; since = clock; };

// ---------- 一局的內容 ----------
function planMatch() {
  // 第一局同一個場景的放一起，之後混著出
  if (rounds.match++ % 2 === 0) return shuffle(['meadow', 'road', 'sea', 'sky']).map(scene => ({ scene, names: shuffle(NAMES.filter(n => OBJECTS[n].scene === scene)) }));
  const mix = shuffle(NAMES);
  return shuffle(['meadow', 'road', 'sea', 'sky']).map((scene, i) => ({ scene, names: mix.slice(i * 3, i * 3 + 3) }));
}
function planBuild() {
  // 由 4 片、5 片到 6 片，全部輪過才重複
  return [4, 5, 6].map(count => {
    if (!queues[count]?.length) queues[count] = shuffle(NAMES.filter(n => SPRITES[n].length === count));
    const name = queues[count].pop();
    return { scene: OBJECTS[name].scene, names: [name] };
  });
}

async function start(which) {
  Isle.start();
  mode = which; round = which === 'match' ? planMatch() : planBuild(); step = 0; finished = [];
  $('home').hidden = true; $('rest').hidden = true; document.body.className = '';
  await nextPuzzle();
}

async function nextPuzzle() {
  const my = ++ticket, plan = round[step];
  setPhase('load'); puzzle = null; parade = null; bits = [];
  drawDots(); $('name').classList.remove('show');
  try {
    $('wait').hidden = false;
    const res = Math.min(1.5, view.k * view.dpr * (mode === 'match' ? .68 : 1.25));
    const [scene, ...objs] = await Promise.all([Art.load('bg-' + plan.scene), ...plan.names.map(n => Art.prepare(n, res))]);
    if (my !== ticket) return;
    bg = scene;
    puzzle = mode === 'match' ? makeMatch(objs) : makeBuild(objs[0]);
    $('wait').hidden = true;
  } catch (e) {
    if (my !== ticket) return;
    $('wait').textContent = '圖片沒有載入成功，請檢查網路後重新整理。';
    return;
  }
  layout(true); idle = 0; setPhase('play');
  if (mode === 'match') Sound.say(step ? '這些影子是誰呢？' : '把大家拖到一樣的影子上。');
  else Sound.say(step ? `來拼${OBJECTS[puzzle.objs[0].name].zh}。` : `把零件拖到影子上，拼出${OBJECTS[puzzle.objs[0].name].zh}。`);
}

const makePiece = (o, i) => ({ x: 0, y: 0, s: 1, wiggle: 0, order: i, miss: 0, held: null, slot: null, ...o });
function makeMatch(objs) {
  const slots = objs.map(obj => ({ key: obj.name, obj, cx: obj.cx, cy: obj.cy, w: obj.w, h: obj.h, piece: null, glow: 0 }));
  let order = shuffle(objs);
  // 避免每一個都剛好在自己的影子下面
  while (order.every((o, i) => o === objs[i])) order = shuffle(objs);
  return { objs, slots, pieces: order.map((obj, i) => makePiece({ key: obj.name, obj, cx: obj.cx, cy: obj.cy, w: obj.w, h: obj.h, label: OBJECTS[obj.name].zh }, i)) };
}
function makeBuild(obj) {
  const slots = obj.parts.map(part => ({ key: part.id, obj, part, cx: part.cx, cy: part.cy, w: part.w, h: part.h, piece: null, glow: 0 }));
  const pieces = shuffle(obj.parts).map((part, i) => makePiece({ key: part.id, obj, part, cx: part.cx, cy: part.cy, w: part.w, h: part.h, label: OBJECTS[obj.name].parts[part.id] }, i));
  return { objs: [obj], slots, pieces };
}

// ---------- 排版 ----------
function layout(fresh) {
  if (!puzzle) return;
  const tall = view.h > view.w, P = puzzle, n = P.pieces.length;
  let cells;
  if (mode === 'match') {
    P.scale = .62;
    P.slots.forEach((s, i) => { s.x = tall ? 212 : 205 + i * 395; s.y = tall ? 270 + i * 320 : 318; });
    P.tray = tall ? { x: 428, y: 108, w: 352, h: 1030 } : { x: 20, y: 520, w: 1160, h: 262 };
    cells = P.pieces.map((_, i) => tall ? { x: 604, y: 281 + i * 342, w: 320, h: 310 } : { x: 213 + i * 387, y: 651, w: 350, h: 236 });
  } else {
    P.scale = tall ? 1.18 : 1.16;
    const o = P.objs[0], ox = tall ? 400 : 385, oy = tall ? 400 : 440;
    for (const s of P.slots) { s.x = ox + (s.cx - o.cx) * P.scale; s.y = oy + (s.cy - o.cy) * P.scale; }
    P.tray = tall ? { x: 20, y: 730, w: 760, h: 412 } : { x: 764, y: 96, w: 416, h: 686 };
    const cols = tall ? 3 : 2, rows = Math.ceil(n / cols), cw = P.tray.w / cols, ch = P.tray.h / rows;
    cells = P.pieces.map((_, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
      return { x: P.tray.x + P.tray.w / 2 + (i % cols - (inRow - 1) / 2) * cw, y: P.tray.y + (row + .5) * ch, w: cw - 26, h: Math.min(ch - 26, 210) };
    });
  }
  P.pieces.forEach((p, i) => {
    const c = cells[i];
    p.home = { x: c.x, y: c.y, s: Math.min(c.w / p.w, c.h / p.h, P.scale), w: c.w, h: c.h };
    if (p.slot) { p.x = p.slot.x; p.y = p.slot.y; p.s = P.scale; }
    else if (fresh === true) { p.x = p.home.x; p.y = p.home.y + 500; p.s = p.home.s; }
  });
}

// ---------- 拖曳，兩個小朋友可以同時拖 ----------
stage.addEventListener('pointerdown', e => {
  if (phase !== 'play') return;
  const q = toStage(e), hits = puzzle.pieces.filter(p => !p.slot && p.held === null && Math.abs(q.x - p.home.x) < p.home.w / 2 + 12 && Math.abs(q.y - p.home.y) < p.home.h / 2 + 12);
  const p = hits.sort((a, b) => Math.hypot(q.x - a.x, q.y - a.y) - Math.hypot(q.x - b.x, q.y - b.y))[0];
  if (!p) return;
  try { stage.setPointerCapture(e.pointerId); } catch { /* 有些瀏覽器不支援 */ }
  // 手指放在零件稍微偏下的地方，才不會整個被手遮住
  p.held = e.pointerId; p.to = { x: q.x, y: q.y - 24 }; p.moved = false; p.from = q;
  idle = 0; Sound.pick(); Sound.say(p.label);
});
stage.addEventListener('pointermove', e => {
  const p = puzzle?.pieces.find(p => p.held === e.pointerId);
  if (!p || phase !== 'play') return;
  const q = toStage(e);
  p.to = { x: q.x, y: q.y - 24 }; idle = 0;
  if (Math.hypot(q.x - p.from.x, q.y - p.from.y) > 14) p.moved = true;
});
function drop(e) {
  const p = puzzle?.pieces.find(p => p.held === e.pointerId);
  if (!p) return;
  p.held = null; idle = 0;
  if (phase !== 'play') return;
  p.x = p.to.x; p.y = p.to.y;
  const reach = mode === 'match' ? 185 : Math.max(95, Math.min(p.w, p.h) * puzzle.scale * .55);
  const s = e.type === 'pointerup' && nearest(p);
  if (s && Math.hypot(s.x - p.x, s.y - p.y) < reach) return place(p, s);
  if (!p.moved) { p.wiggle = 1; return; }
  const T = puzzle.tray, away = p.x < T.x || p.x > T.x + T.w || p.y < T.y || p.y > T.y + T.h;
  Sound.back();
  if (away && ++p.miss >= 2) { if (s) s.glow = 2.4; Sound.say('看看亮亮的影子。'); }
  else if (away) Sound.say('再找找看。');
}
stage.addEventListener('pointerup', drop);
stage.addEventListener('pointercancel', drop);

const nearest = p => puzzle.slots.filter(s => !s.piece && s.key === p.key).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];

function place(p, s) {
  p.slot = s; s.piece = p; p.held = null; p.landed = clock;
  const done = puzzle.slots.filter(s => s.piece).length;
  Sound.snap(done - 1); burst(s.x, s.y, 10);
  const all = done === puzzle.slots.length;
  if (mode === 'match') {
    const o = OBJECTS[p.key];
    showName(o); Sound.call(o.call); Sound.say(`${o.zh}！${all ? '' : pickOne(PRAISE)}`, o.en);
  }
  if (all) party();
}

function party() {
  finished.push(...puzzle.objs.map(o => o.name));
  setPhase('party'); drawDots();
  Sound.cheer(); burst(view.w / 2, view.h * .3, 60);
  if (mode === 'build') { const o = OBJECTS[puzzle.objs[0].name]; showName(o); Sound.call(o.call); Sound.say(`拼好了！${o.zh}！`, o.en); }
}

let nameTimer;
function showName(o) {
  const small = document.createElement('small'); small.lang = 'en'; small.textContent = o.en;
  $('name').replaceChildren(o.zh, small); $('name').classList.add('show');
  clearTimeout(nameTimer); nameTimer = setTimeout(() => $('name').classList.remove('show'), 3200);
}
function drawDots() {
  const count = step + (phase === 'party' ? 1 : 0);
  $('dots').replaceChildren(...round.map((_, i) => { const d = document.createElement('i'); if (i < count) d.className = 'done'; return d; }));
}

// ---------- 休息 ----------
async function rest() {
  Isle.done(); Isle.rest();
  const my = ++ticket, big = finished.length < 6;
  setPhase('load'); puzzle = null;
  let objs = [], scene = bg;
  try { [scene, ...objs] = await Promise.all([Art.load('bg-meadow'), ...finished.map(n => Art.prepare(n, Math.min(1, view.k * view.dpr * .55)))]); } catch { /* 沒有遊行也可以休息 */ }
  if (my !== ticket) return;
  bg = scene; setPhase('rest');
  parade = { objs, scale: big ? .62 : .46, gap: big ? 420 : 310, speed: big ? 190 : 330 };
  $('rest').hidden = false; $('again').disabled = true;
  Sound.say('大家都出來玩了！眼睛休息一下，看看窗外遠遠的地方，喝一口水。');
}

function home() {
  Isle.rest();
  ++ticket; Sound.hush(); setPhase('home'); puzzle = null; parade = null; bits = [];
  $('rest').hidden = true; $('wait').hidden = true; $('home').hidden = false; $('name').classList.remove('show');
  document.body.className = 'at-home';
  Art.load('bg-meadow').then(img => { if (phase === 'home') bg = img; }).catch(() => {});
}

// ---------- 每一格 ----------
function burst(x, y, count) {
  if (calm) return;
  const colors = ['#d9503f', '#f3bf4f', '#2f8f95', '#e98a8f', '#fffaf0', '#4a7fa8'];
  for (let i = 0; i < count; i++) { const a = Math.random() * 6.28, v = 120 + Math.random() * 420; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220, r: Math.random() * 6, vr: (Math.random() - .5) * 10, size: 9 + Math.random() * 12, color: pickOne(colors), life: 1.6 + Math.random() }); }
}

function update(dt) {
  clock += dt;
  for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 620 * dt; b.vx *= 1 - dt; b.r += b.vr * dt; b.life -= dt; }
  bits = bits.filter(b => b.life > 0);
  if (puzzle) {
    const quick = 1 - Math.exp(-dt * 22), slow = 1 - Math.exp(-dt * 9);
    for (const p of puzzle.pieces) {
      const goal = p.slot ? { x: p.slot.x, y: p.slot.y, s: puzzle.scale } : p.held !== null ? { ...p.to, s: puzzle.scale } : p.home, f = p.held !== null || p.slot ? quick : slow;
      p.x += (goal.x - p.x) * f; p.y += (goal.y - p.y) * f; p.s += (goal.s - p.s) * f;
      p.wiggle = Math.max(0, p.wiggle - dt * .8);
      if (p.held !== null && p.moved && phase === 'play') {
        // 已經拖得很準，不用放手也會吸住
        const s = nearest(p);
        if (s && Math.hypot(s.x - p.x, s.y - p.y) < 26) place(p, s);
        else if (s && p.miss >= 2) s.glow = Math.max(s.glow, .6);
      }
    }
    for (const s of puzzle.slots) s.glow = Math.max(0, s.glow - dt);
  }
  const t = clock - since;
  if (phase === 'play') {
    idle += dt;
    if (idle > 8) {
      idle = 0;
      const p = pickOne(puzzle.pieces.filter(p => !p.slot && p.held === null));
      if (p) { p.wiggle = 1.6; nearest(p).glow = 2.4; Sound.say(`${p.label}要放在哪裡呢？`); }
    }
  } else if (phase === 'party' && t > CELEBRATE) setPhase('leave');
  else if (phase === 'leave' && t > LEAVE) { if (++step < round.length) nextPuzzle(); else rest(); }
  else if (phase === 'rest' && t > 7) $('again').disabled = false;
}

// 拼好後離場的位移
function leaving(exit, t) {
  const d = Math.max(0, t) ** 2 * 900;
  if (exit === 'rise') return { x: 0, y: -d };
  if (exit === 'fly') return { x: d, y: -d * .35, r: -.12 * Math.min(1, t * 2) };
  return { x: d, y: 0 };
}

function draw() {
  const g = ctx, { w, h, k, x, y, dpr, W, H } = view;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#6d9f71'; g.fillRect(0, 0, W, H);
  if (bg) { const c = Math.max(W / 1600, H / 1200); g.drawImage(bg, (W - 1600 * c) / 2, (H - 1200 * c) / 2, 1600 * c, 1200 * c); }
  g.setTransform(dpr * k, 0, 0, dpr * k, dpr * x, dpr * y);
  if (puzzle) drawPuzzle(g);
  if (parade) drawParade(g, w, h, x / k);
  for (const b of bits) { g.save(); g.globalAlpha = Math.min(1, b.life * 2); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(b.r * 2)); g.fillStyle = b.color; g.fillRect(-b.size / 2, -b.size / 2, b.size, b.size); g.restore(); }
}

function drawTray(g) {
  const T = puzzle.tray, t = clock - since;
  // 拼好後紙張往外滑走
  const out = phase === 'party' ? ease(t * 1.6) : phase === 'leave' ? 1 : 0;
  if (out === 1) return;
  const side = mode === 'match' ? view.h > view.w : view.h < view.w;
  g.save();
  g.translate(side ? out * 700 : 0, side ? 0 : out * 700);
  g.save(); g.shadowColor = 'rgba(29,20,48,.45)'; g.shadowBlur = 12 * view.k * view.dpr; g.shadowOffsetX = 5 * view.k * view.dpr; g.shadowOffsetY = 8 * view.k * view.dpr;
  g.beginPath(); g.roundRect ? g.roundRect(T.x, T.y, T.w, T.h, 36) : g.rect(T.x, T.y, T.w, T.h);
  g.fillStyle = '#f8e6c8'; g.fill(); g.restore();
  if (paper) { g.translate(T.x, T.y); g.beginPath(); g.roundRect ? g.roundRect(0, 0, T.w, T.h, 36) : g.rect(0, 0, T.w, T.h); g.fillStyle = paper; g.fill(); }
  g.restore();
}

function drawPuzzle(g) {
  const P = puzzle, t = clock - since;
  drawTray(g);
  if (mode === 'match') {
    for (const s of P.slots) {
      if (s.piece) continue;
      const beat = s.glow > 0 ? 1 + .05 * Math.sin(clock * 9) : 1;
      if (s.glow > 0) halo(g, s);
      Art.at(g, s.x, s.y, P.scale * beat, s.cx, s.cy, () => Art.shadow(g, s.obj));
    }
    for (const s of P.slots) if (s.piece) {
      const age = clock - s.piece.landed, i = P.slots.indexOf(s);
      moving(g, s.obj, s.piece.x, s.piece.y, s.piece.s, age, phase === 'leave' ? t - i * .15 : 0);
    }
  } else {
    const obj = P.objs[0];
    if (phase === 'play') {
      for (const s of P.slots) {
        if (s.glow > 0 && !s.piece) halo(g, s);
        if (s.piece) { const p = s.piece, pop = 1 + .1 * Math.max(0, 1 - (clock - p.landed) * 4); Art.at(g, p.x, p.y, p.s * pop, s.cx, s.cy, () => Art.part(g, obj, s.part, 0, 0)); }
        else Art.at(g, s.x, s.y, P.scale * (s.glow > 0 ? 1 + .04 * Math.sin(clock * 9) : 1), s.cx, s.cy, () => Art.slot(g, s.part));
      }
    } else {
      const center = view.h > view.w ? 0 : phase === 'leave' ? 1 : ease(t * 1.6);   // 紙張滑走後移到正中間
      const base = P.slots[0], x = base.x + (obj.cx - base.cx) * P.scale, y = base.y + (obj.cy - base.cy) * P.scale;
      moving(g, obj, x + (view.w / 2 - x) * center, y, P.scale, t, phase === 'leave' ? t : 0);
    }
  }
  for (const p of P.pieces.filter(p => !p.slot).sort((a, b) => (a.held !== null) - (b.held !== null))) {
    const r = Math.sin(clock * 14) * .09 * Math.min(1, p.wiggle), lift = p.held !== null ? 1.05 : 1;
    Art.at(g, p.x, p.y, p.s * lift, p.cx, p.cy, () => p.part ? Art.part(g, p.obj, p.part, 0, 0) : Art.whole(g, p.obj), r);
  }
}

function halo(g, s) {
  const r = Math.max(s.w, s.h) * puzzle.scale * .62 + 30, c = g.createRadialGradient(s.x, s.y, r * .2, s.x, s.y, r);
  c.addColorStop(0, 'rgba(255,243,204,.95)'); c.addColorStop(.6, 'rgba(255,233,160,.6)'); c.addColorStop(1, 'rgba(255,233,160,0)');
  g.fillStyle = c; g.beginPath(); g.arc(s.x, s.y, r, 0, 7); g.fill();
}

// 活過來的角色。age: 動了多久，gone: 離場多久
function moving(g, obj, x, y, scale, age, gone) {
  const exit = OBJECTS[obj.name].exit, power = Math.min(1, age * 2) * (calm ? .3 : 1), b = BODY[exit](age), l = leaving(exit, gone);
  Art.at(g, x + l.x, y + (b.y || 0) * power * scale + l.y, scale, obj.cx, obj.cy, () => Art.whole(g, obj, age, power), (b.r || 0) * power + (l.r || 0));
}

function drawParade(g, w, h, side) {
  const { objs, scale, gap, speed } = parade, t = clock - since, span = Math.max(objs.length * gap, w + side * 2 + gap);
  objs.forEach((obj, i) => {
    const gone = t * speed - i * gap;
    if (gone < 0) return;
    const x = gone % span - side - gap / 2;
    const y = h * .84 - (obj.y + obj.h - obj.cy) * scale + (i % 2 ? 40 : 0);
    moving(g, obj, x, y, scale, t + i, 0);
  });
}

// ---------- 首頁的兩張卡片 ----------
async function covers() {
  const card = async (id, scene, names, paint) => {
    const g = $(id).querySelector('canvas').getContext('2d');
    const [img, ...objs] = await Promise.all([Art.load('bg-' + scene), ...names.map(n => Art.prepare(n, .9))]);
    g.drawImage(img, 0, 200, 1600, 1067, 0, 0, 720, 480); paint(g, ...objs);
  };
  await Promise.all([
    card('match', 'meadow', ['elephant'], (g, o) => {
      Art.at(g, 230, 250, .66, o.cx, o.cy, () => Art.shadow(g, o));
      Art.at(g, 500, 270, .66, o.cx, o.cy, () => Art.whole(g, o), -.07);
    }),
    card('build', 'road', ['firetruck'], (g, o) => Art.at(g, 360, 262, .8, o.cx, o.cy, () => {
      const off = { ladder: [-6, -44, -.06], siren: [44, -34, .2] };
      o.parts.forEach((p, i) => {
        const m = off[p.id] || (i === 5 ? [36, 44, 0] : null);
        Art.slot(g, p);
        if (!m) Art.part(g, o, p, 0, 0);
      });
      o.parts.forEach((p, i) => { const m = off[p.id] || (i === 5 ? [36, 44, 0] : null); if (m) Art.at(g, p.cx + m[0], p.cy + m[1], 1, p.cx, p.cy, () => Art.part(g, o, p, 0, 0), m[2]); });
    })),
  ]);
}

// ---------- 按鈕 ----------
$('match').onclick = () => start('match');
$('build').onclick = () => start('build');
$('again').onclick = () => start(mode);
$('end').onclick = $('back').onclick = home;
const showMute = () => $('mute').setAttribute('aria-pressed', Sound.muted);
$('mute').onclick = () => { Sound.muted = !Sound.muted; store.set('muted', Sound.muted ? '1' : ''); if (Sound.muted) Sound.hush(); else Sound.tone(784, .2); showMute(); };
Sound.muted = store.get('muted') === '1'; showMute();
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
addEventListener('resize', resize);

let last = 0, running = true;
function frame(now) {
  if (running) { update(Math.min(.05, (now - last) / 1000)); draw(); }
  last = now; requestAnimationFrame(frame);
}
resize(); home();
$('wait').hidden = false;
covers().then(() => { $('wait').hidden = true; }, () => { $('wait').textContent = '圖片沒有載入成功，請檢查網路後重新整理。'; });
Art.load('paper').then(img => { paper = ctx.createPattern(img, 'repeat'); }).catch(() => {});
requestAnimationFrame(frame);
