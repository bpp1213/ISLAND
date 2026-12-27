const $ = id => document.getElementById(id);
const L = Logic, TAU = Math.PI * 2;
const canvas = $('stage'), g = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const rand = (a, b) => a + Math.random() * (b - a), pick = list => list[Math.floor(Math.random() * list.length)];
const follow = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// ── 圖片 ──
const art = {};
for (const n of 'sky tile-hills tile-trees tile-ground tile-front sand-top sand-mid pit lab stand rock rock-1 rock-2 chip egg egg-top egg-low ammonite amber fernstone worm brush hammer leaf meat heart star spark dust moon'.split(' ')) { const im = art[n] = new Image(); im.src = `img/${n}.webp`; }
const has = n => art[n].naturalWidth > 0;
const LARGE = /^(sky|tile|sand|pit|lab|stand)/;
const size = n => { const k = LARGE.test(n) ? 1 : 1.5; return [art[n].naturalWidth / k, art[n].naturalHeight / k]; };
function put(n, x, y, s = 1, r = 0, alpha = 1) { // 以圖片中心為準
  if (!has(n) || s <= 0 || alpha <= 0) return;
  const [w, h] = size(n);
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y);
  if (r) g.rotate(r);
  g.drawImage(art[n], -w * s / 2, -h * s / 2, w * s, h * s);
  g.restore();
}
function cover(n, w, h, anchor = .5) {
  if (!has(n)) return;
  const [iw, ih] = size(n), s = Math.max(w / iw, h / ih);
  g.drawImage(art[n], (w - iw * s) / 2, (h - ih * s) * anchor, iw * s, ih * s);
}

// ── 存檔：聲音、難度、挖到過的恐龍 ──
const KEY = Isle.key('dino'), ORDER = Object.keys(L.DINOS);
let save = { muted: false, level: 'little', found: [] };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* 沒有存檔也能玩 */ }
if (!L.LEVELS[save.level]) save.level = 'little';
save.found = ORDER.filter(n => Array.isArray(save.found) && save.found.includes(n));
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 無法存檔時略過 */ } };

// ── 狀態 ──
let mode = 'cover', modeT = 0, clock = 0, idle = 0, trips = 0, scroll = 0, speed = 0;
let view = { s: 1, ox: 0, oy: 0, w: 1200, h: 800, top: 90 };
let hero = null, dig = null, build = null, trip = null, herd = [], bits = [], prints = [], trans = null;
const pointers = new Map();

function show(screen) { document.body.dataset.screen = screen; pointers.clear(); }
function enter(name) { mode = name; modeT = 0; idle = 0; layout(); }
function talk(text, ...spoken) { $('line').textContent = text; if (text || spoken.length) Sound.say(...(spoken.length ? spoken : [text])); }
function wipe(next, need = () => true) { if (!trans) trans = { t: 0, next, need }; } // 圓形的紙洞關起來再打開

// ── 版面：畫面座標短邊固定 800，長邊隨螢幕 ──
function layout() {
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (W * H)));
  const base = mode === 'dig' && dig ? [dig.w, dig.h] : W >= H ? [1200, 800] : [800, 1200];
  const s = Math.min(W / base[0], H / base[1]);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  view = { s, dpr, ox: 0, oy: 0, w: W / s, h: H / s, top: (Math.min(H, W) <= 480 ? 64 : 92) / s };
  if (mode === 'dig' && dig) { view.ox = (view.w - dig.w) / 2; view.oy = (view.h - dig.h) / 2; }
}
const tall = () => view.h > view.w;

// ── 主角 ──
const newHero = (name, more) => ({ name, x: 0, y: 0, s: 1, flip: 1, phase: 0, amp: 0, skin: 1, eyes: true, jumpT: 9, roarT: 9, eatT: 9, blinkT: rand(1, 4), lidT: 9, shake: 0, baby: false, asleep: false, ...more });
function roar(q) { q.roarT = 0; if (q.baby) Sound.peep(); else Sound.roar(L.DINOS[q.name].pitch); }
function jump(q) { if (q.jumpT > .6) { q.jumpT = 0; Sound.jump(); } }
function moveHero(q, dt, stride = 5.2) {
  const before = Math.floor(q.phase / Math.PI);
  if (q.amp > .02) q.phase += dt * stride * (q.baby ? 1.8 : 1);
  if (q.amp > .15 && Math.floor(q.phase / Math.PI) !== before && !q.baby) q.stepped = true;
  q.jumpT += dt; q.roarT += dt; q.eatT += dt; q.lidT += dt; q.blinkT -= dt;
  if (q.blinkT < 0) { q.blinkT = rand(2, 5); q.lidT = 0; }
}
function drawHero(q) {
  const j = clamp(q.jumpT / .6, 0, 1), up = Math.sin(j * Math.PI) * 120 * q.s, still = calm.matches ? 0 : 1;
  const r = q.roarT < 1.1 ? Math.sin(clamp(q.roarT / 1.1, 0, 1) * Math.PI) : 0, chew = q.eatT < .9 ? Math.abs(Math.sin(q.eatT * 10)) * .8 : 0;
  const wait = q.gape || 0, breath = Math.sin(clock * 2 + q.s * 9) * still;
  g.save();
  g.globalAlpha *= .22;
  g.fillStyle = '#1d1430';
  g.beginPath(); g.ellipse(q.x, q.y + 4, 300 * q.s * (1 - j * (1 - j)), 26 * q.s, 0, 0, TAU); g.fill();
  g.restore();
  Rig.draw(g, q.name, {
    ...q, x: q.x + (q.shake && still ? Math.sin(clock * 60) * q.shake : 0), y: q.y - up,
    lid: q.asleep || q.lidT < .14, jaw: Math.max(r, chew, wait),
    head: -r * .16 + breath * .02 + (q.amp > .02 ? Math.sin(q.phase * 2) * .025 : 0) + (q.asleep ? .22 : 0),
    neck: -r * .05 + breath * .012 + (q.asleep ? .5 : 0), tail: Math.sin(clock * 3 + 1) * .05 * still + r * .1,
    squash: (j > 0 && j < 1 ? Math.max(0, .08 - Math.sin(j * Math.PI) * .12) : breath * .006),
  });
}
const hitHero = (q, p) => { const [, y1] = Rig.place(q, [0, 60]); return Math.abs(p.x - q.x) < 470 * q.s && p.y > y1 - 20 && p.y < q.y + 30; };

