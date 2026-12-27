// 選單、按鈕和手指操作。規則在 rules.js，畫圖在 view.js。
const $ = id => document.getElementById(id);
const { SNACKS, MONSTERS, MAPS } = DATA;
const KEY = 'tower.save';
const save = { mode: 'family', speed: 1, stars: { family: {}, duty: {} }, best: {}, seen: [], run: null };
try { const old = JSON.parse(localStorage.getItem('adults.' + KEY)); if (old) Object.assign(save, old, { stars: { ...save.stars, ...old.stars } }); } catch {}
const keep = () => { try { localStorage.setItem('adults.' + KEY, JSON.stringify(save)); } catch {} };

let game = null, paused = false, bank = 0, before = 0, tipLeft = 0, newsLeft = 0, coach = '';
const ui = { pick: null, over: null, spot: null, chosen: null, aiming: false };
const news = [];

// ───────── 首頁 ─────────
const starsOf = (mode, i) => save.stars[mode][MAPS[i].id] || 0;
const isOpen = i => !i || starsOf('family', i - 1) + starsOf('duty', i - 1) > 0;
const starRow = n => [1, 2, 3].map(i => `<img src="img/star.webp" alt="" class="${i <= n ? '' : 'off'}">`).join('');
function drawHome() {
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.value === save.mode);
  $('maps').innerHTML = MAPS.map((m, i) => { const n = starsOf(save.mode, i), best = save.mode === 'duty' && save.best[m.id];
    return `<li><button type="button" value="${i}" ${isOpen(i) ? '' : 'disabled'} aria-label="${m.name}，${isOpen(i) ? n + ' 顆星' : '先守住前一關'}"><img src="img/goal-${m.id}.webp" alt=""><b>${m.name}</b><span class="stars">${isOpen(i) ? starRow(n) : '還沒開'}</span>${best ? `<small>最多 ${best} 波</small>` : ''}</button></li>`; }).join('');
}
function goHome() { game = null; paused = false; Sound.music(false); for (const id of ['play', 'pause', 'end']) $(id).hidden = true; $('home').hidden = false; document.body.classList.add('cover'); VIEW.clear(); drawHome(); }
$('modes').onclick = e => { const b = e.target.closest('button'); if (!b) return; save.mode = b.value; keep(); Sound.play('tap'); drawHome(); };
$('maps').onclick = e => { const b = e.target.closest('button'); if (b) start(+b.value, true); };

// ───────── 開始一關 ─────────
function start(index, again) {
  const old = again && save.run?.i === index && save.run.mode === save.mode && RULES.unpack(save.run);
  game = old || RULES.create(index, save.mode); paused = false; bank = 0; news.length = 0; newsLeft = 0; $('news').hidden = true;
  Object.assign(ui, { pick: null, over: null, spot: null, chosen: null, aiming: false }); VIEW.clear();
  for (const id of ['home', 'pause', 'end']) $(id).hidden = true;
  $('play').hidden = false; document.body.classList.remove('cover');
  $('shop').innerHTML = game.map.bag.map(k => `<button type="button" value="${k}"><img src="img/${k}-1.webp" alt="" draggable="false"><span>${SNACKS[k].name}</span><b>${SNACKS[k].tiers[0].cost}</b></button>`).join('');
  $('shop').dataset.n = game.map.bag.length;
  shown = {}; closeInfo(); fit(); refresh(); Sound.play('build'); Sound.tempo(1); Sound.music(true);
  if (index && !old) for (const k of game.map.fresh) tell(`${k}-1`, `新小吃：${SNACKS[k].name}`, SNACKS[k].job);
  coach = !old && index === 0 && !starsOf('family', 0) && !starsOf('duty', 0) ? 'pick' : '';
  if (coach) tip('先點蝦捲，再點路旁邊的格子', 99); else if (old) tip(`接著上次，從第 ${old.wave + 1} 波開始`, 4); else tip(`守住${game.map.guard}！先擺好小吃，再叫妖怪出來`, 4);
}
const fit = () => {
  if (!game) return;
  const wide = innerWidth > innerHeight; document.body.classList.toggle('wide', wide);
  const s = $('stats').getBoundingClientRect(), b = $('bar').getBoundingClientRect();
  const free = wide ? { x: 0, y: 0, w: b.left, h: innerHeight } : { x: 0, y: s.bottom, w: innerWidth, h: b.top - s.bottom };
  document.documentElement.style.setProperty('--boardw', free.w + 'px'); document.documentElement.style.setProperty('--boardtop', free.y + 'px');
  VIEW.layout(game.map, free);
};
addEventListener('resize', fit);

