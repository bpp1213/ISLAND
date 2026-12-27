// 流程、拖曳、畫面
const $ = id => document.getElementById(id);
const BGS = ['room', 'attic', 'night'], KEY = Isle.key('contraption');
const store = Object.assign({ stars: {}, mine: [], draft: null, muted: false }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
store.mine = store.mine.map(m => { const lv = Mine.clean(m); return lv && { ...lv, bg: BGS.includes(m.bg) ? m.bg : 'room' }; }).filter(Boolean);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* 存不了也能玩 */ } };

const stage = $('stage'), ctx = stage.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let tab = 0, startedAt = Date.now(), rested = false, clock = 0, bgCache = null;
// 目前的關卡。things 是玩家擺的零件；出關卡時連球、星星、紙箱都在裡面
let G = null;

/* ---------- 換頁 ---------- */
function go(view) {
  document.body.dataset.view = view; if (view !== 'play') Isle.rest();
  if (view !== 'play') { G = null; Sound.hush(); }
  if (view === 'levels') showCards();
}
const starRow = n => [0, 1, 2].map(i => `<i class="star${i < n ? ' on' : ''}"></i>`).join('');

function showCards() {
  const names = [...CHAPTERS.map(c => [c.name, c.note]), ['我的關卡', '自己出題']];
  $('tabs').replaceChildren(...names.map(([name, note], i) => {
    const b = document.createElement('button'); b.type = 'button'; b.role = 'tab'; b.ariaSelected = i === tab; b.innerHTML = `${name}<small>${note}</small>`;
    b.onclick = () => { tab = i; showCards(); $('cards').scrollTop = 0; }; return b;
  }));
  const cards = $('cards'); cards.replaceChildren();
  if (tab < 3) {
    const next = LEVELS.findIndex(l => !(l.name in store.stars));
    for (let i = tab * 8; i < tab * 8 + 8; i++) {
      const lv = LEVELS[i], c = card(`${i + 1}　${lv.name}`, lv, BGS[tab], () => play(i));
      if (lv.name in store.stars) c.querySelector('span span').innerHTML = starRow(store.stars[lv.name]);
      if (i === next) c.classList.add('next');
      cards.append(c);
    }
    return;
  }
  const make = document.createElement('button'); make.type = 'button'; make.className = 'card make'; make.textContent = store.draft ? '繼續做關卡' : '做新關卡'; make.onclick = () => edit(store.draft);
  const take = document.createElement('button'); take.type = 'button'; take.className = 'card take'; take.textContent = '貼上別人的代碼'; take.onclick = () => shareBox();
  cards.append(make, take);
  store.mine.forEach((lv, i) => {
    const c = card(lv.name, lv, lv.bg, () => play(i, true)), row = document.createElement('div'); row.className = 'row';
    for (const [text, fn] of [['修改', () => edit(toThings(lv), i)], ['分享', () => shareBox(lv)], ['刪除', () => ask(`要刪掉「${lv.name}」嗎？`, '刪掉', () => { store.mine.splice(i, 1); save(); showCards(); })]]) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = fn; row.append(b);
    }
    c.append(row); cards.append(c);
  });
}
function card(name, lv, bg, fn) {
  const c = document.createElement('div'); c.className = 'card'; c.innerHTML = '<button type="button" class="open"><canvas></canvas><span><b></b><span></span></span></button>';
  c.querySelector('b').textContent = name; c.firstChild.onclick = fn; Art.level(c.querySelector('canvas'), lv, bg); return c;
}
function ask(text, yes, fn) { const d = $('ask'); d.querySelector('h2').textContent = text; $('askOk').textContent = yes; $('askOk').onclick = () => { d.close(); fn(); }; d.showModal(); }
function shareBox(lv) {
  const d = $('share'), code = $('code'), ok = $('shareOk'), note = d.querySelector('p');
  d.querySelector('h2').textContent = lv ? '分享這一關' : '貼上關卡代碼';
  note.textContent = lv ? '複製代碼傳給對方，對方貼到「我的關卡」就能玩。' : '把收到的代碼貼在這裡。';
  code.value = lv ? Mine.encode(lv) : ''; code.readOnly = !!lv; ok.textContent = lv ? '複製' : '加入';
  ok.onclick = async () => {
    if (lv) {
      try { await navigator.clipboard.writeText(code.value); note.textContent = '複製好了。'; } catch { code.select(); note.textContent = '請長按代碼，自己選「拷貝」。'; }
      return;
    }
    const got = Mine.decode(code.value);
    if (!got) { note.textContent = '這個代碼讀不出來，請確認有整段貼上。'; return; }
    store.mine.unshift({ ...got, name: got.name || '朋友的關卡', bg: BGS[store.mine.length % 3] }); save(); d.close(); showCards();
  };
  d.showModal();
}

