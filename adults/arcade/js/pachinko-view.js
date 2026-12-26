// 小鋼珠的畫面與操作。
const PachinkoView = (() => {
  const $ = id => document.getElementById(id), W = Wallet.data, P = Pachinko;
  const canvas = $('board'), c = canvas.getContext('2d'), g = P.create(), PRICES = [1, 5, 10];
  const img = {};
  for (const k of [...Object.keys(Slots.SYMBOLS), 'windmill']) { img[k] = new Image(); img[k].src = `img/${k}.webp`; }
  const HOT = ['seven', 'cat', 'lantern'], PLAIN = ['boba', 'pineapple', 'bao', 'chicken', 'candy'], ALL = [...HOT, ...PLAIN];
  const pick = (a, x) => a[Math.floor(x * a.length) % a.length];

  let on = false, last = 0, firing = false, gap = 0, scale = 0, layer, pops = [], faces = ['boba', 'cat', 'candy'], target = faces, tense = false, sayUntil = 0;
  const say = (t, ms = 2600) => { $('ballSay').textContent = t; sayUntil = performance.now() + ms; };

  // 釘子和入賞口不會動，先畫好一張
  function build() {
    layer = document.createElement('canvas'); layer.width = canvas.width; layer.height = canvas.height;
    const k = layer.getContext('2d'); k.scale(scale, scale);
    const shadow = (dx, dy, blur) => { k.shadowColor = 'rgba(29,20,48,.55)'; k.shadowOffsetX = dx * scale; k.shadowOffsetY = dy * scale; k.shadowBlur = blur * scale; };
    shadow(1.4, 2.4, 2);
    for (const p of P.POCKETS) {
      if (p.id === 'big') continue;
      const h = p.w / 2 + 4, y = p.y - 2;
      k.fillStyle = p.id === 'start' ? '#d9503f' : '#f3bf4f';
      k.beginPath(); k.moveTo(p.x - h, y); k.lineTo(p.x + h, y); k.lineTo(p.x + h - 5, y + 17); k.quadraticCurveTo(p.x, y + 23, p.x - h + 5, y + 17); k.closePath(); k.fill();
      k.save(); k.shadowColor = 'transparent'; k.fillStyle = '#351630'; k.beginPath(); k.ellipse(p.x, y + 2, p.w / 2, 3, 0, 0, 7); k.fill();
      if (p.id === 'start') { k.fillStyle = '#fffaf0'; k.font = '900 10px "Noto Sans TC", sans-serif'; k.textAlign = 'center'; k.fillText('抽獎', p.x, y + 15); }
      k.restore();
    }
    shadow(1, 1.8, 1);
    for (const p of P.PINS) { k.fillStyle = '#f6d27a'; k.beginPath(); k.arc(p.x, p.y, P.PIN + .4, 0, 7); k.fill(); }
    k.shadowColor = 'transparent'; k.fillStyle = '#fffaf0';
    for (const p of P.PINS) { k.beginPath(); k.arc(p.x - .7, p.y - .7, .8, 0, 7); k.fill(); }
  }

  function screen(now) {
    const s = P.SCREEN, x = s.x + 2, y = s.y + 7, w = s.w - 4, h = s.h - 10, cw = w / 3, d = g.draw;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    if (g.big) {
      c.fillStyle = Math.floor(now / 260) % 2 ? '#d9503f' : '#ae3a38'; c.fillRect(x, y, w, h);
      c.textAlign = 'center'; c.fillStyle = '#f6d27a'; c.font = '900 25px "Noto Sans TC", sans-serif'; c.fillText('打右邊！', x + w / 2, y + 30);
      c.fillStyle = '#fffaf0'; c.font = '14px Huninn, "PingFang TC", sans-serif'; c.fillText(`第 ${Math.max(1, g.big.round)}／${P.ROUNDS} 回　${g.big.won.toLocaleString('zh-TW')} 枚`, x + w / 2, y + 53);
    } else {
      c.fillStyle = g.hot ? '#96404f' : '#fbf1dc'; c.fillRect(x, y, w, h);
      for (let i = 0; i < 3; i++) {
        const cx = x + cw * (i + .5), size = 36, stopAt = d ? d.len * (d.reach ? [.16, .26, .94] : [.45, .65, .92])[i] : 0;
        if (d && d.t < stopAt) {
          const slow = d.reach && i === 2 && d.t > d.len * .3, rate = slow ? Math.max(1.6, 9 * (1 - d.t / d.len)) : 13;
          const f = d.t * rate, n = Math.floor(f);
          for (const j of [0, 1]) { const m = img[ALL[(n + j + i * 3) % 8]]; if (m.complete) c.drawImage(m, cx - size / 2, y + 7 + (j - (f - n)) * -46 , size, size); }
        } else { const m = img[(d ? target : faces)[i]]; if (m.complete) c.drawImage(m, cx - size / 2, y + 7, size, size); }
      }
      // 排隊中的抽獎
      for (let i = 0; i < P.QUEUE; i++) { c.fillStyle = i < g.queue.length ? '#d9503f' : 'rgba(51,48,74,.22)'; c.beginPath(); c.arc(x + w / 2 + (i - 1.5) * 15, y + h - 10, 5, 0, 7); c.fill(); }
      if (g.hot) { c.fillStyle = '#f6d27a'; c.font = '11px Huninn, "PingFang TC", sans-serif'; c.textAlign = 'left'; c.fillText(`連莊 ${g.hot}`, x + 3, y + h - 6); }
    }
    c.restore();
  }

  function draw(now) {
    const w = canvas.clientWidth, dpr = Math.min(2, devicePixelRatio || 1);
    if (!w) return;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr * 4 / 3); scale = canvas.width / 360; build(); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(layer, 0, 0);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    screen(now);
    for (const m of P.WHEELS) if (img.windmill.complete) { c.save(); c.translate(m.x, m.y); c.rotate(m.angle || 0); c.drawImage(img.windmill, -19, -19, 38, 38); c.restore(); }
    // 大獎口
    const b = P.POCKETS.find(p => p.id === 'big'), open = g.big && g.big.open, L = b.x - b.w / 2 - 3, wd = b.w + 6;
    c.fillStyle = 'rgba(29,20,48,.4)'; c.fillRect(L + 2, b.y + 2, wd, 24);
    c.fillStyle = '#f3bf4f'; c.beginPath(); c.roundRect(L, b.y - 1, wd, 24, 4); c.fill();
    c.fillStyle = open ? '#351630' : '#d9503f'; c.beginPath(); c.roundRect(L + 4, b.y + 1, wd - 8, 18, 2); c.fill();
    c.textAlign = 'center'; c.font = '900 11px "Noto Sans TC", sans-serif'; c.fillStyle = open ? '#f6d27a' : '#fffaf0';
    c.fillText(open ? `${g.big.balls}／${P.ROUND_BALLS}` : '大獎口', b.x, b.y + 14);
    if (!open) { c.fillStyle = '#fbf1dc'; c.beginPath(); c.moveTo(L, b.y + 1); c.lineTo(b.x, b.y - 6); c.lineTo(L + wd, b.y + 1); c.fill(); }
    // 球
    for (const o of g.balls) {
      c.fillStyle = 'rgba(29,20,48,.45)'; c.beginPath(); c.arc(o.x + 1.6, o.y + 2.8, P.R, 0, 7); c.fill();
      c.fillStyle = '#dfe4ea'; c.beginPath(); c.arc(o.x, o.y, P.R, 0, 7); c.fill();
      c.fillStyle = '#9fa9bb'; c.beginPath(); c.arc(o.x, o.y, P.R, .2, 2.4); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(o.x - 1.6, o.y - 1.8, 1.5, 0, 7); c.fill();
    }
    pops = pops.filter(p => now - p.at < 900);
    c.font = '900 15px "Noto Sans TC", sans-serif'; c.lineWidth = 4; c.strokeStyle = '#351630'; c.lineJoin = 'round';
    for (const p of pops) { const a = (now - p.at) / 900; c.globalAlpha = 1 - a * a; c.strokeText(p.text, p.x, p.y - 8 - a * 26); c.fillStyle = '#f6d27a'; c.fillText(p.text, p.x, p.y - 8 - a * 26); }
    c.globalAlpha = 1;
  }

  function handle(e, now) {
    if (e.pay) Wallet.add(e.pay);
    switch (e.type) {
      case 'tick': Sound.play('pin', e.v); break;
      case 'foul': say('力道太小，球退回來了'); break;
      case 'pocket': pops.push({ x: e.x, y: e.y, text: `+${e.pay}`, at: now }); Sound.play(e.id === 'start' ? 'hole' : e.id === 'big' ? 'coin' : 'side'); break;
      case 'draw': {
        const a = pick(e.win ? (e.hot ? HOT : PLAIN) : ALL, e.seed), rest = ALL.filter(x => x !== a), b = pick(rest, e.seed * 7 % 1);
        target = e.win ? [a, a, a] : e.reach ? [a, a, b] : [a, b, pick(ALL, e.seed * 31 % 1)];
        tense = e.reach; break;
      }
      case 'miss': faces = target; if (g.hot === 0 && wasHot) say('連莊模式結束，按「打左邊」繼續'); break;
      case 'bigStart': faces = target; Main.cheer('大獎！', '快按「打右邊」', 2600, 30); Sound.play('big'); say('大獎口開了，打右邊', 6000); break;
      case 'bigEnd': Main.cheer(e.hot ? '連莊模式！' : '大獎結束', `進帳 ${e.won.toLocaleString('zh-TW')} 枚` + (e.hot ? `，接下來 ${P.ODDS.hotSpins} 次抽獎機率大增` : ''), 2800, 24); Sound.play('win'); say('按「打左邊」，繼續抽獎', 6000); break;
    }
  }
  let wasHot = false;

  function setFire(v) {
    firing = v; $('fire').textContent = v ? '停止發射' : '開始發射';
    if (v) { gap = 0; $('ballSay').textContent = ''; }
  }
  function shoot() {
    if (!Wallet.can(W.price)) { setFire(false); if (!g.balls.length && !g.queue.length && !g.draw && !g.big) Main.broke(); else say('代幣用完，等檯面上的球'); return; }
    Wallet.add(-W.price); g.fire(W.power, W.price); Sound.play('shoot');
  }
  function setPower(v) {
    W.power = Math.max(0, Math.min(100, Math.round(v))); $('power').value = W.power; $('aim').textContent = `力道 ${W.power}`; Wallet.save();
  }
  $('power').oninput = e => setPower(+e.target.value);
  $('less').onclick = () => setPower(W.power - 1); $('more').onclick = () => setPower(W.power + 1);
  document.querySelectorAll('[data-power]').forEach(b => { b.onclick = () => { setPower(+b.dataset.power); Sound.play('tap'); }; });
  $('fire').onclick = () => { Sound.play('tap'); setFire(!firing); };
  const priceText = () => { $('price').textContent = `每顆 ${W.price} 枚`; };
  $('price').onclick = () => { W.price = PRICES[(PRICES.indexOf(W.price) + 1) % PRICES.length]; Wallet.save(); Sound.play('tap'); priceText(); };

  let acc = 0;
  function advance(dt, now) {
    acc += dt;
    while (acc >= P.DT) {
      acc -= P.DT;
      if (firing) { gap -= P.DT; if (gap <= 0) { gap += P.FIRE_GAP; shoot(); } }
      wasHot = g.hot > 0 || wasHot && !!g.draw;
      g.step();
    }
    if (tense && g.draw && g.draw.t > g.draw.len * .3) { tense = false; Sound.play('tense'); say('聽牌了！', 3000); }
    for (const e of g.take()) handle(e, now);
    if (!firing && !g.balls.length && !g.queue.length && !g.draw && !g.big && !Wallet.can(1) && !document.querySelector('dialog[open]')) Main.broke();
  }
  function loop(now) {
    if (!on) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!document.querySelector('dialog[open]')) advance(dt, now);
    if (now > sayUntil) $('ballSay').textContent = '';
    draw(now);
    requestAnimationFrame(loop);
  }
  return {
    open() { on = true; last = performance.now(); setPower(W.power); if (!PRICES.includes(W.price)) W.price = 1; priceText(); if (!g.balls.length) say('調好力道，按「開始發射」', 5000); requestAnimationFrame(loop); },
    close() { on = false; setFire(false); },
    // 測試用
    game: g, advance,
  };
})();