// ───────── 提示 ─────────
function tip(text, time = 2.4) { $('tip').textContent = text; $('tip').classList.toggle('on', !!text); tipLeft = time; }
function tell(img, title, text) { news.push({ img, title, text }); }
function nextNews() { const n = news.shift(); $('news').hidden = !n; if (!n) return; newsLeft = 4.2; $('news').querySelector('img').src = `img/${n.img}.webp`; $('news').querySelector('b').textContent = n.title; $('news').querySelector('span').textContent = n.text; }
$('news').onclick = () => { newsLeft = 0; nextNews(); };

// ───────── 按鈕列 ─────────
let shown = {};
const set = (id, text) => { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } };
function refresh() {
  const g = game;
  set('hearts', String(g.hearts)); set('coins', String(g.coins)); set('wave', g.endless ? `${g.wave} 波` : `${g.wave}/${g.waves}`); set('speed', `${save.speed} 倍`);
  for (const b of $('shop').children) { b.classList.toggle('poor', SNACKS[b.value].tiers[0].cost > g.coins); b.setAttribute('aria-pressed', ui.pick === b.value); }
  for (const [id, left, all] of [['roar', g.roarWait, RULES.ROAR_WAIT], ['feast', g.feastWait, RULES.FEAST_WAIT]]) { $(id).style.setProperty('--left', left / all); $(id).classList.toggle('wait', left > 0); }
  $('feast').setAttribute('aria-pressed', ui.aiming);
  const can = RULES.canCall(g); $('call').disabled = !can; $('call').classList.toggle('ready', can && !g.monsters.length);
  const extra = g.rest > 0 && g.mode === 'duty' ? Math.round(g.rest) : 0;
  set('callText', !can ? (g.queue.length ? '妖怪來了' : '最後一波') : extra ? `下一波 +${extra}` : g.wave ? '下一波' : '開始');
  const key = can ? g.wave + (g.endless ? 'e' : '') : ''; if (shown.next !== key) { shown.next = key; $('nextUp').innerHTML = can ? [...new Set(RULES.readWave(RULES.waveText(g)).map(q => q.kind))].map(k => `<img src="img/${VIEW.face(k)}.webp" alt="${MONSTERS[k].name}">`).join('') : ''; }
  if (ui.chosen) for (const b of $('info').querySelectorAll('[data-cost]')) b.classList.toggle('poor', +b.dataset.cost > g.coins);
}
function closeInfo() { ui.chosen = null; $('info').hidden = true; }
function stat(s, t) {
  if (s.kind === 'tea') return `旁邊出餐快 ${Math.round(t.boost * 100)}%`;
  return [`份量 ${t.feed}${t.shots ? '×' + t.shots : ''}`, `${t.gap} 秒一次`, t.slow ? `減速 ${Math.round(t.slow * 100)}%` : '', t.push ? `推 ${t.push} 格` : ''].filter(Boolean).join('　');
}
function openInfo(s) {
  Object.assign(ui, { chosen: s, pick: null, spot: null, aiming: false });
  const info = SNACKS[s.kind], t = RULES.tier(s), next = RULES.upgrades(s);
  $('info').innerHTML = `<div class="who"><img src="img/${s.kind}-${s.tier + 1}.webp" alt=""><p><b>${t.name || `${info.name} ${s.tier + 1} 級`}</b><span>${t.note || stat(s, t)}</span></p><button type="button" data-do="close" aria-label="關閉">✕</button></div>
    <div class="ups">${next.map(i => { const n = info.tiers[i]; return `<button type="button" class="up" data-do="up" data-to="${i}" data-cost="${n.cost}"><img src="img/${s.kind}-${i + 1}.webp" alt=""><span><b>${n.name || '升級'}</b><small>${n.note || stat(s, n)}</small></span><i>${n.cost}</i></button>`; }).join('') || '<p class="top">已經是最高級了</p>'}</div>
    <div class="etc">${info.aim ? `<button type="button" data-do="aim">順序：${s.aim === 'front' ? '最前面的先' : '最餓的先'}</button>` : ''}<button type="button" data-do="sell">收攤，拿回 ${RULES.refund(s)} 元</button></div>`;
  $('info').hidden = false; refresh();
}
$('info').onclick = e => {
  const b = e.target.closest('[data-do]'), s = ui.chosen; if (!b || !s) return;
  if (b.dataset.do === 'close') { Sound.play('tap'); closeInfo(); }
  if (b.dataset.do === 'up') { if (RULES.upgrade(game, s, +b.dataset.to)) openInfo(s); else { Sound.play('no'); tip('錢還不夠，再餵飽幾隻'); } }
  if (b.dataset.do === 'aim') { s.aim = s.aim === 'front' ? 'hungry' : 'front'; Sound.play('tap'); openInfo(s); }
  if (b.dataset.do === 'sell') { RULES.sell(game, s); closeInfo(); }
};
function place(kind, u, v) {
  const s = RULES.build(game, kind, u, v);
  if (!s) { Sound.play('no'); tip(RULES.canBuild(game, u, v) ? '錢還不夠，再餵飽幾隻' : '這裡不能擺'); return false; }
  ui.spot = null; if (game.coins < SNACKS[kind].tiers[0].cost) { ui.pick = null; ui.over = null; }
  if (coach === 'pick') { coach = 'call'; tip('擺好了！再擺一個，或是按「開始」', 99); }
  return true;
}

