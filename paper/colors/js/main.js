// 魔法調色師：畫面、手指和一輪的流程。規則在 logic.js，上色在 draw.js。
const $ = id => document.getElementById(id);
const { PAINTS, COLORS, ITEMS, RECIPES } = Paint;
const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
const pic = name => el('img', { src: `img/${name}.webp`, alt: '', draggable: false });
const portrait = matchMedia('(orientation: portrait)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- 存檔：村子塗成什麼顏色、發現過哪些顏色，只留在這台裝置 ----
const KEY = Isle.key('colors');
const save = { village: {}, found: [] };
try {
  const old = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const [id, drops] of Object.entries(old.village || {})) if (ITEMS[id] && /^[rybwk]{1,6}$/.test(drops)) save.village[id] = drops;
  save.found = (old.found || []).filter(id => COLORS[id]);
} catch { /* 沒有存檔也能玩 */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 存不了就只留在這次 */ } };

const S = {
  run: 0,             // 每次換畫面就加一，舊流程看到號碼不同就停下來
  mode: 'small', round: [], index: 0,
  drops: '',          // 鍋子裡的顏料
  phase: 'idle',      // idle、mix、paint、free
  washes: 0, helped: false, idle: 0, nags: 0,
};
const quest = () => S.round[S.index];

let u = 1;
function layout() {
  const [w, h] = portrait.matches ? [800, 1150] : [1200, 800];
  u = Math.min(innerWidth / w, innerHeight / h);
  document.body.style.setProperty('--u', u + 'px');
  document.body.style.setProperty('--lift', (innerHeight - h * u) * 0.35 + 'px');
}
addEventListener('resize', layout);
layout();

// ---- 流程 ----
const STOP = Symbol('換畫面了');
function flow(steps) {
  const run = ++S.run;
  const until = async promise => { const value = await promise; if (run !== S.run) throw STOP; return value; };
  steps(until).catch(e => { if (e !== STOP) throw e; });
}
const touchIdle = () => { S.idle = performance.now(); S.nags = 0; };
function pop(node, name = 'pop', ms = 600) { node.classList.remove(name); void node.offsetWidth; node.classList.add(name); setTimeout(() => node.classList.remove(name), ms); }

function screen(name) {
  document.body.dataset.screen = name;
  S.phase = 'idle';
  Sound.hush();
  dropAll();
  hideHand();
  hideBrush();
  $('fx').replaceChildren();
  $('finish').hidden = true;
  $('bubble').classList.add('closed');
  $('message').textContent = '';
  countFound();
}
const countFound = () => { $('openBook').querySelector('small').textContent = `${save.found.length} / 24`; };