// ── 小碎片 ──
const burst = (n, x, y, count, power, more = {}) => { for (let i = 0; i < count; i++) { const a = rand(0, TAU), v = rand(.4, 1) * power; bits.push({ n, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * .3, g: 0, r: rand(0, TAU), spin: rand(-3, 3), s: rand(.3, .7), t: 0, life: rand(.5, 1), ...more }); } };
function drawBits() { for (const b of bits) { const k = b.t / b.life; put(b.n, b.x, b.y, b.s * (b.grow ? .4 + k * .8 : 1 - k * .4), b.r, 1 - k * k); } }

// ── 恐龍的世界 ──
const groundY = () => mode === 'cover' || mode === 'end' ? (tall() ? view.h * .6 : view.h * .8) : mode === 'park' ? view.h * .52 : view.h * .72;
function strip(n, y, s, x) { // 無縫橫帶
  if (!has(n)) return;
  const [iw, ih] = size(n), w = iw * s;
  for (let k = -((x % w) + w) % w - 1; k < view.w; k += w - .5) g.drawImage(art[n], k, y, w, ih * s);
}
function drawWorld() {
  const y = groundY(), k = Math.max(1, view.h / 1100);
  cover('sky', view.w, view.h, 0);
  strip('tile-hills', y - 350 * k, k, scroll * .12);
  strip('tile-trees', y - 520 * k, k, scroll * .45);
  g.fillStyle = '#edcf94';
  g.fillRect(0, y + 300, view.w, view.h);
  strip('tile-ground', y - 40, Math.max(1, (view.h - y + 60) / 460), scroll);
  g.fillStyle = 'rgba(120,76,44,.3)';
  for (const p of prints) { g.beginPath(); g.ellipse(p.x - scroll, p.y, p.r, p.r * .36, 0, 0, TAU); g.fill(); }
}
const drawFront = () => strip('tile-front', view.h - 150, .8, scroll * 1.5);

// ── 封面 ──
function coverScreen() {
  Isle.rest();
  Sound.music(false);
  window.speechSynthesis?.cancel();
  bits = []; prints = []; dig = build = trip = null;
  hero = newHero('trex', { amp: .42 });
  $('park').hidden = !save.found.length;
  $('next').hidden = true;
  $('line').textContent = '';
  show('cover'); enter('cover');
}
function stageRight(q, dt) { // 封面和結尾：恐龍站在按鈕旁邊
  const s = tall() ? Math.min(view.w * .84 / 1000, view.h * .36 / 700) : Math.min(view.w * .5 / 1000, view.h * .66 / 700);
  const to = { x: tall() ? view.w / 2 : view.w * .715, y: groundY() + 50, s };
  for (const k of ['x', 'y', 's']) q[k] = q[k] && dt < 1 ? follow(q[k], to[k], 4, dt) : to[k];
}

// ── 選恐龍 ──
function choose() {
  Isle.rest();
  hero = null; bits = []; prints = [];
  show('choose'); enter('choose');
  $('line').textContent = '';
  Sound.say('今天要挖誰？');
  const box = $('cards');
  box.innerHTML = '';
  for (const name of ORDER) {
    const found = save.found.includes(name), b = document.createElement('button'), c = document.createElement('canvas');
    b.type = 'button';
    b.className = found ? 'found' : '';
    c.width = 600; c.height = 396;
    b.append(c, L.DINOS[name].name);
    b.addEventListener('click', () => { Sound.tap(); Sound.say(L.DINOS[name].name); startDig(name); });
    box.append(b);
    const paint = () => { const k = c.getContext('2d'); k.clearRect(0, 0, 600, 396); Rig.draw(k, name, { x: 300, y: 380, s: .57, skin: found ? 1 : 0, eyes: found }); };
    if (Rig.ready(name)) paint(); else Rig.load(name).addEventListener('load', paint, { once: true });
  }
}