// 選小吃：點一下再點格子，或是直接拖到地圖上
let drag = null;
$('shop').addEventListener('pointerdown', e => {
  const b = e.target.closest('button'); if (!b || paused) return;
  if (ui.spot) { const { u, v } = ui.spot; if (place(b.value, u, v)) ui.pick = null; drag = null; return; }
  drag = { id: e.pointerId, kind: b.value, x: e.clientX, y: e.clientY, moved: false, was: ui.pick === b.value };
  if (SNACKS[b.value].tiers[0].cost > game.coins) { Sound.play('no'); tip('錢還不夠，再餵飽幾隻'); drag = null; return; }
  closeInfo(); ui.aiming = false; ui.pick = b.value; Sound.play('tap'); tip(`${SNACKS[b.value].name}：${SNACKS[b.value].job}`, 5);
});
// 用鍵盤按 Enter 也能選
$('shop').addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail === 0) { ui.pick = ui.pick === b.value ? null : b.value; closeInfo(); } });
addEventListener('pointermove', e => {
  if (!game || !drag || e.pointerId !== drag.id) return;
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 12) drag.moved = true;
  if (drag.moved) ui.over = cellAt(e);
});
const drop = e => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null; if (!game) return;
  if (d.moved) { const c = cellAt(e), on = document.elementFromPoint(e.clientX, e.clientY) === VIEW.canvas; if (on && e.type === 'pointerup') { place(d.kind, c.u, c.v); ui.pick = null; } ui.over = null; }
  else if (d.was) { ui.pick = null; tip(''); }
};
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

// ───────── 地圖上的手指 ─────────
const cellAt = e => { const p = VIEW.spot(e.clientX, e.clientY); return { u: Math.floor(p.u), v: Math.floor(p.v), fu: p.u, fv: p.v }; };
VIEW.canvas.addEventListener('pointermove', e => { if (game && !drag) ui.over = cellAt(e); });
VIEW.canvas.addEventListener('pointerleave', () => { if (!drag) ui.over = null; });
VIEW.canvas.addEventListener('pointerdown', e => {
  if (!game || paused || game.state !== 'play') return;
  const c = cellAt(e), p = { u: c.fu, v: c.fv }; ui.over = c;
  if (ui.aiming) { ui.aiming = false; RULES.feast(game, p.u, p.v); return; }
  const bag = game.bags.find(b => RULES.dist(b, p) < .65); if (bag) return RULES.openBag(game, bag);
  if (ui.pick && RULES.canBuild(game, c.u, c.v)) { place(ui.pick, c.u, c.v); return; }
  if (game.mode === 'family') {
    // 妖怪的圖比腳底高，飛的又更高，所以往上抓一點
    const near = game.monsters.map(m => { const [x, y] = VIEW.at(m.u, m.v); return { m, far: Math.hypot(x - e.clientX, y - VIEW.cell * (m.info.fly ? .6 : .2) * Math.max(1, m.info.size * .8) - e.clientY) / VIEW.cell / Math.max(1, m.info.size * .85) }; }).sort((a, b) => a.far - b.far)[0];
    if (near && near.far < .72) { RULES.candy(game, near.m); if (coach === 'candy') { coach = ''; tip('就是這樣，多點幾下！'); } return; }
  }
  const s = game.snacks.find(s => s.cu === c.u && s.cv === c.v);
  if (s) { Sound.play('tap'); return openInfo(s); }
  const had = ui.chosen || ui.pick || ui.spot; closeInfo(); ui.pick = null;
  if (RULES.canBuild(game, c.u, c.v) && !(ui.spot && ui.spot.u === c.u && ui.spot.v === c.v)) { ui.spot = { u: c.u, v: c.v }; Sound.play('tap'); tip('這裡要擺什麼？點一種小吃', 4); }
  else { ui.spot = null; if (had) tip(''); }
});

