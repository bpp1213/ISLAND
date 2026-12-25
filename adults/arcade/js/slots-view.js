// 拉霸機的畫面與操作。
const SlotsView = (() => {
  const $ = id => document.getElementById(id), W = Wallet.data, N = Slots.N;
  const canvas = $('reels'), c = canvas.getContext('2d'), say = t => { $('slotSay').textContent = t; };
  const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CW = 548, CH = 425, GAP = 10, RW = (CW - GAP * 2) / 3, SH = CH / 3; // 畫布內部座標
  const img = {};
  for (const k in Slots.SYMBOLS) { img[k] = new Image(); img[k].src = `img/${k}.webp`; }

  let stops = [0, 5, 9], pos = [...stops], reels = null, result = null, held = [false, false, false];
  let state = 'idle', canHold = false, autoLeft = 0, again = false, shown = false, flash = 0, wait = 0;
  // state: idle 等玩家、spin 轉動中、show 演結果

  const mod = x => ((x % N) + N) % N;

  function draw(now) {
    const w = canvas.clientWidth, dpr = Math.min(2, devicePixelRatio || 1);
    if (!w) return;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr * CH / CW); }
    c.setTransform(canvas.width / CW, 0, 0, canvas.height / CH, 0, 0);
    c.fillStyle = '#33304a'; c.fillRect(0, 0, CW, CH);
    const wins = state === 'show' && result ? result.wins : [];
    const line = wins.length ? wins[Math.floor((now - flash) / 900) % wins.length] : null;
    for (let r = 0; r < 3; r++) {
      const x = r * (RW + GAP), speed = reels?.[r].v || 0;
      c.save(); c.beginPath(); c.rect(x, 0, RW, CH); c.clip();
      c.fillStyle = held[r] ? '#f6d27a' : '#fbf1dc'; c.fillRect(x, 0, RW, CH);
      const first = Math.floor(pos[r]);
      for (let k = -1; k < 4; k++) {
        const name = Slots.STRIPS[r][mod(first + k)], y = (first + k - pos[r]) * SH;
        const on = line && Slots.LINES[line.line][r] === k && speed === 0 || state === 'show' && result?.free && name === 'lantern';
        const s = SH * (on && !calm ? 1.02 + .09 * Math.sin((now - flash) / 90) : .96);
        if (img[name].complete) {
          if (speed > 14) { c.globalAlpha = .4; for (const d of [-.22, 0, .22]) c.drawImage(img[name], x + (RW - s) / 2, y + (SH - s) / 2 + d * SH, s, s); }
          else { c.globalAlpha = line && !on ? .45 : 1; c.drawImage(img[name], x + (RW - s) / 2, y + (SH - s) / 2, s, s); }
          c.globalAlpha = 1;
        }
      }
      const g = c.createLinearGradient(0, 0, 0, CH);
      g.addColorStop(0, 'rgba(51,30,60,.55)'); g.addColorStop(.16, 'rgba(51,30,60,0)'); g.addColorStop(.84, 'rgba(51,30,60,0)'); g.addColorStop(1, 'rgba(51,30,60,.55)');
      c.fillStyle = g; c.fillRect(x, 0, RW, CH);
      if (canHold && state === 'idle') {
        c.fillStyle = held[r] ? '#ae3a38' : '#1f6a74'; c.beginPath(); c.roundRect(x + 22, CH - 50, RW - 44, 40, 10); c.fill();
        c.fillStyle = '#fffaf0'; c.font = '27px Huninn, "PingFang TC", sans-serif'; c.textAlign = 'center'; c.fillText(held[r] ? '已保留' : '保留', x + RW / 2, CH - 20);
      }
      c.restore();
    }
    if (line) {
      const pts = Slots.LINES[line.line].map((row, r) => [r * (RW + GAP) + RW / 2, (row + .5) * SH]);
      c.lineCap = c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = 'rgba(217,80,63,.85)';
      c.beginPath(); c.moveTo(6, pts[0][1] + (pts[0][1] - pts[1][1]) * .45); pts.forEach(p => c.lineTo(...p)); c.lineTo(CW - 6, pts[2][1] + (pts[2][1] - pts[1][1]) * .45); c.globalCompositeOperation = 'multiply'; c.stroke(); c.globalCompositeOperation = 'source-over';
    }
  }

  function refresh() {
    const idle = state === 'idle', free = W.free;
    document.querySelectorAll('#bets button').forEach(b => { b.setAttribute('aria-pressed', +b.dataset.bet === W.bet); b.disabled = !idle || !!free || canHold && held.some(Boolean); });
    $('spin').textContent = state === 'spin' ? '停！' : free ? `免費轉 ${free.left}` : '拉！';
    $('auto').textContent = autoLeft ? `停止（${autoLeft}）` : '連轉 10';
    document.querySelector('#pool b').textContent = Math.floor(shown ? shown.pool : W.pool).toLocaleString('zh-TW');
  }

  function start() {
    const free = W.free, bet = free ? free.bet : W.bet;
    if (!free && !Wallet.can(bet)) { autoLeft = 0; refresh(); if (!Wallet.can(Slots.BETS[0])) Main.broke(); else say('代幣不夠，押少一點'); return; }
    const keep = canHold ? held.slice() : [false, false, false], wasHold = keep.some(Boolean);
    stops = Slots.spin(rng, keep, stops);
    result = Slots.evaluate(stops);
    shown = { pool: W.pool };
    // 先結帳，再演動畫
    let win = result.times * bet * (free ? Slots.FREE_TIMES : 1);
    if (free) { if (--free.left <= 0) W.free = null; }
    else { Wallet.add(-bet); W.pool += bet * Slots.POOL_RATE; shown.pool = W.pool; }
    result.jack = 0;
    if (result.jackpot) { result.jack = Math.floor(W.pool * bet / Slots.BETS.at(-1)); W.pool = Math.max(Slots.POOL_START, W.pool - result.jack); win += result.jack; }
    result.gotFree = result.free && !free;
    if (result.gotFree) W.free = { left: Slots.FREE_SPINS, bet, won: 0 };
    result.endFree = free && !W.free ? free : null;
    if (free) free.won += win;
    result.win = win; result.bet = bet; result.wasFree = !!free;
    result.offer = !free && !win && !result.free && !wasHold && rng() < Slots.HOLD_CHANCE;
    if (win) Wallet.add(win, true); else Wallet.save();

    canHold = false; state = 'spin';
    const twoLit = ['lantern'].some(s => result.grid[0].includes(s) && result.grid[1].includes(s)) || result.grid[0][1] === 'seven' && result.grid[1][1] === 'seven';
    let t = calm ? .25 : .75;
    reels = stops.map((s, r) => {
      if (keep[r]) return { v: 0, done: true };
      const at = t; t += calm ? .1 : r === 1 && twoLit ? 1.3 : .38;
      return { v: 24, t: 0, stopAt: at, tense: r === 2 && twoLit };
    });
    held = [false, false, false];
    say(free ? `免費轉，獎金兩倍` : wasHold ? '保留再轉一次' : '');
    Sound.play('lever'); pull(); refresh();
  }

  // 提早停：結果在拉下去的時候已經決定，提早停只是讓它快點揭曉
  const hurry = r => { if (reels?.[r] && !reels[r].done && reels[r].from === undefined) reels[r].stopAt = Math.min(reels[r].stopAt, reels[r].t); };

  function spinStep(dt) {
    reels.forEach((q, r) => {
      if (q.done) return;
      q.t += dt;
      if (q.t < q.stopAt) { const before = Math.floor(pos[r]); pos[r] = mod(pos[r] - q.v * dt); if (r === reels.findIndex(x => !x.done) && Math.floor(pos[r]) !== before) Sound.play('reel'); return; }
      if (q.tense) { q.tense = false; Sound.play('tense'); }
      if (q.from === undefined) { q.from = stops[r] + 4; q.p = 0; q.v = 0; }
      q.p = Math.min(1, q.p + dt / .26);
      const e = q.p, back = 1 + 2.2 * (e - 1) ** 3 + 1.2 * (e - 1) ** 2; // 稍微過頭再彈回來
      pos[r] = q.from - 4 * back;
      if (q.p === 1) { pos[r] = stops[r]; q.done = true; Sound.play('stop'); }
    });
    if (reels.every(q => q.done)) finish();
  }

  function finish() {
    const q = result; reels = null; state = 'show'; flash = performance.now(); shown = null;
    Wallet.reveal();
    const free = q.wasFree ? '免費轉 ' : '';
    wait = 350;
    if (q.jackpot) { Main.cheer('777 大獎！', `共拿到 ${q.win.toLocaleString('zh-TW')} 枚`, 4200, 90); Sound.play('big'); wait = 4400; say(`大獎池送出 ${q.jack.toLocaleString('zh-TW')} 枚`); }
    else if (q.win > q.bet) {
      const names = [...new Set(q.wins.map(w => Slots.SYMBOLS[w.symbol].name))].join('、');
      say(`${free}${names}，贏 ${q.win.toLocaleString('zh-TW')} 枚`); wait = 1500;
      if (q.win >= q.bet * 10) { Main.cheer(q.win >= q.bet * 40 ? '超級大獎！' : '中大獎！', `${q.win.toLocaleString('zh-TW')} 枚代幣`, 2300, 50); Sound.play('big'); wait = 2500; }
      else { Sound.play('win'); Main.rain(8); }
    }
    else if (q.win) { say(`${free}糖葫蘆，拿回 ${q.win} 枚`); Sound.play('coin'); wait = 900; }
    else if (!q.wasFree) say(q.gotFree ? '三盞天燈！' : q.offer ? '可以保留！點想留的滾輪再拉' : '這次沒中');
    if (q.gotFree) { Main.cheer('天燈升空！', `送你 ${Slots.FREE_SPINS} 次免費轉，獎金兩倍`, 2600, 30); Sound.play('big'); wait = 2800; }
    if (q.endFree) { q.after = `免費轉結束，共贏 ${q.endFree.won.toLocaleString('zh-TW')} 枚`; if (q.win <= q.bet) say(q.after); wait = Math.max(wait, 900); }
    refresh();
  }

  function rest() {
    state = 'idle'; canHold = !!result.offer;
    if (result.after) say(result.after);
    if (canHold) autoLeft = 0;
    refresh();
    const go = again; again = false;
    if (W.free) start();
    else if (go && !canHold) start();
    else if (autoLeft > 0) { autoLeft--; start(); }
    else if (!Wallet.can(Slots.BETS[0])) Main.broke();
  }

  // ---- 操作
  const lever = $('lever');
  let drag = null;
  const tilt = (v, sec = 0) => { lever.style.setProperty('--t', sec + 's'); lever.style.setProperty('--v', v); };
  function pull() {
    if (drag) return;
    tilt(.9, .12);
    setTimeout(() => tilt(0, .4), 170);
  }
  const press = () => {
    if (state === 'idle') start();
    else if (state === 'spin') [0, 1, 2].forEach(hurry);
    else if (!W.free && !result.jackpot && performance.now() - flash > 250) { wait = 0; again = true; } // 不想等動畫就直接再拉
  };
  $('spin').onclick = press;
  $('lever').onclick = e => { if (e.detail === 0) press(); }; // 鍵盤
  $('lever').onpointerdown = e => { drag = { y: e.clientY, v: 0 }; e.currentTarget.setPointerCapture(e.pointerId); };
  $('lever').onpointermove = e => { if (drag) { drag.v = Math.max(0, Math.min(1, (e.clientY - drag.y) / ($('lever').clientHeight * .7))); tilt(drag.v); } };
  $('lever').onpointerup = $('lever').onpointercancel = e => {
    if (!drag) return;
    const ok = e.type === 'pointerup' && (drag.v > .5 || drag.v < .08); drag = null;
    tilt(0, .4);
    if (ok) press();
  };
  canvas.onpointerdown = e => {
    const b = canvas.getBoundingClientRect(), r = Math.max(0, Math.min(2, Math.floor((e.clientX - b.left) / b.width * 3)));
    if (state === 'spin') return hurry(r);
    if (state === 'idle' && canHold) {
      if (!held[r] && held.filter(Boolean).length === 2) return say('最多保留兩個');
      held[r] = !held[r]; Sound.play('tap'); refresh();
    }
  };
  $('bets').innerHTML = Slots.BETS.map(b => `<button type="button" data-bet="${b}">押 ${b}</button>`).join('');
  $('bets').onclick = e => {
    const b = +e.target.dataset.bet; if (!b || state !== 'idle') return;
    if (canHold && b !== W.bet) { canHold = false; held = [false, false, false]; say(''); } // 換押注就放棄保留
    W.bet = b; Wallet.save(); Sound.play('tap'); refresh();
  };
  $('auto').onclick = () => { if (autoLeft) autoLeft = 0; else { autoLeft = 10; if (state === 'idle') { autoLeft--; start(); } } refresh(); };

  let on = false, last = 0;
  function loop(now) {
    if (!on) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (state === 'spin') spinStep(dt);
    else if (state === 'show' && now - flash > wait && !document.querySelector('dialog[open]')) rest();
    draw(now);
    requestAnimationFrame(loop);
  }
  return {
    open() { on = true; last = performance.now(); refresh(); if (state === 'idle') say(W.free ? '還有免費轉沒用完' : '拉下拉桿，或按「拉！」'); requestAnimationFrame(loop); },
    close() { on = false; autoLeft = 0; Wallet.reveal(); },
    // 測試用
    peek: () => ({ state, canHold, held, stops, result, autoLeft }),
  };
})();
