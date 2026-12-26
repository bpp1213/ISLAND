// 畫面與操作。規則在 rules.js，電腦對手在 ai.js。
{
  const $ = id => document.getElementById(id), A = window.MJAI, MJ = window.MJ, Snd = window.MJSound;
  const el = Object.fromEntries(['game', 'when', 'note', 'foes', 'table', 'bar', 'me', 'hand', 'bubbles', 'title', 'start', 'sheet', 'panel'].map(k => [k, $(k)]));
  const WHO = [{ n: '你', f: 6 }, { n: '石虎', f: 0, style: 'fast' }, { n: '黑熊', f: 2, style: 'big' }, { n: '藍鵲', f: 4, style: 'calm' }];
  const LEVELS = [['輕鬆', '會失誤'], ['標準', '正常打'], ['老手', '會閃牌']], ROUNDS = [[1, '一圈', '至少 4 局'], [4, '一將', '至少 16 局']], SPEEDS = [[950, '慢'], [560, '中'], [220, '快']];
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('adults.' + 'mahjong-' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('adults.' + 'mahjong-' + k, JSON.stringify(v)); } catch (e) { /* 不能存檔也能玩 */ } } };
  const cfg = Object.assign({ level: 1, rounds: 1, speed: 1, sound: true, quick: false }, store.get('cfg', {}));
  Snd.on = cfg.sound;
  let g = null, sel = -1, tip = null, skip = false, run = 0, ready = {}, fresh = false, dropped = false;

  // ---- 小零件 ----
  const tile = (t, cls = '', tag = 'span', attr = '') => `<${tag} class="t ${cls}" style="--x:${t % 11};--y:${Math.floor(t / 11)}" ${attr || `role="img" aria-label="${t === 42 ? '蓋著的牌' : MJ.name(t)}"`}></${tag}>`;
  const meld = m => `<span class="meld">${m.k === 'chi' ? [m.t, m.t + 1, m.t + 2].map(t => tile(t)).join('') : m.k === 'pon' ? tile(m.t).repeat(3) : tile(m.k === 'ankan' ? 42 : m.t).repeat(3) + tile(m.t, 'top')}</span>`;
  const face = (i, happy) => `<span class="face" style="--i:${WHO[i].f + (happy ? 1 : 0)}"></span>`;
  const wind = i => `<span class="wind ${i === g.dealer ? 'd' : ''}">${MJ.WINDS[MJ.windOf(g, i)]}</span>`;
  const flowers = i => { const w = MJ.windOf(g, i); return `<div class="fl">${g.players[i].flowers.slice().sort((a, b) => a - b).map(f => `<span class="f ${f >= 38 ? 'b' : ''} ${(f - 34) % 4 === w ? 'mine' : ''}">${MJ.name(f)}</span>`).join('')}</div>`; };
  const signed = v => `<span class="${v > 0 ? 'plus' : v < 0 ? 'minus' : ''}">${v > 0 ? '+' : ''}${v}</span>`;
  const roundName = () => `${MJ.WINDS[g.round]}風圈 第 ${(g.dealer - g.first + 4) % 4 + 1} 局`;
  const waitList = list => `<span class="tiles ${list.length > 3 ? 'lots' : ''}">${list.map(w => `<span>${tile(w.t)}${w.left}${list.length > 3 ? '' : ' 張'}</span>`).join('')}</span>`;

  // ---- 畫面 ----
  function render() {
    el.when.textContent = roundName();
    el.note.textContent = g.streak ? `連莊 ${g.streak}` : '';
    const act = g.phase === 'end' ? -1 : g.phase === 'claim' ? g.last.seat : g.turn;
    el.foes.innerHTML = [3, 2, 1].map(i => { const p = g.players[i]; return `<div class="foe ${act === i ? 'on' : ''}" data-seat="${i}"><div class="id">${face(i, g.result && g.result.winner === i)}<div><b>${WHO[i].n}${wind(i)}</b><span>${g.scores[i]}</span></div></div>${flowers(i)}<div class="melds">${p.melds.map(meld).join('')}</div></div>`; }).join('');
    const river = i => { const r = g.players[i].river; return `<div class="river r${i}">${r.map((t, k) => tile(t, g.recent === i && k === r.length - 1 ? 'new' + (dropped ? ' drop' : '') : '')).join('')}</div>`; };
    el.table.innerHTML = river(2) + river(3) + `<div id="mid"><strong>${MJ.left(g)}</strong><small>剩餘</small>${[0, 1, 2, 3].map(i => `<i class="${act === i ? 'now' : ''}">${MJ.WINDS[MJ.windOf(g, i)]}</i>`).join('')}</div>` + river(1) + river(0);
    fit();
    const me = g.players[0], my = MJ.options(g, 0), turn = !!(my && my.discard);
    el.me.className = act === 0 ? 'on' : '';
    el.me.innerHTML = `${face(0)}<b>你</b>${wind(0)}<span class="pts">籌碼 ${g.scores[0]}</span>${flowers(0)}`;
    const drawnAt = turn && g.drawn !== null ? me.hand.length - 1 : -1;
    el.hand.className = turn ? '' : 'idle';
    el.hand.innerHTML = me.hand.map((t, i) => tile(t, [i === sel && turn && 'sel', i === drawnAt && 'fresh' + (fresh ? ' in' : ''), turn && ready[t] && 'rdy', turn && tip && tip.t === t && me.hand.indexOf(t) === i && 'tip'].filter(Boolean).join(' '), 'button', `data-i="${i}" aria-label="${MJ.name(t)}"`)).join('') + me.melds.map(meld).join('');
    bar(my, turn);
    fresh = dropped = false;
  }
  function fit() { // 河裡的牌盡量大，但要放得下
    const w = el.table.clientWidth - 14, h = el.table.clientHeight - 26;
    el.table.style.setProperty('--w', Math.max(12, Math.floor(Math.min((w - 12) / 13.2, (w - 114) / 10, h / 11.7) * 2) / 2) + 'px');
  }
  function bar(o, turn) {
    const me = g.players[0]; let html = '', cls = '';
    const btn = (a, label, k = 'call') => `<button class="btn ${k}" data-a='${JSON.stringify(a)}'>${label}</button>`;
    if (o && !turn) {
      cls = 'ask'; const t = g.last.t, many = o.chi.length + o.pon + o.kong + o.win > 2;
      if (many) cls += ' full';
      html = `${many ? '' : `<p>${WHO[g.last.seat].n}${g.last.kind === 'add' ? '加槓' : '打出'}${MJ.name(t)}</p>`}`
        + o.chi.map(a => btn({ type: 'chi', t: a }, '吃' + meld({ k: 'chi', t: a }))).join('')
        + (o.pon ? btn({ type: 'pon' }, '碰') : '') + (o.kong ? btn({ type: 'kong' }, '槓') : '') + (o.win ? btn({ type: 'win' }, '胡', 'win') : '') + btn({ type: 'pass' }, '過', '');
      if (!many) html += '<button class="btn" data-do="tip">提示</button>';
      if (tip && !many) html = html.replace(/<p>.*?<\/p>/, `<p>${tip.type === 'pass' ? '建議過' : '建議' + { win: '胡', pon: '碰', kong: '槓', chi: '吃' }[tip.type]}</p>`);
    } else if (turn) {
      const t = sel >= 0 ? me.hand[sel] : undefined, wins = o.win ? btn({ type: 'win' }, '自摸', 'win') : '', kongs = o.kongs.map(k => btn(k, '槓' + `<span class="meld">${tile(k.t)}</span>`)).join('');
      let say = '選一張牌，再點一次打出';
      if (o.win) say = '可以胡了！';
      if (tip && tip.type === 'discard') say = tip.safe ? `建議打${MJ.name(tip.t)}，比較安全` : tip.sh === 0 ? `建議打${MJ.name(tip.t)}，就聽牌了` : `建議打${MJ.name(tip.t)}，有 ${tip.live} 張牌能進步`;
      else if (tip && tip.type !== 'win') say = `建議槓${MJ.name(tip.t)}`;
      if (t !== undefined && ready[t]) say = '聽 ' + waitList(ready[t]);
      else if (t !== undefined && !(tip && tip.t === t)) say = MJ.name(t);
      html = `<p>${say}</p>${kongs}${wins}` + (t !== undefined && !(o.win && kongs) ? `<button class="btn main" data-do="throw">打出</button>` : '<button class="btn" data-do="tip">提示</button>');
      if (o.win) cls = 'ask';
    } else {
      const w = g.phase !== 'end' && me.hand.length % 3 === 1 ? A.readyAfter(g, 0) : [];
      html = `<p>${w.length ? '聽 ' + waitList(w) + (me.passed ? '<small>過水中，下次摸牌後才能胡別人的牌</small>' : '') : g.phase === 'end' ? '這局結束了' : '等其他人出牌'}</p>` + (g.phase === 'end' ? '<button class="btn main" data-do="result">看結果</button>' : `<button class="btn ${skip ? 'set' : ''}" data-do="skip" aria-pressed="${skip}">不吃碰</button>`);
    }
    el.bar.className = cls; el.bar.innerHTML = html;
  }
  function bubble(seat, text, small) {
    const at = (seat ? el.foes.querySelector(`[data-seat="${seat}"]`) : el.me).getBoundingClientRect(), o = el.game.getBoundingClientRect(), b = document.createElement('div');
    b.className = 'bub' + (small ? ' small' : ''); b.textContent = text;
    b.style.left = at.left - o.left + at.width / 2 + 'px'; b.style.top = at.top - o.top + (seat ? at.height * .7 : -30) + 'px';
    el.bubbles.append(b); setTimeout(() => b.remove(), 820);
  }

  // ---- 進行 ----
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const save = () => store.set('save', g && !g.over ? { ...g, log: [] } : null);
  function announce(log) { // 播放剛發生的事，回傳要停多久
    let pause = 0;
    for (const e of log) {
      if (e.e === 'discard') { Snd.play('discard'); dropped = true; }
      const word = { chi: '吃', pon: '碰', kong: '槓', ankan: '暗槓', add: '加槓' }[e.e];
      if (word) { Snd.play('call'); bubble(e.seat, word); pause = 500; }
      if (e.e === 'flower') { Snd.play('flower'); bubble(e.seat, '補花 ' + MJ.name(e.t), true); pause = Math.max(pause, 350); }
      if (e.e === 'draw' && e.seat === 0) fresh = true;
      if (e.e === 'win') { Snd.play(e.seat === 0 || e.from !== 0 && e.from !== null ? 'win' : 'lose'); bubble(e.seat, e.self ? '自摸！' : '胡！'); pause = 900; }
    }
    return pause;
  }
  function perform(seat, a) {
    sel = -1; tip = null; ready = {};
    const pause = announce(MJ.act(g, seat, a)); save();
    const o = MJ.options(g, 0);
    if (o && o.discard) { // 先算好打哪張會聽牌
      for (const t of new Set(g.players[0].hand)) { const w = A.readyAfter(g, 0, t); if (w.length) ready[t] = w; }
    } else if (o && !(skip && !o.win) && !MJ.options(g, 1) && !MJ.options(g, 2) && !MJ.options(g, 3)) Snd.play('ask');
    render();
    return pause;
  }
  // 開著選單時先暫停
  const paused = async id => { while (id === run && !el.sheet.hidden) await wait(120); return id !== run; };
  async function play(first = 0) {
    const id = ++run; await wait(first);
    while (id === run && g && g.phase !== 'end') {
      const claim = g.phase === 'claim', foe = [1, 2, 3].find(i => MJ.options(g, i));
      if (foe === undefined) {
        const o = MJ.options(g, 0);
        if (claim && skip && !o.win) { await wait(perform(0, { type: 'pass' })); continue; }
        return; // 等玩家
      }
      if (!claim) await wait(SPEEDS[cfg.speed][0]);
      if (await paused(id)) return;
      const a = A.choose(g, foe, WHO[foe].style, g.level, Math.random);
      if (claim && a.type !== 'pass') { await wait(SPEEDS[cfg.speed][0] * .6); if (await paused(id)) return; }
      const pause = perform(foe, a);
      await wait(pause);
    }
    if (id === run && g && g.phase === 'end') { await wait(500); if (!await paused(id)) showResult(); }
  }
  function human(a) {
    const o = MJ.options(g, 0); if (!o) return;
    const pause = perform(0, a); play(pause);
  }
  function deal() {
    sel = -1; tip = null; ready = {}; skip = false; el.title.hidden = true; el.game.hidden = false; close(); save(); Snd.play('deal');
    const o = MJ.options(g, 0);
    if (o && o.discard) for (const t of new Set(g.players[0].hand)) { const w = A.readyAfter(g, 0, t); if (w.length) ready[t] = w; }
    render(); play(300);
  }

  // ---- 對話框 ----
  let onBack = null;
  function open(html, back) { onBack = back || null; el.panel.innerHTML = html; el.sheet.hidden = false; el.panel.scrollTop = 0; el.panel.focus({ preventScroll: true }); }
  function close() { el.sheet.hidden = true; onBack = null; }
  function showResult() {
    const r = g.result;
    const table = `<table><tr><th>玩家</th><th>這局</th><th>籌碼</th></tr>${[0, 1, 2, 3].map(i => `<tr><td>${face(i, r.pays[i] > 0)}${WHO[i].n}${i === g.dealer ? '（莊）' : ''}</td><td>${signed(r.pays[i])}</td><td>${g.scores[i]}</td></tr>`).join('')}</table>`;
    const foot = '<div class="two"><button class="go pale" data-do="close">看牌桌</button><button class="go" data-do="next">繼續</button></div>';
    if (r.type === 'draw') return open(`<h2>流局</h2><p>牌摸完了，沒有人胡。莊家連莊。</p>${table}${foot}`, close);
    const p = g.players[r.winner], hand = p.hand.filter(t => !MJ.isFlower(t)), flower = MJ.isFlower(r.tile), self = r.loser === null;
    if (self && !flower) hand.splice(hand.lastIndexOf(r.tile), 1);
    const extra = Math.max(...r.extra), dealer = extra ? `<tr><td>${r.streak ? `莊家、連 ${r.streak} 拉 ${r.streak}` : '莊家'}${r.winner !== g.dealer && self ? '（只有莊家付）' : ''}</td><td>${extra} 台</td></tr>` : '';
    open(`<div class="head">${face(r.winner, true)}<div><h2>${WHO[r.winner].n}${self ? (flower ? '胡了' : '自摸') : '胡了'}</h2><p>${self ? '其他三家都要付' : flower ? `${WHO[r.loser].n}摸到第八張花，由${WHO[r.loser].n}付` : `${WHO[r.loser].n}放槍，由${WHO[r.loser].n}付`}</p></div></div>
      <div class="show">${p.melds.map(meld).join('')}${hand.map(t => tile(t)).join('')}${tile(r.tile, 'hit')}</div>
      <table>${r.items.map(i => `<tr><td>${i[0]}</td><td>${i[1]} 台</td></tr>`).join('') || '<tr><td>沒有台，只收底</td><td>0 台</td></tr>'}${dealer}
      <tr class="sum"><td>底 ${g.base}＋每台 ${g.unit}</td><td>${r.tai + (extra && !(r.winner !== g.dealer && self) ? extra : 0)} 台</td></tr></table>${table}${foot}`, close);
  }
  function next() {
    MJ.nextHand(g, Math.random);
    if (!g.over) return deal();
    store.set('save', null);
    const order = [0, 1, 2, 3].sort((a, b) => g.scores[b] - g.scores[a]), place = order.indexOf(0);
    Snd.play(place < 2 ? 'win' : 'lose');
    open(`<div class="head">${face(order[0], true)}<div><h2>${['你是第一名！', '你拿到第二名', '你是第三名', '這次墊底了'][place]}</h2><p>${g.rounds === 1 ? '一圈' : '一將'}打完，共 ${g.no} 局</p></div></div>
      <table><tr><th>名次</th><th>輸贏</th><th>籌碼</th></tr>${order.map((i, k) => `<tr><td>${k + 1}. ${face(i, !k)}${WHO[i].n}</td><td>${signed(g.scores[i] - 2000)}</td><td>${g.scores[i]}</td></tr>`).join('')}</table>
      <div class="two"><button class="go pale" data-do="home">回封面</button><button class="go" data-do="new">再打一次</button></div>`, home);
  }
  const seg = (key, list) => `<div class="seg" style="--n:${list.length}">${list.map(([v, a, b]) => `<button data-set="${key}" data-v='${JSON.stringify(v)}' class="${cfg[key] === v ? 'set' : ''}" aria-pressed="${cfg[key] === v}">${a}${b ? `<small>${b}</small>` : ''}</button>`).join('')}</div>`;
  function showMenu() {
    open(`<h2>選單</h2><h3>出牌速度</h3>${seg('speed', SPEEDS.map((s, i) => [i, s[1]]))}<h3>打牌方式</h3>${seg('quick', [[false, '點兩下打出'], [true, '點一下就打']])}<h3>音效</h3>${seg('sound', [[true, '開'], [false, '關']])}
      <button class="go pale" data-do="help">規則和台數表</button><button class="go pale" data-do="home">回封面（會存檔）</button><button class="go" data-do="close">繼續打牌</button>`, close);
  }
  const TAI = [['莊家', 1, '莊家輸贏都多算，只和莊家之間計算'], ['連 N 拉 N', '2N', '每連莊一次多 2 台'], ['門清', 1, '沒有吃、碰、明槓'], ['自摸', 1, ''], ['門清自摸', 3, '已含門清和自摸'], ['獨聽', 1, '只聽一種牌'], ['圈風、門風', 1, '各算 1 台，東風局的東家可拿 2 台'], ['紅中、青發、白板', 1, '每組刻子 1 台'], ['正花', 1, '花的號碼和自己的門風相同'], ['搶槓、槓上開花', 1, ''], ['海底撈月、河底撈魚', 1, '最後一張牌'], ['半求人', 1, '五組都吃碰，單吊自摸，另加自摸 1 台'], ['全求人', 2, '五組都吃碰，單吊胡別人'], ['平胡', 2, '全是順子，沒有字和花，聽兩面以上，不是自摸'], ['花槓', 2, '春夏秋冬或梅蘭竹菊一組，不再算正花'], ['三暗刻', 2, ''], ['碰碰胡', 4, '全是刻子'], ['混一色', 4, '一種花色加字牌'], ['小三元', 4, '已含兩組三元牌'], ['四暗刻', 5, ''], ['五暗刻', 8, ''], ['清一色', 8, ''], ['大三元', 8, '已含三組三元牌'], ['小四喜', 8, ''], ['八仙過海、七搶一', 8, '拿到八張花直接胡'], ['大四喜', 16, ''], ['字一色', 16, '不再算碰碰胡'], ['天胡、地胡', 16, '第一張就胡，不再算門清自摸']];
  function showHelp() {
    const back = el.game.hidden ? close : showMenu;
    open(`<h2>規則和台數表</h2><p>湊成 5 組加 1 對就胡。一組是三張連號（順子）或三張相同（刻子）。</p>
      <ul><li>吃：只能吃上家打的牌。碰、槓、胡：誰打的都可以。</li><li>同時有人要，胡最優先，再來是碰和槓，最後是吃。</li><li>牌上有「聽」字，表示打掉它就聽牌。</li><li>籌碼是虛擬的，每人 2000 開始，可以變負數。</li></ul>
      <h3>各家規則不同的地方，這裡這樣算</h3>
      <ul><li>底 100，每台 20，沒有最低台數。</li><li>兩家都能胡時，離放槍的人最近的先胡（截胡）。</li><li>能胡卻放過，要等自己摸過牌才能再胡別人的牌（過水）。</li><li>最後 16 張不摸，每槓一次多留一張。流局時莊家連莊。</li><li>門風照座位算，莊家是東。沒有宣告聽牌，也不算天聽、地聽、人胡。</li></ul>
      <h3>台數表</h3><table class="doc"><tr><th>牌型</th><th>台</th><th style="text-align:left">說明</th></tr>${TAI.map(t => `<tr><td>${t[0]}</td><td>${t[1]}</td><td>${t[2]}</td></tr>`).join('')}</table>
      <button class="go" data-do="back">知道了</button>`, back);
  }
  function home() { run++; close(); g = null; el.game.hidden = true; el.title.hidden = false; showTitle(); }
  function showTitle() {
    const s = store.get('save', null), ok = s && s.v === 1 && s.players;
    el.title.hidden = false;
    el.start.innerHTML = (ok ? '<button class="go alt" data-do="resume">繼續上次的牌局</button>' : '') + seg('level', LEVELS.map((l, i) => [i, ...l])) + seg('rounds', ROUNDS) + `<button class="go" data-do="new">${ok ? '重新開始' : '開始'}</button><button class="link" data-do="help">規則和台數表</button>`;
  }

  // ---- 操作 ----
  function toss(i) { const t = g.players[0].hand[i]; if (t !== undefined) human({ type: 'discard', t }); }
  const DO = {
    new() { g = MJ.newGame({ level: cfg.level, rounds: cfg.rounds }, Math.random); deal(); },
    resume() { g = store.get('save', null); if (!g) return showTitle(); if (g.phase === 'end') { el.title.hidden = true; el.game.hidden = false; render(); showResult(); } else deal(); },
    home, next, help: showHelp, close, back: () => onBack ? onBack() : close(), result: showResult,
    throw: () => toss(sel),
    tip() { tip = A.advise(g, 0); if (tip.type === 'discard') sel = g.players[0].hand.lastIndexOf(tip.t); render(); },
    skip() { skip = !skip; render(); },
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) { if (e.target === el.sheet && onBack) onBack(); return; }
    if (b.id === 'menu') return showMenu();
    if (b.dataset.do) return DO[b.dataset.do]();
    if (b.dataset.a) return human(JSON.parse(b.dataset.a));
    if (b.dataset.set) {
      cfg[b.dataset.set] = JSON.parse(b.dataset.v); store.set('cfg', cfg); Snd.on = cfg.sound; Snd.play('pick');
      return el.sheet.hidden ? showTitle() : showMenu();
    }
    if (b.dataset.i) {
      const i = +b.dataset.i, o = MJ.options(g, 0); if (!o || !o.discard) return;
      if (cfg.quick || sel === i) return toss(i);
      sel = i; Snd.play('pick'); render();
    }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && onBack) onBack(); });
  addEventListener('resize', () => { if (g && !el.game.hidden) fit(); });
  $('allGames').hidden = !/\/mahjong(\/|$)/.test(location.pathname); // 單獨發布時沒有選單
  showTitle();
}
