// 流程：首頁 → 三戰兩勝 → 判決書 → 上訴或收工。
const $ = id => document.getElementById(id);
const SPRITE = ['sponge', 'soap'], CHORES = ['洗碗', '倒垃圾', '拖地', '摺衣服', '哄小孩睡覺', '刷馬桶', '買宵夜', '按摩十分鐘'];
const TRIAL = ['一審', '二審', '三審'], ROUND = ['第一局', '第二局', '第三局'];

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('adults.' + 'dishes.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('adults.' + 'dishes.' + k, JSON.stringify(v)); } catch {} },
};
let names = store.get('names', ['老公', '老婆']), chore = store.get('chore', '洗碗'), history_ = store.get('history', []), lastGames = store.get('last', []);
let match = null, current = null;

const show = id => { for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== id; };

// ---------- 首頁 ----------
const fields = [$('name0'), $('name1')];
fields.forEach((f, i) => {
  f.value = names[i];
  f.addEventListener('input', () => { names[i] = f.value.trim() || ['老公', '老婆'][i]; store.set('names', names); });
  f.addEventListener('blur', () => f.value = names[i]);
});
function drawChores() {
  const list = CHORES.includes(chore) ? CHORES.slice(0, 5) : [...CHORES.slice(0, 4), chore];
  if (!list.includes(chore)) list[4] = chore;
  $('chores').replaceChildren(...list.map(c => {
    const b = h('button', c); b.setAttribute('aria-pressed', c === chore);
    b.onclick = () => { setChore(c); Sound.play('tap'); };
    return b;
  }), Object.assign(h('button.edit', '自己寫'), { onclick: () => { $('custom').value = ''; $('customBox').showModal(); } }));
}
const setChore = c => { chore = c; store.set('chore', c); drawChores(); };
const useCustom = () => { const v = $('custom').value.trim(); if (v) setChore(v); $('customBox').close(); };
$('useCustom').onclick = useCustom;
$('custom').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) useCustom(); }); // 注音選字時的 Enter 不算
const drawSound = () => { $('sound').textContent = Sound.on ? '聲音開' : '聲音關'; };
$('sound').onclick = () => { Sound.toggle(); drawSound(); Sound.play('tap'); };
$('start').onclick = () => { Sound.play('go'); newMatch([chore], 0); };
$('pick').onclick = () => $('pickBox').showModal();
$('record').onclick = () => { drawRecord(); $('recordBox').showModal(); };
$('games').replaceChildren(...GAMES.map(x => {
  const b = h('button', img(x.icon), h('span', h('b', x.name), h('small', x.kind)));
  b.onclick = () => { $('pickBox').close(); match = { practice: true, order: [x.id], round: 0, wins: [0, 0], log: [] }; ready(); };
  return b;
}));

function drawRecord() {
  const n = both(i => history_.filter(r => r.loser === i).length), top = Math.max(1, ...n);
  $('tally').replaceChildren(...both(i => { const bar = h('i.p' + i); bar.style.width = n[i] / top * 100 + '%'; return h('div', h('span', names[i]), h('div.track', bar), h('b', n[i] + ' 次')); }));
  $('log').replaceChildren(...(history_.length ? history_.slice(-8).reverse().map(r => h('li', h('span', r.date), h('b', r.name), h('span', r.chores.join('、')))) : [h('li.none', '還沒有判決紀錄，今晚就來第一場。')]));
  $('wipe').hidden = !history_.length; $('wipe').textContent = '清除紀錄'; $('wipe').dataset.sure = '';
}
$('wipe').onclick = e => {
  if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = '再按一次，全部清除'; return; }
  history_ = []; store.set('history', history_); drawRecord();
};
for (const d of document.querySelectorAll('dialog')) {
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
}
function goHome() { current?.kill(); current = match = null; $('quitBox').close(); show('home'); }

// ---------- 比賽 ----------
const side = [$('side0'), $('side1')], half = side.map(s => s.querySelector('.play')), sayEl = side.map(s => s.querySelector('.say'));