/* ---------- 開始一關 ---------- */
const trayKey = p => [p[0], p[3] || 0, p[4] || ''].join();
function begin(o) {
  G = { things: [], sel: null, drag: null, sim: null, trail: [], hints: 0, fails: 0, cheer: 0, bits: [], ...o };
  G.mode === 'play' ? Isle.start() : Isle.rest(); // 出關卡時每一步都有存，隨時可以關門
  go('play'); document.body.classList.toggle('editing', G.mode !== 'play'); document.body.classList.remove('running');
  heading(G.title); bgCache = null; resize(); refresh();
}
function heading(text) { const s = document.createElement('span'); s.textContent = text; $('levelName').replaceChildren(s); if (G.no) { const b = document.createElement('b'); b.textContent = G.no; s.before(b); } }
function play(i, own) {
  const lv = own ? store.mine[i] : LEVELS[i], stock = [];
  for (const p of lv.sol) {
    const a = lv.lockTurn ? p[3] || 0 : 0, q = [p[0], 0, 0, a, ...(p[4] ? [p[4]] : [])], same = stock.find(s => trayKey(s.p) === trayKey(q));
    if (same) same.n++; else stock.push({ p: q, n: 1 });
  }
  begin({ mode: 'play', lv, i, own, stock, bg: own ? lv.bg : BGS[Math.floor(i / 8)], title: lv.name, no: own ? '' : i + 1 });
  if (!own && i < 3) G.hints = lv.sol.length;
  const tip = lv.tip || '把零件拖到舞台上，讓球滾進紙箱'; toast(tip, 4200); Sound.say(tip);
}
const toThings = lv => [['goal', ...lv.goal], ...lv.balls.map(b => ['ball', ...b]), ...lv.stars.map(b => ['star', ...b]), ...lv.fixed, ...lv.sol];
function edit(things, index = null) {
  const start = things ? structuredClone(things) : [['goal', 9, 6.7], ['ball', 2.5, 1]];
  begin({ mode: 'edit', things: start, index, bg: index === null ? BGS[store.mine.length % 3] : store.mine[index].bg, title: '出關卡', proved: false,
    stock: ['ball', 'star', ...Object.keys(PIECES)].map(t => ({ p: [t, 0, 0, 0], n: Infinity })) });
  toast('擺一個過得了關的機關，再按「放球」試試看', 4200);
}
// 出關卡時，把舞台上的東西變成關卡
function compile() {
  if (G.mode === 'play') return G.lv;
  const of = t => G.things.filter(p => p[0] === t).map(p => [p[1], p[2]]);
  const pieces = G.things.filter(p => PIECES[p[0]]);
  return { balls: of('ball'), goal: of('goal')[0], stars: of('star'), fixed: pieces.filter(p => !G.chosen?.has(p)), sol: pieces.filter(p => G.chosen?.has(p)) };
}
const pieceCount = () => G.things.filter(p => PIECES[p[0]]).length;
const left = s => {
  if (G.mode === 'play') return s.n - G.things.filter(p => p.stock === s).length;
  const t = s.p[0], n = G.things.filter(p => p[0] === t).length;
  return t === 'ball' ? Mine.LIMIT.balls - n : t === 'star' ? Mine.LIMIT.stars - n : Mine.LIMIT.pieces - pieceCount();
};