$('roar').onclick = () => { if (!RULES.roar(game)) { Sound.play('no'); tip(`劍獅還在喘氣，再等 ${Math.ceil(game.roarWait)} 秒`); } };
$('feast').onclick = () => { if (game.feastWait > 0) { Sound.play('no'); return tip(`還在備料，再等 ${Math.ceil(game.feastWait)} 秒`); } ui.aiming = !ui.aiming; ui.pick = null; ui.spot = null; closeInfo(); Sound.play('tap'); tip(ui.aiming ? '點地圖，選辦桌的地方' : '', 6); };
$('call').onclick = () => {
  if (!game.snacks.length) { Sound.play('no'); return tip('先擺一個小吃再開始'); }
  if (!RULES.callWave(game)) return;
  if (coach === 'call') { coach = game.mode === 'family' ? 'candy' : ''; tip(coach ? '用手指點妖怪，餵牠吃糖！' : '點擺好的小吃就能升級', 8); }
};
$('speed').onclick = () => { save.speed = save.speed % 3 + 1; keep(); Sound.play('tap'); refresh(); };

// ───────── 暫停和結束 ─────────
function pause(v) { if (!game || game.state !== 'play') return; paused = v; $('pause').hidden = !v; Sound.music(!v); if (v) $('resume').focus(); }
$('pauseBtn').onclick = () => pause(true); $('resume').onclick = () => pause(false);
$('restart').onclick = () => start(game.index); $('quit').onclick = goHome; $('endHome').onclick = goHome;
addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
addEventListener('keydown', e => { if (!game || e.target.closest?.('dialog')) return; if (e.key === 'Escape') { if (ui.pick || ui.spot || ui.chosen || ui.aiming) { Object.assign(ui, { pick: null, spot: null, aiming: false }); closeInfo(); } else pause(!paused); } });

function finish() {
  const g = game, won = g.state === 'won', n = RULES.stars(g), id = g.map.id, last = g.index === MAPS.length - 1;
  Sound.music(false); closeInfo(); Object.assign(ui, { pick: null, spot: null, aiming: false }); tip('');
  if (won) save.stars[g.mode][id] = Math.max(save.stars[g.mode][id] || 0, n);
  if (save.run?.i === g.index && save.run.mode === g.mode) save.run = null;
  const record = g.endless && g.wave - 1 > (save.best[id] || 0); if (record) save.best[id] = g.wave - 1;
  keep();
  $('endPic').src = won || g.endless ? `img/goal-${id}.webp` : 'img/m-h.webp';
  $('endTitle').textContent = won ? `守住${g.map.guard}了！` : g.endless ? `守住 ${g.wave - 1} 波！` : '被吃光光了';
  $('endStars').innerHTML = won ? starRow(n) : ''; $('endStars').setAttribute('aria-label', won ? `${n} 顆星` : ''); $('endStars').hidden = !won;
  $('endNote').textContent = won ? `一共餵飽 ${g.full} 隻妖怪。${n < 3 ? (g.broken ? '下次少補一次心，星星會更多。' : `心剩下 ${g.maxHearts * .9} 顆以上就有 3 顆星。`) : ''}`
    : g.endless ? (record ? '這是你的新紀錄。' : `最高紀錄是 ${save.best[id]} 波。`) : `撐到第 ${g.wave} 波。試試把小吃擺在轉角，一次照顧兩邊的路。`;
  $('endNext').textContent = won && !last ? `下一關：${MAPS[g.index + 1].name}` : won ? '再守一次' : '再試一次';
  $('endNext').onclick = () => start(won && !last ? g.index + 1 : g.index);
  $('endLess').hidden = !(won && g.mode === 'duty');
  setTimeout(() => { if (game === g && g.state !== 'play') { $('end').hidden = false; $('endNext').focus(); } }, 900);
}
$('endLess').onclick = () => { RULES.goOn(game); $('end').hidden = true; shown = {}; Sound.music(true); };

