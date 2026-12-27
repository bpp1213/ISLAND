// 地城牌組師：畫面與操作。規則都在 rules.js。
{
  'use strict';
  const D = DeckData, R = DeckRules, Snd = DeckSound;
  const { KINDS, CARDS, HEROES, RELICS, POTS, FOES, TRAITS, ACTS, LEVELS, EVENTS } = D;
  const $ = id => document.getElementById(id);
  const el = {}; for (const id of ['app', 'title', 'start', 'game', 'fight', 'room', 'arena', 'foes', 'me', 'fore', 'info', 'hand', 'sheet', 'panel', 'fx']) el[id] = $(id);
  const KC = { cut: 'var(--cut)', fold: 'var(--fold)', ink: 'var(--inkc)', lamp: 'var(--lamp)' };

  // ---- 存檔。瀏覽器不給存也能玩
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('adults.' + 'deck-' + k)); } catch (e) { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem('adults.' + 'deck-' + k) : localStorage.setItem('adults.' + 'deck-' + k, JSON.stringify(v)); } catch (e) { /* 略過 */ } },
  };
  const opts = Object.assign({ sound: true, hero: 'cutter', level: 'normal', taught: false }, store.get('opts'));
  const rec = Object.assign({ runs: 0, wins: {}, best: 0 }, store.get('rec'));
  Snd.on = opts.sound; const saveOpts = () => store.set('opts', opts);

  let g = null, sel = null, busy = false, undo = null, note = '', shown = null, dealt = new Set(), mark = null, back = null, seenRelics = 0;

  const icon = id => { const { cols, rows, names } = DeckIcons, n = names.indexOf(id); return `<span class="ic" style="background-size:${cols * 100}% ${rows * 100}%;background-position:${n % cols / (cols - 1) * 100}% ${Math.floor(n / cols) / (rows - 1) * 100}%"></span>`; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const save = () => { if (g) { const log = g.log; g.log = []; store.set('run', g); g.log = log; } };

  // ---- 一張牌。戰鬥中會把鋒利和厚實算進牌面的數字
  function tag(c, live) {
    const s = R.spec(c), f = live && g.f, a = n => Math.max(0, Math.floor((n + (f ? f.str : 0)) * (f && f.weak ? .75 : 1) + 1e-9)), b = n => n + (f ? f.dex : 0);
    if (s.k === 'junk') return '<em>廢紙</em>'; if (s.pow) return '<em>整場有效</em>';
    const out = [], put = (i, t) => out.push(`<i>${icon(i)}${t}</i>`);
    for (const [op, n, x] of s.fx) {
      if (op === 'dmg') put('atk', a(n) + (x ? '×' + x : '')); else if (op === 'all') put('atk', a(n) + (x ? '×' + x : '')); else if (op === 'dmgCut') put('atk', a(n) + (f ? '×' + (f.cuts + 1) : '×?')); else if (op === 'dmgBlk') put('atk', f ? a(f.blk + Math.max(0, b(R.spec(c).fx[0][1]))) : '=護');
      else if (op === 'blk') put('blk', b(n)); else if (op === 'blkFold') put('blk', f ? n * (f.folds + 1) + f.dex : n + '×?'); else if (op === 'blkX') put('blk', '×2');
      else if (op === 'ink' || op === 'inkAll') put('tink', n); else if (op === 'inkX') put('tink', '×' + n); else if (op === 'inkHit') put('atk', '=墨');
      else if (op === 'weak' || op === 'weakAll') put('weak', n); else if (op === 'vuln' || op === 'vulnAll') put('vuln', n); else if (op === 'draw') put('pile', n); else if (op === 'en') put('en', n); else if (op === 'echo') out.push('<em>打兩次</em>');
    }
    return out.slice(0, 2).join('');
  }
  function cardHTML(c, cls = '', live) {
    const s = R.spec(c);
    return `<div class="card ${s.k} r${s.r} ${c.up ? 'up' : ''} ${cls}" style="--lk:${s.link ? KC[s.link[0]] : 'none'}"><div class="art">${icon(c.id)}</div><b>${R.nameOf(c)}</b><div class="tag">${tag(c, live)}</div><span class="k">${KINDS[s.k] || ''}</span>${s.c < 9 ? `<span class="c">${s.c}</span>` : ''}${s.link ? `<span class="l">接${KINDS[s.link[0]]}</span>` : ''}</div>`;
  }
  const textOf = c => `${R.cardText(c)}${R.linkText(c) ? `<span class="lk">${R.linkText(c)}</span>` : ''}`;
  const cardOpt = (c, a, right = '') => `<button class="opt card-opt" data-a="${a}">${cardHTML(c)}<div><b>${R.nameOf(c)}</b><small>${['起始', '常見', '少見', '稀有'][CARDS[c.id].r] || ''}</small><p>${textOf(c)}</p></div>${right}</button>`;

  // ---- 畫面切換
  function render() {
    const on = !!g; el.title.hidden = on; el.game.hidden = !on; if (!on) return drawTitle();
    drawTop();
    const fight = g.phase === 'fight' || busy; el.fight.hidden = !fight; el.room.hidden = fight;
    if (fight) { if (g.f) drawFight(); } else drawRoom();
    if (g.pick && !busy) sheetPick();
  }
  function drawTop() {
    const hp = shown ? shown.hp : g.hp;
    $('hp').innerHTML = `${icon('heart')}<span class="num">${hp}/${g.max}</span>`; $('hp').setAttribute('aria-label', `體力 ${hp}，上限 ${g.max}，看說明`);
    $('gold').innerHTML = `${icon('gold')}<span class="num">${g.gold}</span>`;
    $('pots').innerHTML = Array.from({ length: g.slots }, (_, i) => g.pots[i] ? `<button data-a="pot:${i}" aria-label="${POTS[g.pots[i]].n}">${icon(g.pots[i])}</button>` : `<button class="none" disabled aria-label="空的錦囊格">${icon('flask')}</button>`).join(''); $('pots').className = g.slots > 3 ? 'many' : '';
    $('deck').innerHTML = `${icon('pile')}<span class="num">${g.deck.length}</span>`;
    $('relics').innerHTML = g.relics.map((id, i) => `<button data-a="relic:${id}" class="${i >= seenRelics ? 'new' : ''}" aria-label="${RELICS[id].n}">${icon(id)}</button>`).join(''); seenRelics = g.relics.length;
  }

  // ---- 戰鬥畫面
  const chips = o => [['blk', 'blk'], ['str', 'str'], ['dex', 'dex'], ['ink', 'tink'], ['weak', 'weak'], ['vuln', 'vuln']].filter(([k]) => o[k]).map(([k, i]) => `<span>${icon(i)}${o[k]}</span>`).join('');
  const PW = { armor: 'armor', wall: 'wall', layers: 'layers', tide: 'tide', wet: 'wet', long: 'long', echo: 'echo', nimble: 'nimble', chain: 'chain', hold: 'screen' };
  function nextHTML(e) {
    const m = R.intent(g, e), out = [], put = (i, t = '') => out.push(`<i>${icon(i)}${t}</i>`);
    if (m.die) put('wait'); if (m.d) put('atk', m.d + (m.x > 1 ? '×' + m.x : '')); if (m.b) put('blk'); if (m.str) put('up'); if (m.heal) put('heart'); if (m.weak || m.vuln) put('down'); if (m.junk) put('scrap'); if (m.wait) put('wait');
    return `<div class="next ${m.wait || m.die || m.d * m.x > 23 ? 'warn' : ''}">${out.join('')}</div>`;
  }
  function selected() { return g && g.f && g.phase === 'fight' && g.f.hand.find(c => c.u === sel) || null; }
  function drawFight() {
    const f = g.f, c = selected(), s = c && R.spec(c), can = c && R.canPlay(g, c);
    el.arena.style.backgroundImage = `url(art/scene-${g.act + 1}.webp)`;
    const live = R.alive(g), lone = live.length === 1, pv = {};
    if (can) for (const e of live) { const p = R.preview(g, c.u, s.t ? e.k : -1); if (p) pv[e.k] = p[e.k]; }
    const many = f.foes.length, wide = el.app.clientWidth, scale = Math.min(1.25, (wide - 12) / ((wide > 559 ? 215 : 176) * f.foes.reduce((a, e) => a + FOES[e.id].size, 0)));
    if (el.foes.children.length !== many || el.foes.dataset.id !== f.foes.map(e => e.id).join()) {
      el.foes.dataset.id = f.foes.map(e => e.id).join();
      el.foes.innerHTML = f.foes.map((e, i) => `<button class="foe" data-foe="${i}" style="--n:${i}"><div class="nx"></div><div class="pic" style="background-image:url(art/foe-${e.id}.webp)"></div><div class="ov"></div><div class="bar"><i></i><u></u><b></b></div><div class="st"></div></button>`).join('');
    }
    f.foes.forEach((e, i) => {
      const b = el.foes.children[i], F = FOES[e.id], p = pv[i], hp = shown ? shown.foes[i] : e.hp;
      b.style.setProperty('--s', F.size * scale); b.classList.toggle('dead', hp <= 0);
      b.classList.toggle('ok', !!can && hp > 0); b.disabled = hp <= 0;
      b.children[0].innerHTML = hp > 0 && !busy && g.phase === 'fight' ? nextHTML(e) : ''; b.children[0].style.minHeight = '34px';
      b.children[2].innerHTML = (F.hate && e.hate && hp > 0 ? `<span class="hate" style="--k:${KC[e.hate]}">討厭${KINDS[e.hate]}</span>` : '') + (p && p.hit ? `<span class="cost ${p.dead ? 'kill' : ''}" style="left:50%;transform:translateX(-50%)">${p.dead ? '打倒' : p.loss ? '−' + p.loss : '擋住'}</span>` : '');
      foeBar(i, hp, e); b.querySelector('.st').innerHTML = chips(e);
      b.setAttribute('aria-label', `${F.n}，體力 ${hp}`);
    });
    if (el.me.dataset.h !== g.hero) { el.me.dataset.h = g.hero; el.me.innerHTML = `<div class="pic" style="background-image:url(art/hero-${g.hero}.webp)"></div><button class="r" data-a="status" aria-label="我的狀態"><div class="st"></div><div class="bar"><i></i><b></b></div></button>`; }
    el.me.querySelector('.st').innerHTML = chips({ ...f, ink: 0 }) + Object.keys(PW).filter(k => f.pw[k]).map(k => `<span>${icon(PW[k])}${f.pw[k] > 1 || k === 'long' ? f.pw[k] : ''}</span>`).join('');
    myBar(shown ? shown.hp : g.hp, f.blk);
    const inc = g.phase === 'fight' && !busy ? R.incoming(g) : null; el.fore.hidden = !inc;
    if (inc) { el.fore.className = inc.loss ? '' : 'safe'; el.fore.innerHTML = inc.total ? inc.loss ? `現在結束<br>會扣 <b>${inc.loss}</b>` : `攻擊共 ${inc.total}<br><b>擋得住</b>` : '<b>這回合安全</b>'; }
    drawHand(); drawInfo(c, s, can, lone);
    $('energy').innerHTML = `${icon('en')}<b>${f.en}</b>`; $('energy').className = f.en ? '' : 'zero'; $('energy').setAttribute('aria-label', `剩 ${f.en} 點`);
    $('draw').innerHTML = `牌庫<b>${f.draw.length}</b>`; $('disc').innerHTML = `棄牌<b>${f.disc.length}</b>`;
    $('undo').disabled = busy || !undo; $('end').disabled = busy || g.phase !== 'fight' || !!f.pick;
    $('end').className = !busy && g.phase === 'fight' && !f.hand.some(x => R.canPlay(g, x)) ? 'ready' : '';
  }
  function foeBar(i, hp, e) {
    const b = el.foes.children[i].querySelector('.bar'), w = hp / e.max * 100, k = Math.min(hp, e.ink) / e.max * 100;
    b.children[0].style.width = w + '%'; b.children[1].style.left = w - k + '%'; b.children[1].style.width = k + '%'; b.children[2].textContent = `${hp}/${e.max}`; b.classList.toggle('has', e.blk > 0);
  }
  function myBar(hp, blk) { const b = el.me.querySelector('.bar'); b.children[0].style.width = hp / g.max * 100 + '%'; b.children[1].textContent = `${hp}/${g.max}`; b.classList.toggle('has', blk > 0); }
  function drawHand() {
    const f = g.f, n = f.hand.length, W = el.app.clientWidth - 24, w = Math.min(W > 500 ? 104 : 88, el.hand.clientHeight / 1.62), step = Math.min(w + 7, (W - w) / Math.max(1, n - 1)), x0 = (W - step * (n - 1) - w) / 2 + 2; let k = 0;
    el.hand.innerHTML = f.hand.map((c, i) => {
      const fresh = !dealt.has(c.u);
      return `<div class="slot ${sel === c.u ? 'sel' : ''} ${fresh ? 'in' : ''}" style="left:${x0 + step * i}px;z-index:${i};--d:${fresh ? k++ * 45 : 0}ms" data-u="${c.u}" role="button" tabindex="0" aria-label="${R.nameOf(c)}，${R.cardText(c)}">${cardHTML(c, `${R.linkOn(g, c) ? 'linked' : ''} ${f.pick || R.canPlay(g, c) ? '' : 'no'}`, 1)}</div>`;
    }).join('');
    el.hand.querySelectorAll('.card').forEach(x => x.style.setProperty('--w', w + 'px'));
    dealt = new Set(f.hand.map(c => c.u));
  }
  const LESSON = ['敵人頭上的圖示，是牠下一步要做的事。先看完再出牌。', '牌下面寫「接摺」，意思是前一張出摺，這張就多一個效果。亮黃框就是接得上。', '點數用完，就按「結束回合」。護紙只擋到下一回合開始。'];
  function drawInfo(c, s, can, lone) {
    const f = g.f;
    if (busy) { el.info.innerHTML = '<p></p>'; return; }
    if (f.pick) { el.info.innerHTML = `<p><b>燒掉哪一張？</b><br>點一張手牌，這場戰鬥就不會再出現。</p>`; return; }
    if (c) {
      const l = R.linkText(c), on = R.linkOn(g, c);
      el.info.innerHTML = `<p><b>${R.nameOf(c)}</b>　${R.cardText(c)}${l ? `<span class="lk ${on ? 'on' : ''}">${l}${on ? '（會觸發）' : ''}</span>` : ''}${can ? '' : `<span class="bad">${s.c > 8 ? '' : '點數不夠'}</span>`}</p>` + (can && (!s.t || lone) ? '<button data-a="use">打出</button>' : can ? '<span class="lk on">點敵人</span>' : '');
    } else if (note) el.info.innerHTML = `<p>${note}</p>`;
    else if (!opts.taught && f.turn <= LESSON.length) el.info.innerHTML = `<p>${LESSON[f.turn - 1]}</p>`;
    else el.info.innerHTML = `<p>${f.last ? `上一張出的是<b> ${f.last === 'any' ? '彩色紙，什麼都能接' : KINDS[f.last] || '碎屑'}</b>` : `第 ${f.turn} 回合，還沒出牌`}<br>點牌看說明，點敵人看招式。</p>`;
  }
  const MOVE = m => [m.d ? `攻擊 ${m.d}${m.x > 1 ? ` 傷害 ${m.x} 次` : ' 傷害'}` : '', m.b ? `獲得 ${m.b} 護紙` : '', m.str ? `鋒利加 ${m.str}` : '', m.heal ? `回復 ${m.heal} 體力` : '', m.weak ? `讓你軟爛 ${m.weak} 回合` : '', m.vuln ? `讓你破口 ${m.vuln} 回合` : '', m.junk ? `塞 ${m.junk} 張碎屑給你` : '', m.wait ? '正在蓄力，下一招很重' : '', m.die ? '攻擊後消失' : ''].filter(Boolean).join('，');
  function foeNote(i) {
    const e = g.f.foes[i], F = FOES[e.id], tr = Object.keys(TRAITS).filter(k => F[k]).map(k => TRAITS[k](F[k]));
    note = `<b>${F.n}</b>　下一步：${MOVE(R.intent(g, e))}${tr.length ? `<span class="lk on">${tr.join('。')}</span>` : ''}`;
  }

  // ---- 出牌
  function tapCard(u) {
    if (busy || g.phase !== 'fight') return;
    if (g.f.pick) { R.burn(g, u); undo = null; Snd.play('lamp'); save(); render(); return; }
    const c = g.f.hand.find(x => x.u === u); if (!c) return;
    if (sel === u) { const s = R.spec(c); if (R.canPlay(g, c) && (!s.t || R.alive(g).length === 1)) return playCard(u, -1); sel = null; } else { sel = u; Snd.play('pick'); }
    note = ''; render();
  }
  function tapFoe(i) {
    if (busy || g.phase !== 'fight') return; const c = selected();
    if (c && R.canPlay(g, c)) return playCard(c.u, i);
    sel = null; foeNote(i); render();
  }
  async function playCard(u, i) {
    if (busy) return;
    const c = g.f.hand.find(x => x.u === u), before = JSON.stringify(g), hp = g.hp, foes = g.f.foes.map(e => e.hp); if (!c) return;
    g.log = []; if (!R.play(g, u, i)) return;
    const log = g.log; g.log = []; sel = null; note = '';
    // 抽過牌、用過亂數或翻頁後不能復原，不然等於偷看
    undo = g.phase !== 'fight' || g.f.pick || JSON.parse(before).seed !== g.seed || log.some(e => e.t === 'draw' || e.t === 'die') ? null : before;
    save(); Snd.play(R.spec(c).k); if (log[0].linked) Snd.play('link');
    if (g.phase !== 'fight') { busy = true; shown = { hp: g.hp, foes: g.f.foes.map(e => e.hp) }; }
    render(); quick(log);
    if (busy) { await wait(g.phase === 'dead' ? 900 : 800); busy = false; shown = null; route(); }
  }
  // 出牌的效果一次顯示：同一個敵人的多次傷害合併成一個數字
  function quick(log) {
    const sum = {}, add = (k, n) => { sum[k] = (sum[k] || 0) + n; };
    for (const e of log) {
      if (e.t === 'hit') { add('h' + e.i, e.n); if (!e.n && e.b) add('g' + e.i, 1); } else if (e.t === 'ink') add('k' + e.i, e.n); else if (e.t === 'blk') add('blk', e.n); else if (e.t === 'hurt') add('hurt', e.n); else if (e.t === 'heal') add('heal', e.n);
      else if (e.t === 'die') { Snd.play('die'); bits(foeAt(e.i), 'var(--paper)', 14); } else if (e.t === 'flip') { Snd.play('flip'); banner(FOES[g.f.foes[e.i].id].n + '翻頁了！'); } else if (e.t === 'fblk') pop(foeAt(e.i), `護紙 +${e.n}`, 'var(--teal)', 26);
      if (e.t === 'weak') pop(foeAt(e.i), '軟爛', '#6d4a6b', 30); if (e.t === 'vuln') pop(foeAt(e.i), '破口', '#a2352b', 30);
    }
    for (const k in sum) {
      if (k[0] === 'h' && k !== 'hurt' && k !== 'heal') { const i = +k.slice(1); if (sum[k]) { pop(foeAt(i), '−' + sum[k], 'var(--red)'); shake(el.foes.children[i], 'hit'); bits(foeAt(i), 'var(--red)', 5); } else if (sum['g' + i]) pop(foeAt(i), '擋住', 'var(--teal)'); }
      if (k[0] === 'k') pop(foeAt(+k.slice(1)), '墨 +' + sum[k], '#4b5590', 32);
    }
    if (sum.blk) pop(at(el.me, .28), '護紙 +' + sum.blk, 'var(--teal)'); if (sum.heal) { pop(at(el.me, .28), '+' + sum.heal, '#4b7c4d', 24); Snd.play('heal'); } if (sum.hurt) { pop(at(el.me, .15), '−' + sum.hurt, 'var(--red)', 24); shake(el.me, 'hit'); }
  }
  async function endTurn() {
    if (busy || g.phase !== 'fight' || g.f.pick) return;
    const f = g.f; shown = { hp: g.hp, foes: f.foes.map(e => e.hp) }; sel = null; note = ''; undo = null; busy = true; g.log = [];
    R.endTurn(g); const log = g.log; g.log = []; save();
    if (f.turn > LESSON.length && !opts.taught) { opts.taught = true; saveOpts(); }
    // 照順序演一遍。狀態已經算好存好了，這裡只是播放
    const hand = f.hand; f.hand = []; drawFight(); f.hand = hand;
    for (const e of log) {
      const b = e.i >= 0 ? el.foes.children[e.i] : null;
      if (e.t === 'act') { const m = FOES[f.foes[e.i].id].seq[e.m]; if (m.d) { shake(b, 'go'); await wait(150); } }
      else if (e.t === 'soak') { shown.foes[e.i] = Math.max(0, shown.foes[e.i] - e.n); foeBar(e.i, shown.foes[e.i], f.foes[e.i]); pop(foeAt(e.i), '墨 −' + e.n, '#4b5590'); Snd.play('ink'); await wait(260); }
      else if (e.t === 'hurt') { shown.hp = Math.max(0, shown.hp - e.n); myBar(shown.hp, 0); $('hp').querySelector('.num').textContent = `${shown.hp}/${g.max}`; if (e.n) { pop(at(el.me, .15), '−' + e.n, 'var(--red)'); shake(el.me, 'hit'); Snd.play('foe'); } else { pop(at(el.me, .15), '擋住', 'var(--teal)'); Snd.play('guard'); } await wait(230); }
      else if (e.t === 'fblk') { pop(foeAt(e.i), '護紙 +' + e.n, 'var(--teal)', 26); await wait(140); } else if (e.t === 'fstr') { pop(foeAt(e.i), '鋒利 +' + e.n, 'var(--lamp)'); await wait(200); }
      else if (e.t === 'fheal') { shown.foes[e.i] = Math.min(f.foes[e.i].max, shown.foes[e.i] + e.n); foeBar(e.i, shown.foes[e.i], f.foes[e.i]); pop(foeAt(e.i), '+' + e.n, '#4b7c4d'); await wait(180); }
      else if (e.t === 'myweak') { pop(at(el.me, .4), '軟爛', '#6d4a6b', 26); await wait(160); } else if (e.t === 'myvuln') { pop(at(el.me, .4), '破口', '#a2352b', 26); await wait(160); } else if (e.t === 'junk') { pop(at(el.me, .4), `碎屑 +${e.n}`, 'var(--ink)', 26); Snd.play('junk'); await wait(200); }
      else if (e.t === 'die') { shown.foes[e.i] = 0; b.classList.add('dead'); Snd.play('die'); bits(foeAt(e.i), 'var(--paper)', 14); await wait(260); } else if (e.t === 'flip') { Snd.play('flip'); banner(FOES[f.foes[e.i].id].n + '翻頁了！'); await wait(700); }
      else if (e.t === 'ink') pop(foeAt(e.i), '墨 +' + e.n, '#4b5590', 32);
    }
    if (g.phase !== 'fight') { render(); await wait(700); }
    busy = false; shown = null; if (g.phase === 'fight') { Snd.play('draw'); render(); } else route();
  }

  // ---- 特效
  function at(node, fx = .5, fy = .35) { const a = el.app.getBoundingClientRect(), b = node.getBoundingClientRect(); return [b.left - a.left + b.width * fx, b.top - a.top + b.height * fy]; }
  const foeAt = i => at(el.foes.children[i].children[1], .5, .45);
  function pop([x, y], t, k, dy = 0) { const b = document.createElement('b'); b.textContent = t; b.style.cssText = `left:${Math.max(44, Math.min(el.app.clientWidth - 44, x))}px;top:${y + dy}px;--k:${k}`; el.fx.append(b); setTimeout(() => b.remove(), 1000); }
  function banner(t) { const b = document.createElement('b'); b.className = 'banner'; b.textContent = t; b.style.cssText = 'left:50%;top:34%'; el.fx.append(b); setTimeout(() => b.remove(), 1100); }
  function bits([x, y], k, n) { for (let i = 0; i < n; i++) { const b = document.createElement('i'), r = 40 + Math.random() * 70, q = Math.random() * 6.28; b.style.cssText = `left:${x}px;top:${y}px;--k:${i % 3 ? k : 'var(--yellow)'};--x:${Math.cos(q) * r}px;--y:${Math.sin(q) * r + 30}px`; el.fx.append(b); setTimeout(() => b.remove(), 650); } }
  function shake(node, c) { node.classList.remove(c); void node.offsetWidth; node.classList.add(c); setTimeout(() => node.classList.remove(c), 340); }

  // ---- 房間
  function route() {
    sel = null; undo = null; note = ''; dealt = new Set(); el.room.scrollTop = 0;
    if (g.phase === 'dead' || g.phase === 'win') return finish();
    if (g.phase === 'reward') Snd.play(g.rw.from === 'chest' ? 'gold' : 'win');
    save(); render();
  }
  const NODE = { fight: '戰鬥', elite: '精英', rest: '茶水間', shop: '紙舖', event: '奇遇', chest: '寶箱', boss: '頭目' };
  const room = { map: drawMap, reward: drawReward, rest: drawRest, shop: drawShop, event: drawEvent };
  function drawRoom() { el.room.className = g.phase; if (room[g.phase]) el.room.innerHTML = room[g.phase](); }
  function drawMap() {
    const can = R.choices(g), H = R.ROWS + 1.25, y = r => 100 - (r + .58) / H * 100, x = (r, c) => r === R.ROWS ? 50 : 14 + c * 24 + ((r * 7 + c * 5) % 5 - 2) * 1.7;
    let p = '', n = '';
    g.path = g.path && g.path.act === g.act ? g.path : { act: g.act, at: [] }; if (g.at && !g.path.at.some(a => a[0] === g.at[0])) g.path.at.push(g.at);
    const been = (r, c) => g.path.at.some(a => a[0] === r && a[1] === c), isCan = (r, c) => can.some(a => a[0] === r && a[1] === c);
    g.map.forEach((row, r) => row.forEach((o, c) => {
      if (!o) return;
      for (const t of r === R.ROWS - 1 ? [0] : o.to) p += `<path class="${been(r, c) && been(r + 1, t) ? 'done' : g.at && g.at[0] === r && g.at[1] === c ? 'can' : ''}" d="M${x(r, c)} ${y(r)}L${x(r + 1, t)} ${y(r + 1)}"/>`;
      n += `<button class="node ${been(r, c) ? 'done' : ''} ${isCan(r, c) ? 'can' : ''}" ${isCan(r, c) ? `data-a="go:${r}:${c}"` : 'disabled'} style="left:${x(r, c)}%;top:${y(r)}%" aria-label="${NODE[o.t]}">${icon(o.t)}</button>`;
    }));
    const B = ACTS[g.act].boss[0], bc = isCan(R.ROWS, 0);
    n += `<button class="node boss ${bc ? 'can' : ''}" ${bc ? `data-a="go:${R.ROWS}:0"` : 'disabled'} style="left:50%;top:${y(R.ROWS)}%" aria-label="頭目：${FOES[B].n}"><img src="art/foe-${B}.webp" alt=""></button>`;
    return `<h2>第 ${g.act + 1} 層　${ACTS[g.act].n}<small>選一個房間，往上走</small></h2><div id="map"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${p}</svg>${n}</div><div class="key">${['fight', 'elite', 'event', 'chest', 'shop', 'rest'].map(t => `<span>${icon(t)}${NODE[t]}</span>`).join('')}</div>`;
  }
  function drawReward() {
    const r = g.rw, o = [], full = g.pots.length >= g.slots;
    if (r.gold) o.push(`<button class="opt" data-a="take:gold">${icon('gold')}<div><b>${r.gold} 銅錢</b></div></button>`);
    if (r.relic) o.push(`<button class="opt" data-a="take:relic">${icon(r.relic)}<div><b>${RELICS[r.relic].n}</b><p>${RELICS[r.relic].d}</p></div></button>`);
    if (r.pot) o.push(`<button class="opt" data-a="take:pot" ${full ? 'disabled' : ''}>${icon(r.pot)}<div><b>${POTS[r.pot].n}</b><p>${full ? '錦囊滿了，先用掉一個（點上面的錦囊）' : POTS[r.pot].d}</p></div></button>`);
    if (r.boss) o.push('<h3>選一件頭目小物</h3>', ...r.boss.map((id, i) => `<button class="opt" data-a="take:boss:${i}">${icon(id)}<div><b>${RELICS[id].n}</b><p>${RELICS[id].d}</p></div></button>`));
    if (r.cards) o.push('<h3>選一張牌加入牌組</h3>', ...r.cards.map((c, i) => cardOpt(c, 'take:card:' + i)));
    const left = r.cards || r.boss || r.relic || r.gold || (r.pot && !full);
    return `<h2>${{ chest: '打開寶箱', elite: '打倒精英', boss: '打倒頭目' }[r.from] || '贏了'}</h2>${o.join('')}<button class="go push ${left ? 'alt' : ''}" data-a="leave">${r.from === 'boss' ? '走進下一層' : left ? r.cards ? '不拿牌，繼續走' : '繼續走' : '繼續走'}</button>`;
  }
  const scene = (inner) => `<div class="hero-pic" style="background-image:url(art/scene-${g.act + 1}.webp)">${inner}</div>`;
  function drawRest() {
    const n = Math.min(R.restHeal(g), g.max - g.hp), up = g.deck.some(R.canUp);
    return `${scene(icon('rest'))}<h2>茶水間</h2><p>熱水剛燒開。時間只夠做一件事。</p><button class="opt" data-a="rest:heal">${icon('heart')}<div><b>喝茶休息</b><p>回復 ${n} 體力（${g.hp} 變 ${g.hp + n}）</p></div></button><button class="opt" data-a="rest:up" ${up ? '' : 'disabled'}>${icon('whet')}<div><b>修整一張牌</b><p>${up ? '選一張牌升級' : '所有牌都升級過了'}</p></div></button>`;
  }
  const price = (p, sale) => `<span class="price ${sale ? 'sale' : ''} ${g.gold < p ? 'no' : ''}">${icon('gold')}${p}</span>`;
  function drawShop() {
    const s = g.shop, full = g.pots.length >= g.slots, row = (x, i, k, d) => x.sold ? '' : `<button class="opt" data-a="buy:${k}:${i}" ${g.gold < x.p || (k === 'pots' && full) ? 'disabled' : ''}>${icon(x.id)}<div><b>${d.n}</b><p>${k === 'pots' && full ? '錦囊滿了' : d.d}</p></div>${price(x.p)}</button>`;
    return `<h2>紙舖</h2><p>老闆戴著老花眼鏡，慢慢折著紙袋。</p><div class="shelf">${s.cards.map((x, i) => `<button class="${x.sold ? 'sold' : ''}" data-a="look:${i}" aria-label="${R.nameOf(x.c)}，${x.p} 銅錢">${cardHTML(x.c)}${price(x.p, x.sale)}</button>`).join('')}</div>${s.relics.map((x, i) => row(x, i, 'relics', RELICS[x.id])).join('')}${s.pots.map((x, i) => row(x, i, 'pots', POTS[x.id])).join('')}<button class="opt" data-a="buy:cut" ${!s.cut || g.gold < s.cut ? 'disabled' : ''}>${icon('burn')}<div><b>移除一張牌</b><p>${s.cut ? '牌組越精簡，越常抽到好牌' : '今天已經用過了'}</p></div>${s.cut ? price(s.cut) : ''}</button><button class="go push" data-a="leave">離開紙舖</button>`;
  }
  function drawEvent() {
    const E = EVENTS[g.ev.id];
    if (g.ev.end !== null) return `${scene(icon(E.pic))}<h2>${E.n}</h2><p>${g.ev.end}</p>${g.ev.got.length ? `<div class="opt"><span></span><p>${g.ev.got.join('<br>')}</p></div>` : ''}<button class="go push" data-a="leave">繼續走</button>`;
    return `${scene(icon(E.pic))}<h2>${E.n}</h2><p>${E.d}</p>${E.o.map((o, i) => `<button class="opt" data-a="opt:${i}" ${o.need && g.gold < o.need ? 'disabled' : ''}><span></span><div><b>${o.t}</b><p>${o.s}${o.need && g.gold < o.need ? '（銅錢不夠）' : ''}</p></div></button>`).join('')}`;
  }

  // ---- 視窗
  function sheet(html, lock) { back = back || document.activeElement; el.panel.innerHTML = html; el.sheet.hidden = false; el.sheet.dataset.lock = lock ? 1 : ''; el.panel.scrollTop = 0; el.panel.focus(); }
  function close() { el.sheet.hidden = true; mark = null; if (back && back.isConnected) back.focus(); back = null; }
  const sorted = l => l.slice().sort((a, b) => ['cut', 'fold', 'ink', 'lamp', 'junk'].indexOf(CARDS[a.id].k) - ['cut', 'fold', 'ink', 'lamp', 'junk'].indexOf(CARDS[b.id].k) || a.id.localeCompare(b.id));
  const grid = (l, a) => `<div class="grid">${sorted(l).map(c => `<button data-a="${a}:${c.u}" aria-label="${R.nameOf(c)}">${cardHTML(c, mark === c.u ? 'pick' : '')}</button>`).join('') || '<p>沒有牌</p>'}</div>`;
  function sheetList(title, list, sub = '') {
    const c = list.find(x => x.u === mark), top = el.panel.scrollTop;
    sheet(`<h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}${grid(list, 'mark')}<div class="stick">${c ? `<p><b>${R.nameOf(c)}</b>　${textOf(c)}</p>${R.canUp(c) ? `<p>升級後：${textOf({ ...c, up: 1 })}</p>` : ''}` : list.length ? '<p>點一張牌看說明</p>' : ''}<button class="go" data-a="close">關閉</button></div>`);
    listing = () => sheetList(title, list, sub); el.panel.scrollTop = top;
  }
  let listing = null;
  function sheetPick() {
    const p = g.pick, top = el.panel.scrollTop;
    if (p.op === 'card') { sheet(`<h2>選一張牌加入牌組</h2>${p.cards.map(c => cardOpt(c, 'choose:' + c.u)).join('')}<button class="go alt" data-a="nopick">都不要</button>`, 1); return; }
    const l = g.deck.filter(c => R.pickable(g, c)), c = l.find(x => x.u === mark), T = { up: ['升級哪一張？', '升級這張'], remove: ['移除哪一張？', '移除這張'], dup: ['複製哪一張？', '複製這張'] }[p.op];
    sheet(`<h2>${T[0]}</h2>${grid(l, 'mark')}<div class="stick">${c ? `<p><b>${R.nameOf(c)}</b>　${textOf(c)}</p>${p.op === 'up' ? `<p>升級後：${R.spec({ ...c, up: 1 }).c !== R.spec(c).c ? `只要 ${R.spec({ ...c, up: 1 }).c} 點。` : ''}${textOf({ ...c, up: 1 })}</p>` : ''}` : '<p>點一張牌看說明</p>'}<button class="go" data-a="choose:${c ? c.u : 0}" ${c ? '' : 'disabled'}>${T[1]}</button><button class="go alt" data-a="nopick">算了</button></div>`, 1);
    el.panel.scrollTop = top;
  }
  const row = (i, t) => `${icon(i)}<p>${t}</p>`, krow = (k, t) => `<i style="--k:${KC[k]}">${KINDS[k]}</i><p>${t}</p>`;
  function help() {
    sheet(`<h2>怎麼玩</h2><p>用牌打倒敵人，邊走邊把牌組變強，走完三層地城。體力歸零這一局就結束。</p>
      <div class="lines">${row('en', '每回合 3 點，牌左上角是要花的點數。回合結束，沒出的牌會棄掉，再抽 5 張新的。')}${krow('cut', '剪：造成傷害')}${krow('fold', '摺：獲得護紙，擋住傷害')}${krow('ink', '墨：讓敵人慢慢扣血，或變弱')}${krow('lamp', '燈：抽牌、多拿點數、整場有效的能力')}</div>
      <h3>接續</h3><p>牌下面寫「接摺」，表示這回合前一張如果是摺，就多觸發一個效果。排好出牌順序是贏的關鍵。</p>
      <h3>狀態</h3><div class="lines">${row('blk', '護紙：抵擋傷害，下回合開始時消失')}${row('tink', '暈墨：敵人行動前扣這麼多體力，然後少 1。血條上的藍色就是下次會扣的')}${row('vuln', '破口：受到的攻擊多一半')}${row('weak', '軟爛：打出的攻擊少四分之一')}${row('str', '鋒利：每下攻擊多這麼多傷害')}${row('dex', '厚實：每次獲得護紙多這麼多')}</div>
      <h3>敵人頭上的預告</h3><div class="lines">${row('atk', '要攻擊，數字已經算好所有加減')}${row('up', '要變強')}${row('down', '要讓你軟爛或破口')}${row('scrap', '要塞碎屑到你的牌組')}${row('wait', '蓄力或自爆，要小心')}</div>
      <button class="go" data-a="close">知道了</button>`);
  }
  function menu() { sheet(`<h2>選單</h2><button class="go alt" data-a="help">怎麼玩</button><button class="go alt" data-a="sound">音效：${opts.sound ? '開' : '關'}</button><button class="go alt" data-a="home">回封面（會記住進度）</button><button class="go alt" data-a="quit">放棄這一局</button><button class="go" data-a="close">繼續玩</button>`); }
  function setup() {
    sheet(`<h2>選一位紙匠</h2><div class="seg">${Object.entries(HEROES).map(([k, h]) => `<button data-a="hero:${k}" aria-pressed="${opts.hero === k}"><img src="art/hero-${k}.webp" alt="">${h.n}<small>體力 ${h.hp}</small></button>`).join('')}</div>
      <p><b>${HEROES[opts.hero].n}</b>　${HEROES[opts.hero].d}。帶著${RELICS[HEROES[opts.hero].relic].n}：${RELICS[HEROES[opts.hero].relic].d}。</p>
      <h3>難度</h3><div class="seg">${Object.entries(LEVELS).map(([k, l]) => `<button data-a="level:${k}" aria-pressed="${opts.level === k}">${l.n}<small>${l.d}</small></button>`).join('')}</div>
      <button class="go" data-a="begin">走進地城</button><button class="go alt" data-a="close">返回</button>`);
  }
  function finish() {
    const win = g.phase === 'win', f = g.f; store.set('run', null); rec.runs++; if (win) rec.wins[g.level] = (rec.wins[g.level] || 0) + 1; rec.best = Math.max(rec.best, g.st.best); store.set('rec', rec); Snd.play(win ? 'win' : 'over');
    render();
    sheet(`${win ? `<img src="art/hero-${g.hero}.webp" alt="" style="height:150px;margin:0 auto">` : `<img src="art/foe-${(R.alive(g)[0] || f.foes[0]).id}.webp" alt="" style="height:150px;margin:0 auto">`}<h2>${win ? '你走出了紙地城！' : `倒在第 ${g.act + 1} 層　${ACTS[g.act].n}`}</h2><p>${win ? '無字天書終於寫上了第一行字：你的名字。' : '紙屑會重新變成紙。下一局的路線和牌都不一樣。'}</p>
      <dl><dt>走過的房間</dt><dd>${g.st.rooms}</dd><dt>打倒的敵人</dt><dd>${g.st.kills}</dd><dt>接續次數</dt><dd>${g.st.links}</dd><dt>最重的一擊</dt><dd>${g.st.best}</dd></dl>
      <button class="go" data-a="again">再來一局</button><button class="go alt" data-a="last">看最後的牌組</button><button class="go alt" data-a="bye">回封面</button>`, 1);
  }
  function drawTitle() {
    const run = store.get('run'), w = Object.keys(LEVELS).filter(k => rec.wins[k]).map(k => `${LEVELS[k].n} ${rec.wins[k]} 次`).join('、');
    el.start.innerHTML = (run ? `<button class="go" data-a="resume">繼續　第 ${run.act + 1} 層，體力 ${run.hp}</button>` : '') + `<button class="go ${run ? 'alt' : ''}" data-a="new">${run ? '重新開始' : '開始闖關'}</button><button class="go alt" data-a="help">怎麼玩</button><p>${w ? `通關紀錄：${w}` : '每一局的路線和牌都不同'}</p>`;
  }

  // ---- 所有按鈕
  const act = {
    new: () => { if (store.get('run')) sheet('<h2>重新開始？</h2><p>目前這一局的進度會消失。</p><button class="go" data-a="setup">重新開始</button><button class="go alt" data-a="close">先不要</button>'); else setup(); },
    setup, hero: k => { opts.hero = k; saveOpts(); setup(); }, level: k => { opts.level = k; saveOpts(); setup(); },
    begin: () => { close(); g = R.newRun(opts.hero, opts.level, (Date.now() ^ Math.random() * 2 ** 31) | 0); seenRelics = 1; Snd.play('step'); route(); },
    resume: () => { g = store.get('run'); if (!g) return render(); seenRelics = g.relics.length; route(); },
    close, help, menu, sound: () => { opts.sound = Snd.on = !opts.sound; saveOpts(); menu(); }, home: () => { close(); save(); g = null; render(); },
    quit: () => sheet('<h2>放棄這一局？</h2><p>進度會消失，不能復原。</p><button class="go" data-a="bye">放棄</button><button class="go alt" data-a="close">繼續玩</button>'),
    bye: () => { close(); store.set('run', null); g = null; render(); }, again: () => { g = null; render(); setup(); }, last: () => { sheetList('最後的牌組', g.deck); el.sheet.dataset.end = 1; },
    deck: () => sheetList(`牌組　${g.deck.length} 張`, g.deck), pile: k => { if (!busy) sheetList(k === 'draw' ? '牌庫' : '棄牌堆', g.f[k], k === 'draw' ? '順序是打亂的，這裡依種類排列' : g.f.exh.length ? `這場已經移除 ${g.f.exh.length} 張` : ''); },
    mark: u => { mark = +u; Snd.play('pick'); g.pick ? sheetPick() : listing && listing(); },
    relic: id => sheet(`<div class="opt">${icon(id)}<div><b>${RELICS[id].n}</b><p>${RELICS[id].d}</p></div></div><button class="go" data-a="close">關閉</button>`),
    pot: i => { if (busy) return; const P = POTS[g.pots[i]], ok = g.phase === 'fight' && !g.f.pick || g.pots[i] === 'tea'; sheet(`<div class="opt">${icon(g.pots[i])}<div><b>${P.n}</b><p>${P.d}</p></div></div><button class="go" data-a="drink:${i}" ${ok ? '' : 'disabled'}>${ok ? '使用' : '戰鬥中才能用'}</button><button class="go alt" data-a="toss:${i}">丟掉</button><button class="go alt" data-a="close">先留著</button>`); },
    toss: i => { g.pots.splice(+i, 1); close(); save(); render(); },
    drink: async i => { close(); g.log = []; if (!R.usePot(g, +i)) return; const log = g.log; g.log = []; undo = null; save(); Snd.play('lamp'); if (g.f && g.phase !== 'fight' && log.some(e => e.t === 'win')) { busy = true; shown = { hp: g.hp, foes: g.f.foes.map(e => e.hp) }; } render(); if (!el.fight.hidden) quick(log); if (busy) { await wait(800); busy = false; shown = null; route(); } },
    status: () => { if (busy) return; const f = g.f, l = Object.keys(PW).filter(k => f.pw[k]).map(k => row(PW[k], k === 'hold' ? '屏風：護紙留到下回合' : `${CARDS[k].n}：${R.fxText([[k, f.pw[k]]])}${k === 'echo' && f.pw[k] > 1 ? `（還有 ${f.pw[k]} 次）` : ''}`)); for (const [k, t] of [['blk', '護紙：再擋'], ['str', '鋒利：每下攻擊多'], ['dex', '厚實：每次護紙多'], ['weak', '軟爛：攻擊少四分之一，回合數'], ['vuln', '破口：受到的攻擊多一半，回合數']]) if (f[k]) l.push(row(k, `${t} ${f[k]}`)); sheet(`<h2>我的狀態</h2>${l.length ? `<div class="lines">${l.join('')}</div>` : '<p>目前沒有特別的狀態。</p>'}<button class="go" data-a="close">關閉</button>`); },
    use: () => sel && playCard(sel, -1), end: endTurn, undo: () => { if (busy || !undo) return; g = JSON.parse(undo); undo = null; sel = null; Snd.play('pick'); save(); render(); },
    go: (r, c) => { if (R.enter(g, +r, +c)) { Snd.play('step'); g.log = []; route(); if (g.phase === 'fight' && g.f.type !== 'fight') banner(FOES[g.f.foes[0].id].n); } },
    take: (k, v) => { if (R.take(g, k, +v)) { Snd.play(k === 'gold' ? 'gold' : k === 'card' ? 'draw' : 'link'); save(); if (!g.rw.cards && !g.rw.gold && !g.rw.relic && !g.rw.pot && !g.rw.boss) R.leave(g) && route(); else render(); } },
    leave: () => { if (R.leave(g)) { Snd.play('step'); route(); } },
    rest: k => { if (R.rest(g, k)) { if (k === 'heal') { Snd.play('heal'); route(); } else render(); } },
    look: i => { const x = g.shop.cards[i]; if (x.sold) return; const no = g.gold < x.p; sheet(`<div class="opt card-opt">${cardHTML(x.c)}<div><b>${R.nameOf(x.c)}</b><p>${textOf(x.c)}</p></div></div>${x.sale ? '<p>今天半價</p>' : ''}<button class="go" data-a="buy:cards:${i}" ${no ? 'disabled' : ''}>${no ? '銅錢不夠' : '買下'}　${x.p} 銅錢</button><button class="go alt" data-a="close">再看看</button>`); },
    buy: (k, i) => { if (!el.sheet.hidden) close(); if (R.buy(g, k, +i)) { Snd.play('gold'); save(); render(); } },
    opt: i => { if (R.option(g, +i)) { Snd.play('step'); save(); render(); } },
    choose: u => { if (R.choose(g, +u)) { close(); Snd.play('link'); if (g.phase === 'map') route(); else { save(); render(); } } },
    nopick: () => { R.cancel(g); close(); save(); render(); },
  };
  el.app.addEventListener('click', e => {
    const f = e.target.closest('.foe'); if (f) return tapFoe(+f.dataset.foe);
    const b = e.target.closest('[data-a]');
    if (b && !b.disabled) { const [k, ...a] = b.dataset.a.split(':'); if (k === 'close' && el.sheet.dataset.end) { el.sheet.dataset.end = ''; mark = null; return replay(); } return act[k](...a); }
    if (e.target === el.sheet && !el.sheet.dataset.lock && !el.sheet.dataset.end) close();
    else if (e.target.closest('#arena') && (sel || note)) { sel = null; note = ''; render(); }
  });
  // 從「最後的牌組」回到結算畫面，不重複計入紀錄
  function replay() { sheet(`<h2>${g.phase === 'win' ? '通關了' : '這一局結束了'}</h2><button class="go" data-a="again">再來一局</button><button class="go alt" data-a="last">看最後的牌組</button><button class="go alt" data-a="bye">回封面</button>`, 1); }

  // ---- 手牌：點選，或直接拖到敵人身上
  let drag = null;
  el.hand.addEventListener('pointerdown', e => { const s = e.target.closest('.slot'); if (s && !busy) drag = { id: e.pointerId, u: +s.dataset.u, x: e.clientX, y: e.clientY, s, ghost: null }; });
  const under = e => { const t = document.elementFromPoint(e.clientX, e.clientY - 20), s = t && t.closest('.foe'); return s && !s.disabled ? +s.dataset.foe : -1; };
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 14 || busy || g.f.pick) return;
      sel = drag.u; note = ''; render(); const c = selected(); if (!c) { drag = null; return; }
      drag.ghost = document.createElement('div'); drag.ghost.id = 'drag'; drag.ghost.innerHTML = cardHTML(c, '', 1); el.app.append(drag.ghost); el.hand.querySelector('.sel').style.opacity = .25;
    }
    const a = el.app.getBoundingClientRect(); drag.ghost.style.left = e.clientX - a.left + 'px'; drag.ghost.style.top = e.clientY - a.top + 'px';
    const i = under(e); [...el.foes.children].forEach((x, k) => x.classList.toggle('over', k === i));
  });
  function drop(e, ok) {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
    if (!d.ghost) { if (ok) tapCard(d.u); return; }
    d.ghost.remove(); [...el.foes.children].forEach(x => x.classList.remove('over'));
    const c = selected(), i = under(e), up = e.clientY < el.info.getBoundingClientRect().top;
    if (ok && c && up && R.canPlay(g, c)) { const t = R.spec(c).t; if (!t || i >= 0 || R.alive(g).length === 1) return playCard(c.u, i); }
    if (ok && !up) sel = null;
    render();
  }
  addEventListener('pointerup', e => drop(e, true)); addEventListener('pointercancel', e => drop(e, false));
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!el.sheet.hidden && !el.sheet.dataset.lock && !el.sheet.dataset.end) close(); else if (sel) { sel = null; render(); } return; }
    if (!g || g.phase !== 'fight' || busy || !el.sheet.hidden) return;
    const s = document.activeElement.closest && document.activeElement.closest('.slot');
    if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tapCard(+s.dataset.u); } else if (e.key >= '1' && e.key <= '9' && g.f.hand[e.key - 1]) tapCard(g.f.hand[e.key - 1].u); else if (e.key === 'e' || e.key === 'E') endTurn();
  });
  let rs = 0; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { if (g && !busy && !drag) { drawTop(); if (g.phase === 'fight') drawFight(); } }, 120); });

  $('allGames').hidden = !/\/deck(\/|$)/.test(location.pathname); // 單獨發布時沒有選單
  render();
}