function newMatch(chores, trial) {
  lastGames = Logic.pickGames(GAMES, lastGames); store.set('last', lastGames);
  match = { chores, trial, order: lastGames, round: 0, wins: [0, 0], log: [], id: match?.id ?? Date.now() };
  ready();
}
function clear() {
  current?.kill(); current = null;
  half.forEach(x => x.replaceChildren()); sayEl.forEach(x => x.textContent = ''); $('full').replaceChildren(); delete $('arena').dataset.game;
  $('clock').textContent = '';
  side.forEach(s => { s.classList.remove('won', 'lost'); s.querySelector('.pts').textContent = ''; });
}
function drawMid(playing) {
  $('quit').hidden = playing;
  $('stage').textContent = match.practice ? '練習' : ROUND[match.round];
  both(i => $('pips' + i).replaceChildren(...(match.practice ? [] : [0, 1].map(k => h('i' + (k < match.wins[i] ? '.on' : ''))))));
}
$('quit').onclick = () => { if (match.practice) return goHome(); $('quitBox').showModal(); };
$('leave').onclick = goHome;

// 兩個人都按了才開始，順便把規則看完
function ready() {
  const game = GAMES.find(x => x.id === match.order[match.round]), ok = [false, false];
  clear(); show('arena'); drawMid(false);
  const run = current = scope();
  both(i => {
    const b = h('button.go', '準備好了');
    b.onclick = () => {
      if (ok[i]) return;
      ok[i] = true; b.disabled = true; b.textContent = ok[1 - i] ? '開始！' : '等對方…'; Sound.play('tap');
      if (ok[0] && ok[1]) run.after(250, () => countdown(game));
    };
    half[i].append(h('div.brief', img(game.icon), h('div', h('h2', game.name), h('p', game.rule))), b);
  });
}
function countdown(game, sudden) {
  clear(); drawMid(true);
  if (game.id === 'know') return playGame(game, sudden);
  const run = current = scope();
  const tick = n => {
    if (!n) { Sound.play('go'); return playGame(game, sudden); }
    Sound.play('tick'); half.forEach(x => x.replaceChildren(h('b.count', String(n)))); run.after(650, () => tick(n - 1));
  };
  run.game = game; run.sudden = sudden; tick(3);
}

// 一次遊戲用到的計時器和事件，結束時一起清掉
function scope() {
  const timers = new Set(), offs = [];
  let alive = true, raf;
  return {
    after(ms, fn) { if (!alive) return; const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms); timers.add(t); },
    on(el, type, fn) { const f = e => { if (alive) fn(e); }; el.addEventListener(type, f); offs.push(() => el.removeEventListener(type, f)); },
    loop(fn) { let last = performance.now(); const f = t => { if (!alive) return; fn(Math.min(.05, Math.max(0, t - last) / 1000)); last = t; raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); },
    kill() { alive = false; timers.forEach(clearTimeout); offs.forEach(f => f()); cancelAnimationFrame(raf); },
  };
}
function playGame(game, sudden) {
  clear(); drawMid(true);
  const g = Object.assign(scope(), {
    game, sudden, names, sprite: SPRITE, side, half, full: $('full'),
    say: (i, t) => sayEl[i].textContent = t,
    score: s => both(i => side[i].querySelector('.pts').textContent = `${s[i]} 比 ${s[1 - i]}`),
    clock: t => $('clock').textContent = Math.max(0, Math.ceil(t)),
    done(winner, why) { g.kill(); current = null; winner === null ? tie() : result(game, winner, sudden ? '加賽時' + why : why); },
  });
  current = g; $('arena').dataset.game = game.id;
  game.play(g);
}
function tie() {
  clear(); drawMid(true); Sound.play('pop');
  const run = current = scope(), meat = GAMES[0];
  run.game = meat; run.sudden = true;
  half.forEach(x => x.append(h('div.brief', img('drum'), h('div', h('h2', '平手，加賽！'), h('p', '一塊雞腿定勝負，看到才能點。')))));
  run.after(2600, () => countdown(meat, true));
}
function result(game, winner, why) {
  const loser = 1 - winner, m = match;
  m.wins[winner]++; m.log.push({ game: m.order[m.round], winner, why });
  const last = !m.practice && m.wins[winner] === 2;
  clear(); drawMid(false); Sound.play('win');
  side[winner].classList.add('won'); side[loser].classList.add('lost');
  let gone = false;
  const next = () => { if (gone) return; gone = true; Sound.play('tap'); if (m.practice) return ready(); if (last) return verdict(loser); m.round++; ready(); };
  both(i => {
    const b = h('button.go', m.practice ? '再玩一次' : last ? '宣判' : '下一局');
    b.onclick = next; b.disabled = true; setTimeout(() => b.disabled = false, 900); // 避免遊戲中的連點直接跳過
    half[i].append(h('div.brief', img(`${SPRITE[i]}-${i === winner ? 'win' : 'sad'}`), h('div', h('h2', i === winner ? '這局你贏' : '這局輸了'), h('p', i === winner ? `${names[loser]}${why}。` : `${why}。`))), b);
  });
}
// 切到別的 App 時，這一局重來，才不會有人偷吃步
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !current?.game) return;
  const { game, sudden } = current;
  sudden ? tie() : ready();
});

