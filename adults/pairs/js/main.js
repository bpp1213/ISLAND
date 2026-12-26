// 畫面與操作。規則在 rules.js，關卡形狀在 levels.js。
{
  const $ = id => document.getElementById(id), P = window.Pairs, LEVELS = window.PairsLevels, Snd = window.PairsSound;
  const el = Object.fromEntries(['game', 'name', 'left', 'time', 'board', 'pile', 'say', 'undo', 'hint', 'mix', 'title', 'start', 'sheet', 'panel'].map(k => [k, $(k)]));
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('adults.' + 'pairs-' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('adults.' + 'pairs-' + k, JSON.stringify(v)); } catch (e) { /* 不能存檔也能玩 */ } } };
  const cfg = Object.assign({ sound: true, dim: true }, store.get('cfg', {}));
  const best = store.get('best', {}); // 關卡名稱 → { stars, ms }
  Snd.on = cfg.sound;
  let g = null, near = [], els = [], sel = -1, busy = false, mark = 0, sayTimer = 0;

  const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const clock = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const face = t => `--x:${t % 11};--y:${Math.floor(t / 11)}`;
  const starRow = (n, cls) => `<span class="${cls}" role="img" aria-label="${n} 顆星">${[1, 2, 3].map(i => `<span class="star ${i <= n ? 'y' : ''}"></span>`).join('')}</span>`;
  const remain = () => g.gone.filter(x => !x).length;
  const seed = () => Math.floor(Math.random() * 2 ** 31);

  // ---- 開局、存檔 ----
  function begin(level, daily = 0) {
    const d = P.deal(LEVELS[level], P.rng(daily || seed()));
    g = { level, daily, slots: d.slots, faces: d.faces, gone: d.faces.map(() => false), hist: [], helps: 0, ms: 0 };
    open(true);
    say(level === 0 && !daily ? '點兩張一樣的牌，就能收走' : `現在有 ${P.pairs(g.faces, near, g.gone).length} 對可以配`);
  }
  function open(fresh) {
    near = P.neighbours(g.slots); sel = -1; busy = false; mark = performance.now();
    hide(); el.title.hidden = true; el.game.hidden = false;
    draw(fresh); save(); if (fresh) Snd.play('deal');
  }
  const save = () => store.set('game', g);
  function tick() { // 只算真的在玩的時間
    const now = performance.now();
    if (g && !el.game.hidden && el.sheet.hidden && !document.hidden && remain()) { g.ms += Math.min(now - mark, 1500); el.time.textContent = clock(g.ms); }
    mark = now;
  }

  // ---- 牌桌 ----
  function draw(fresh) {
    el.name.textContent = g.daily ? '今日一局' : LEVELS[g.level].name; el.time.textContent = clock(g.ms);
    el.pile.innerHTML = g.slots.map((_, i) => `<button class="t" data-i="${i}" style="${face(g.faces[i])}"></button>`).join('');
    els = [...el.pile.children];
    if (fresh) els.forEach(e => { e.classList.add('in'); e.style.animationDelay = Math.random() * .3 + 's'; });
    layout(); refresh();
  }
  function layout() { // 牌盡量大，整副置中
    if (!g) return;
    const s = g.slots, min = (k, l) => Math.min(...l.map(a => a[k])), x0 = min('x', s), y0 = min('y', s), cols = (Math.max(...s.map(a => a.x)) + 2 - x0) / 2, rows = (Math.max(...s.map(a => a.y)) + 2 - y0) / 2, top = Math.max(...s.map(a => a.z));
    const W = el.board.clientWidth, H = el.board.clientHeight, D = .1, up = (top + 1) * D;
    const w = Math.floor(Math.min((W - 6) / (cols * 1.02 + up), (H - 8) / (rows * 1.36 + up), 96) * 2) / 2, d = Math.max(3, Math.round(w * D)), px = w * 1.02, py = w * 1.36;
    el.pile.style.cssText = `--w:${w}px;--d:${d}px;width:${cols * px + d}px;height:${rows * py + d}px;left:${(W - cols * px - d + top * d) / 2}px;top:${(H - rows * py - d + top * d) / 2}px`;
    s.forEach((a, i) => { const e = els[i]; e.style.left = (a.x - x0) / 2 * px - a.z * d + 'px'; e.style.top = (a.y - y0) / 2 * py - a.z * d + 'px'; e.style.zIndex = a.z * 1000 + a.y * 20 + a.x; });
  }
  function refresh() {
    el.pile.className = cfg.dim ? 'dim' : '';
    els.forEach((e, i) => {
      if (e.classList.contains('fly')) return;
      e.hidden = g.gone[i]; if (g.gone[i]) return;
      const no = P.blocked(near, g.gone, i);
      e.classList.toggle('no', !!no); e.classList.toggle('sel', i === sel);
      e.setAttribute('aria-label', P.name(g.faces[i]) + (no ? '，還不能拿' : '')); e.setAttribute('aria-pressed', i === sel);
    });
    el.left.textContent = `剩 ${remain()} 張`; el.undo.disabled = !g.hist.length;
  }
  function say(text, ms = 5000) { clearTimeout(sayTimer); el.say.textContent = text; if (ms) sayTimer = setTimeout(() => { el.say.textContent = ''; }, ms); }
  const flash = (list, cls, ms) => list.forEach(i => { const e = els[i]; e.classList.remove(cls, 'in'); void e.offsetWidth; e.classList.add(cls); setTimeout(() => e.classList.remove(cls), ms); });
  const calm = () => els.forEach(e => e.classList.remove('tip', 'wall'));

  function tap(i) {
    if (busy || g.gone[i]) return;
    calm();
    const no = P.blocked(near, g.gone, i);
    if (no) {
      Snd.play('no'); flash([i], 'shake', 300);
      const why = no === 'up' ? near[i].up : [...near[i].left, ...near[i].right];
      flash(why.filter(j => !g.gone[j]), 'wall', 700);
      return say(no === 'up' ? '上面還壓著牌，先拿走上面的' : '左右都被夾住，要先空出一邊');
    }
    if (sel === i) { sel = -1; Snd.play('pick'); return refresh(); }
    if (sel < 0 || !P.match(g.faces[sel], g.faces[i])) { sel = i; Snd.play('pick'); return refresh(); }
    const a = sel; sel = -1; take(a, i);
  }
  function take(a, b) {
    g.gone[a] = g.gone[b] = true; g.hist.push([a, b]);
    say(g.faces[a] === g.faces[b] ? '' : `${P.name(g.faces[a])}配${P.name(g.faces[b])}，花牌同組就能配`);
    Snd.play('pair', g.hist.length - 1); fly(a, b); refresh(); save();
    if (!remain()) { busy = true; setTimeout(win, 750); }
    else if (!P.pairs(g.faces, near, g.gone).length) { busy = true; setTimeout(stuck, 600); }
  }
  function fly(a, b) { // 兩張牌飛到中間碰在一起
    const [p, q] = [els[a], els[b]].map(e => ({ e, x: parseFloat(e.style.left), y: parseFloat(e.style.top) })).sort((m, n) => m.x - n.x), w = p.e.offsetWidth, h = p.e.offsetHeight, now = g;
    const cx = (p.x + q.x) / 2, cy = (p.y + q.y) / 2;
    [[p, -.52], [q, .52]].forEach(([o, k]) => { o.e.classList.remove('sel', 'in', 'no', 'tip'); o.e.classList.add('fly'); o.e.style.zIndex = 99999; void o.e.offsetWidth; o.e.style.transform = `translate(${cx + k * w - o.x}px, ${cy - o.y}px)`; });
    setTimeout(() => {
      if (g !== now) return;
      [p, q].forEach(o => o.e.classList.add('gone'));
      for (let i = 0; i < 9; i++) { const n = document.createElement('i'), t = i / 9 * 6.28; n.className = 'bit'; n.style.cssText = `left:${cx + w / 2}px;top:${cy + h / 2}px;z-index:99998;background:${['#c9402f', '#f3bf4f', '#fffaf0'][i % 3]};--a:${Math.cos(t) * w * 1.3}px;--b:${Math.sin(t) * w * 1.3 + 14}px;--r:${i * 70}deg`; el.pile.append(n); setTimeout(() => n.remove(), 620); }
    }, 210);
    setTimeout(() => { if (g === now) [a, b].forEach(settle); }, 400);
  }
  function settle(i) { const e = els[i], s = g.slots[i]; if (!e) return; e.classList.remove('fly', 'gone'); e.style.transform = ''; e.style.zIndex = s.z * 1000 + s.y * 20 + s.x; e.hidden = g.gone[i]; }

  function undo() {
    if (!g.hist.length) return;
    const pair = g.hist.pop(); busy = false; calm(); sel = -1;
    pair.forEach(i => { g.gone[i] = false; settle(i); });
    hide(); refresh(); flash(pair, 'in', 300); Snd.play('pick'); say(''); save();
  }
  function hint() {
    if (busy) return;
    const order = P.solve(g.slots, g.faces, near, g.gone, Math.random), p = order ? order[0] : P.pairs(g.faces, near, g.gone)[0];
    g.helps++; sel = -1; calm(); refresh(); flash(p, 'tip', 2900); Snd.play('tip'); save();
    say(order ? '這兩張可以配' : '可以配，但後面可能會卡住');
  }
  function remix() {
    if (busy && el.sheet.hidden) return;
    const n = P.shuffle(g.slots, g.faces, g.gone, Math.random);
    Object.assign(g, { slots: n.slots, faces: n.faces, gone: n.faces.map(() => false), hist: [] }); g.helps++;
    open(true); say(n.moved ? '剩下的牌重新排好了，一定解得完' : '洗好了，一定解得完');
  }

  // ---- 對話框 ----
  let onBack = null;
  function show(html, back, wide) { onBack = back; el.panel.className = wide ? 'wide' : ''; el.panel.innerHTML = html; el.sheet.hidden = false; el.panel.scrollTop = 0; el.panel.focus({ preventScroll: true }); }
  function hide() { el.sheet.hidden = true; onBack = null; }
  const head = t => `<div class="head"><h2>${t}</h2><button class="x" data-do="close" aria-label="關閉">×</button></div>`;
  function win() {
    if (!g || remain()) return;
    const s = P.stars(g.helps), key = LEVELS[g.level].name, old = best[key]; let rec = '';
    if (g.daily) store.set('daily', { day: g.daily, ms: g.ms, stars: s });
    else {
      if (old && g.ms < old.ms) rec = '，新紀錄！'; else if (old) rec = `，最快 ${clock(old.ms)}`;
      best[key] = { stars: Math.max(s, old ? old.stars : 0), ms: Math.min(g.ms, old ? old.ms : Infinity) }; store.set('best', best);
    }
    store.set('game', null); Snd.play('win'); busy = false;
    const next = g.level + 1 < LEVELS.length && !g.daily;
    show(`<div class="head"><span class="face" style="--i:1"></span><h2>${g.daily ? '今日一局完成！' : `「${key}」完成！`}</h2></div>${starRow(s, 'big')}
      <p style="text-align:center">用時 ${clock(g.ms)}${rec}<br>${g.helps ? `用了 ${g.helps} 次提示或洗牌` : '沒用提示和洗牌'}</p>
      ${next ? `<button class="go main" data-level="${g.level + 1}">下一關：${LEVELS[g.level + 1].name}</button>` : ''}<div class="two"><button class="go" data-do="again">再玩一次</button><button class="go" data-do="home">回首頁</button></div>`, home);
  }
  function stuck() {
    if (!g || !remain() || P.pairs(g.faces, near, g.gone).length) return;
    Snd.play('stuck');
    show(`<div class="head"><span class="face" style="--i:2"></span><h2>沒有牌可以配了</h2></div><p>還剩 ${remain()} 張。洗牌會把剩下的牌換位置，洗完一定解得完。</p>
      <button class="go main" data-do="mix">洗牌<small>算一次幫忙</small></button><div class="two"><button class="go" data-do="undo">退回一步</button><button class="go" data-do="again">重新開始</button></div>`, undo);
  }
  function menu() {
    if (busy) return;
    const sw = (k, t) => `<button class="sw" role="switch" aria-checked="${cfg[k]}" data-set="${k}"><span>${t}</span><i></i></button>`;
    show(`${head('暫停')}<div>${sw('sound', '音效')}${sw('dim', '還不能拿的牌變暗')}</div><button class="go main" data-do="close">繼續玩</button><div class="two"><button class="go" data-do="again">重新開始</button><button class="go" data-do="levels">選關卡</button><button class="go" data-do="help">玩法</button><button class="go" data-do="home">回首頁</button></div>`, hide);
  }
  function help(back) {
    const row = list => `<div class="show">${list.map((t, k) => `<span class="t" style="${face(t)};--k:${k}"></span>`).join('')}</div>`;
    show(`${head('玩法')}<p>點兩張一樣的牌，把整副牌收光。</p>
      <ul><li>上面沒有壓著牌，左邊或右邊至少空一邊，才能拿。</li><li>同樣的牌有時有四張，先拿哪兩張會影響後面。</li><li>退回不限次數，不影響星星。</li><li>沒用提示和洗牌是 3 顆星，用 1 到 3 次是 2 顆星。</li></ul>
      <p>花牌不用一模一樣，同組就能互配：</p>${row([34, 35, 36, 37])}${row([38, 39, 40, 41])}`, back);
  }
  const shape = l => { // 關卡縮圖
    const s = P.slots(l), W = Math.max(...s.map(a => a.x)) + 2, H = Math.max(...s.map(a => a.y)) + 2, c = ['#5f9c98', '#2b666b', '#c98a3d', '#c9402f'];
    return `<svg viewBox="${W / 2 - 8} ${(H * 1.33) / 2 - 11} 16 22" aria-hidden="true">${s.map(a => `<rect x="${a.x + .1}" y="${a.y * 1.33 + .1}" width="1.8" height="2.46" rx=".3" fill="${c[a.z]}"/>`).join('')}</svg>`;
  };
  function levels(back) {
    show(`${head('選關卡')}<div class="levels">${LEVELS.map((l, i) => { const b = best[l.name]; return `<button class="lv" data-level="${i}">${shape(l)}<b>${i + 1}. ${l.name}</b>${starRow(b ? b.stars : 0, 's')}<small>${b ? '最快 ' + clock(b.ms) : P.slots(l).length + ' 張'}</small></button>`; }).join('')}</div>`, back, true);
  }

  // ---- 封面 ----
  function home() {
    hide(); g = null; el.game.hidden = true; el.title.hidden = false;
    const saved = store.get('game', null), daily = store.get('daily', {}), done = daily.day === today();
    const at = LEVELS.findIndex(l => !best[l.name]), next = at < 0 ? LEVELS.length - 1 : at;
    const resume = saved && LEVELS[saved.level] && saved.gone.some(x => !x);
    el.start.innerHTML = (resume ? `<button class="go main" data-do="resume">繼續上一局<small>${saved.daily ? '今日一局' : LEVELS[saved.level].name}，剩 ${saved.gone.filter(x => !x).length} 張</small></button>` : `<button class="go main" data-level="${next}">開始玩<small>第 ${next + 1} 關 ${LEVELS[next].name}</small></button>`)
      + `<button class="go" data-do="daily">今日一局<small>${done ? `已完成，用時 ${clock(daily.ms)}` : '每天一副新牌'}</small></button><div class="two"><button class="go" data-do="levels">選關卡</button><button class="go" data-do="help">玩法</button></div>`
      + (/\/pairs(\/|$)/.test(location.pathname) ? '<a id="allGames" href="../index.html">所有遊戲</a>' : ''); // 單獨發布時沒有選單
  }

  const DO = {
    close: () => onBack && onBack(), home, undo, mix: remix, resume: () => { g = store.get('game', null); open(false); say(''); stuck(); },
    again: () => begin(g.level, g.daily), daily: () => begin(4 + today() % (LEVELS.length - 4), today()),
    levels: () => levels(g ? menu : hide), help: () => help(g ? menu : hide),
  };
  document.addEventListener('click', e => {
    if (e.target === el.sheet) return onBack && onBack();
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i) return tap(+b.dataset.i);
    if (b.dataset.do) return DO[b.dataset.do]();
    if (b.dataset.level) return begin(+b.dataset.level);
    if (b.dataset.set) { const k = b.dataset.set; cfg[k] = !cfg[k]; store.set('cfg', cfg); Snd.on = cfg.sound; b.setAttribute('aria-checked', cfg[k]); Snd.play('pick'); return refresh(); }
    ({ menu, undo, hint, mix: remix })[b.id]?.();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!el.sheet.hidden) onBack && onBack(); else if (g) menu(); } });
  addEventListener('resize', layout);
  document.addEventListener('visibilitychange', () => { if (g && document.hidden && remain()) save(); });
  setInterval(tick, 250);
  home();
}
