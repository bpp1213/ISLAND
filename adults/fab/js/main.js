// 良率保衛戰：畫面與操作。規則都在 rules.js。
{
  'use strict';
  const D = FabData, F = FabRules, Snd = FabSound;
  const { CARDS, GEAR, MODS, EVENTS, LEVELS, STATIONS, THREATS, RULES: R } = D;
  const $ = id => document.getElementById(id);
  const el = { app: $('app'), game: $('game'), title: $('title'), board: $('board'), info: $('info'), hand: $('hand'), sheet: $('sheet'), panel: $('panel'), fx: $('fx') };
  const COLOR = { clean: '#2f8f95', align: '#c96a2b', fix: '#ae3a38', guard: '#345f86', heal: '#4b7c4d', bad: '#33304a' };

  // ---- 存檔。瀏覽器不給存也能玩
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('adults.' + 'fab-' + k)); } catch (e) { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem('adults.' + 'fab-' + k) : localStorage.setItem('adults.' + 'fab-' + k, JSON.stringify(v)); } catch (e) { /* 略過 */ } },
  };
  const opts = Object.assign({ sound: true, level: 'normal', taught: false }, store.get('opts'));
  Snd.on = opts.sound;
  const saveOpts = () => store.set('opts', opts);

  let g = null, sel = null, note = null, busy = false, undo = null, lesson = 0, dealt = new Set(), back = null;

  const icon = id => {
    const { cols, rows, names } = FabIcons, n = names.indexOf(id);
    return `<span class="ic" style="background-size:${cols * 100}% ${rows * 100}%;background-position:${n % cols / (cols - 1) * 100}% ${Math.floor(n / cols) / (rows - 1) * 100}%"></span>`;
  };
  const num = n => n.toLocaleString('zh-TW');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const nameOf = c => CARDS[c.id].name + (c.up ? '＋' : '');
  const cardHTML = (c, cls = '', attr = '') => `<button class="card ${CARDS[c.id].kind} ${c.up ? 'up' : ''} ${cls}" ${attr} aria-label="${nameOf(c)}，${CARDS[c.id].cost} 點，${F.cardText(c)}">${icon(c.id)}<b>${nameOf(c)}</b><span>${F.cardTag(c)}</span><em>${CARDS[c.id].cost}</em></button>`;

  // ---- 機台
  const stEl = STATIONS.map((s, i) => {
    const b = document.createElement('button');
    b.className = 'st'; b.dataset.i = i;
    b.innerHTML = `<div class="m"></div><h2>${s.name}</h2><div class="snack"></div><div class="next"></div><div class="now"></div>`;
    b.onclick = () => tapStation(i);
    return b;
  });
  // 產線是一圈：薄膜 → 光照 → 蝕刻 → 清洗，所以下排左邊是清洗
  [0, 1, 3, 2].forEach(i => el.board.append(stEl[i]));

  function drawStation(i) {
    const s = g.st[i], b = stEl[i], lim = F.limit(g);
    b.classList.toggle('stop', s.k > 0);
    const m = b.querySelector('.m');
    m.style.backgroundImage = `url(art/${STATIONS[i].id}${s.k ? '-down' : ''}.webp)`;
    m.style.transform = s.d ? `rotate(${s.d * 2}deg)` : '';
    b.querySelector('.snack').innerHTML = s.snack ? icon('snack') : '';
    b.querySelector('.now').innerHTML =
      (s.p ? `<span class="chip ${s.p >= R.spill && !F.has(g, 'ion') ? 'bad' : ''}">${icon('p')}${s.p}</span>` : '') +
      (s.d ? `<span class="chip ${s.d + 1 >= lim ? 'bad' : ''}">${icon('d')}${s.d}<small>/${lim}</small></span>` : '') +
      (s.k ? `<span class="chip">${icon('k')}${s.k}</span>` : '') +
      (s.s ? `<span class="chip safe">${icon('shield')}${s.s}</span>` : '');
    b.querySelector('.now').classList.toggle('many', [s.p, s.d, s.k, s.s].filter(Boolean).length > 2);
    let next = '';
    if (g.next) {
      const f = F.landing(g, i).f;
      for (const k of ['p', 'd', 'k']) if (g.next[i][k]) next += `<span class="${f[k] ? '' : 'off'}">${icon(k)}+${f[k] || g.next[i][k]}</span>`;
    }
    b.querySelector('.next').innerHTML = next;
    b.setAttribute('aria-label', `${STATIONS[i].name}：微粒 ${s.p}，偏移 ${s.d}，當機 ${s.k}，防護 ${s.s}`);
  }

  function render() {
    if (!g || g.phase === 'start') return;
    const o = F.outlook(g), c = selected();
    $('when').innerHTML = `第 ${g.week} 週<small>${g.turn} / ${g.turns} 班</small>`;
    $('ship').innerHTML = `出貨 <b>${num(g.shipped)}</b> 片`;
    // 量表只畫 50% 到 100%，紅色是這一班會扣掉的部分
    const w = y => Math.max(0, Math.min(100, (y - R.floor) * 2)) + '%', after = g.phase === 'play' ? g.yield - o.loss : g.yield;
    $('fill').style.width = w(after); $('ghost').style.width = w(g.yield);
    $('pct').textContent = `良率 ${g.yield}%`;
    $('meter').className = after < 65 ? 'low' : '';
    $('meter').setAttribute('aria-label', `良率 ${g.yield}%，低於 50% 停線`);
    $('week').className = g.event ? 'event' : '';
    $('week').innerHTML = g.event ? icon(g.event) + `<span><b>${EVENTS[g.event].name}</b> 最後一班來襲</span>` : icon(g.mod) + `<span><b>${MODS[g.mod].name}</b><br>${LEVELS[g.level].name}難度</span>`;
    $('gear').innerHTML = g.gear.map(id => `<button data-g="${id}" aria-label="${GEAR[id].name}">${icon(id)}</button>`).join('');
    $('gear').className = g.gear.length > 5 ? 'many' : '';
    STATIONS.forEach((_, i) => {
      drawStation(i);
      stEl[i].classList.toggle('ok', !!c && !!CARDS[c.id].target && F.useful(g, c, i));
    });
    el.board.className = c ? CARDS[c.id].target ? 'pick' : 'all' : '';
    drawHand(); drawInfo(o, c);
    $('energy').innerHTML = `<b>${g.energy}</b><span>行動<br>點數</span>`;
    $('energy').className = g.energy ? '' : 'zero';
    $('deck').textContent = `牌庫 ${g.draw.length}`;
    $('undo').disabled = busy || !undo;
    $('end').disabled = busy || g.phase !== 'play';
    $('end').textContent = F.last(g) ? '週末下班' : '下一班';
    $('end').className = !busy && g.phase === 'play' && !g.hand.some(h => F.canPlay(g, h)) ? 'ready' : '';
  }

  function drawHand() {
    const W = el.hand.clientWidth, w = Math.min(92, W / 5) - 6;
    el.hand.style.setProperty('--w', w + 'px');
    let k = 0;
    el.hand.innerHTML = g.hand.map(c => {
      const fresh = !dealt.has(c.uid);
      return `<div class="slot">${cardHTML(c, `${sel === c.uid ? 'sel' : ''} ${F.canPlay(g, c) ? '' : 'no'} ${fresh ? 'in' : ''}`, `data-u="${c.uid}" ${fresh ? `style="animation-delay:${k++ * 50}ms"` : ''}`)}</div>`;
    }).join('');
    const lastSlot = el.hand.lastElementChild; if (lastSlot) lastSlot.style.width = w + 6 + 'px';
    dealt = new Set(g.hand.map(c => c.uid));
  }

  const LESSONS = [
    '先點一張牌，再點要處理的機台。也可以直接把牌拖過去。',
    '虛線框是下一班會來的狀況。先放防護罩，就能擋掉。',
    '行動點用完，或沒有想出的牌，就按「下一班」。',
  ];
  function drawInfo(o, c) {
    if (c) {
      const t = CARDS[c.id].target, can = F.canPlay(g, c);
      el.info.innerHTML = `<p><b>${nameOf(c)}</b><br>${F.cardText(c)}。${can ? t ? stEl.some((_, i) => F.useful(g, c, i)) ? '點一站使用。' : '<span class="loss">現在沒有需要的機台。</span>' : '' : '<span class="loss">行動點不夠。</span>'}</p>` + (!t && can ? '<button id="use">使用</button>' : '');
      if ($('use')) $('use').onclick = () => playCard(c.uid, -1);
    } else if (note) el.info.innerHTML = `<p>${note}</p>`;
    else if (!opts.taught && lesson < LESSONS.length) el.info.innerHTML = `<p>${LESSONS[lesson]}</p>`;
    else {
      const why = [['p', '微粒'], ['d', '報廢'], ['k', '當機']].filter(x => o[x[0]]).map(x => `${x[1]} ${o[x[0]]}%`).join('、');
      el.info.innerHTML = `<p>現在結束這一班，${o.loss ? `<b class="loss">良率扣 ${o.loss}%</b>` : '<b class="good">良率不會扣</b>'}，出貨 <b>${o.ship}</b> 片${why ? `<br>${why}${o.audit ? '，稽核加倍' : ''}` : ''}</p>`;
    }
  }

  // ---- 操作
  const selected = () => g && g.phase === 'play' && g.hand.find(c => c.uid === sel) || null;
  function select(uid) { sel = sel === uid ? null : uid; note = null; Snd.play('pick'); render(); }
  function tapStation(i) {
    if (busy) return;
    const c = selected();
    if (c) {
      if (!F.canPlay(g, c)) { sel = null; render(); return; }
      if (CARDS[c.id].target && !F.useful(g, c, i)) {
        note = `${nameOf(c)}用在${STATIONS[i].name}現在沒有效果，換一站試試。`; sel = null; render(); return;
      }
      playCard(c.uid, CARDS[c.id].target ? i : -1); return;
    }
    const s = g.st[i], has = ['p', 'd', 'k'].filter(k => s[k]);
    note = `<b>${STATIONS[i].name}</b> ` + (has.length ? has.map(k => `${THREATS[k].name} ${s[k]} ${THREATS[k].unit}：${THREATS[k].tip.replace('滿 5 格', `滿 ${F.limit(g)} 格`)}`).slice(0, 2).join('<br>') : '一切正常，正在出貨。');
    render();
  }
  function playCard(uid, i) {
    if (busy) return;
    const before = JSON.stringify(g);
    g.log = [];
    if (!F.play(g, uid, i)) return;
    const log = g.log; g.log = [];
    // 抽過牌就不能復原，不然等於偷看牌庫
    undo = log.some(e => e.t === 'draw') || g.phase !== 'play' ? null : before;
    sel = null; note = null;
    if (!opts.taught && lesson < 2) lesson++;
    render(); effects(log); save(); route();
  }
  $('undo').onclick = () => { if (busy || !undo) return; g = JSON.parse(undo); undo = null; sel = null; note = null; Snd.play('pick'); render(); save(); };

  $('end').onclick = async () => {
    if (busy || g.phase !== 'play') return;
    busy = true; sel = null; note = null; undo = null; render();
    g.log = [];
    const o = F.endTurn(g), log = g.log; g.log = [];
    save();
    // 先演結算，再演下一班的新狀況
    const cut = log.findIndex(e => ['hit', 'block', 'snack', 'draw'].includes(e.t)), first = cut < 0 ? log : log.slice(0, cut);
    const m = $('meter').getBoundingClientRect();
    if (o.loss) { float(`良率 −${o.loss}%`, m, COLOR.fix, 0); Snd.play('loss'); $('fill').style.width = $('ghost').style.width = Math.max(0, (g.yield - R.floor) * 2) + '%'; shake(el.board); }
    else { float('零損失', m, COLOR.heal, 0); Snd.play('heal'); }
    float(`+${o.ship} 片`, $('ship').getBoundingClientRect(), COLOR.guard, 150);
    effects(first.filter(e => e.t !== 'settle'));
    await wait(o.scrap.length ? 1000 : 750);
    busy = false;
    if (g.phase !== 'play') { render(); route(); return; }
    if (!opts.taught && g.turn > 2) { opts.taught = true; saveOpts(); }
    // 新的一班馬上可以操作，動畫在旁邊播，不讓人等
    render(); float(F.last(g) ? '最後一班' : `第 ${g.turn} 班`, el.board.getBoundingClientRect(), null, 0, 'banner');
    effects(log.slice(cut < 0 ? log.length : cut), 350);
  };

  // 點選與拖曳
  let drag = null;
  el.hand.addEventListener('pointerdown', e => {
    const b = e.target.closest('.card'); if (!b || busy || drag) return;
    drag = { id: e.pointerId, uid: +b.dataset.u, x: e.clientX, y: e.clientY, b, ghost: null };
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const c = g.hand.find(h => h.uid === drag.uid); if (!c) { drag = null; return; }
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10 || !F.canPlay(g, c)) return;
      sel = c.uid; note = null; render();
      drag.b = el.hand.querySelector(`[data-u="${c.uid}"]`);
      drag.ghost = drag.b.cloneNode(true); drag.ghost.id = 'drag'; drag.ghost.style.width = drag.b.offsetWidth + 'px';
      drag.b.style.opacity = 0; el.app.append(drag.ghost);
    }
    const a = el.app.getBoundingClientRect();
    drag.ghost.style.left = e.clientX - a.left - drag.ghost.offsetWidth / 2 + 'px';
    drag.ghost.style.top = e.clientY - a.top - 90 + 'px';
    const t = under(e); stEl.forEach((s, i) => s.classList.toggle('over', i === t && !!CARDS[c.id].target));
  });
  function under(e) { const t = document.elementFromPoint(e.clientX, e.clientY - 30), s = t && t.closest('.st'); return s ? +s.dataset.i : -1; }
  function drop(e, ok) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.ghost) return; // 沒有拖動，交給 click
    d.ghost.remove(); stEl.forEach(s => s.classList.remove('over'));
    swallow = true; setTimeout(() => { swallow = false; }, 0);
    const c = g.hand.find(h => h.uid === d.uid), i = under(e);
    if (ok && c) {
      const t = CARDS[c.id].target;
      if (t && i >= 0) return tapStation(i);
      if (!t && e.clientY < el.info.getBoundingClientRect().top) return playCard(c.uid, -1);
    }
    sel = null; render();
  }
  let swallow = false;
  addEventListener('pointerup', e => drop(e, true));
  addEventListener('pointercancel', e => { drop(e, false); drag = null; });
  el.hand.addEventListener('click', e => { const b = e.target.closest('.card'); if (b && !busy && !swallow) select(+b.dataset.u); });
  $('gear').onclick = e => { const b = e.target.closest('button'); if (b) { sel = null; note = `<b>${GEAR[b.dataset.g].name}</b><br>${GEAR[b.dataset.g].text}`; render(); } };
  $('week').onclick = () => { sel = null; note = g.event ? `<b>${EVENTS[g.event].name}</b><br>${F.eventText(g.event, g.week)}` : `<b>${MODS[g.mod].name}</b><br>${MODS[g.mod].text}`; render(); };
  $('deck').onclick = () => { if (!busy) deckSheet(); };
  $('menu').onclick = () => { if (!busy) menuSheet(); };

  // ---- 動態效果
  function float(text, rect, color, delay, cls = '') {
    const a = el.app.getBoundingClientRect(), b = document.createElement('b');
    b.textContent = text; b.className = cls;
    if (color) b.style.setProperty('--k', color);
    b.style.left = Math.max(60, Math.min(a.width - 60, rect.left - a.left + rect.width / 2)) + 'px';
    b.style.top = rect.top - a.top + rect.height / 2 + 'px';
    b.style.animationDelay = delay + 'ms';
    el.fx.append(b); setTimeout(() => b.remove(), delay + 1250);
  }
  function confetti(rect, color, delay) {
    const a = el.app.getBoundingClientRect();
    for (let n = 0; n < 9; n++) {
      const i = document.createElement('i'), t = Math.random() * 6.28, r = 40 + Math.random() * 45;
      i.style.cssText = `left:${rect.left - a.left + rect.width / 2}px;top:${rect.top - a.top + rect.height * .6}px;--k:${color};--x:${Math.cos(t) * r}px;--y:${Math.sin(t) * r}px;animation-delay:${delay}ms`;
      el.fx.append(i); setTimeout(() => i.remove(), delay + 650);
    }
  }
  function shake(n) { n.classList.remove('hit'); void n.offsetWidth; n.classList.add('hit'); setTimeout(() => n.classList.remove('hit'), 320); }
  function effects(log, start = 0) {
    const at = [0, 0, 0, 0], played = new Set();
    const put = (e, text, color, snd, bits) => {
      const r = stEl[e.i].getBoundingClientRect(), d = start + at[e.i]++ * 170;
      float(text, { left: r.left, width: r.width, top: r.top + (at[e.i] - 1) * 14, height: r.height * .8 }, color, d);
      if (bits) confetti(r, color, d);
      if (snd && !played.has(snd)) { played.add(snd); setTimeout(() => Snd.play(snd), d); }
      return r;
    };
    for (const e of log) switch (e.t) {
      case 'clean': put(e, `清掉 ${e.n} 顆`, COLOR.clean, 'clean', 1); break;
      case 'align': put(e, `校正 ${e.n} 格`, COLOR.align, 'align', 1); break;
      case 'fix': put(e, `修復 ${e.n} 格`, COLOR.fix, 'fix', 1); break;
      case 'guard': put(e, `防護 +${e.n}`, COLOR.guard, 'guard'); break;
      case 'block': put(e, `擋下 ${e.n}`, COLOR.guard, 'guard'); break;
      case 'snack': put(e, '點心保佑，沒當機', COLOR.heal, 'heal'); break;
      case 'treat': put(e, '放上小點心', COLOR.heal, 'guard'); break;
      case 'spill': put(e, `飄來 ${e.n} 顆`, COLOR.bad, 'hit'); break;
      case 'scrap': put(e, '整批報廢', COLOR.fix, 'scrap', 1); break;
      case 'hit': put(e, `${THREATS[e.k].name} +${e.n}`, COLOR.bad, 'hit'); shake(stEl[e.i]); break;
      case 'heal': float(`良率 +${e.n}%`, $('meter').getBoundingClientRect(), COLOR.heal, start + 200); setTimeout(() => Snd.play('heal'), start + 200); break;
      case 'loss': float(`良率 −${e.n}%`, $('meter').getBoundingClientRect(), COLOR.fix, start); Snd.play('loss'); break;
      case 'boost': float('急件加速', $('ship').getBoundingClientRect(), COLOR.guard, start); Snd.play('align'); break;
      case 'predict': float('預報降低', el.board.getBoundingClientRect(), COLOR.guard, start); Snd.play('align'); break;
      case 'draw': setTimeout(() => Snd.play('draw'), start); break;
    }
  }

  // ---- 視窗。closable 的視窗可以點外面或按 Esc 關掉
  function sheet(html, closable) {
    el.panel.innerHTML = html; el.sheet.hidden = false; el.panel.scrollTop = 0;
    back = closable || null; el.game.inert = el.title.inert = true;
    el.panel.style.animation = 'none'; void el.panel.offsetWidth; el.panel.style.animation = '';
    el.panel.focus({ preventScroll: true });
  }
  function close() { el.sheet.hidden = true; back = null; el.game.inert = el.title.inert = false; }
  el.sheet.onclick = e => { if (e.target === el.sheet && back) back(); };
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!el.sheet.hidden) { if (back) back(); } else if (sel) { sel = null; render(); } } });
  const on = (id, fn) => { $(id).onclick = fn; };
  const opt = (attr, ic, name, text, cls = '', extra = '') => `<button class="opt ${cls}" ${attr}>${icon(ic)}<div><b>${name}</b>${extra}<p>${text}</p></div></button>`;
  const cardOpt = c => opt(`data-c="${c.uid}"`, c.id, nameOf(c), F.cardText(c), CARDS[c.id].kind, `<small>${CARDS[c.id].cost} 點</small>`);
  const choose = (key, fn) => el.panel.querySelectorAll(`[data-${key}]`).forEach(b => { b.onclick = () => { Snd.play('align'); fn(b.dataset[key]); }; });
  const status = () => `<p>良率 <b>${g.yield}%</b>，累計出貨 <b>${num(g.shipped)}</b> 片</p>`;

  // 依照目前階段決定要顯示什麼
  function route() {
    if (busy) return;
    save();
    const p = g.phase;
    if (p === 'play') { close(); render(); return; }
    if (p === 'start' || p === 'gear') {
      sheet(`<h2>${p === 'start' ? '挑一樣開廠設備' : `撐過${EVENTS[g.event].name}了`}</h2>${p === 'start' ? '<p>整局都有效，會影響你適合拿什麼牌。</p>' : status() + '<p>挑一樣新設備，整局都有效。</p>'}${g.offers.map(id => opt(`data-g="${id}"`, id, GEAR[id].name, GEAR[id].text)).join('')}`);
      choose('g', id => { F.takeGear(g, id); advance(); });
    } else if (p === 'cards') {
      sheet(`<h2>第 ${g.week} 週結束</h2>${status()}<p>挑一張牌加入牌組。</p>${g.offers.map(cardOpt).join('')}<button class="go alt" id="skip">都不拿，良率加 ${R.skipHeal}%</button>`);
      choose('c', u => { F.takeCard(g, +u); advance(); });
      on('skip', () => { F.takeCard(g, null); Snd.play('heal'); advance(); });
    } else if (p === 'service') serviceSheet();
    else if (p === 'plan') {
      const w = g.week + 1;
      if (g.plans) {
        sheet(`<h2>第 ${w} 週怎麼排</h2><p>二選一，只影響這一週。</p>${g.plans.map(id => opt(`data-m="${id}"`, id, MODS[id].name, MODS[id].text)).join('')}`);
        choose('m', id => { F.choosePlan(g, id); advance(); });
      } else {
        const e = g.nextEvent;
        sheet(`<h2>第 ${w} 週有大事</h2>${opt('disabled style="opacity:1"', e, EVENTS[e].name, F.eventText(e, w), 'fix')}<p>這週共 ${R.eventTurns} 班。撐過去可以拿一樣新設備。</p><button class="go" id="ok">準備好了</button>`);
        on('ok', () => { F.choosePlan(g, null); advance(); });
      }
    } else if (p === 'won') {
      record(); Snd.play('win');
      sheet(`<div class="big">${icon('trophy')}<div>量產達標<b>${F.rank(g)}</b></div></div><p>你撐過 ${R.goal} 週，工廠順利量產。接下來狀況會越來越多，看你能撐多久。</p>${summary()}<button class="go" id="on">繼續挑戰</button><button class="go alt" id="done">就停在這裡</button>`);
      on('on', () => { F.keepGoing(g); route(); });
      on('done', () => { store.set('save', null); g = null; showTitle(); });
    } else if (p === 'over') {
      const fresh = record(); Snd.play('over'); store.set('save', null);
      const lost = g.stats.lost, worst = ['p', 'd', 'k'].reduce((a, k) => lost[k] > lost[a] ? k : a, 'p');
      sheet(`<div class="big">${icon('clip')}<div>停線了，撐到第 ${g.week} 週<b>${F.rank(g)}</b></div></div>${fresh ? '<p><b>新紀錄！</b></p>' : ''}${summary()}<p>良率大多輸給${THREATS[worst].name}，下一局可以早點準備。</p><button class="go" id="again">再來一局</button><button class="go alt" id="home">回封面</button>`);
      on('again', () => start(g.level)); on('home', () => { g = null; showTitle(); });
    }
  }
  function advance() {
    const log = g.log; g.log = [];
    sel = null; note = null; undo = null;
    if (g.phase === 'play') {
      dealt = new Set(); close(); render(); save();
      float(`第 ${g.week} 週`, el.board.getBoundingClientRect(), null, 0, 'banner'); effects(log, 450);
    } else route();
  }
  const summary = () => `<dl><dt>累計出貨</dt><dd>${num(g.shipped)} 片</dd><dt>零損失的班</dt><dd>${g.stats.perfect}</dd><dt>清掉的微粒</dt><dd>${g.stats.cleaned} 顆</dd><dt>擋下的狀況</dt><dd>${g.stats.blocked}</dd><dt>報廢批數</dt><dd>${g.stats.scrapped}</dd></dl>`;
  function record() {
    const b = store.get('best') || { score: 0, week: 0 }, better = g.shipped > b.score;
    store.set('best', { score: Math.max(b.score, g.shipped), week: Math.max(b.week, g.week) });
    return better;
  }

  function serviceSheet() {
    const can = g.deck.some(c => !c.up);
    sheet(`<h2>年度保養</h2>${status()}<p>選一件事來做。</p>${opt('data-s="heal"', 'heal', '全廠保養', `良率加 ${R.serviceHeal}%`, 'clean')}${opt(`data-s="train" ${can ? '' : 'disabled'}`, 'train', '進修', '把一張牌升級成更強的版本', 'flow')}${opt(`data-s="drop" ${g.deck.length > 6 ? '' : 'disabled'}`, 'drop', '精簡流程', '移除一張牌，讓好牌更常出現', 'junk')}`);
    choose('s', how => {
      if (how === 'heal') { F.service(g, 'heal'); advance(); return; }
      const list = g.deck.filter(c => how === 'drop' || !c.up);
      pickCard(list, how);
    });
  }
  function pickCard(list, how) {
    let cur = null;
    sheet(`<h2>${how === 'train' ? '要升級哪一張' : '要移除哪一張'}</h2><p id="tip" style="min-height:3em">點一張牌看說明。</p><div class="grid">${list.map(c => cardHTML(c, '', `data-c="${c.uid}"`)).join('')}</div><button class="go" id="yes" disabled>${how === 'train' ? '升級' : '移除'}</button><button class="go alt" id="no">返回</button>`, serviceSheet);
    choose('c', u => {
      cur = list.find(c => c.uid === +u);
      el.panel.querySelectorAll('.card').forEach(b => b.classList.toggle('sel', b.dataset.c === u));
      $('tip').innerHTML = how === 'train' ? `<b>${nameOf(cur)}</b> 現在：${F.cardText(cur)}<br>升級後：${F.cardText({ ...cur, up: true })}` : `<b>${nameOf(cur)}</b> ${F.cardText(cur)}`;
      $('yes').disabled = false;
    });
    on('yes', () => { if (cur && F.service(g, how, cur.uid)) advance(); });
    on('no', serviceSheet);
  }

  const byKind = a => a.slice().sort((x, y) => Object.keys(CARDS).indexOf(x.id) - Object.keys(CARDS).indexOf(y.id));
  function deckSheet() {
    const part = (t, a) => a.length ? `<p><b>${t}</b> ${a.length} 張</p><div class="grid">${byKind(a).map(c => cardHTML(c, '', `data-c="${c.uid}"`)).join('')}</div>` : '';
    const all = [...g.draw, ...g.discard, ...g.burned];
    sheet(`<h2>牌庫</h2><p id="tip" style="min-height:3em">點一張牌看說明。抽完時，棄牌會洗回來。</p>${part('還沒抽到', g.draw)}${part('棄牌', g.discard)}${part('本週已移除', g.burned)}<button class="go" id="ok">回到遊戲</button>`, close);
    choose('c', u => { const c = all.find(x => x.uid === +u); $('tip').innerHTML = `<b>${nameOf(c)}</b> ${F.cardText(c)}`; });
    on('ok', close);
  }
  const soundLabel = () => `音效：${opts.sound ? '開' : '關'}`;
  function menuSheet() {
    sheet(`<h2>選單</h2><button class="go" id="ok">回到遊戲</button><button class="go alt" id="how">怎麼玩</button><button class="go alt" id="snd">${soundLabel()}</button><button class="go alt" id="home">回封面（會自動存檔）</button>`, close);
    on('ok', close); on('how', () => howSheet(menuSheet));
    on('snd', () => { opts.sound = Snd.on = !opts.sound; saveOpts(); $('snd').textContent = soundLabel(); Snd.play('heal'); });
    on('home', () => { save(); showTitle(); });
  }
  function howSheet(done, label = '知道了') {
    sheet(`<h2>三種搗蛋鬼，一個目標</h2><p>守住良率，低於 ${R.floor}% 就停線。撐過 ${R.goal} 週算達標，之後可以一直挑戰。</p>
      ${['p', 'd', 'k'].map((k, i) => `<div class="opt ${['clean', 'align', 'fix'][i]}">${icon(k)}<div><b>${THREATS[k].name}</b><p>${THREATS[k].tip}</p></div></div>`).join('')}
      <p><b>每一班</b>有 ${R.energy} 個行動點和 ${R.draw} 張牌。機台右上的虛線框，是下一班會來的狀況。</p><p><b>每一週</b>結束時挑新牌。每 3 週有一次大事件，撐過就拿新設備。</p><button class="go" id="ok">${label}</button>`, done);
    on('ok', done);
  }

  // ---- 開始與封面
  function save() { if (g && g.phase !== 'over') store.set('save', { ...g, log: [] }); }
  function start(level) {
    g = F.newGame(level, Math.floor(Math.random() * 2 ** 31));
    lesson = 0; sel = null; note = null; undo = null; busy = false;
    el.title.hidden = true; el.game.hidden = false;
    if (opts.taught) route(); else howSheet(route, '開始上班');
  }
  function resume(s) {
    g = s; g.log = []; sel = null; note = null; undo = null; busy = false; dealt = new Set();
    el.title.hidden = true; el.game.hidden = false; render(); route();
  }
  function showTitle() {
    close(); el.game.hidden = true; el.title.hidden = false;
    let s = store.get('save'); if (s && s.v !== 1) s = null;
    const best = store.get('best');
    $('start').innerHTML = (best ? `<p>最佳紀錄：出貨 <b>${num(best.score)}</b> 片，第 ${best.week} 週</p>` : '') +
      (s ? `<button class="go" id="resume">繼續第 ${Math.max(1, s.week)} 週</button>` : '') +
      `<div class="seg" role="group" aria-label="難度">${Object.entries(LEVELS).map(([k, l]) => `<button data-l="${k}" aria-pressed="${k === opts.level}">${l.name}<small>${l.text.split('，')[0]}</small></button>`).join('')}</div>
       <button class="go ${s ? 'alt' : ''}" id="new">${s ? '放棄存檔，重新開局' : '開始上班'}</button>`;
    $('start').querySelectorAll('[data-l]').forEach(b => { b.onclick = () => { opts.level = b.dataset.l; saveOpts(); $('start').querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-pressed', x === b)); Snd.play('pick'); }; });
    if (s) on('resume', () => resume(s));
    on('new', () => start(opts.level));
  }
  addEventListener('resize', () => { if (g && !el.game.hidden) render(); });
  $('allGames').hidden = !/\/fab(\/|$)/.test(location.pathname); // 單獨發布時沒有選單
  showTitle();
}