// ── 挖化石 ──
const stamps = Array.from({ length: 4 }, () => { // 邊緣像撕紙的刷痕
  const c = document.createElement('canvas'), k = c.getContext('2d'), n = 22;
  c.width = c.height = 200;
  k.beginPath();
  for (let i = 0; i < n; i++) { const a = i / n * TAU, r = rand(84, 98); k.lineTo(100 + Math.cos(a) * r, 100 + Math.sin(a) * r); }
  k.fill();
  return c;
});
function layer(n, w, h, q) {
  const c = document.createElement('canvas'), k = c.getContext('2d');
  c.width = Math.ceil(w * q); c.height = Math.ceil(h * q);
  k.scale(q, q);
  if (n) sandInto(k, n, w, h); else { k.fillStyle = '#1d1430'; k.fillRect(0, 0, w, h); }
  return { c, k };
}
function sandInto(k, n, w, h) { // 直式畫面把沙紋轉九十度
  k.save();
  if (h > w) { k.translate(w, 0); k.rotate(Math.PI / 2); [w, h] = [h, w]; }
  const [iw, ih] = size(n), s = Math.max(w / iw, h / ih);
  k.drawImage(art[n], (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s);
  k.restore();
}
const TRAY = 150;
function startDig(name) {
  Isle.start();
  Rig.load(name);
  wipe(() => {
    dig = null; build = null; hero = null; bits = []; prints = [];
    enter('dig');
    const { w, h, top } = view, level = save.level, rule = L.LEVELS[level], treasures = ['egg', ...L.shuffle(['ammonite', 'amber', 'fernstone', 'worm'], Math.random).slice(0, rule.treasures)];
    const bones = L.wanted(name, level).map(id => { const [, , bw, bh] = Rig.box(name, id), m = Math.max(bw, bh), s = Math.max(.66, Math.min(1.1, 150 / m)); return { id, kind: 'bone', w: bw * s, h: bh * s, s }; });
    const extras = treasures.map(id => { const [tw, th] = size(id), s = 118 / Math.max(tw, th) * L.TREASURES[id].size; return { id, kind: 'treasure', w: tw * s, h: th * s, s }; });
    const all = [...bones, ...extras], at = L.scatter(all, { x: 34, y: top, w: w - 68, h: h - top - TRAY - 24 });
    const items = all.map((q, i) => {
      const s = q.s * at[i].k, { x, y } = at[i], pts = [];
      if (q.kind === 'bone') Rig.points(name, q.id).forEach((v, n) => pts.push(v * s + (n % 2 ? y : x)));
      else for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) if (u * u + v * v < 6) pts.push(x + u * q.w * at[i].k * .18, y + v * q.h * at[i].k * .18);
      return { id: q.id, kind: q.kind, x, y, s, rot: 0, points: pts };
    });
    const q = Math.min(1.3, view.s * view.dpr);
    dig = { ...L.createDig(items, level), name, level, w, h, top: layer('sand-top', w, h, q), mid: layer('sand-mid', w, h, q), topShade: layer('', w, h, q / 2), midShade: layer('', w, h, q / 2), slots: [], glintT: 1, nag: 0, endT: 0 };
    dig.slots = traySlots([...bones.map(b => b.id), ...treasures], bones.length);
    layout();
    show('dig');
    talk('用手指刷開沙子！', '化石藏在沙子裡，用手指刷一刷！');
  }, () => Rig.ready(name) && ['sand-top', 'sand-mid', 'pit', 'egg', 'ammonite', 'amber', 'fernstone', 'worm'].every(has));
}
// 下方的收藏盤：骨頭格子大，寶物格子小
function traySlots(ids, bones, w = view.w, h = view.h) {
  const wide = Math.min(w - 40, 190 * bones + 120 * (ids.length - bones) + 30), unit = (wide - 30) / (bones + (ids.length - bones) * .62);
  let x = (w - wide) / 2 + 15;
  const slots = ids.map((id, i) => { const sw = i < bones ? unit : unit * .62, q = { id, bone: i < bones, x: x + sw / 2, y: h - TRAY / 2 - 6, w: sw - 12, h: TRAY - 34, full: false, pop: 9 }; x += sw; return q; });
  slots.frame = [(w - wide) / 2, h - TRAY, wide, TRAY - 12];
  return slots;
}
const slotScale = (name, q) => { const [, , w, h] = q.bone ? Rig.box(name, q.id) : [0, 0, ...size(q.id)]; return Math.min((q.w - 6) / w, (q.h - 6) / h); };
function paperBox(x, y, w, h) {
  g.save();
  g.shadowColor = 'rgba(29,20,48,.45)'; g.shadowBlur = 14 * view.s * view.dpr; g.shadowOffsetY = 6 * view.s * view.dpr;
  g.fillStyle = '#c99b6a';
  g.beginPath(); g.roundRect(x, y, w, h, 30); g.fill();
  g.restore();
}
function drawTray(name, slots) {
  paperBox(...slots.frame);
  for (const q of slots) {
    g.fillStyle = '#8e6248';
    g.beginPath(); g.roundRect(q.x - q.w / 2, q.y - q.h / 2, q.w, q.h, 20); g.fill();
    const s = slotScale(name, q), pop = q.pop < .4 ? 1 + Math.sin(q.pop / .4 * Math.PI) * .25 : 1;
    if (q.full && q.hide) continue;
    if (q.bone && q.full) Rig.drawPiece(g, name, q.id, q.x, q.y, s * pop);
    else if (q.bone) { const c = Rig.ghost(name, q.id, '#6d4836'); if (c) g.drawImage(c, q.x - c.width * s / 2, q.y - c.height * s / 2, c.width * s, c.height * s); }
    else if (q.full) put(q.id, q.x, q.y, s * pop);
    else { g.fillStyle = '#6d4836'; g.beginPath(); g.ellipse(q.x, q.y, q.w * .3, q.w * .34, 0, 0, TAU); g.fill(); }
  }
}
function erase(x, y, r) {
  const cut = (k, rr) => { k.globalCompositeOperation = 'destination-out'; k.drawImage(pick(stamps), x - rr, y - rr, rr * 2, rr * 2); };
  cut(dig.top.k, r); cut(dig.topShade.k, r); cut(dig.mid.k, r * .74); cut(dig.midShade.k, r * .74);
}
function strike(rock, p) {
  p.hitT = 0; rock.t = 0; idle = 0;
  const open = L.hitRock(rock);
  burst('chip', p.x, p.y, open ? 12 : 4, open ? 420 : 240, { g: 900, s: open ? .7 : .35, life: .8 });
  if (open) { Sound.crumble(); talk('石頭打開了！'); erase(rock.x, rock.y, 76); } else Sound.knock();
}
function dust(p, dist) {
  p.run = (p.run || 0) + dist;
  if (p.run > 46) { p.run = 0; Sound.sweep(); bits.push({ n: 'dust', x: p.x + rand(-30, 30), y: p.y + rand(-20, 20), vx: rand(-90, 90), vy: rand(-120, -20), g: 160, r: rand(0, TAU), spin: rand(-3, 3), s: rand(.2, .45), t: 0, life: .6 }); }
}
function brushAt(p, x, y, dist) {
  if (y > dig.h - TRAY || dig.endT) return;
  const rock = L.rockAt(dig, x, y);
  if (rock) { if (p.hitT > .42) strike(rock, p); return; }
  idle = 0;
  const r = dig.rule.brush;
  erase(x, y, r);
  dust(p, dist);
  for (const q of L.sweep(dig, x, y, r * .74)) {
    q.t = 0;
    const info = q.kind === 'bone' ? L.PIECES[q.id] : L.TREASURES[q.id];
    if (q.kind === 'bone') Sound.found(); else Sound.treasure();
    burst('spark', q.x, q.y, 10, 330, { life: .9 });
    talk(q.kind === 'bone' ? `找到${info.name}了！` : `${info.name}！`);
  }
}
function tickDig(dt) {
  for (const p of pointers.values()) { p.hitT = (p.hitT ?? 9) + dt; if (p.down) brushAt(p, p.x, p.y, dt * 90); }
  for (const r of dig.rocks) r.t = (r.t ?? 9) + dt;
  for (const q of dig.items) {
    if (!q.found) continue;
    if (q.t < .4) for (let i = 0; i < 5; i++) { const n = Math.floor(Math.random() * q.points.length / 2) * 2; erase(q.points[n], q.points[n + 1], 48); } // 把旁邊剩下的沙撥開
    q.t += dt;
    const slot = dig.slots.find(k => k.id === q.id);
    if (q.t > 1.7 && !slot.full) { slot.full = true; slot.pop = 0; Sound.snap(); }
  }
  dig.slots.forEach(q => { q.pop += dt; });
  idle += dt;
  const next = L.nextHidden(dig);
  dig.glintT -= dt;
  if (next && dig.glintT < 0) { // 沙子上偶爾閃一下，提示埋在哪裡
    const hidden = dig.items.filter(q => !q.found), q = idle > 6 ? next : pick(hidden);
    dig.glintT = idle > 6 ? .5 : dig.level === 'little' ? 1.4 : 3;
    bits.push({ n: 'spark', x: q.x + rand(-40, 40), y: q.y + rand(-30, 30), vx: 0, vy: 0, g: 0, r: 0, spin: 1, s: idle > 6 ? .9 : .5, t: 0, life: 1 });
  }
  if (next && idle > 7 && clock - dig.nag > 9) { dig.nag = clock; talk(L.rockAt(dig, next.x, next.y) ? '點一點石頭，把它敲開！' : '亮亮的地方，刷刷看！'); }
  if (L.dug(dig) && !dig.endT && dig.items.every(q => !q.found || q.t > 1.7)) { dig.endT = clock; pointers.clear(); Sound.tada(); talk('化石都找到了！'); }
  if (dig.endT && clock - dig.endT > 1.8) startBuild();
}
function drawDig() {
  const { w, h } = dig;
  if (view.ox > 1 || view.oy > 1) { g.save(); g.translate(-view.ox, -view.oy); sandInto(g, 'sand-top', view.w, view.h); g.restore(); } // 挖到一半轉螢幕時，外圍補沙子
  g.save();
  g.beginPath(); g.rect(0, 0, w, h); g.clip();
  cover('pit', w, h);
  for (const q of dig.items) if (!q.found) q.kind === 'bone' ? Rig.drawPiece(g, dig.name, q.id, q.x, q.y, q.s) : put(q.id, q.x, q.y, q.s);
  for (const [shade, sand] of [[dig.midShade, dig.mid], [dig.topShade, dig.top]]) {
    g.globalAlpha = .34;
    g.drawImage(shade.c, 7, 10, w, h);
    g.globalAlpha = 1;
    g.drawImage(sand.c, 0, 0, w, h);
  }
  g.restore();
  for (const r of dig.rocks) if (r.hits > 0) {
    const k = r.t < .25 ? Math.sin(r.t / .25 * Math.PI) : 0;
    put(r.hits === r.max ? 'rock' : r.hits === 1 ? 'rock-2' : 'rock-1', r.x + 6, r.y, .78 * (1 - k * .08), k * .06);
  }
  drawTray(dig.name, dig.slots);
  for (const q of dig.items) if (q.found && q.t < 1.7) { // 浮起來，再飛進收藏盤
    const slot = dig.slots.find(k => k.id === q.id), up = ease(clamp(q.t / .45, 0, 1)), go = ease(clamp((q.t - 1) / .7, 0, 1));
    const s = lerp(q.s * (1 + up * .28), slotScale(dig.name, slot), go), x = lerp(q.x, slot.x, go), y = lerp(q.y - up * 26, slot.y, go) - Math.sin(go * Math.PI) * 60, r = Math.sin(q.t * 11) * .09 * (1 - go);
    if (q.kind === 'bone') Rig.drawPiece(g, dig.name, q.id, x, y, s, r); else put(q.id, x, y, s, r);
  }
  drawBits();
  for (const p of pointers.values()) if (p.y < h - TRAY) {
    const rock = L.rockAt(dig, p.x, p.y);
    if (rock) { const k = p.hitT < .2 ? Math.sin(p.hitT / .2 * Math.PI) : 0; put('hammer', p.x + 74, p.y - 30, .9, .5 - k * .9); }
    else put('brush', p.x + 52, p.y - 62, .75, p.down ? Math.sin(clock * 22) * .12 : 0);
  }
}

