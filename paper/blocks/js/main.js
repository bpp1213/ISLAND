// 流程：首頁、關卡、遊戲、存檔。網址的 # 決定現在在哪一頁。
(() => {
  const $ = id => document.getElementById(id), KEY = Isle.key('blocks'), UNDOS = 3, FRIENDS = 7;
  const NAMES = ['', '章魚 Octopus', '狐狸 Fox', '貓咪 Cat', '青蛙 Frog', '恐龍 Dinosaur', '大象 Elephant', '小豬 Pig'];
  const PRAISE = ['', '讚！', '好厲害！', '太神了！', '爆爆樂！'];
  let data = { best: 0, stars: [], games: {} }, g = null, timer = 0;
  try { const old = JSON.parse(localStorage.getItem(KEY)); if (old?.games) data = { ...data, ...old }; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} };
  const sprite = (i, more = '') => `<i class="tile ${more}" style="--i:${i % 6};--j:${Math.floor(i / 6)}"></i>`;
  const stars = n => `<div class="stars" role="img" aria-label="${n} 顆星">${[1, 2, 3].map(i => `<img src="img/star${i <= n ? '' : '-off'}.webp" alt="">`).join('')}</div>`;

  // ---- 開局與存檔
  const fresh = mode => {
    const level = mode.startsWith('level-') ? +mode.slice(6) : 0, little = mode === 'little', n = little ? 6 : 8;
    const board = level ? Levels[level - 1].board.slice() : Array(n * n).fill(0);
    return { mode, level, little, n, board, tray: Rules.deal(board, n, { little }), score: 0, combo: 0, miss: 0, pieces: 0, friends: 0, undos: UNDOS, past: [], over: false, record: false };
  };
  const start = (mode, again = false) => {
    clearTimeout(timer);
    g = !again && data.games[mode] || fresh(mode);
    mode === 'classic' ? Isle.rest() : Isle.start();
    data.games[mode] = g; save();
    $('back').href = g.level ? '#levels' : '#home';
    $('undo').hidden = g.little;
    $('pop').classList.remove('go');
    Board.show(g, drop); hud(); Board.enter();
  };

  const hud = () => {
    $('undo').disabled = !g.undos || !g.past.length;
    $('undo').textContent = `復原 ${g.undos}`;
    if (g.little) $('hud').innerHTML = `<div class="meter" role="img" aria-label="已經有 ${g.friends} 隻動物，滿 7 隻開派對">${[1, 2, 3, 4, 5, 6, 7].map(i => sprite(i <= g.friends ? 11 + i : i, i <= g.friends ? '' : 'off')).join('')}</div>`;
    else if (g.level) {
      const chicks = g.board.filter(v => v === Rules.CHICK).length, ice = g.board.filter(v => v > Rules.CHICK).length;
      const had = Levels[g.level - 1].board.some(v => v === Rules.CHICK), hadIce = Levels[g.level - 1].board.some(v => v === Rules.ICE);
      $('hud').innerHTML = (had ? `<span class="goal">${sprite(8)}<b>${chicks}</b></span>` : '') + (hadIce ? `<span class="goal">${sprite(9)}<b>${ice}</b></span>` : '');
    } else $('hud').innerHTML = `<span class="num"><b>${g.score.toLocaleString('zh-TW')}</b>最高 ${Math.max(data.best, g.score).toLocaleString('zh-TW')}</span>`;
  };
  const cheer = (big, small = '', row = g.n) => { // row 是剛放下的那一排，字卡會避開
    const el = $('pop'), { bx, by, p } = Board.layout();
    el.innerHTML = big + (small ? `<small>${small}</small>` : '');
    el.style.left = bx + g.n * p / 2 + 'px'; el.style.top = by + g.n * p * (row < g.n / 2 ? .74 : .26) + 'px';
    el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  };

  // ---- 放下一塊
  const drop = (i, x, y) => {
    Isle.start();
    const t = g.tray[i], shape = Rules.SHAPES[t.s];
    if (!g.little) g.past = [...g.past, JSON.stringify([g.board, g.tray, g.score, g.combo, g.miss, g.pieces])].slice(-UNDOS);
    const r = Rules.place(g.board, g.n, shape, x, y, t.c);
    g.board = r.board; g.tray[i] = null; g.pieces++;
    Sound.play('drop');
    Board.pop(shape.cells, g.n, t.c, x, y);
    if (r.lines) { g.combo++; g.miss = 0; } else if (++g.miss > 2) g.combo = 0; // 三塊沒消才算斷
    const empty = r.lines > 0 && g.board.every(v => !v);
    const gain = Rules.score(shape.cells.length, r.lines, g.combo, empty);
    g.score += gain;
    let say = '';
    if (r.lines) {
      Board.burst(r.cleared, g.n, x + (shape.w - 1) / 2, y + (shape.h - 1) / 2);
      Sound.play('clear', r.lines, g.combo);
      if (r.cleared.some(e => e.was === Rules.CHICK)) Sound.play('chick');
      if (r.cleared.some(e => e.was >= Rules.ICE)) Sound.play('crack');
      if (g.little) say = friend(r.lines, y);
      else {
        const big = empty ? '全部清空！' : g.combo > 1 ? `連爆 ${g.combo}` : PRAISE[Math.min(4, r.lines)];
        cheer(big, g.level ? '' : `+${gain.toLocaleString('zh-TW')}`, y);
        say = `${big} 消了 ${r.lines} 條。`;
      }
    }
    if (g.level && !Rules.left(g.board)) return finish(true);
    if (g.tray.every(q => !q)) {
      g.tray = Rules.deal(g.board, g.n, { little: g.little, hard: g.level || g.little ? 0 : Math.min(1, g.score / 6000) });
      Board.enter();
    }
    if (Rules.stuck(g.board, g.n, g.tray)) {
      if (!g.little) return finish(false);
      while (Rules.stuck(g.board, g.n, g.tray)) { const s = Rules.sweep(g.board, g.n); g.board = s.board; Board.burst(s.cleared, g.n, 0, g.n / 2); }
      Sound.play('sweep'); cheer('<img src="img/broom.webp" alt="" width="110" height="110">', '掃一掃，再來！'); say = '掃出空位了，繼續玩。';
    }
    $('say').textContent = say;
    hud(); save();
    if (g.mode === 'classic' && g.tray.every(q => q)) Isle.rest();
  };
  const friend = (lines, row) => { // 小小孩：每消一條就來一隻動物，滿七隻開派對
    const from = g.friends;
    g.friends = Math.min(FRIENDS, from + lines);
    const mode = g.mode, [zh, en] = NAMES[g.friends].split(' ');
    if (g.friends === FRIENDS) {
      cheer('動物派對！', 'Party time!', row); Sound.play('win'); Board.party(); Isle.done(); Isle.rest();
      timer = setTimeout(() => { if (g.mode === mode && g.friends === FRIENDS) { g.friends = 0; hud(); save(); } }, 2600);
      return '七隻動物都來了，開派對！';
    }
    cheer(zh + '來了！', en, row);
    return `${zh}來了！`;
  };

  // ---- 結束
  const finish = win => {
    g.over = true;
    const record = !g.level && g.score > data.best;
    if (record) { g.oldBest = data.best; data.best = g.score; }
    if (win) {
      const [three, two] = Levels[g.level - 1].par;
      g.won = g.pieces <= three ? 3 : g.pieces <= two ? 2 : 1;
      data.stars[g.level - 1] = Math.max(data.stars[g.level - 1] || 0, g.won);
    }
    g.record = record;
    if ((win || !g.level && g.pieces >= 12) && !g.paid) { g.paid = true; Isle.done(); } // 復原後再結束，不會重複拿貼紙
    hud(); save(); Isle.rest();
    const game = g;
    timer = setTimeout(() => { if (g === game) { Sound.play(win || record ? 'win' : 'lose'); if (win || record) Board.party(); result(); } }, win ? 1000 : 700);
  };
  const result = () => {
    if (g.won) {
      const last = g.level === Levels.length, [three] = Levels[g.level - 1].par;
      box(`<h2 tabindex="-1" autofocus>${last ? '全部過關！' : '過關！'}</h2>${stars(g.won)}<p class="mid">用了 ${g.pieces} 塊${g.won < 3 ? `，${three} 塊以內有三顆星` : ''}</p>`,
        [last ? ['回關卡', () => { location.hash = '#levels'; }] : ['下一關', () => { location.hash = '#level-' + (g.level + 1); }], ['再玩一次', () => start(g.mode, true)]], false);
    } else {
      const back = g.undos && g.past.length ? [[`復原一步（剩 ${g.undos} 次）`, undo]] : [];
      box(`<h2 tabindex="-1" autofocus>${g.level ? '放不下了' : g.record ? '新紀錄！' : '這局結束'}</h2>` + (g.level ? '<p class="mid">還沒救完，再試一次吧。</p>' : `<p class="big">${g.score.toLocaleString('zh-TW')}</p><p class="mid">最高 ${data.best.toLocaleString('zh-TW')}</p>`),
        [['再玩一次', () => start(g.mode, true)], ...back, ['離開', () => { location.hash = $('back').hash; }]], false);
    }
  };
  const undo = () => {
    if (!g.undos || !g.past.length || g.won) return;
    clearTimeout(timer);
    [g.board, g.tray, g.score, g.combo, g.miss, g.pieces] = JSON.parse(g.past.pop());
    if (g.record) { data.best = g.oldBest; g.record = false; }
    g.undos--; g.over = false;
    $('say').textContent = `已復原，剩 ${g.undos} 次。`;
    Board.show(g, drop); hud(); save();
  };

  // ---- 對話框
  let locked = false;
  const box = (html, buttons, close = true) => {
    const d = $('box');
    locked = !close;
    d.innerHTML = html;
    buttons.forEach(([label, run], i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; if (!i) b.className = 'main';
      b.onclick = () => { d.close(); run?.(); };
      d.append(b);
    });
    if (!d.open) d.showModal();
  };
  $('box').addEventListener('cancel', e => { if (locked) e.preventDefault(); });
  const help = () => box(`<h2 tabindex="-1" autofocus>玩法</h2><ul>${(g.little
    ? ['把下面的動物拖進格子。', '排滿一橫排或一直排，就會有一隻動物來作客。', '七隻都來了就開派對！', '放不下時掃把會來幫忙，不會輸。']
    : ['把下面三塊拖進格子，三塊用完再給三塊。', '排滿一橫排或一直排就會消除。', ...(g.level ? ['小雞所在的那一排消掉，小雞就得救。', '冰塊要消兩次，第一次只會裂開。', '用的塊數越少，星星越多。'] : ['一次消多條，或連續消除，分數更高。中間最多隔兩塊沒消，連爆不會斷。']), '變淡的方塊，代表現在放不下。', '每次給的三塊，一定有辦法全部放完，順序和位置很重要。']
  ).map(t => `<li>${t}</li>`).join('')}</ul>`, [['知道了']]);
  const menu = () => box('<h2 tabindex="-1" autofocus>選單</h2>', [['繼續玩'], ['玩法', help], [Sound.on ? '關掉聲音' : '打開聲音', () => Sound.toggle()], ...(Isle.last ? [] : [['重新開始', () => {
    if (!g.pieces) return start(g.mode, true);
    box('<h2 tabindex="-1" autofocus>重新開始？</h2><p class="mid">這一局的進度會清掉。</p>', [['繼續玩'], ['重新開始', () => start(g.mode, true)]]);
  }]])]);
  $('menu').onclick = menu;
  $('undo').onclick = undo;

  // ---- 換頁
  const home = () => {
    const saved = data.games.classic, going = saved && !saved.over && saved.pieces;
    $('bestText').textContent = going ? `繼續 ${saved.score.toLocaleString('zh-TW')} 分` : data.best ? `最高 ${data.best.toLocaleString('zh-TW')}` : '挑戰最高分';
    const done = data.stars.filter(Boolean).length;
    $('levelText').textContent = done ? `過了 ${done} / ${Levels.length} 關` : '救出小雞';
  };
  const levels = () => {
    const open = data.stars.filter(Boolean).length + 1;
    $('starText').textContent = `${data.stars.reduce((a, b) => a + (b || 0), 0)} / ${Levels.length * 3} 星`;
    $('levelList').innerHTML = Levels.map((_, i) => i < open
      ? `<a href="#level-${i + 1}"${i + 1 === open ? ' class="next"' : ''} aria-label="第 ${i + 1} 關"><b>${i + 1}</b>${data.stars[i] ? stars(data.stars[i]) : '<span>開始</span>'}</a>`
      : `<a aria-label="第 ${i + 1} 關，還沒開放"><b>${i + 1}</b><span>未開放</span></a>`).join('');
  };
  const route = () => {
    clearTimeout(timer);
    let at = location.hash.slice(1);
    const level = /^level-(\d+)$/.exec(at)?.[1];
    if (level && (+level < 1 || +level > data.stars.filter(Boolean).length + 1 || +level > Levels.length)) at = 'levels';
    const playing = at === 'classic' || at === 'little' || at.startsWith('level-');
    if ($('box').open) $('box').close();
    $('home').hidden = playing || at === 'levels'; $('levels').hidden = at !== 'levels'; $('game').hidden = !playing;
    if (!playing) Isle.rest();
    if (playing) start(at, !!data.games[at]?.over);
    else if (at === 'levels') levels(); else home();
  };
  addEventListener('hashchange', route);
  route();
})();