/* ---------- 零件盒和按鈕 ---------- */
function refresh() {
  const tray = $('tray'), choosing = G.mode === 'choose';
  if (choosing) tray.innerHTML = '<p>點一下舞台上的零件，選出要讓對方自己擺的。至少選一個。</p>';
  else {
    if (tray.childElementCount !== G.stock.length || tray.of !== G) {
      tray.of = G; tray.scrollTop = tray.scrollLeft = 0;
      tray.replaceChildren(...G.stock.map(s => {
        const b = document.createElement('button'), c = document.createElement('canvas'), n = s.p[0]; b.type = 'button';
        b.append(c, n === 'ball' ? '毛線球' : n === 'star' ? '星星' : PIECES[n].name, document.createElement('i')); Art.thumb(c, s.p);
        b.onpointerdown = e => grabNew(e, s); b.onclick = e => { if (e.detail === 0) autoPlace(s); }; return b;
      }));
    }
    G.stock.forEach((s, k) => { const b = tray.children[k], n = left(s); b.ariaDisabled = n <= 0; b.lastChild.hidden = n === Infinity || (G.mode === 'edit' && PIECES[s.p[0]] !== undefined); b.lastChild.textContent = n; });
  }
  $('got').hidden = $('hint').hidden = G.mode !== 'play'; $('clear').hidden = choosing;
  if (G.mode === 'play') $('got').innerHTML = starRow(G.sim ? G.sim.stars.filter(s => s.got).length : 0);
  $('done').hidden = G.mode !== 'edit' || !G.proved;
  $('go').textContent = choosing ? '下一步' : G.sim ? '停' : '放球'; $('go').classList.toggle('stop', !!G.sim);
  $('go').disabled = choosing && !G.chosen.size; $('go').style.opacity = $('go').disabled ? .45 : 1;
  document.body.classList.toggle('running', !!G.sim); placeTools();
}
const canTurn = p => PIECES[p[0]]?.turn && !(G.mode === 'play' && G.lv.lockTurn);
function placeTools() {
  const t = $('tools'), p = G.sel; t.hidden = !p || !!G.sim || !!G.drag?.moved || G.mode === 'choose';
  if (t.hidden) return;
  const flip = canTurn(p) && PIECES[p[0]].flip; $('flip').hidden = !flip; $('turnL').hidden = $('turnR').hidden = !canTurn(p) || flip;
  $('remove').hidden = p[0] === 'goal' || (p[0] === 'ball' && G.things.filter(q => q[0] === 'ball').length < 2);
  const v = corners(p).flat().map(q => q[1]), low = Math.max(...v), high = Math.min(...v), h = stage.clientHeight, px = h / H;
  if (stage.clientWidth < 600 && ($('stageBox').clientHeight - h) / 2 > 64) { t.style.left = '50%'; t.style.top = h + 12 + 'px'; return; } // 小螢幕放在舞台下面，才不會擋住零件
  const top = low * px + 64 < h ? low * px + 8 : Math.max(4, high * px - 62), half = t.offsetWidth / 2;
  t.style.left = Math.max(half + 4, Math.min(stage.clientWidth - half - 4, p[1] * px)) + 'px'; t.style.top = top + 'px';
}
let toastTimer;
function toast(text, ms = 2200) { const t = $('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms); }

/* ---------- 擺零件 ---------- */
const others = me => [...(G.mode === 'play' ? solids(G.lv) : []), ...G.things.filter(q => q !== me)];
const fits = (p, me) => inRoom(p) && (p[0] === 'star' || !others(me).some(q => q[0] !== 'star' && overlap(p, q)));
// 目前看得到的提示位置，已經放好的不算
const slots = () => G.mode !== 'play' ? [] : G.lv.sol.slice(0, G.hints).filter(s => !G.things.some(p => p !== G.drag?.p && trayKey(p) === trayKey(s) && Math.hypot(p[1] - s[1], p[2] - s[2]) < .03));
// 找得到位置就回傳對齊好的零件：先吸附提示的位置，再找最近的空位
function fitted(p, me) {
  const near = slots().filter(s => s[0] === p[0] && Math.hypot(s[1] - p[1], s[2] - p[2]) < .85).sort((a, b) => Math.hypot(a[1] - p[1], a[2] - p[2]) - Math.hypot(b[1] - p[1], b[2] - p[2]))[0];
  if (near && fits(near, me)) return [...near];
  const list = []; for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) list.push([dx * .25, dy * .25]);
  for (const [dx, dy] of list.sort((a, b) => Math.hypot(...a) - Math.hypot(...b))) { const q = settle([p[0], snap(p[1]) + dx, snap(p[2]) + dy, ...p.slice(3)], others(me)); if (fits(q, me)) return q; }
  return null;
}
const point = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
const inStage = ([x, y]) => x > 0 && x < W && y > 0 && y < H;
function changed() { G.proved = false; G.trail = []; if (G.mode === 'edit') { store.draft = structuredClone(G.things.map(p => [...p])); save(); } }

function grabNew(e, s) {
  if (G.sim || G.drag) return;
  if (left(s) <= 0) { toast(G.mode === 'play' ? '這個用完了' : '已經放滿了'); return; }
  const p = [...s.p]; p.stock = s;
  G.drag = { id: e.pointerId, p, fresh: true, stock: s, from: [e.clientX, e.clientY], off: [0, e.pointerType === 'touch' ? -.5 : 0], moved: false };
  try { e.target.releasePointerCapture(e.pointerId); } catch { /* 沒有抓住就不用放 */ }
}
function autoPlace(s) {
  if (G.sim || left(s) <= 0) return;
  for (let r = 0; r < 60; r++) {
    const a = r * 2.4, q = fitted([s.p[0], 6 + Math.cos(a) * r * .1, 3.6 + Math.sin(a) * r * .06, ...s.p.slice(3)]);
    if (q) { q.stock = s; G.things.push(q); G.sel = q; changed(); Sound.event('drop'); refresh(); stage.focus({ preventScroll: true }); return; }
  }
  toast('沒有空位了');
}
function thingAt([x, y], list = G.things) {
  const grow = .22; let best = null;
  for (const p of list) for (const c of corners(p)) {
    const inside = polyHit(c, [[x - grow, y - grow], [x + grow, y - grow], [x + grow, y + grow], [x - grow, y + grow]], 0), d = Math.hypot(p[1] - x, p[2] - y);
    if (inside && (!best || d < best.d)) best = { p, d };
  }
  return best?.p || null;
}
stage.addEventListener('pointerdown', e => {
  if (!G || G.drag) return;
  if (G.sim) return;
  const at = point(e), p = thingAt(at);
  if (G.mode === 'choose') { if (p && PIECES[p[0]]) { if (!G.chosen.delete(p)) G.chosen.add(p); Sound.event('pick'); refresh(); } return; }
  if (!p && G.mode === 'play' && thingAt(at, G.lv.fixed)) toast('有圖釘的機關是固定的，不能動');
  G.sel = p; if (p) { G.drag = { id: e.pointerId, p, old: [...p], from: [e.clientX, e.clientY], off: [p[1] - at[0], p[2] - at[1]], moved: false }; Sound.event('pick'); }
  refresh();
});
addEventListener('pointermove', e => {
  const d = G?.drag; if (!d || e.pointerId !== d.id) return;
  if (!d.moved && Math.hypot(e.clientX - d.from[0], e.clientY - d.from[1]) < 7) return;
  if (!d.moved) { d.moved = true; if (d.fresh) { G.sel = d.p; Sound.event('pick'); } placeTools(); }
  const at = point(e); d.at = at; d.p[1] = at[0] + d.off[0]; d.p[2] = at[1] + d.off[1];
  d.fit = inStage(at) || inStage([d.p[1], d.p[2]]) ? fitted(d.p, d.p) : null;
});
function drop(e, cancel) {
  const d = G?.drag; if (!d || e.pointerId !== d.id) return;
  G.drag = null;
  if (!d.moved) { if (d.fresh && !cancel) autoPlace(d.stock); refresh(); return; }
  const out = !inStage(d.at), keep = !out && !cancel && d.fit;
  if (keep) { d.p.splice(0, d.p.length, ...d.fit); if (d.fresh) G.things.push(d.p); G.sel = d.p; Sound.event('drop'); changed(); }
  else if (d.fresh) { G.sel = null; Sound.event('back'); if (!out && !cancel) toast('這裡放不下，換個位置'); }
  else if (out && !cancel && canRemove(d.p)) remove(d.p);
  else { d.p.splice(0, d.p.length, ...d.old); Sound.event('back'); if (!out) toast('這裡放不下，換個位置'); }
  refresh();
}
addEventListener('pointerup', e => drop(e)); addEventListener('pointercancel', e => drop(e, true));
const canRemove = p => p[0] !== 'goal' && !(p[0] === 'ball' && G.things.filter(q => q[0] === 'ball').length < 2);
function remove(p) { if (!p || !canRemove(p)) return; G.things = G.things.filter(q => q !== p); G.sel = null; changed(); Sound.event('back'); refresh(); }
function turn(dir) {
  const p = G.sel; if (!p || !canTurn(p) || G.sim) return;
  let a = p[3] || 0;
  for (let i = 0; i < 24; i++) { // 轉到下一個放得下的角度
    const n = turned(p[0], a, dir); if (n === a) break; a = n;
    const q = fitted([p[0], p[1], p[2], a, ...p.slice(4)], p);
    if (q && (q[3] || 0) === a && Math.hypot(q[1] - p[1], q[2] - p[2]) < .4) { p.splice(0, p.length, ...q); changed(); Sound.event('turn'); refresh(); return; }
  }
  Sound.event('back'); toast('這裡不能再轉了');
}
function nudge(dx, dy) { const p = G.sel; if (!p || G.sim) return; const q = settle([p[0], snap(p[1]) + dx, snap(p[2]) + dy, ...p.slice(3)], others(p)); if (q[2] === p[2] && dy) q[2] = snap(p[2] + dy); if (fits(q, p)) { p.splice(0, p.length, ...q); changed(); Sound.event('turn'); refresh(); } }
stage.addEventListener('keydown', e => {
  if (!G) return;
  const act = { ArrowLeft: () => nudge(-.25, 0), ArrowRight: () => nudge(.25, 0), ArrowUp: () => nudge(0, -.25), ArrowDown: () => nudge(0, .25), r: () => turn(1), R: () => turn(-1), Delete: () => remove(G.sel), Backspace: () => remove(G.sel), ' ': () => $('go').click() }[e.key];
  if (act) { e.preventDefault(); act(); }
});

/* ---------- 放球 ---------- */
function run() {
  const lv = compile(); G.sel = null; G.trail = []; G.path = lv.balls.map(() => []); G.late = 0;
  G.sim = new Sim(lv, G.mode === 'play' ? G.things : lv.sol); G.left = 0; Sound.event('go'); $('toast').classList.remove('show'); refresh();
}
function stop(message) { G.trail = G.path || []; G.sim = null; G.cheer = 0; refresh(); if (message) toast(message); }
function tick(dt) {
  const s = G.sim; if (!s) return;
  G.left = Math.min(G.left + dt, .1);
  while (G.left >= DT && !s.over) {
    s.step(); G.left -= DT;
    if (s.n % 5 === 0) s.balls.forEach((b, i) => { const p = b.body.getPosition(), l = G.path[i].at(-1); if (!l || Math.hypot(l[0] - p.x, l[1] - p.y) > .18) G.path[i].push([p.x, p.y]); });
    for (const [name, power] of s.events.splice(0)) { Sound.event(name, power); if (name === 'star' && G.mode === 'play') $('got').innerHTML = starRow(s.stars.filter(x => x.got).length); if (name === 'win') confetti(); }
  }
  for (const it of s.items) if (it.kick) it.kick = it.kick < .03 ? 0 : it.kick * .88;
  if (!s.over) return;
  G.late += dt;
  if (s.won) { G.cheer += dt; if (G.late > 1.3) won(); } else if (G.late > .5) {
    G.fails++; if (G.fails > 1 && G.mode === 'play' && G.hints < G.lv.sol.length) { $('hint').classList.remove('shake'); void $('hint').offsetWidth; $('hint').classList.add('shake'); }
    stop(G.fails > 1 && G.mode === 'play' ? '點線是球剛剛走的路。也可以按燈泡看提示' : '差一點！看看球走的路，再調一下');
  }
}
function won() {
  const n = G.sim.stars.filter(s => s.got).length, own = G.own;
  if (G.mode === 'edit') { stop('過關了！按「完成」就可以存起來'); G.proved = pieceCount() > 0; if (!G.proved) toast('球自己就會進去，再放一點機關吧'); refresh(); return; }
  const lv = G.lv, d = $('win'); stop(); if (!own) Isle.done(); Isle.rest();
  if (!own) { store.stars[lv.name] = Math.max(n, store.stars[lv.name] || 0); save(); }
  const all = Math.min(3, lv.stars.length); d.querySelector('h2').textContent = n === 3 ? '全部拿到了！' : '進紙箱了！';
  d.querySelector('.stars').innerHTML = all ? starRow(n) : ''; d.querySelector('.stars').hidden = !all;
  const last = !own && G.i === LEVELS.length - 1, tired = !rested && Date.now() - startedAt > 15 * 60e3; if (tired) rested = true;
  d.querySelector('p').textContent = tired ? '玩了十五分鐘，看看遠方，休息一下眼睛。' : last ? '你就是紙箱機關王！來出一關考考別人吧。' : n < all ? '還有星星沒拿到，可以再試別的擺法。' : '';
  $('next').textContent = own ? '回我的關卡' : last ? '自己出關卡' : '下一關';
  const c = d.querySelector('canvas'), g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 360, 300); g.scale(1.9, 1.9); Art.goalBack(g, [.95, .98], true, .06); Art.goalFront(g, [.95, .98]); Art.ball(g, 0, .45, 1.24);
  d.showModal(); Sound.say(n === 3 ? '太棒了，星星全部拿到了' : '進紙箱了，好厲害');
}
function confetti() {
  if (calm) return; const [x, y] = compile().goal, colors = ['#d9503f', '#f3bf4f', '#6b9e63', '#4a7fa8', '#e98a8f'];
  for (let i = 0; i < 46; i++) G.bits.push({ x, y: y - .4, vx: (Math.random() - .5) * 8, vy: -4 - Math.random() * 6, a: Math.random() * 6, w: (Math.random() - .5) * 12, c: colors[i % 5], life: 2.2 });
}

