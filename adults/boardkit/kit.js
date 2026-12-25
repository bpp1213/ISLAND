// 棋類遊戲共用的外殼：封面、輪流、悔棋、提示、存檔、戰績、聲音。
// 各遊戲呼叫 Kit.start(遊戲設定)，只需要自己畫棋盤。
const Kit = (() => {
'use strict';
const $ = id => document.getElementById(id);
const LEVELS = [['入門', '輕鬆下'], ['普通', '會攻會守'], ['進階', '想得較遠'], ['高手', '全力以赴']];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 存檔。瀏覽器不給存也要能玩
const store = {
  get(k, or) { try { return JSON.parse(localStorage.getItem('adults.' + def.id + ':' + k)) ?? or; } catch { return or; } },
  set(k, v) { try { v === null ? localStorage.removeItem('adults.' + def.id + ':' + k) : localStorage.setItem('adults.' + def.id + ':' + k, JSON.stringify(v)); } catch { /* 無痕模式 */ } },
};

// 聲音全用程式合成
let audio; const sound = {
  on: true,
  wake() { if (!sound.on) return; try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { sound.on = false; } },
  tone(freq, at, len, vol, type = 'triangle') { if (!sound.on || !audio) return; const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * .6, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len); },
  place() { sound.tone(520, 0, .07, .35); sound.tone(170, 0, .12, .5, 'sine'); },
  take() { sound.tone(300, 0, .1, .5); sound.tone(110, .02, .2, .7, 'sine'); },
  alarm() { sound.tone(130, 0, .35, .8, 'sine'); sound.tone(130, .18, .45, .8, 'sine'); },
  win() { [523, 659, 784, 1047].forEach((f, i) => sound.tone(f, i * .12, .4, .3)); },
  lose() { [392, 330, 262].forEach((f, i) => sound.tone(f, i * .18, .4, .3)); },
};

let def, cfg, game, playing = false, busy = false, turn = 0, over = null, worker;
const ai = () => cfg.mode === 'ai', me = () => cfg.first === 'me' ? 0 : 1;
const sideNow = () => game.log.length % 2;
const canMove = () => playing && !busy && !over && (!ai() || sideNow() === me());
const who = side => ai() ? side === me() ? '你' : '電腦' : def.sides[side];

// 問電腦。能用 Worker 就用，直接開檔案時瀏覽器會擋，改在頁面裡算
function ask(level) {
  const data = { ...def.payload(game), level };
  return new Promise(done => {
    const local = () => setTimeout(() => done(def.think(data)), 60);
    if (location.protocol === 'file:') return local();
    try { worker ||= new Worker('js/engine.js'); } catch { return local(); }
    worker.onmessage = e => done(e.data); worker.onerror = () => { worker = null; local(); };
    worker.postMessage(data);
  });
}
function cancel() { turn++; if (busy) { worker?.terminate(); worker = null; } busy = false; }

function sheet(html, buttons) {
  const box = $('sheet'); $('sheetBody').innerHTML = html; $('sheetActs').replaceChildren(...buttons.map(([label, act, main]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (main) b.className = 'main';
    b.onclick = () => { box.close(); act?.(); }; return b; }));
  if (!box.open) box.showModal(); box.scrollTop = 0;
}

let sayTimer;
function say(text) { $('say').textContent = text; clearTimeout(sayTimer); sayTimer = setTimeout(() => { $('say').textContent = ''; }, 2600); }

// 上下兩條玩家列：下面是自己（或先手）
function strips() {
  const low = ai() ? me() : 0, now = sideNow();
  for (const [id, side] of [['low', low], ['high', 1 - low]]) {
    const el = $(id), active = !over && now === side;
    el.classList.toggle('now', active); el.classList.toggle('turned', id === 'high' && !ai() && cfg.face);
    el.querySelector('img').src = def.avatar(side);
    el.querySelector('b').textContent = ai() ? side === me() ? '你' : `電腦（${LEVELS[cfg.level - 1][0]}）` : def.sides[side];
    const state = over ? over.winner === side ? '獲勝' : '' : active ? busy ? '思考中…' : def.alert?.(game) || (ai() ? '輪到你' : '輪到你們') : '';
    el.querySelector('span').textContent = state === '輪到你們' ? '換你下' : state;
    el.querySelector('.extra').innerHTML = def.extra?.(game, side) || '';
  }
  $('undo').textContent = over ? '再來一局' : '悔棋';
  $('undo').disabled = !over && (ai() ? game.log.length <= me() : !game.log.length);
  $('hint').disabled = !canMove();
}
function refresh(move) { def.draw(game, { move, cfg, me: me(), over, canMove: canMove() }); strips(); }

function save() { store.set('save', over || !game.log.length ? null : { cfg, moves: def.moves(game) }); }

async function step() {
  if (over || !ai() || sideNow() === me()) return;
  const id = ++turn, from = Date.now(); busy = true; refresh();
  const r = await ask(cfg.level);
  await new Promise(ok => setTimeout(ok, Math.max(0, 480 - (Date.now() - from))));
  if (id !== turn) return;
  busy = false; play(r.move);
}

// 下一步棋。人和電腦都走這裡
function play(m) {
  if (!game.play(m)) return false;
  over = game.result; def.effect(game, sound); refresh(m); save();
  if (over) finish(); else step();
  return true;
}

function finish() {
  const w = over.winner, none = w === null;
  if (ai()) { const rec = store.get('record', {}), r = rec[cfg.level] ||= { w: 0, l: 0, d: 0 }; r[none ? 'd' : w === me() ? 'w' : 'l']++; store.set('record', rec); }
  const id = turn;
  setTimeout(() => { if (id !== turn || !over) return;
    if (none || !ai()) sound.win(); else w === me() ? sound.win() : sound.lose();
    const r = store.get('record', {})[cfg.level];
    sheet(`<h2>${none ? '和棋' : ai() ? w === me() ? '你贏了！' : '電腦贏了' : def.sides[w] + '獲勝！'}</h2><p>${def.why(over)}，共 ${game.log.length} 手。</p>`
      + (ai() && r ? `<p>和「${LEVELS[cfg.level - 1][0]}」的戰績：${r.w} 勝 ${r.l} 敗${r.d ? ` ${r.d} 和` : ''}</p>` : ''),
      [['看棋盤'], ['回封面', home], ['再來一局', begin, true]]);
  }, calm ? 300 : 1500);
}

function open(moves = []) {
  cancel(); game = def.create(); over = null;
  for (const m of moves) if (!game.play(m)) break;
  over = game.result; playing = true; $('home').hidden = true; $('table').hidden = false; $('say').textContent = '';
  def.reset?.(); refresh(); step();
}
function begin() { store.set('cfg', cfg); store.set('save', null); open(); }
function resume() { const s = store.get('save'); if (!s) return; cfg = { ...cfg, ...s.cfg }; open(s.moves); }
function home() { cancel(); playing = false; $('table').hidden = true; $('home').hidden = false; cover(); }

function undo() {
  if (over) return begin();
  cancel(); def.reset?.(); game.undo();
  if (ai()) while (game.log.length && sideNow() !== me()) game.undo();
  over = null; refresh(); save(); step();
}
async function hint() {
  if (!canMove()) return;
  const id = ++turn; busy = true; $('hint').disabled = true; say('想一下…');
  const r = await ask('hint'); if (id !== turn) return;
  busy = false; refresh(); def.hint(r.move); say('可以考慮這一步');
}
function resign() {
  sheet('<h2>要認輸嗎？</h2><p>這一局會記成一敗。</p>', [['繼續下'], ['認輸', () => { cancel(); over = game.result = { winner: 1 - me(), why: '認輸', line: [] }; refresh(); save(); finish(); }, true]]);
}
function menu() {
  sheet('<h2>選單</h2>', [
    ['規則', rules], [sound.on ? '聲音：開' : '聲音：關', () => { sound.on = !sound.on; store.set('sound', sound.on); sound.wake(); menu(); }],
    ...(ai() && !over && game.log.length ? [['認輸', resign]] : []),
    ['回封面', home], ['繼續下', null, true]]);
}
const rules = () => sheet(def.rules, [['知道了', null, true]]);

// 封面
function cover() {
  const seg = (id, list, value, set) => $(id).replaceChildren(...list.map(([v, a, b]) => { const e = document.createElement('button'); e.type = 'button'; e.append(a);
    if (b) { const s = document.createElement('small'); s.textContent = b; e.append(s); }
    e.setAttribute('aria-pressed', v === value); e.onclick = () => { set(v); store.set('cfg', cfg); cover(); $(id).querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }; return e; }));
  const rec = store.get('record', {});
  seg('mode', [['ai', '和電腦下'], ['two', '兩人對下']], cfg.mode, v => { cfg.mode = v; });
  $('level').hidden = !ai();
  seg('level', LEVELS.map(([a, b], i) => { const r = rec[i + 1]; return [i + 1, a, r ? `${r.w} 勝 ${r.l} 敗` : b]; }), cfg.level, v => { cfg.level = v; });
  if (ai()) seg('order', [['me', '我先', def.colors[0]], ['ai', '電腦先', '我' + def.colors[1]]], cfg.first, v => { cfg.first = v; });
  else seg('order', [[true, '面對面坐', '手機放中間'], [false, '坐同一邊', '輪流拿著下']], cfg.face, v => { cfg.face = v; });
  $('resume').hidden = !store.get('save');
}

function start(d) {
  def = d; cfg = { mode: 'ai', level: 2, first: 'me', face: true, ...store.get('cfg', {}) }; sound.on = store.get('sound', true);
  $('go').onclick = begin; $('resume').onclick = resume; $('rules').onclick = rules;
  $('undo').onclick = undo; $('hint').onclick = hint; $('menu').onclick = menu;
  if (location.pathname.includes(`/${def.id}/`)) $('allGames').hidden = false; // 單獨發布時沒有選單
  document.addEventListener('pointerdown', sound.wake);
  cover();
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ playing })); hot?.ready?.(s => { if (s?.playing) resume(); });
}
return { $, start, play, say, sheet, sound, calm, get game() { return game; }, canMove };
})();