// ---------- 判決 ----------
function verdict(loser) {
  const m = match, winner = 1 - loser, now = new Date();
  clear(); show('verdict'); Sound.play('gavel');
  history_ = history_.filter(r => r.id !== m.id);
  $('caseNo').textContent = `${now.getFullYear() - 1911} 年度洗字第 ${history_.length + 1} 號`;
  $('court').textContent = `客廳家事法庭 ${TRIAL[m.trial]}判決`;
  $('order').replaceChildren('今晚', h('mark', m.chores.join('、')), `，由${names[loser]}負責。`);
  $('reasons').replaceChildren(...m.log.map((r, k) => {
    const title = GAMES.find(x => x.id === r.game).name;
    return h('li', h('b', `${ROUND[k]}「${title}」`), r.winner === winner ? `${names[loser]}${r.why}。` : `${names[loser]}小勝，但不影響判決。`);
  }));
  $('loserPic').src = `img/${SPRITE[loser]}-sad.webp`; $('winnerPic').src = `img/${SPRITE[winner]}-win.webp`;
  $('final').textContent = m.trial === 2 ? '三審定讞，不得再上訴。' : `${names[loser]}可以上訴，但要加碼一件家事。改判時，全部由${names[winner]}做。`;
  $('appeal').hidden = m.trial === 2;
  history_.push({ id: m.id, date: `${now.getMonth() + 1}/${now.getDate()}`, loser, name: names[loser], chores: m.chores });
  store.set('history', history_);
}
$('appeal').onclick = () => {
  $('raise').replaceChildren(...Logic.shuffle(CHORES.filter(c => !match.chores.includes(c))).slice(0, 4).map(c => {
    const b = h('button', c);
    b.onclick = () => { $('appealBox').close(); Sound.play('go'); newMatch([...match.chores, c], match.trial + 1); };
    return b;
  }));
  $('appealBox').showModal();
};
$('accept').onclick = () => { Sound.play('ding'); goHome(); };

document.addEventListener('contextmenu', e => { if (e.target.closest('#arena')) e.preventDefault(); });
$('allGames').hidden = !/\/dishes(\/|$)/.test(location.pathname); // 單獨發布時沒有選單
drawChores(); drawSound(); show('home');
['plate', 'grime', 'scrubber', 'chopsticks', 'microwave', 'sparkle', 'rag', 'stone', ...Object.keys(FOODS), ...SPRITE.flatMap(s => [s + '-win', s + '-sad'])].forEach(n => { new Image().src = `img/${n}.webp`; });