// ── 拼骨架 ──
function startBuild() {
  const { name, level } = dig;
  wipe(() => {
    dig = null; bits = [];
    enter('build');
    const ids = L.shuffle(L.wanted(name, level), Math.random);
    hero = newHero(name, { skin: 0, eyes: false, has: new Set(L.given(name, level)) });
    build = { name, level, rule: L.LEVELS[level], pieces: ids.map(id => ({ id, x: 0, y: 0, s: .1, placed: false, owner: null })), slots: [], w: 0, h: 0, nag: 0, flash: 0 };
    placeBuild();
    for (const q of build.pieces) { const k = build.slots.find(v => v.id === q.id); Object.assign(q, { x: k.x, y: k.y, s: slotScale(name, k) }); }
    show('build');
    talk('把骨頭拖到一樣的影子上！');
  }, () => has('lab') && has('stand'));
}
function placeBuild() {
  const { w, h, top } = view;
  hero.s = Math.min(w * .84 / 1000, (h - top - TRAY - 90) / 640);
  hero.x = w / 2; hero.y = h - TRAY - 62;
  if (build.w === w && build.h === h) return;
  Object.assign(build, { w, h });
  build.slots = traySlots(build.pieces.map(q => q.id), build.pieces.length);
}
const target = q => Rig.place(hero, Rig.box(build.name, q.id));
function snap(q) {
  const [x, y] = target(q);
  q.placed = true; q.owner = null;
  hero.has.add(q.id);
  hero.shake = 3; build.flash = 0;
  Sound.snap();
  burst('spark', x, y, 8, 300);
  build.slots.find(k => k.id === q.id).full = false;
  if (build.pieces.every(k => k.placed)) { enter('alive'); pointers.clear(); $('line').textContent = ''; Sound.tada(); } else talk(`${L.PIECES[q.id].name}，裝好了！`);
}
function tickBuild(dt) {
  placeBuild();
  idle += dt;
  hero.shake = Math.max(0, hero.shake - dt * 12);
  for (const q of build.pieces) {
    if (q.placed) continue;
    const slot = build.slots.find(k => k.id === q.id), p = q.owner !== null && pointers.get(q.owner);
    if (p) {
      idle = 0;
      p.dx *= Math.exp(-6 * dt); p.dy = lerp(-30, p.dy, Math.exp(-6 * dt));
      q.x = p.x + p.dx; q.y = p.y + p.dy; q.s = follow(q.s, hero.s, 12, dt);
      const [x, y] = target(q);
      if (build.level === 'little' && Math.hypot(q.x - x, q.y - y) < 60) { pointers.delete(q.owner); snap(q); if (mode !== 'build') return; }
    } else { q.owner = null; q.x = follow(q.x, slot.x, 9, dt); q.y = follow(q.y, slot.y, 9, dt); q.s = follow(q.s, slotScale(build.name, slot), 9, dt); }
  }
  if (idle > 6 && clock - build.nag > 9) { build.nag = clock; talk('看看影子，骨頭要放哪裡呢？'); }
}
function grab(p, e) {
  const q = build.pieces.filter(k => !k.placed && k.owner === null).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (!q) return;
  const slot = build.slots.find(k => k.id === q.id), [, , bw, bh] = Rig.box(build.name, q.id);
  if (Math.abs(p.x - q.x) > Math.max(slot.w / 2 + 6, bw * q.s / 2) || Math.abs(p.y - q.y) > Math.max(TRAY / 2, bh * q.s / 2)) return;
  q.owner = e.pointerId; p.dx = q.x - p.x; p.dy = q.y - p.y;
  Sound.lift();
}
function drop(p, id) {
  const q = build?.pieces.find(k => k.owner === id);
  if (!q) return;
  q.owner = null;
  const [x, y] = target(q);
  if (Math.hypot(q.x - x, q.y - y) < build.rule.snap * Math.max(.6, hero.s)) snap(q);
  else if (q.y < view.h - TRAY - 20) { Sound.lift(); talk('差一點點，再試一次！'); }
}
function drawLab() {
  const { w, h } = view;
  cover('lab', w, h, .8);
  const [sw, sh] = size('stand'), k = Math.min(1.1, w * .94 / sw);
  if (has('stand')) g.drawImage(art.stand, w / 2 - sw * k / 2, view.h - TRAY - 62 - 40 * k, sw * k, sh * k);
}
function drawBuild() {
  drawLab();
  const held = build.pieces.find(q => q.owner !== null), hint = !held && idle > 5 ? build.pieces.find(q => !q.placed) : null;
  for (const q of build.pieces) if (!q.placed) {
    const lit = (q === held && build.level === 'little') || q === hint, c = Rig.ghost(build.name, q.id, lit ? '#f3bf4f' : '#1b3346'), [x, y] = target(q);
    if (c) { g.globalAlpha = lit ? .65 + Math.sin(clock * 6) * .25 : .62; g.drawImage(c, x - c.width * hero.s / 2, y - c.height * hero.s / 2, c.width * hero.s, c.height * hero.s); g.globalAlpha = 1; }
  }
  drawHero(hero);
  drawTray(build.name, build.slots);
  if (hint) { // 示範：半透明的骨頭從盤子滑到位置上
    const t = ease(clamp(((clock * .5) % 1) * 1.4, 0, 1)), [x, y] = target(hint);
    g.globalAlpha = .5;
    Rig.drawPiece(g, build.name, hint.id, lerp(hint.x, x, t), lerp(hint.y, y, t), lerp(hint.s, hero.s, t));
    g.globalAlpha = 1;
  }
  for (const q of build.pieces) if (!q.placed) Rig.drawPiece(g, build.name, q.id, q.x, q.y, q.s, q.owner !== null ? Math.sin(clock * 5) * .03 : 0);
  drawBits();
}

