// 流程：首頁、選忍者、每回合（說明、倒數、對決、結果）、總結。
{
  const $ = id => document.getElementById(id), { GAMES, tally } = Ninja, { NINJAS, NAME } = View;
  const KINDS = [['adult', '大人', ''], ['kid', '小朋友', '5 歲上下'], ['baby', '小寶貝', '3 歲上下']], HELP = { adult: 0, kid: 1, baby: 2 };
  const save = (k, v) => { try { localStorage.setItem('adults.' + 'ninja.' + k, JSON.stringify(v)); } catch {} };
  const read = (k, ok, d) => { try { const v = JSON.parse(localStorage.getItem('adults.' + 'ninja.' + k)); return ok(v) ? v : d; } catch { return d; } };

  let who = read('who', v => Array.isArray(v) && v.length === 2 && v[0] !== v[1] && v.every(n => NINJAS.includes(n)), ['cat', 'fox']);
  let kind = read('kind', v => Array.isArray(v) && v[0] in HELP && (v[1] in HELP || v[1] === 'bot'), ['kid', 'adult']);
  let phase = 'home', queue = [], rounds = 3, round = 0, wins = [], single = null, g, ready = [false, false], clock = 0, shown = 0, paused = false, mem = [{}, {}], touches = new Map(), trails = [], held = false;
  const bot = () => kind[1] === 'bot';

  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(Boolean)); return e; };
  const btn = (label, onclick, className = '') => el('button', { type: 'button', textContent: label, onclick, className });
  const pressed = (b, v) => { b.setAttribute('aria-pressed', v); return b; };
  const pic = (name, className = '', alt = '') => el('img', { src: `img/${name}.webp`, alt, className });
  const go = p => {
    phase = p; clock = 0;
    $('home').hidden = p !== 'home'; $('halves').hidden = !['setup', 'intro', 'result', 'final'].includes(p); $('halves').className = p === 'setup' && bot() ? 'solo' : '';
    $('back').hidden = p !== 'setup'; $('pause').hidden = !['intro', 'count', 'play'].includes(p);
  };
  // 兩邊各放一張卡片；build(i) 回傳 null 就留空
  const halves = build => [0, 1].forEach(i => { const card = build(i); $('h' + i).replaceChildren(...(card ? [card] : [])); });

  // ---- 首頁和選忍者 ----
  function goHome() { g = null; Sound.music(0); Sound.say(''); View.clear(); go('home'); }
  function goSetup() { g = null; Sound.music(0); Sound.say(''); View.clear(); ready = [false, bot()]; go('setup'); drawSetup(); }
  function drawSetup() {
    $('halves').className = bot() ? 'solo' : '';
    halves(i => el('div', { className: 'card' },
      el('div', { className: 'row pick' }, ...NINJAS.map(n => { const b = btn('', () => { if (who[1 - i] === n) who[1 - i] = who[i]; who[i] = n; save('who', who); Sound.play('tap'); drawSetup(); }); b.append(pic(`${n}-${who[i] === n ? 'win' : 'ok'}`), NAME[n]); return pressed(b, who[i] === n); })),
      el('div', { className: 'row kind' }, ...[...KINDS, ...(i ? [['bot', '電腦', '']] : [])].map(([k, name, note]) => { const b = btn(name, () => { kind[i] = k; ready = [false, bot()]; save('kind', kind); Sound.play('tap'); drawSetup(); }); if (note) b.append(el('small', { textContent: note })); return pressed(b, kind[i] === k); })),
      i && bot() ? null : btn(ready[i] ? '好了，等對手' : bot() ? '開始' : '準備好了', () => { ready[i] = !ready[i]; Sound.play('ready', { i }); if (ready[0] && ready[1]) start(); else drawSetup(); }, 'main' + (ready[i] ? ' ok' : ''))));
  }
  function start() {
    const ids = GAMES.map(x => x.id); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    queue = single ? [single] : ids.slice(0, rounds); round = 0; wins = []; prepare();
  }

  // ---- 一回合 ----
  const info = () => GAMES.find(x => x.id === queue[round]);
  const extra = () => !single && round >= rounds; // 平手加賽
  function prepare() {
    const x = info(), h = kind.map(k => HELP[k] ?? 0);
    if (bot()) h[1] = h[0]; // 電腦跟玩家同一個級別
    g = x.make(h.map(help => ({ help })), { hw: View.half(), goal: extra() ? 1 : undefined });
    mem = [{}, {}]; touches.clear(); trails = []; View.clear(); ready = [false, bot()]; Sound.music(0);
    go('intro'); drawIntro(); Sound.say(`${x.name}。${x.how}`);
  }
  function drawIntro() {
    const x = info(), demo = `demo ${x.gesture}`;
    halves(i => i && bot() ? null : el('div', { className: 'card' },
      single ? null : el('p', { textContent: extra() ? '平手！加賽一刀定勝負' : `第 ${round + 1} 回合，共 ${rounds} 回合` }),
      el('h2', { textContent: x.name }), el('div', { className: demo }, pic('hand')), el('p', { textContent: x.how }), el('p', { textContent: extra() ? '先切中的人贏' : x.goal }),
      btn(ready[i] ? '好了，等對手' : '準備好了', () => { if (ready[i]) return; ready[i] = true; Sound.play('ready', { i }); if (ready[0] && ready[1]) { Sound.say(''); shown = 0; go('count'); } else drawIntro(); }, 'main' + (ready[i] ? ' ok' : ''))));
  }
  function finish() { go('end'); Sound.music(0); Sound.play('end'); touches.clear(); trails = []; }
  function result() {
    const w = g.winner; wins.push(w); Sound.play('stamp');
    const s = tally(wins), last = !single && round >= rounds - 1 && s[0] !== s[1];
    if (single) { go('result'); } else if (last || (extra() && w === null)) return final(s); else go('result');
    held = true;
    const draw = () => halves(i => i && bot() ? null : el('div', { className: 'card' },
      pic(`${who[i]}-${w === 1 - i ? 'ok' : 'win'}`, 'face'), el('h2', { textContent: w === null ? '平手！' : w === i ? '這回合你贏了！' : '差一點點！' }),
      el('p', { textContent: `你 ${g.score[i]} 分，${bot() ? '電腦' : '對手'} ${g.score[1 - i]} 分` }), single ? null : stamps(i),
      el('div', { className: 'acts' }, single ? btn('換一招', () => { goSetup(); $('pickBox').showModal(); }) : null, lock(btn(single ? '再比一次' : '下一回合', () => { Sound.play('tap'); if (single) { wins = []; return prepare(); } round++; if (round >= rounds) queue[round] = 'draw'; prepare(); }, 'main')))));
    draw(); setTimeout(() => { held = false; if (phase === 'result') draw(); }, 900); // 免得還在亂點時直接跳過
  }
  const lock = b => { b.disabled = held; return b; };
  const stamps = i => el('div', { className: 'stamps' }, ...Array.from({ length: Math.max(rounds, wins.length) }, (_, k) => wins[k] === i || wins[k] === null ? pic('stamp', '', '勝') : el('i')));
  function final(s) {
    go('final'); View.clear(); View.confetti(); Sound.play('big'); held = true;
    const champ = s[0] === s[1] ? null : s[0] > s[1] ? 0 : 1;
    Sound.say(champ === null ? '兩位一樣厲害！' : `${NAME[who[champ]]}獲勝！`);
    // 稱號：贏最近的那一招；一回合都沒贏就給毅力獎
    const title = i => { const k = wins.lastIndexOf(i); return k < 0 ? '永不放棄忍者' : GAMES.find(x => x.id === queue[k]).title; };
    const draw = () => halves(i => i && bot() ? null : el('div', { className: 'card' },
      pic(`${who[i]}-${champ === 1 - i ? 'ok' : 'win'}`, 'face'), el('h2', { textContent: champ === null ? '兩位一樣厲害！' : champ === i ? '你是忍者大師！' : `${NAME[who[champ]]}獲勝，下次換你` }),
      el('p', { textContent: `你的稱號：${title(i)}` }), stamps(i),
      el('div', { className: 'acts' }, lock(btn('回首頁', goHome)), lock(btn('換忍者', goSetup)), lock(btn('再戰一場', () => { Sound.play('tap'); start(); }, 'main')))));
    draw(); setTimeout(() => { held = false; if (phase === 'final') draw(); }, 900);
  }

  // ---- 手指：從哪一半按下去，就一直算那個人的 ----
  $('stage').addEventListener('pointerdown', e => {
    if (phase !== 'play' || paused) return;
    const [i, x, y] = View.locate(e.clientX, e.clientY); if (i && bot()) return;
    const t = { i, p: [[x, y, View.now]] }; touches.set(e.pointerId, t); trails.push(t); g.down(i, x, y, e.pointerId);
  });
  addEventListener('pointermove', e => {
    const t = touches.get(e.pointerId); if (!t || phase !== 'play' || paused) return;
    for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const [, x, y] = View.locate(q.clientX, q.clientY, t.i); g.move(t.i, x, y, e.pointerId); if (g.id === 'slice' || g.id === 'draw') { t.p.push([x, y, View.now]); if (t.p.length > 14) t.p.shift(); } }
  });
  const lift = e => { const t = touches.get(e.pointerId); if (!t) return; touches.delete(e.pointerId); g?.up(t.i, e.pointerId); };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);

  function setPause(v) {
    if (v && !['intro', 'count', 'play'].includes(phase)) return;
    paused = v; for (const [id, t] of touches) g?.up(t.i, id); touches.clear(); trails = [];
    if (v) { Sound.music(0); Sound.say(''); if (!$('pauseBox').open) $('pauseBox').showModal(); } else { $('pauseBox').close(); if (phase === 'play') Sound.music(.17); }
  }
  function step(dt) {
    clock += dt;
    if (phase === 'count') { const n = Math.floor(clock / .7) + 1; if (n !== shown) { shown = n; Sound.play(n > 3 ? 'go' : 'beep'); } if (clock > 2.1) { go('play'); Sound.music(.17); } }
    else if (phase === 'play') {
      for (let left = dt; left > 0 && !g.over; left -= 1 / 60) { const d = Math.min(left, 1 / 60); if (bot()) g.bot(1, d, mem[1], HELP[kind[0]]); g.update(d); }
      for (const e of g.events) { View.event(e, g); Sound.play(e.type, e); }
      g.events.length = 0; trails = trails.filter(t => touches.size && [...touches.values()].includes(t) || View.now - t.p.at(-1)[2] < .16);
      if (g.over) finish();
    } else if (phase === 'end' && clock > 1.5) result();
  }
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!paused) step(dt);
    const fight = ['count', 'play', 'end'].includes(phase);
    View.frame({ home: phase === 'home', g: fight ? g : null, who, trails, big: phase === 'count' ? String(Math.max(1, 3 - Math.floor(clock / .7))) : phase === 'play' && clock < .5 && g.id !== 'clone' ? '開始！' : phase === 'end' ? '停！' : '' }, paused ? 0 : dt);
    requestAnimationFrame(loop);
  }

  // ---- 按鈕接線 ----
  const drawSound = () => document.querySelectorAll('.sound').forEach(b => { b.textContent = Sound.on ? '聲音開' : '聲音關'; });
  document.querySelectorAll('.sound').forEach(b => { b.onclick = () => { Sound.toggle(); drawSound(); Sound.play('tap'); }; });
  document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
  const begin = n => () => { single = null; rounds = n; Sound.play('tap'); goSetup(); };
  $('three').onclick = begin(3); $('five').onclick = begin(5); $('single').onclick = () => $('pickBox').showModal(); $('toHelp').onclick = () => $('helpBox').showModal();
  const ICON = { draw: 'arrow', slice: 'melon', star: 'star-cat', rally: 'star-fox', seal: 'fire', clone: 'smoke' };
  $('games').append(...GAMES.map(x => { const b = btn('', () => { $('pickBox').close(); single = x.id; Sound.play('tap'); goSetup(); }); b.append(pic(ICON[x.id]), x.name); return b; }));
  $('back').onclick = goHome; $('pause').onclick = () => setPause(true); $('resume').onclick = () => setPause(false);
  $('pauseBox').addEventListener('close', () => { if (paused) setPause(false); });
  $('restart').onclick = () => { setPause(false); prepare(); }; $('leave').onclick = () => { setPause(false); goHome(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });
  // 擋掉瀏覽器自己的手勢，兩個人一起滑才不會變成縮放
  for (const t of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (!e.target.closest?.('dialog')) e.preventDefault(); }, { passive: false });
  $('allGames').hidden = !/\/ninja(\/|$)/.test(location.pathname); // 單獨發布時沒有選單
  if (/\/adults\//.test(document.referrer)) $('allGames').href = '../index.html'; // 從大人選單來的，就回大人選單
  drawSound(); goHome(); document.fonts?.load('900 40px "Noto Sans TC"', '準備開始停射中').catch(() => {});
  View.load.then(() => { last = performance.now(); requestAnimationFrame(loop); });
}