// ───────── 每一格畫面 ─────────
const heard = { shrimp: 1, beef: 1, fish: 1, ice: 1, toast: 1 };
function hear() {
  for (const e of game.events) {
    VIEW.react(game, e);
    if (e.type === 'serve') { if (heard[e.s.kind]) Sound.play(e.s.kind); }
    else if (e.type === 'wave') {
      Sound.play(e.boss ? 'boss' : 'wave'); Sound.tempo(e.boss ? 1.25 : 1); if (!coach) tip(!game.endless && e.n === game.waves ? '最後一波！' : `第 ${e.n} 波`, 1.8);
      for (const k of new Set(game.queue.map(q => q.kind))) if (!save.seen.includes(k)) { save.seen.push(k); if (k === 'd') save.seen.push('s'); tell(VIEW.face(k), MONSTERS[k].name, MONSTERS[k].say); } keep();
    }
    else if (e.type === 'clear') { save.run = RULES.pack(game); keep(); Sound.play('clear'); Sound.tempo(1); if (game.state === 'play') tip(`守住了，賺 ${e.coins} 元`); }
    else if (e.type === 'mend') { Sound.play('mend'); tip('大家一起把城修好了，心補滿！', 3.5); }
    else if (e.type === 'won' || e.type === 'lost') { Sound.play(e.type); finish(); }
    else if (e.type === 'trick') { Sound.play('trick'); if (e.m.info.boss) tip({ N: '年獸大吼，小吃嚇到了！', T: '颱風妖颳大風，妖怪變快了！', K: '餓餓大王叫小弟來了！' }[e.m.kind], 1.8); }
    else Sound.play(e.type);
  }
  game.events.length = 0;
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.1, (now - before) / 1000 || 0); before = now; if (!game) return;
  if (!paused) {
    bank += dt * save.speed;
    for (let guard = 0; bank >= 1 / 60 && guard < 24; guard++) { RULES.step(game, 1 / 60); bank -= 1 / 60; }
    if (bank > .2) bank = 0;
    if (tipLeft > 0 && (tipLeft -= dt) <= 0) tip('', 0);
    if ((newsLeft -= dt) <= 0 && (news.length || !$('news').hidden)) nextNews();
    if (ui.chosen && !game.snacks.includes(ui.chosen)) closeInfo();
  }
  hear(); if (!game) return; refresh(); VIEW.draw(game, ui, paused ? 0 : dt);
}

// ───────── 圖鑑、說明、聲音 ─────────
$('openBook').onclick = () => {
  $('snackList').innerHTML = Object.entries(SNACKS).map(([k, s]) => `<li><img src="img/${k}-1.webp" alt=""><p><b>${s.name}</b>${s.job}<br><span>絕招：${s.tiers[3].name}（${s.tiers[3].note}）或${s.tiers[4].name}（${s.tiers[4].note}）</span></p></li>`).join('');
  $('monsterList').innerHTML = Object.entries(MONSTERS).map(([k, m]) => { const met = save.seen.includes(k); return `<li class="${met ? '' : 'new'}"><img src="img/${VIEW.face(k)}.webp" alt=""><p><b>${met ? m.name : '還沒遇過'}</b>${met ? m.say : ''}</p></li>`; }).join('');
  $('book').showModal();
};
$('openRules').onclick = () => $('rules').showModal();
for (const d of document.querySelectorAll('dialog')) { d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }); }
const mutes = document.querySelectorAll('.mute'), paintMute = () => mutes.forEach(b => { b.textContent = Sound.on ? '聲音開' : '聲音關'; });
mutes.forEach(b => { b.onclick = () => { Sound.toggle(); paintMute(); }; }); paintMute();
// 單獨發布時沒有選單可以回，就不放連結
if (location.pathname.includes('/tower/')) { const a = $('allGames'); a.hidden = false; if (/\/adults\//.test(document.referrer)) a.href = '../index.html'; }
document.addEventListener('contextmenu', e => { if (e.target === VIEW.canvas) e.preventDefault(); });

(async () => {
  let n = 0; await Promise.all(VIEW.pictures.map(p => VIEW.load(p).then(() => { $('loaded').style.width = ++n / VIEW.pictures.length * 100 + '%'; })));
  $('load').hidden = true; goHome(); requestAnimationFrame(frame);
})();