// ── 骨架活過來 ──
const once = (key, at, f) => { if (modeT >= at && !hero[key]) { hero[key] = true; f(); } };
function tickAlive(dt) {
  if (modeT < 5) placeBuild();
  hero.shake = modeT > .5 && modeT < 1.7 ? 6 : 0;
  once('a1', .5, () => Sound.rattle());
  once('a2', 1.7, () => { hero.eyes = true; hero.lidT = 0; const [x, y] = Rig.place(hero, ATLAS[hero.name].eye); burst('star', x, y, 9, 380, { s: .45 }); Sound.treasure(); });
  once('a3', 2.5, () => { roar(hero); talk('哇！骨頭站起來了！'); });
  if (modeT > 3.8) { hero.amp = follow(hero.amp, .4, 5, dt); hero.walk = (hero.walk || 0) + dt * 330 * Math.min(1, modeT - 3.8); hero.x = view.w / 2 + hero.walk; }
  once('a4', 5.2, startWalk);
}

// ── 散步 ──
function startWalk() {
  const { name } = hero;
  wipe(() => {
    build = null; bits = []; prints = []; scroll = 0;
    hero = newHero(name, { skin: 0, amp: .4 });
    trip = { egg: 3, eggT: 9, cracked: 0, baby: null, foods: [0, 1, 2].map(i => ({ i, t: 1, fly: 0 })), eaten: 0, grown: -1, ready: false };
    enter('walk'); show('walk');
    placeWalk(9);
    Sound.music(true);
    talk('骨頭恐龍出去散步囉！');
  }, () => ['sky', 'tile-ground', 'tile-trees'].every(has));
}
function placeWalk(dt) {
  const s = Math.min(view.w * (tall() ? .8 : .56) / 1000, view.h * .56 / 700), to = { x: view.w * (tall() ? .55 : .56), y: groundY() + 58, s };
  for (const k of ['x', 'y', 's']) hero[k] = dt > 1 ? to[k] : follow(hero[k], to[k], 5, dt);
}
const eggAt = () => ({ x: Math.max(84, hero.x - 540 * hero.s), y: hero.y + (tall() ? 84 : 46) });
const foodAt = i => ({ x: (tall() ? view.w / 2 : eggAt().x + 340) + (i - 1) * 160, y: view.h - (tall() ? 112 / view.s + 80 : 80) }); // 直式時讓開右下角的按鈕
function tickWalk(dt) {
  placeWalk(dt);
  hero.amp = follow(hero.amp, hero.eatT < .9 || hero.roarT < 1.1 || hero.gape ? 0 : .4, 6, dt);
  hero.skin = clamp((modeT - 3.2) / 3.4, 0, 1);
  const stage = Math.floor(hero.skin * Rig.STAGES);
  if (hero.skin > 0 && stage > trip.grown) {
    if (trip.grown < 0) talk('咦？長出皮膚了！');
    trip.grown = stage; Sound.skin(stage);
    const [x, y] = Rig.place(hero, [lerp(150, 850, stage / Rig.STAGES), 380]);
    burst('spark', x, y, 6, 320);
  }
  const info = L.DINOS[hero.name];
  once('w1', 7, () => { roar(hero); jump(hero); $('line').textContent = `我是${info.name}！`; });
  once('w2', 8.2, () => { Sound.say(`我是${info.name}！${info.fact}`); });
  once('w3', 13.5, () => { trip.ready = true; talk('肚子餓了，請給我吃東西！'); idle = 0; });
  once('w4', 20, () => { $('next').hidden = false; $('next').textContent = '跟牠說再見'; });

  trip.foods.forEach(f => {
    if (!f.fly) { f.t = Math.min(1, f.t + dt * 1.6); return; }
    f.fly += dt / .65;
    hero.gape = clamp(f.fly * 1.6, 0, 1);
    if (f.fly >= 1) {
      f.fly = 0; f.t = -.8; hero.gape = 0; hero.eatT = 0; trip.eaten++;
      Sound.chomp();
      const [x, y] = Rig.place(hero, Rig.mouth(hero.name));
      burst('heart', x, y - 60, 6, 190, { s: .5, r: 0, spin: 0, vy: -200, life: 1.3 });
      if (trip.eaten === 1) talk('好好吃！'); else if (trip.eaten === 3 && trip.egg) talk('蛋在動耶，點點看！');
    }
  });
  trip.eggT += dt;
  if (trip.baby) { const e = eggAt(); trip.baby.x = follow(trip.baby.x, e.x, 3, dt); trip.baby.y = e.y - 14; trip.baby.s = hero.s * .33; trip.baby.amp = hero.amp; moveHero(trip.baby, dt); }
  else if (modeT > 38 && trip.eggT > 1.2) crackEgg();
  idle += dt;
  if (idle > 9 && trip.ready && modeT < 60) { idle = 0; talk(trip.egg ? '蛋在動耶，點點看！' : `點一下${info.name}，牠會跳跳！`); }
  if (modeT > 95) finish();
}
function crackEgg() {
  if (!trip.egg || trip.eggT < .3) return;
  trip.egg--; trip.eggT = 0; idle = 0;
  const e = eggAt();
  Sound.shell();
  burst('star', e.x, e.y - 60, 4, 200, { s: .3 });
  if (trip.egg) return;
  trip.baby = newHero(hero.name, { baby: true, x: e.x, y: e.y, s: hero.s * .33, amp: .4 });
  jump(trip.baby); roar(trip.baby);
  burst('egg-top', e.x, e.y - 70, 1, 320, { g: 900, s: .5, life: 1.1 });
  burst('egg-low', e.x, e.y - 40, 1, 200, { g: 900, s: .5, life: 1.1 });
  burst('heart', e.x, e.y - 90, 6, 240);
  talk('恐龍寶寶出生了！');
}
function drawWalk() {
  drawWorld();
  if (trip.baby) drawHero(trip.baby);
  else {
    const e = eggAt(), hop = calm.matches ? 0 : Math.abs(Math.sin(clock * 4)) * 16 * (hero.amp / .4), k = trip.eggT < .4 ? Math.sin(trip.eggT * 40) * .16 : Math.sin(clock * 4) * .09;
    put('egg', e.x, e.y - 52 - hop, .56, k);
    if (trip.egg < 3) { g.save(); g.translate(e.x, e.y - 52 - hop); g.rotate(k); g.strokeStyle = '#33304a'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); for (const [i, [x, y]] of [[-34, 2], [-18, -10], [-6, 6], [8, -8], [20, 6], [36, -6]].slice(0, trip.egg === 2 ? 4 : 6).entries()) i ? g.lineTo(x, y) : g.moveTo(x, y); g.stroke(); g.restore(); }
  }
  drawHero(hero);
  drawFront();
  if (trip.ready) {
    const a = foodAt(1);
    paperBox(a.x - 250, a.y - 66, 500, 132);
  }
  if (trip.ready) trip.foods.forEach(f => {
    const a = foodAt(f.i), n = L.DINOS[hero.name].food;
    if (!f.fly) return put(n, a.x, a.y + Math.sin(clock * 3 + f.i) * 5, .8 * ease(clamp(f.t, 0, 1)), Math.sin(clock * 2 + f.i) * .08);
    const [x, y] = Rig.place(hero, Rig.mouth(hero.name)), t = f.fly;
    put(n, lerp(a.x, x, t), lerp(a.y, y, t) - Math.sin(t * Math.PI) * 130, lerp(.8, .45, t), t * 5);
  });
  drawBits();
}
function tapWalk(p) {
  idle = 0;
  if (trip.ready) for (const f of trip.foods) { const a = foodAt(f.i); if (!f.fly && f.t > .5 && !trip.foods.some(k => k.fly) && Math.hypot(p.x - a.x, p.y - a.y) < 88) { f.fly = .001; Sound.lift(); return; } }
  const e = eggAt();
  if (Math.hypot(p.x - e.x, p.y - e.y + 50) < 95) { if (trip.egg) crackEgg(); else { jump(trip.baby); roar(trip.baby); } return; }
  if (hitHero(hero, p) && hero.roarT > 1.2) { roar(hero); jump(hero); }
}