// ---- 變色龍 ----
const cham = { color: Paint.rgb('yb'), mood: 'ok' };
async function drawCham() {
  const [paper, over] = await Promise.all([Draw.image('cham-tint'), Draw.image(`cham-${cham.mood}`)]);
  if (!paper || !over) return;
  const c = $('cham').firstElementChild;
  Draw.tint(paper, `rgb(${cham.color.map(Math.round)})`, 600, 615, c);
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.drawImage(over, 0, 0, 600, 615);
}
let chamTurn = 0;
function chamTo(rgb, mood = cham.mood) {
  const from = cham.color, start = performance.now(), mine = ++chamTurn, ms = calm.matches ? 1 : 600;
  cham.mood = mood;
  const step = now => {
    if (mine !== chamTurn) return;
    const t = Math.min(1, Math.max(0, now - start) / ms);
    cham.color = Paint.lerp(from, rgb, t);
    drawCham();
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const chamMood = mood => { cham.mood = mood; drawCham(); };

// ---- 鍋子 ----
let potTurn = 0;
function drawLiquid(color, swirl, t = 1) {
  const g = $('liquid').getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, 444, 132);
  if (!color) return;
  g.beginPath(); g.ellipse(222, 74, 212, 54, 0, 0, 7); g.save(); g.clip();
  g.fillStyle = `rgb(${color.map(Math.round)})`; g.fillRect(0, 0, 444, 132);
  g.translate(222, 74); g.scale(1, .26);
  if (swirl && t < 1) { // 新的顏料繞著圈化開
    g.strokeStyle = swirl; g.globalAlpha = 1 - t; g.lineCap = 'round'; g.lineWidth = 46 - 26 * t;
    for (let arm = 0; arm < 3; arm++) {
      g.beginPath();
      for (let i = 0; i <= 30; i++) { const r = 10 + i * (3 + 4 * t), a = arm * 2.09 + t * 7 + i * .11; g[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); }
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 165, 3.5, 4.5); g.stroke();
  g.restore();
}
function mixTo(before, after, added) {
  const from = before ? Paint.rgb(before) : Paint.rgb(added), to = Paint.rgb(after), start = performance.now(), mine = ++potTurn;
  return new Promise(done => {
    const step = now => {
      if (mine !== potTurn) { done(); return; }
      const t = Math.min(1, Math.max(0, now - start) / 850);
      drawLiquid(Paint.lerp(from, to, t), Paint.css(added), t);
      if (t < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
}
function emptyPot(noisy = true) {
  if (noisy && S.drops) { Sound.play('wash'); pop($('pot'), 'shake', 500); splash($('pot'), ['#fffaf0', '#dff1f1']); }
  S.drops = '';
  potTurn++;
  drawLiquid(null);
  $('tray').querySelector('.wash')?.classList.remove('hint');
}
const nameSay = id => [`zh-${id}`, `en-${id}`];

function discover(id) {
  if (save.found.includes(id)) return false;
  save.found.push(id);
  store();
  countFound();
  $('fx').querySelector('.newColor')?.remove();
  const box = $('cham').getBoundingClientRect(), badge = el('div', { className: 'newColor' }, swatch(id), el('b', { textContent: COLORS[id].zh }), el('small', { textContent: COLORS[id].en }));
  badge.style.left = box.left + box.width / 2 + 'px';
  badge.style.top = Math.max(box.top, 150 * u) + 'px';
  $('fx').append(badge);
  setTimeout(() => badge.remove(), 2400);
  return true;
}
function swatch(id) {
  const c = el('canvas', { width: 180, height: 170 });
  Draw.image('blob-tint').then(img => img && Draw.tint(img, Paint.css(bookDrops[id]), 180, 170, c));
  return c;
}
// 收集冊裡每個顏色的樣本：用最少的顏料調出來的樣子
const bookDrops = { white: 'w', black: 'k', gray: 'wk' };
for (const hue of Paint.HUES) for (const [tone, extra] of [['', ''], ['light-', 'w'], ['dark-', 'k']]) bookDrops[tone + hue] = { red: 'r', orange: 'ry', yellow: 'y', green: 'yb', blue: 'b', purple: 'rb', brown: 'ryb' }[hue] + extra;

// 倒一滴顏料
function pour(c) {
  if (S.phase !== 'mix' && S.phase !== 'free') return;
  touchIdle();
  hideHand();
  if (S.drops.length >= Paint.POT_MAX) { Sound.say('full'); $('tray').querySelector('.wash').classList.add('hint'); return; }
  const before = S.drops, drops = S.drops = before + c, id = Paint.name(drops);
  Sound.play('plop');
  pop($('pot'), 'gulp', 500);
  splash($('pot'), [Paint.css(c)]);
  chamTo(Paint.rgb(drops));
  const mixing = mixTo(before, drops, c), isNew = discover(id);
  if (S.phase === 'free') { Isle.start(); setBrush(drops); Sound.say(...nameSay(id)); return; }
  const q = quest(), run = S.run;
  if (id === q.color) {
    S.phase = 'idle';
    mixing.then(() => { if (run === S.run) mixed(); });
    return;
  }
  const lost = !Paint.reachable(drops, q.recipe);
  if (!lost || S.mode === 'big') { Sound.say(...nameSay(id)); if (lost) S.washes++; return; }
  // 小小調色師加錯了：先開心地認識這個新顏色，再自動洗乾淨
  S.phase = 'idle';
  Sound.say(...(isNew ? ['found'] : []), ...nameSay(id), 'wash').then(() => {
    if (run !== S.run) return;
    emptyPot();
    S.phase = 'mix';
    touchIdle();
  });
}

// ---- 一輪 ----
let mixed, painted;
let easel;
function start(mode) {
  S.mode = document.body.dataset.mode = mode;
  if (mode === 'free') { openFree(); return; }
  Isle.start();
  S.round = Paint.makeRound(mode, Object.keys(save.village));
  S.index = 0;
  S.round.forEach(q => Sound.load(q.item));
  screen('play');
  emptyPot(false);
  $('served').replaceChildren(...S.round.map(() => el('li')));
  flow(async until => {
    await until(Promise.all([meet(until), Sound.say('hello')]));
    for (; S.index < S.round.length; S.index++) {
      if (S.index) await meet(until);
      await help(until);
    }
    finale();
  });
}

// 村民走進來，帶著還沒有顏色的東西
async function meet(until) {
  const q = quest(), guest = $('guest'), canvas = $('easel');
  $('bubble').classList.add('closed');
  setTray(q.jars);
  chamMood('ok');
  guest.className = 'at out';
  canvas.classList.add('out');
  easel = new Draw.Piece(canvas, q.item, 640);
  guest.firstElementChild.src = `img/${q.animal}-ok.webp`;
  guest.dataset.who = q.animal;
  await until(Promise.all([easel.ready, sleep(80)]));
  Sound.play('door');
  guest.className = 'at walk';
  canvas.classList.remove('out');
  await until(sleep(850));
  guest.className = 'at';
}

async function help(until) {
  const q = quest(), guest = $('guest');
  emptyPot(false);
  S.washes = 0;
  S.helped = S.mode === 'small';
  drawBubble();
  $('bubble').classList.remove('closed');
  const ready = new Promise(r => { mixed = r; });
  S.phase = 'mix';
  touchIdle();
  ask();
  await until(ready);

  // 調好了：變色龍開心，換手指塗
  S.phase = 'idle';
  hideHand();
  chamMood('happy');
  Sound.play('magic');
  sparkle($('cham'));
  $('tray').classList.add('away');
  await until(Sound.say(...nameSay(q.color)));
  const color = Paint.css(S.drops), done = new Promise(r => { painted = r; });
  easel.load(color);
  setBrush(S.drops);
  restBrush();
  $('easel').classList.add('glow');
  S.phase = 'paint';
  touchIdle();
  Sound.say('paint');
  const [x, y] = await until(done);

  S.phase = 'idle';
  hideHand();
  hideBrush();
  $('easel').classList.remove('glow');
  await until(easel.spread(x, y));
  save.village[q.item] = S.drops;
  store();
  Sound.play('cheer');
  sparkle($('easel'), 10);
  guest.firstElementChild.src = `img/${q.animal}-happy.webp`;
  guest.classList.add('hop');
  $('bubble').classList.add('closed');
  await until(Sound.say(`${q.item}-${q.color}`, `thanks${S.index % 3 + 1}`));
  const badge = $('served').children[S.index];
  badge.className = 'done';
  badge.replaceChildren(pic(`${q.animal}-happy`));
  guest.className = 'at walk out';
  $('easel').classList.add('out');
  $('tray').classList.remove('away');
  await until(sleep(700));
}

function ask() {
  const q = quest();
  S.idle = performance.now(); // 只重新計時，提示的次數要留著
  if (q.listen && !S.helped) Sound.say('listen', `iwant-${q.color}`);
  else Sound.say(`my-${q.item}`, `want-${q.color}`);
}
function drawBubble() {
  const q = quest(), hidden = q.listen && !S.helped;
  const want = hidden ? [pic('ear'), el('b', { textContent: COLORS[q.color].en })] : [swatch(q.color), el('b', {}, COLORS[q.color].zh, el('small', { textContent: COLORS[q.color].en }))];
  $('want').replaceChildren(...want);
  $('recipe').replaceChildren(...(S.helped ? [...q.recipe].flatMap((c, i) => [...(i ? [el('i', { textContent: '+' })] : []), pic(`drop-${PAINTS[c]}`)]) : []));
}

// ---- 大家都有顏色了 ----
let pieces = {};
function drawVillage() {
  pieces = {};
  $('village').replaceChildren(...Object.keys(ITEMS).map(id => {
    const c = el('canvas', { id: `v-${id}` });
    c.dataset.item = id;
    c.setAttribute('aria-label', ITEMS[id].zh);
    pieces[id] = new Draw.Piece(c, id, 360);
    if (save.village[id]) pieces[id].fill(Paint.css(save.village[id]));
    return c;
  }));
}
function finale() {
  Isle.done(); Isle.rest();
  screen('finale');
  drawVillage();
  $('party').replaceChildren(...S.round.map(q => pic(`${q.animal}-happy`)));
  const message = $('message'), whole = Object.keys(save.village).length === Object.keys(ITEMS).length;
  const hunt = Paint.shuffle(['red', 'yellow', 'blue', 'orange', 'green', 'purple'])[0];
  flow(async until => {
    message.textContent = whole ? '整個村子都上好顏色了！' : '村子又有顏色了！';
    Sound.play('cheer');
    sparkle($('stage'), 16);
    await until(Sound.say(whole ? 'all' : 'finale'));
    await until(sleep(600));
    // 離開螢幕找顏色，讓眼睛休息
    message.replaceChildren(el('span', { textContent: '去找找看，家裡有沒有' }), swatch(hunt), el('span', { textContent: `${COLORS[hunt].zh}的東西？` }));
    await until(Sound.say('rest', `seek-${hunt}`));
    await until(sleep(15000));
    message.textContent = '找到了嗎？';
    $('finish').hidden = false;
    await until(Sound.say('back'));
  });
}

// ---- 自由彩繪村 ----
function openFree() {
  Isle.rest();
  screen('free');
  S.run++;
  emptyPot(false);
  setTray('rybwk');
  drawVillage();
  chamMood('ok');
  S.phase = 'free';
  touchIdle();
  Sound.say('free');
}
let flowing = null;
$('village').addEventListener('click', e => {
  const canvas = e.target.closest('canvas');
  if (S.phase !== 'free' || !canvas) return;
  touchIdle();
  if (!S.drops) { Sound.say('empty'); pop($('pot'), 'shake', 500); return; }
  const id = canvas.dataset.item, piece = pieces[id], color = Paint.name(S.drops), box = canvas.getBoundingClientRect();
  if (flowing === piece) return;
  flowing = piece;
  piece.load(Paint.css(S.drops));
  Sound.play('magic');
  pop(canvas, 'pop');
  moveBrush(e.clientX, e.clientY);
  piece.spread((e.clientX - box.left) / box.width * 400, (e.clientY - box.top) / box.height * 400).then(() => { if (flowing === piece) flowing = null; });
  save.village[id] = S.drops;
  store();
  Isle.rest();
  Sound.say(...(LINES[`${id}-${color}`] ? [`${id}-${color}`] : nameSay(color)));
});

// ---- 顏色收集冊 ----
function openBook() {
  Isle.rest();
  S.run++;
  screen('book');
  $('book').replaceChildren(el('h2', {}, '顏色收集冊', el('small', { textContent: `發現了 ${save.found.length} / 24 色` })), ...Paint.BOOK.map(id => {
    const known = save.found.includes(id);
    const b = el('button', { className: known ? '' : 'unknown' }, known ? swatch(id) : el('span', { textContent: '？' }), el('b', { textContent: known ? COLORS[id].zh : '還沒發現' }), el('small', { textContent: known ? COLORS[id].en : '' }));
    b.addEventListener('click', () => { pop(b); Sound.say(...(known ? nameSay(id) : ['secret'])); });
    return b;
  }));
  if (save.found.length) Sound.say('book');
}
$('openBook').addEventListener('click', openBook);

function showTitle() {
  Isle.rest();
  S.run++;
  screen('title');
  chamMood('happy');
}
// 封面的變色龍自己慢慢換顏色
let show = 0;
setInterval(() => { if (document.body.dataset.screen === 'title' && !document.hidden && !calm.matches) chamTo(Paint.rgb(['yb', 'ry', 'rw', 'b', 'rb', 'y', 'r', 'ybw'][++show % 8])); }, 2600);

// ---- 顏料 ----
function setTray(jars) {
  const buttons = [...jars].map(c => {
    const id = PAINTS[c], b = el('button', {}, pic(`jar-${id}`), el('small', { textContent: `${COLORS[id].zh[0]} ${id}` }));
    b.dataset.paint = c;
    b.setAttribute('aria-label', COLORS[id].zh);
    return b;
  });
  const wash = el('button', { className: 'wash' }, pic('bucket'), el('small', { textContent: '洗乾淨' }));
  wash.addEventListener('click', () => { if (S.phase !== 'mix' && S.phase !== 'free') return; touchIdle(); emptyPot(); hideBrush(); if (S.phase === 'free') Isle.rest(); });
  $('tray').classList.remove('away');
  $('tray').replaceChildren(...buttons, wash);
}

// 每根手指各拖各的，兩個孩子可以一起倒、一起塗
const drags = new Map(), strokes = new Map();
const place = (node, x, y) => { node.style.transform = `translate(${x}px, ${y}px)`; };
function dropAll() { drags.forEach(d => d.el.remove()); drags.clear(); strokes.clear(); $('pot').classList.remove('open'); }
const toEasel = e => { const b = $('easel').getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 400, (e.clientY - b.top) / b.height * 400]; };

function paintTo(e, from) {
  const [x, y] = toEasel(e), [x0, y0] = from || [x, y];
  moveBrush(e.clientX, e.clientY);
  const part = easel.stroke(x0, y0, x, y, S.mode === 'small' ? 46 : 38);
  strokes.set(e.pointerId, [x, y]);
  if (Math.floor(part * 12) !== paintTo.step) { paintTo.step = Math.floor(part * 12); Sound.note(paintTo.step); }
  if (part > .8) { S.phase = 'idle'; strokes.clear(); painted([x, y]); }
}
addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  if (S.phase === 'paint') {
    const [x, y] = toEasel(e);
    if (x < -40 || x > 440 || y < -40 || y > 440) return;
    e.preventDefault();
    touchIdle();
    hideHand();
    paintTo(e);
    return;
  }
  const source = e.target.closest('#tray [data-paint]');
  if (!source || (S.phase !== 'mix' && S.phase !== 'free')) return;
  e.preventDefault();
  const drop = el('div', { className: 'drop' }, pic(`drop-${PAINTS[source.dataset.paint]}`));
  $('fx').append(drop);
  drags.set(e.pointerId, { el: drop, c: source.dataset.paint, source, x: e.clientX, y: e.clientY, moved: false });
  place(drop, e.clientX, e.clientY);
  $('pot').classList.add('open');
  hideHand();
  touchIdle();
  Sound.play('pick');
});
addEventListener('pointermove', e => {
  if (strokes.has(e.pointerId) && S.phase === 'paint') { touchIdle(); paintTo(e, strokes.get(e.pointerId)); return; }
  const d = drags.get(e.pointerId);
  if (d) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14) d.moved = true;
    place(d.el, e.clientX, e.clientY);
  } else if (S.phase === 'free' && S.drops && e.target.closest?.('#village')) moveBrush(e.clientX, e.clientY);
});
function endDrag(e, cancelled) {
  if (strokes.delete(e.pointerId)) return;
  const d = drags.get(e.pointerId);
  if (!d) return;
  drags.delete(e.pointerId);
  if (!drags.size) $('pot').classList.remove('open');
  // 點一下會自己飛進鍋子；拖的話，離開顏料區就算倒進去
  const pot = $('pot').getBoundingClientRect(), jar = d.source.getBoundingClientRect(), run = S.run;
  const good = !cancelled && (!d.moved || e.clientY < $('tray').getBoundingClientRect().top);
  const to = good ? [pot.left + pot.width / 2, pot.top + pot.height * .28] : [jar.left + jar.width / 2, jar.top + jar.height / 2];
  if (!good) Sound.play('back');
  const mid = [(e.clientX + to[0]) / 2, Math.min(e.clientY, to[1]) - 60 * u];
  d.el.animate([[e.clientX, e.clientY], mid, to].map(([x, y], i) => ({ transform: `translate(${x}px, ${y}px)`, scale: good && i === 2 ? .5 : 1 })), { duration: good ? 320 : 260, fill: 'forwards', easing: 'ease-in-out' })
    .onfinish = () => { d.el.remove(); if (good && run === S.run) pour(d.c); };
}
addEventListener('pointerup', e => endDrag(e, false));
addEventListener('pointercancel', e => endDrag(e, true));
$('tray').addEventListener('click', e => { // 鍵盤的 Enter
  const b = e.target.closest('[data-paint]');
  if (b && e.detail === 0) pour(b.dataset.paint);
});

// ---- 筆刷 ----
async function setBrush(drops) {
  const [tip, handle] = await Promise.all([Draw.image('brush-tint'), Draw.image('brush')]);
  if (!tip || !handle) return;
  const c = $('brush').firstElementChild;
  Draw.tint(tip, Paint.css(drops), 320, 320, c);
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.drawImage(handle, 0, 0, 320, 320);
}
function moveBrush(x, y) { $('brush').hidden = false; $('brush').classList.remove('rest'); place($('brush'), x, y); }
function restBrush() { const b = $('easel').getBoundingClientRect(); moveBrush(b.left + b.width * .5, b.top + b.height * .45); $('brush').classList.add('rest'); }
function hideBrush() { $('brush').hidden = true; }

// ---- 小特效 ----
function splash(node, colors) {
  if (calm.matches) return;
  const b = node.getBoundingClientRect();
  for (let i = 0; i < 9; i++) {
    const dot = el('div', { className: 'dot' }), a = Math.PI * (1.1 + .8 * i / 8), r = (90 + 50 * (i % 3)) * u;
    dot.style.cssText = `left:${b.left + b.width / 2}px;top:${b.top + b.height * .25}px;background:${colors[i % colors.length]};--s:${(12 + 7 * (i % 3)) * u}px`;
    $('fx').append(dot);
    dot.animate([{ transform: 'none' }, { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px)`, offset: .5 }, { transform: `translate(${Math.cos(a) * r * 1.5}px, ${30 * u}px) scale(.3)`, opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' }).onfinish = () => dot.remove();
  }
}
function sparkle(node, n = 6) {
  const b = node.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const s = pic(i % 3 === 2 ? 'heart' : 'star');
    s.style.cssText = `position:fixed;left:${b.left + b.width * (.06 + .8 * ((i * .618) % 1))}px;top:${b.top + b.height * (.15 + .5 * ((i * .37) % 1))}px;width:${56 * u}px`;
    $('fx').append(s);
    s.animate([{ transform: 'scale(0)' }, { transform: `translateY(${-40 * u}px) scale(1)`, offset: .4 }, { transform: `translateY(${-150 * u}px) scale(.7)`, opacity: 0 }], { duration: 1500, delay: i * 70, fill: 'both', easing: 'ease-out' }).onfinish = () => s.remove();
  }
}

// ---- 提示：一陣子沒動作，先說一次，再用小手示範 ----
let handMove;
function hideHand() {
  handMove?.cancel();
  handMove = null;
  $('hand').hidden = true;
  document.querySelectorAll('#tray .hint').forEach(b => b.classList.remove('hint'));
}
function showHand(points, ms = 1900) {
  $('hand').hidden = false;
  const at = points.map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)`, opacity: 1 }));
  handMove = $('hand').animate([{ ...at[0], opacity: 0 }, ...at, { ...at.at(-1), opacity: 0 }], { duration: ms, iterations: 2, easing: 'ease-in-out' });
  handMove.onfinish = hideHand;
}
const centre = (node, fx = .45, fy = .45) => { const b = node.getBoundingClientRect(); return [b.left + b.width * fx, b.top + b.height * fy]; };
function hint() {
  hideHand();
  if (S.phase === 'paint') {
    Sound.say('more');
    const left = easel.cells.flatMap((v, i) => (v ? [i] : [])), at = i => centre($('easel'), (i % 25 + .5) / 25, ((i / 25 | 0) + .5) / 25);
    if (left.length) showHand([0, .33, .66, .99].map(t => at(left[Math.floor(t * left.length)])));
    return;
  }
  const q = quest(), wash = $('tray').querySelector('.wash');
  if (S.drops && !Paint.reachable(S.drops, q.recipe)) { Sound.say('wash'); wash.classList.add('hint'); showHand([centre(wash), centre(wash, .5, .55), centre(wash)]); return; }
  if (S.mode === 'big' && !S.helped) {
    if (S.nags < 2 && S.washes < 2) { if (q.listen) ask(); else Sound.say('think'); return; }
    S.helped = true;
    drawBubble();
    pop($('bubble'));
    Sound.say('show', ...(q.listen ? [`zh-${q.color}`] : []));
    return;
  }
  const jar = $('tray').querySelector(`[data-paint=${Paint.missing(S.drops, q.recipe)}]`);
  jar.classList.add('hint');
  if (S.nags === 1) ask(); else Sound.say('tip');
  showHand([centre(jar), centre($('pot'), .45, .25)]);
}
setInterval(() => {
  if ((S.phase !== 'mix' && S.phase !== 'paint') || drags.size || strokes.size || document.hidden || S.nags >= 5) return;
  if (performance.now() - S.idle < (S.phase === 'paint' ? 7000 : 10000)) return;
  const nags = S.nags + 1;
  touchIdle();
  S.nags = nags;
  hint();
}, 500);

// ---- 按鈕 ----
for (const id of ['guest', 'bubble']) $(id).addEventListener('click', () => { if (S.phase === 'mix') { touchIdle(); ask(); } });
for (const id of ['cham', 'pot']) $(id).addEventListener('click', () => {
  if (S.phase === 'paint') return;
  pop($(id), 'gulp', 500);
  if (S.drops && (S.phase === 'mix' || S.phase === 'free')) { touchIdle(); Sound.say(...nameSay(Paint.name(S.drops))); }
});
document.querySelectorAll('#modes button').forEach(b => b.addEventListener('click', () => start(b.dataset.mode)));
$('again').addEventListener('click', () => start(S.mode));
$('toFree').addEventListener('click', () => start('free'));
$('change').addEventListener('click', showTitle);
$('sound').addEventListener('click', () => {
  const on = $('sound').getAttribute('aria-pressed') !== 'true';
  $('sound').setAttribute('aria-pressed', on);
  Sound.setMuted(on);
});
let holdTimer;
const release = () => { clearTimeout(holdTimer); $('home').classList.remove('hold'); };
$('home').addEventListener('pointerdown', () => { release(); $('home').classList.add('hold'); holdTimer = setTimeout(() => { release(); showTitle(); }, 900); });
for (const type of ['pointerup', 'pointerleave', 'pointercancel']) $('home').addEventListener(type, release);
$('home').addEventListener('click', e => { if (e.detail === 0) showTitle(); });
addEventListener('contextmenu', e => e.preventDefault());

// 圖片和共用的語音先載好
for (const a of Paint.ANIMALS) for (const m of ['ok', 'happy']) Draw.image(`${a}-${m}`);
Sound.load('lines');
// 放在遊戲合集裡才顯示回選單的連結，單獨發佈時沒有上一層
showTitle();
