// 流程：首頁、選座位、每關（說明、倒數、遊戲、成績）、頒獎。
{
  const $ = id => document.getElementById(id);
  const { GAMES, ranks, stars, awards, nearest } = Party;
  const NAMES = ['熊熊', '兔兔', '小雞', '怪獸'], CARD_ORDER = [2, 3, 0, 1]; // 卡片由上排開始排，座位 0 是左下
  const KINDS = [['adult', '大人', ''], ['kid', '小朋友', '5 歲上下'], ['baby', '小寶貝', '3 歲上下'], ['bot', '電腦', '']];
  const HELP = { adult: 0, kid: 1, baby: 2, bot: 0 };
  const save = (k, v) => { try { localStorage.setItem('adults.' + 'party.' + k, JSON.stringify(v)); } catch {} };
  const read = (k, ok, d) => { try { const v = JSON.parse(localStorage.getItem('adults.' + 'party.' + k)); return ok(v) ? v : d; } catch { return d; } };

  let seats = read('seats', v => Array.isArray(v) && v.length === 4 && v.every(k => k === null || k in HELP), ['kid', 'baby', 'adult', 'adult']);
  let length = read('length', v => [3, 5, 7].includes(v), 3);
  let phase = 'home', who = [], queue = [], round = 0, single = false, total = [], history = [], lastFirst = '';
  let g, game, mem = [], fx, ready = [], clock = 0, paused = false, touches = new Map();

  const show = id => { for (const s of ['home', 'seats', 'intro', 'result', 'final']) $(s).hidden = s !== id; $('pause').hidden = !['intro', 'count', 'play'].includes(phase); };
  const big = (s = '') => { const b = $('big'); b.textContent = s; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); };
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const heroImg = (seat, mood) => el('img', { src: `img/${View.HERO[seat]}-${mood}.webp`, alt: '' });
  const paint = (e, seat) => { e.style.setProperty('--me', View.COLOR[seat]); e.style.setProperty('--on', View.ON[seat]); return e; };

  // ---- 首頁和座位 ----
  function goHome() { phase = 'home'; g = null; Sound.music(0); Sound.say(''); View.clear(); big(); show('home'); }
  function goSeats() { phase = 'seats'; g = null; Sound.music(0); View.clear(); big(); drawSeats(); show('seats'); }
  function setSeat(i, kind) { seats[i] = kind; save('seats', seats); Sound.play('ready', i); drawSeats(); }
  function drawSeats() {
    $('cards').replaceChildren(...CARD_ORDER.map(i => {
      if (!seats[i]) { const b = el('button', { type: 'button', className: 'card empty', onclick: () => setSeat(i, 'adult') }, heroImg(i, 'ok'), el('b', { textContent: '點我加入' })); b.setAttribute('aria-label', `${NAMES[i]}加入`); return b; }
      const out = el('button', { type: 'button', className: 'out', textContent: '×', onclick: () => setSeat(i, null) }); out.setAttribute('aria-label', `${NAMES[i]}離開`);
      return paint(el('div', { className: 'card' }, heroImg(i, 'win'), el('div', {}, ...KINDS.map(([k, name, note]) => { const b = el('button', { type: 'button', textContent: name, onclick: () => setSeat(i, k) }, ...(note ? [el('small', { textContent: note })] : [])); b.setAttribute('aria-pressed', seats[i] === k); return b; })), out), i);
    }));
    const n = seats.filter(Boolean).length, people = seats.filter(k => k && k !== 'bot').length, ok = n >= 2 && people >= 1;
    $('seatNote').textContent = ok ? `${n} 位選手，每關大約半分鐘` : people ? '還要再一位，也可以選電腦' : '至少要有一個真人';
    $('go').disabled = $('toPick').disabled = !ok;
    $('lengths').replaceChildren(...[3, 5, 7].map(k => { const b = el('button', { type: 'button', textContent: `${k} 關`, onclick: () => { length = k; save('length', k); Sound.play('tap'); drawSeats(); } }); b.setAttribute('aria-pressed', length === k); return b; }));
  }
  function shuffled() { const a = GAMES.map(x => x.id); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } if (a[0] === lastFirst) a.push(a.shift()); lastFirst = a[0]; return a; }
  function start(ids, one = false) {
    who = [0, 1, 2, 3].filter(i => seats[i]); queue = ids; single = one; round = 0; total = who.map(() => 0); history = [];
    prepare();
  }

  // ---- 一關 ----
  function prepare() {
    game = GAMES.find(x => x.id === queue[round]);
    g = game.make(who.map(s => ({ help: HELP[seats[s]], bot: seats[s] === 'bot' })));
    mem = who.map(() => ({})); fx = { happy: who.map(() => 0) }; ready = who.map(s => seats[s] === 'bot'); touches.clear(); View.clear(); big();
    phase = 'intro'; paused = false; clock = 0; Sound.music(0);
    $('roundNo').textContent = single ? '' : `第 ${round + 1} 關，共 ${queue.length} 關`;
    $('roundNo').hidden = single;
    $('gameName').textContent = game.name; $('how').textContent = game.how; $('demo').className = game.gesture;
    show('intro'); Sound.say(`${game.name}。${game.how}`);
  }
  function count() { phase = 'count'; clock = 0; count.n = 0; Sound.say(''); show(); }
  function finish() {
    phase = 'end'; clock = 0; big('時間到！'); Sound.music(0); Sound.play('end'); who.forEach((_, i) => g.release(i)); show();
  }
  function results() {
    const r = ranks(g.scores()); history.push({ id: game.id, ranks: r }); r.forEach((k, i) => { total[i] += stars(k); });
    phase = 'result'; big();
    $('resultName').textContent = game.name;
    const order = who.map((_, i) => i).sort((a, b) => r[a] - r[b]);
    $('rows').replaceChildren(...order.map(i => paint(el('li', {}, el('b', { textContent: r[i] }), heroImg(who[i], r[i] === 1 ? 'win' : 'ok'), el('span', { textContent: `${NAMES[who[i]]}　${g.label(i)}` }),
      el('span', { className: 'stars', ariaLabel: `${stars(r[i])} 顆星` }, ...Array.from({ length: stars(r[i]) }, () => el('img', { src: 'img/star.webp', alt: '' }))), el('span', { className: 'total', textContent: single ? '' : `共 ${total[i]} 顆` })), who[i])));
    const last = round === queue.length - 1;
    $('next').textContent = single ? '再玩一次' : last ? '看頒獎' : '下一關'; $('other').hidden = !single;
    show('result'); Sound.play('big');
    const win = order.filter(i => r[i] === 1); Sound.say(win.length === who.length ? '大家一樣厲害！' : win.map(i => NAMES[who[i]]).join('和') + '第一名！');
  }
  function next() {
    Sound.play('tap');
    if (single) { round = 0; total = who.map(() => 0); history = []; return prepare(); }
    if (++round < queue.length) return prepare();
    phase = 'final'; g = null; View.clear();
    const r = ranks(total), title = awards(history, who.length), champs = who.filter((_, i) => r[i] === 1);
    $('champion').textContent = champs.length === who.length ? '大家都是冠軍！' : `冠軍：${champs.map(s => NAMES[s]).join('、')}！`;
    // 第一名站中間
    const o = who.map((_, i) => i).sort((a, b) => r[a] - r[b]), spots = o.length === 4 ? [o[2], o[0], o[1], o[3]] : o.length === 3 ? [o[1], o[0], o[2]] : o;
    $('podium').replaceChildren(...spots.map(i => { const li = paint(el('li', {}, heroImg(who[i], 'win'), el('div', {}, el('b', { textContent: `第 ${r[i]} 名` }), el('span', {}, el('img', { src: 'img/star.webp', alt: '' }), `${total[i]} 顆`), el('em', { textContent: title[i], style: 'font-style:normal' }))), who[i]); li.style.setProperty('--h', `calc(var(--u) * ${[33, 27, 22, 20][r[i] - 1]})`); return li; }));
    show('final'); Sound.play('big'); Sound.say($('champion').textContent);
  }
  function setPause(on) {
    if (on && !['intro', 'count', 'play'].includes(phase)) return;
    paused = on; touches.clear(); who.forEach((_, i) => g?.release(i));
    if (on) { Sound.music(0); Sound.say(''); if (!$('pauseBox').open) $('pauseBox').showModal(); }
    else { if ($('pauseBox').open) $('pauseBox').close(); if (phase === 'play') Sound.music(.15); }
  }

  // ---- 按鈕：手指落在離誰的角落最近，就算誰的 ----
  function press(i) {
    if (seats[who[i]] === 'bot' || paused) return;
    if (phase === 'intro') { if (!ready[i]) { ready[i] = true; Sound.play('ready', who[i]); } }
    else if (phase === 'play') { g.release(i); g.press(i); } // 手掌還壓著時再點一次，也算新的一下
  }
  const lift = id => { const i = touches.get(id); if (i === undefined) return; touches.delete(id); if (g && ![...touches.values()].includes(i)) g.release(i); };
  addEventListener('pointerdown', e => {
    if (!g || e.target.closest?.('button, dialog')) return;
    const people = who.map((s, i) => i).filter(i => seats[who[i]] !== 'bot');
    const i = people[nearest(e.clientX, e.clientY, people.map(i => View.corner(who[i])))];
    touches.set(e.pointerId, i); press(i);
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => lift(e.pointerId));
  const KEYS = { KeyZ: 0, KeyM: 1, KeyQ: 2, KeyP: 3 }; // 用電腦玩時的按鍵
  addEventListener('keydown', e => { const i = who.indexOf(KEYS[e.code]); if (i >= 0 && !e.repeat && g) { touches.set(e.code, i); press(i); } if (e.key === 'Escape' && !$('pauseBox').open) setPause(true); });
  addEventListener('keyup', e => lift(e.code));

  // ---- 每張畫面 ----
  const FX = { score: e => { fx.happy[e.i] = .7; View.pop('text', e.x, e.y, '+' + (e.v || 1), '#f3bf4f'); }, bump: e => View.burst(e.x, e.y, 5), hit: e => View.burst(e.x, e.y, 9), fall: e => View.burst(e.x, e.y, 12), power: e => View.burst(e.x, e.y, 12), splat: e => View.pop('splash', e.x, e.y + 25), finish: e => { fx.happy[e.i] = 9; }, puff: e => View.burst(e.x, e.y, 4) };
  function step(dt) {
    clock += dt;
    if (phase === 'intro' && ready.every(Boolean)) count();
    else if (phase === 'count') { const k = Math.floor(clock / .75) + 1; if (k !== count.n) { count.n = k; if (k < 4) { big(4 - k); Sound.play('beep'); } else { phase = 'play'; big('開始！'); Sound.play('go'); Sound.music(.15); setTimeout(() => { if (phase === 'play') big(); }, 600); } } }
    else if (phase === 'play') {
      for (let left = dt; left > 1e-4; left -= 1 / 60) { // 固定小步，掉格時碰撞才不會穿過去
        const d = Math.min(left, 1 / 60);
        who.forEach((s, i) => { if (seats[s] === 'bot') g.bot(i, d, mem[i]); });
        g.update(d); if (g.over) break;
      }
      for (const e of g.events) { FX[e.type]?.(e); Sound.play(e.type, e.type === 'count' ? e.step : who[e.i]); }
      g.events.length = 0; fx.happy = fx.happy.map(h => Math.max(0, h - dt));
      if (g.over) finish();
    }
    else if (phase === 'end' && clock > 1.5) results();
    else if (phase === 'final') View.confetti();
  }
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!paused) step(dt);
    const inGame = g && phase !== 'result';
    View.frame(inGame ? { id: game.id, g, seats: who, fx, left: phase === 'play' ? g.left : undefined, pads: who.map((s, i) => ({ seat: s, down: g.held[i] || (phase === 'intro' && ready[i]), label: g.label(i), mood: phase === 'intro' && ready[i] || fx.happy[i] > 0 ? 'win' : 'ok', sign: phase === 'intro' ? (ready[i] ? '好了' : '按我') : undefined })) } : { id: 'party' }, paused ? 0 : dt);
    requestAnimationFrame(loop);
  }

  // ---- 按鈕接線 ----
  const drawSound = () => document.querySelectorAll('.sound').forEach(b => { b.textContent = Sound.on ? '聲音開' : '聲音關'; });
  document.querySelectorAll('.sound').forEach(b => { b.onclick = () => { Sound.toggle(); drawSound(); Sound.play('tap'); }; });
  document.querySelectorAll('.home').forEach(b => { b.onclick = goHome; });
  document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
  $('toSeats').onclick = () => { Sound.play('tap'); goSeats(); };
  $('toHelp').onclick = () => $('helpBox').showModal();
  $('go').onclick = () => start(shuffled().slice(0, length));
  $('toPick').onclick = $('other').onclick = () => $('pickBox').showModal();
  $('games').append(...GAMES.map(x => el('button', { type: 'button', onclick: () => { $('pickBox').close(); start([x.id], true); } }, el('img', { src: `img/bg-${x.id}.webp`, alt: '' }), x.name)));
  $('skip').onclick = () => { if (phase === 'intro') count(); };
  $('pause').onclick = () => setPause(true);
  $('resume').onclick = () => setPause(false);
  $('pauseBox').addEventListener('close', () => { if (paused) setPause(false); });
  $('restart').onclick = () => { setPause(false); prepare(); };
  $('leave').onclick = () => { setPause(false); goSeats(); };
  $('next').onclick = next; $('again').onclick = () => start(shuffled().slice(0, length)); $('change').onclick = goSeats;
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });
  // 擋掉瀏覽器自己的手勢，四個人一起按才不會變成縮放
  for (const t of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (!e.target.closest?.('dialog')) e.preventDefault(); }, { passive: false });
  $('allGames').hidden = !/\/party(\/|$)/.test(location.pathname); // 單獨發布時沒有選單
  if (/\/adults\//.test(document.referrer)) $('allGames').href = '../index.html'; // 從大人選單來的，就回大人選單
  $('turnBack').hidden = $('allGames').hidden; $('turnBack').href = $('allGames').href;
  drawSound(); goHome(); document.fonts?.load('900 40px "Noto Sans TC"', '第名分下開始').catch(() => {});
  View.load.then(() => { last = performance.now(); requestAnimationFrame(loop); });
}