// ── 結尾 ──
function finish() {
  if (mode !== 'walk') return;
  Isle.done(); Isle.rest();
  const { name } = hero, info = L.DINOS[name];
  trips++;
  if (!save.found.includes(name)) { save.found = ORDER.filter(n => n === name || save.found.includes(n)); store(); }
  $('next').hidden = true;
  $('line').textContent = '';
  $('endName').textContent = info.name;
  $('english').lastElementChild.textContent = info.en;
  $('fact').textContent = info.fact;
  $('again').hidden = trips >= 2; // 挖完兩隻，先請孩子休息
  $('rest').hidden = trips < 2;
  show('end'); enter('end');
  Sound.tada();
  Sound.say(...(trips >= 2 ? [`${info.name}住進恐龍公園了！`, '你挖得好認真，眼睛休息一下吧。'] : [`${info.name}住進恐龍公園了！`]));
}
function rest() {
  trips = 0;
  Sound.music(false);
  hero = newHero(hero.name, { asleep: true, x: hero.x, y: hero.y, s: hero.s });
  if (trip?.baby) Object.assign(trip.baby, { asleep: true, amp: 0 });
  show('rest'); enter('rest');
  talk('看看遠遠的地方，喝口水', '恐龍睡著了。我們也看看遠遠的地方，喝一口水。');
}