/* ---------- 畫面 ---------- */
function resize() {
  if (!G) return;
  const box = $('stageBox').getBoundingClientRect(), w = Math.max(200, Math.min(box.width, box.height * W / H)), k = Math.min(2, devicePixelRatio || 1), wrap = $('stageWrap');
  wrap.style.width = w + 'px'; wrap.style.height = w * H / W + 'px';
  stage.width = Math.round(w * k); stage.height = Math.round(w * k * H / W); bgCache = null; placeTools();
}
new ResizeObserver(() => resize()).observe($('stageBox'));
function outline(p, color, dash) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineJoin = 'round'; if (dash) ctx.setLineDash([12, 10]);
  for (const c of corners(p)) { ctx.beginPath(); c.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * 100, y * 100)); ctx.closePath(); ctx.stroke(); }
  ctx.restore();
}
function draw() {
  const k = stage.width / (W * 100), lv = compile(), s = G.sim, dark = G.bg === 'night';
  if (!bgCache) { bgCache = document.createElement('canvas'); bgCache.width = stage.width; bgCache.height = stage.height; bgCache.getContext('2d').drawImage(Art.images[G.bg], 0, 0, stage.width, stage.height); }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bgCache, 0, 0); ctx.setTransform(k, 0, 0, k, 0, 0);
  const d = G.drag?.moved ? G.drag : null, show = p => { // 拖曳中的零件另外畫
    if (d?.p === p) return; Art.piece(ctx, p);
  };
  const gone = d?.p[0], ballsAt = s ? s.balls.map(b => { const p = b.body.getPosition(); return [p.x, p.y, b.body.getAngle()]; }) : lv.balls;
  if (gone !== 'goal') Art.goalBack(ctx, lv.goal, s?.won, s?.won ? Math.abs(Math.sin(G.cheer * 7)) * .12 : 0);
  if (s) {
    for (const it of s.items) { const b = it.body.getPosition(); Art.piece(ctx, [it.type, b.x, b.y, it.a, it.len], { item: it, t: clock, wind: true, pinned: it.fixed && G.mode === 'play' }); }
  } else {
    for (const q of slots()) { ctx.globalAlpha = .42; Art.piece(ctx, q, { shadow: false }); ctx.globalAlpha = 1; outline(q, dark ? '#fffaf0' : '#33304a', true); }
    if (G.mode === 'play') lv.fixed.forEach(p => Art.piece(ctx, p, { pinned: true }));
    G.things.forEach(p => { if (PIECES[p[0]]) show(p); });
    ctx.fillStyle = dark ? '#fbe7a6' : '#33304a'; ctx.globalAlpha = .6;
    for (const path of G.trail) for (const [x, y] of path) { ctx.beginPath(); ctx.arc(x * 100, y * 100, 5, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  const ballThings = G.mode === 'play' ? [] : G.things.filter(p => p[0] === 'ball');
  lv.balls.forEach(([x, y], i) => { if (!(d && ballThings[i] === d.p)) { ctx.globalAlpha = s ? .45 : 1; Art.put(ctx, ['clip', x, y]); ctx.globalAlpha = 1; } });
  ballsAt.forEach(([x, y, a], i) => { if (!(d && ballThings[i] === d.p)) Art.ball(ctx, i, x, y, a); });
  if (gone !== 'goal') Art.goalFront(ctx, lv.goal);
  const starThings = G.mode === 'play' ? [] : G.things.filter(p => p[0] === 'star');
  (s ? s.stars.filter(q => !q.got).map(q => [q.x, q.y]) : lv.stars.filter((_, i) => !(d && starThings[i] === d.p))).forEach(([x, y]) => Art.star(ctx, x, y, calm ? 0 : clock, .9));
  if (G.mode === 'choose') for (const p of G.things) if (PIECES[p[0]]) outline(p, G.chosen.has(p) ? '#d9503f' : dark ? '#8aa0b0' : '#6f7a92', !G.chosen.has(p));
  if (G.sel && !d && !s) outline(G.sel, dark ? '#fffaf0' : '#33304a', true);
  if (d) {
    const one = (p, alpha) => { ctx.globalAlpha = alpha; if (p[0] === 'ball') Art.ball(ctx, 0, p[1], p[2]); else if (p[0] === 'star') Art.star(ctx, p[1], p[2]); else if (p[0] === 'goal') { Art.goalBack(ctx, [p[1], p[2]]); Art.goalFront(ctx, [p[1], p[2]]); } else Art.piece(ctx, p); ctx.globalAlpha = 1; };
    if (d.fit) { one(d.fit, 1); outline(d.fit, dark ? '#fffaf0' : '#35694f', true); } else { one(d.p, .55); outline(d.p, '#d9503f', false); }
  }
  // 第一關用一隻手示範
  if (G.mode === 'play' && !G.own && G.i === 0 && !G.things.length && !d && !s) {
    const q = G.lv.sol[0], t = (clock % 2.6) / 2.6, m = Math.min(1, Math.max(0, (t - .12) / .6)), e = m * m * (3 - 2 * m), x = 11.4 + (q[1] - 11.4) * e, y = 2 + (q[2] - 2) * e;
    if (t < .9) { ctx.globalAlpha = .8; Art.piece(ctx, [q[0], x, y, q[3]]); ctx.globalAlpha = 1; Art.put(ctx, ['hand', x, y + .55]); }
  }
  for (const b of G.bits) { ctx.save(); ctx.translate(b.x * 100, b.y * 100); ctx.rotate(b.a); ctx.fillStyle = b.c; ctx.globalAlpha = Math.min(1, b.life); ctx.fillRect(-8, -5, 16, 10 * Math.cos(b.a * 1.7)); ctx.restore(); }
}
let before = 0;
function frame(now) {
  const dt = Math.min(.1, (now - before) / 1000); before = now; clock += dt;
  if (G) { tick(dt); if (G) { G.bits = G.bits.filter(b => (b.life -= dt) > 0); for (const b of G.bits) { b.vy += 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; b.vx *= .99; } draw(); } }
  requestAnimationFrame(frame);
}

/* ---------- 按鈕 ---------- */
$('start').onclick = () => { const i = LEVELS.findIndex(l => !(l.name in store.stars)); play(i < 0 ? 0 : i); };
$('toLevels').onclick = () => { tab = Math.min(tab, 2); go('levels'); };
$('toMine').onclick = () => { tab = 3; go('levels'); };
document.querySelector('[data-go=home]').onclick = () => go('home');
$('leave').onclick = () => {
  if (G.mode === 'choose') { G.mode = 'edit'; G.chosen = null; heading('出關卡'); $('tray').of = null; refresh(); return; }
  tab = G.mode === 'edit' || G.own ? 3 : Math.floor(G.i / 8); go('levels');
};
$('go').onclick = () => {
  if (G.mode === 'choose') return nameIt();
  if (G.sim) { if (!G.sim.won) stop(); return; }
  if (G.mode === 'play' && !G.things.length) toast('把零件拖到舞台上看看');
  run();
};
$('hint').onclick = () => { if (G.sim) return; $('hint').classList.remove('shake'); if (G.hints < G.lv.sol.length) G.hints++; G.trail = []; toast(G.hints < G.lv.sol.length ? '把零件放到虛線的位置。再按一次看下一個' : '把零件放到虛線的位置'); };
$('clear').onclick = () => {
  if (G.sim) return;
  if (G.mode === 'edit') { ask('全部重新開始嗎？', '重新開始', () => { G.things = [['goal', 9, 6.7], ['ball', 2.5, 1]]; G.sel = null; changed(); store.draft = null; save(); refresh(); }); return; }
  G.things = []; G.sel = null; changed(); Sound.event('back'); refresh();
};
$('turnL').onclick = () => turn(-1); $('turnR').onclick = $('flip').onclick = () => turn(1); $('remove').onclick = () => remove(G.sel);
const muteView = () => { Sound.muted = store.muted; $('mute').ariaPressed = store.muted; };
$('mute').onclick = () => { store.muted = !store.muted; save(); muteView(); if (store.muted) Sound.hush(); };
$('done').onclick = () => { G.mode = 'choose'; G.chosen = new Set(); G.sel = null; G.trail = []; heading('選零件'); refresh(); };
function nameIt() {
  const lv = compile();
  if (!new Sim(lv, lv.sol).run().won) { toast('這樣選過不了關，回上一步再試一次'); return; }
  if (new Sim(lv, []).run().won) { toast('少了這些零件也會過關，換幾個選選看', 3000); return; }
  $('mineName').value = G.index === null ? `我的機關 ${store.mine.length + 1}` : store.mine[G.index].name; $('save').showModal();
}
$('saveOk').onclick = () => {
  const lv = Mine.clean({ ...compile(), name: $('mineName').value.trim() || '我的機關' }), at = G.index; if (!lv) return;
  lv.bg = G.bg; if (at === null) store.mine.unshift(lv); else store.mine[at] = lv;
  store.draft = null; save(); $('save').close(); tab = 3; go('levels');
};
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
$('again').onclick = () => { $('win').close(); Isle.start(); refresh(); };
$('next').onclick = () => { $('win').close(); if (G.own) { tab = 3; go('levels'); } else if (G.i === LEVELS.length - 1) edit(store.draft); else play(G.i + 1); };
$('win').addEventListener('cancel', e => e.preventDefault());

muteView();
Art.load().then(() => { requestAnimationFrame(frame); document.body.dataset.ready = 1; });