// ── 恐龍公園 ──
function openPark() {
  Isle.rest();
  wipe(() => {
    dig = build = trip = null; bits = []; prints = []; scroll = 0;
    enter('park'); show('park');
    const n = save.found.length;
    herd = save.found.flatMap((name, i) => {
      const lane = n > 1 ? i / (n - 1) : .5, home = view.w * (n > 1 ? .24 + .52 * ((i * 2) % n + (n % 2 ? 0 : i * 2 >= n ? 1 : 0)) / (n - 1) : .5), q = newHero(name, { x: home, home, lane, goal: 0, restT: rand(0, 3), flip: i % 2 ? -1 : 1 });
      return [q, newHero(name, { baby: true, parent: q, x: q.x, lane, flip: q.flip })];
    });
    Sound.music(true);
    talk('歡迎來到恐龍公園！', '歡迎來到恐龍公園！點一點恐龍，跟牠打招呼。');
  }, () => save.found.every(Rig.ready) && has('sky'));
}
function tickPark(dt) {
  const full = Math.min(view.w * (tall() ? .46 : .3) / 1000, view.h * .34 / 700), y0 = groundY() + 60, y1 = view.h - 70;
  for (const q of herd) {
    q.y = lerp(y0, y1, q.lane) + (q.baby ? 24 : 0);
    q.s = full * lerp(.8, 1.05, q.lane) * (q.baby ? .36 : 1);
    if (q.parent) { q.goal = q.parent.x - q.parent.flip * 430 * q.parent.s; q.restT = 0; }
    else if ((q.restT -= dt) < 0 && !q.goal) q.goal = clamp(q.home + rand(-.1, .1) * view.w, view.w * .16, view.w * .84);
    const gap = q.goal - q.x, going = q.goal && q.restT <= 0 && Math.abs(gap) > 14;
    if (going) { q.flip = Math.sign(gap); q.x += Math.sign(gap) * Math.min(Math.abs(gap), dt * (q.baby ? 95 : 62)); }
    else if (!q.parent && q.goal && q.restT <= 0) { q.goal = 0; q.restT = rand(2, 6); }
    q.amp = follow(q.amp, going ? .34 : 0, 6, dt);
    moveHero(q, dt, 4);
  }
  herd.sort((a, b) => a.y - b.y);
}
function tapPark(p) {
  const q = [...herd].reverse().find(k => hitHero(k, p));
  if (!q || q.roarT < 1) return;
  const info = L.DINOS[q.name];
  roar(q); jump(q);
  talk(q.baby ? `${info.name}寶寶` : `${info.name} ${info.en}`, ...(q.baby ? [`${info.name}寶寶`] : [info.name, [info.say || info.en, 'en-US']]));
}

// ── 每一格 ──
function tick(dt) {
  clock += dt; modeT += dt;
  for (const b of bits) { b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.spin * dt; }
  bits = bits.filter(b => b.t < b.life);
  if (hero && mode !== 'park') moveHero(hero, dt);
  if (mode === 'cover') { stageRight(hero, modeT < .1 ? 9 : dt); const k = (clock % 12) / 12; hero.skin = clamp(Math.min(k * 12 - 1.5, 11 - k * 12) / 1.6, 0, 1); }
  else if (mode === 'dig') tickDig(dt);
  else if (mode === 'build') tickBuild(dt);
  else if (mode === 'alive') tickAlive(dt);
  else if (mode === 'walk') tickWalk(dt);
  else if (mode === 'end' || mode === 'rest') {
    hero.amp = follow(hero.amp, 0, 3, dt); hero.skin = 1;
    if (mode === 'end') stageRight(hero, dt); else placeWalk(dt);
    if (trip?.baby) { trip.baby.amp = hero.amp; trip.baby.s = hero.s * .33; trip.baby.x = hero.x - 420 * hero.s; trip.baby.y = hero.y + 34; moveHero(trip.baby, dt); }
    if (mode === 'rest' && Math.random() < dt * .8) { const [x, y] = Rig.place(hero, ATLAS[hero.name].eye); bits.push({ n: 'moon', x: x + 60, y: y - 40, vx: 14, vy: -36, g: 0, r: 0, spin: .2, s: .3, t: 0, life: 3, grow: 1 }); }
  } else if (mode === 'park') tickPark(dt);

  const walking = mode === 'cover' || mode === 'walk' || mode === 'end';
  speed = walking && hero ? hero.amp / .4 * 190 * hero.s * 1.25 : 0;
  scroll += speed * dt;
  if (hero?.stepped) {
    hero.stepped = false;
    if (mode === 'walk' || mode === 'alive') Sound.step(mode === 'walk' ? .6 : .45);
    if (walking) prints.push({ x: hero.x + scroll - 40 * hero.s, y: hero.y + rand(-6, 12), r: 34 * hero.s });
  }
  prints = prints.filter(p => p.x - scroll > -60);

  if (trans) {
    const half = .5, was = trans.t;
    trans.t = Math.min(trans.t + dt, trans.next ? half : 9);
    if (trans.next && was >= half && trans.need()) { const f = trans.next; trans.next = null; f(); trans.t = half; }
    if (!trans.next && trans.t >= half * 2) trans = null;
  }
}
function draw() {
  const k = view.s * view.dpr;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.setTransform(k, 0, 0, k, view.ox * k, view.oy * k);
  if (mode === 'choose') { cover('lab', view.w, view.h, .5); }
  else if (mode === 'dig' && dig) drawDig();
  else if (mode === 'build') drawBuild();
  else if (mode === 'alive') { drawLab(); drawHero(hero); drawBits(); }
  else if (mode === 'walk') drawWalk();
  else if (mode === 'park') { drawWorld(); herd.forEach(drawHero); drawBits(); }
  else if (hero) {
    drawWorld();
    if (trip?.baby && mode !== 'cover') drawHero(trip.baby);
    drawHero(hero);
    if (mode === 'rest') { g.fillStyle = `rgba(31,39,71,${.62 * clamp(modeT / 2, 0, 1)})`; g.fillRect(0, 0, view.w, view.h); }
    drawBits();
  }
  if (trans) {
    const a = trans.next ? trans.t / .5 : 2 - trans.t / .5, R = Math.hypot(view.w, view.h) / 2 * (1 - ease(clamp(a, 0, 1)));
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = '#1f2747';
    g.beginPath(); g.rect(0, 0, view.w, view.h); g.arc(view.w / 2, view.h / 2, Math.max(0, R), 0, TAU, true); g.fill();
  }
}
let last = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0);
  last = now;
  tick(dt);
  draw();
  requestAnimationFrame(frame);
}

// ── 操作 ──
const world = e => ({ x: e.clientX / view.s - view.ox, y: e.clientY / view.s - view.oy });
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (trans) return;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* 模擬觸控時沒有這個指標 */ }
  const p = { ...world(e), down: true, hitT: 9 };
  if (mode === 'dig') { pointers.set(e.pointerId, p); if (!dig.endT) { const rock = L.rockAt(dig, p.x, p.y); if (rock) strike(rock, p); else brushAt(p, p.x, p.y, 40); } }
  else if (mode === 'build') { pointers.set(e.pointerId, p); grab(p, e); }
  else if (mode === 'walk') tapWalk(p);
  else if (mode === 'park') tapPark(p);
  else if ((mode === 'cover' || mode === 'end') && hero && hitHero(hero, p) && hero.roarT > 1.2) { roar(hero); jump(hero); }
});
canvas.addEventListener('pointermove', e => {
  if (mode !== 'dig' && mode !== 'build') return;
  const q = world(e), p = pointers.get(e.pointerId);
  if (!p) { if (e.pointerType === 'mouse' && mode === 'dig') pointers.set(e.pointerId, { ...q, down: false, hitT: 9 }); return; }
  if (p.down && mode === 'dig') { const d = Math.hypot(q.x - p.x, q.y - p.y); for (let i = 1, n = Math.ceil(d / 24), { x, y } = p; i <= n; i++) brushAt(p, lerp(x, q.x, i / n), lerp(y, q.y, i / n), d / n); }
  p.x = q.x; p.y = q.y;
});
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, e => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  if (mode === 'build') drop(p, e.pointerId);
  if (mode === 'dig' && e.pointerType === 'mouse') p.down = false; else pointers.delete(e.pointerId);
});
canvas.addEventListener('pointerleave', e => { if (!pointers.get(e.pointerId)?.down) pointers.delete(e.pointerId); });
document.addEventListener('contextmenu', e => e.preventDefault());

const click = (id, f) => $(id).addEventListener('click', () => { if (trans) return; Sound.tap(); f(); });
click('home', coverScreen);
click('play', choose);
click('park', openPark);
click('again', choose);
click('toPark', openPark);
click('rest', rest);
click('next', finish);
click('english', () => { const info = L.DINOS[hero.name]; roar(hero); Sound.say(info.name, [info.say || info.en, 'en-US']); });
const syncSound = () => $('sound').setAttribute('aria-pressed', !save.muted);
$('sound').addEventListener('click', () => { save.muted = !save.muted; Sound.setMuted(save.muted); syncSound(); store(); });
const levels = document.querySelectorAll('[data-level]');
const syncLevel = () => levels.forEach(b => b.setAttribute('aria-pressed', b.dataset.level === save.level));
levels.forEach(b => b.addEventListener('click', () => { save.level = b.dataset.level; syncLevel(); store(); Sound.tap(); Sound.say(save.level === 'big' ? '大考古家' : '小小考古家'); }));

document.addEventListener('visibilitychange', () => { if (document.hidden) { Sound.ac?.suspend().catch(() => {}); window.speechSynthesis?.cancel(); } else Sound.unlock(); });
addEventListener('resize', layout);

Sound.setMuted(save.muted);
syncSound(); syncLevel();
ORDER.forEach(Rig.load);
coverScreen();
requestAnimationFrame(frame);
