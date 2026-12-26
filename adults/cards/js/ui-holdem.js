// 德州撲克的畫面與流程。座位 0 是玩家，1 到 3 是電腦。
{
  const BUY = 1000, BOTS = [null, { id: 'fox', name: '阿狐' }, { id: 'owl', name: '夜老師' }, { id: 'bear', name: '大熊' }];
  const LINES = {
    fox: { win: ['騙到你了吧', '輕鬆輕鬆'], sad: ['哼，算你厲害', '運氣而已'] },
    owl: { win: ['都算好了', '機率站我這'], sad: ['不合理啊', '我再想想'] },
    bear: { win: ['嘿嘿，有蜂蜜', '跟就對了'], sad: ['肚子餓了', '早知道不跟'] },
  };
  const pick = a => a[Math.floor(Math.random() * a.length)], name = s => s ? BOTS[s].name : '你';
  let t, reads, moves, start, seats, shown, badges;

  $('seats').innerHTML = [1, 2, 3].map(s => `<div class="seat"><p class="say"></p><img src="img/${BOTS[s].id}-ok.webp" alt=""><div class="plate"><b>${BOTS[s].name}</b><span></span></div></div>`).join('');
  $('bets').innerHTML = [1, 2, 3].map(() => '<div><div class="cards"></div><p></p></div>').join('');
  seats = [null, ...$('seats').children];
  const spots = [null, ...$('bets').children];
  const mood = (s, m, say = '') => { seats[s].querySelector('img').src = `img/${BOTS[s].id}-${m}.webp`; seats[s].querySelector('.say').textContent = say; };
  const msg = (text = '', good) => { $('heMsg').textContent = text; $('heMsg').classList.toggle('good', !!good); };
  const chip = n => `<i class="chip" style="background-image:url(img/chip-${n >= 500 ? 500 : n >= 100 ? 100 : n >= 50 ? 50 : 10}.webp)"></i>${fmt(n)}`;

  function draw() {
    const me = t.players[0], over = t.phase === 'over';
    showMoney(save.money - start + me.stack);
    for (const s of [1, 2, 3]) {
      const p = t.players[s], e = seats[s], [cards, line] = spots[s].children;
      e.querySelector('.plate span').textContent = p.stack || over ? fmt(p.stack) : '全下';
      e.classList.toggle('turn', t.phase === 'act' && t.turn === s); e.classList.toggle('out', p.folded);
      e.querySelector('.btn')?.remove(); if (t.button === s) { const b = el('i', 'btn', 'D'); b.title = '莊家位置'; e.querySelector('.plate').append(b); }
      showCards(cards, p.folded ? [] : p.hole.map(c => shown ? c : null));
      line.innerHTML = badges[s] ? `<span>${badges[s]}</span>` : p.bet && !over ? chip(p.bet) : '';
    }
    $('pot').textContent = fmt(over && t.result ? t.result.total : t.pot);
    const board = $('board'); board.querySelectorAll('.slot').forEach(x => x.remove());
    showCards(board, t.board); for (let i = t.board.length; i < 5; i++) board.append(el('div', 'slot'));
    showCards($('myCards'), me.hole); $('myCards').style.opacity = me.folded ? .45 : 1;
    $('myChips').textContent = me.stack || over ? '桌上 ' + fmt(me.stack) : '全下'; if (t.button === 0) { const b = el('i', 'btn', 'D'); b.title = '莊家位置'; $('myChips').append(b); }
    $('myBet').innerHTML = me.bet && !over ? chip(me.bet) : '';
    $('myHand').textContent = me.folded ? '已棄牌' : t.board.length || me.hole[0] >> 2 === me.hole[1] >> 2 ? Cards.handName([...me.hole, ...t.board]) : '起手牌';
    $('heHint').disabled = !(t.phase === 'act' && t.turn === 0);
  }
  const idle = text => $('heCtl').replaceChildren(el('p', '', text));

  async function hand() {
    for (const s of [1, 2, 3]) { if (!t.players[s].stack) t.players[s].stack = BUY; mood(s, 'ok'); }
    if (!t.players[0].stack) t.players[0].stack = Math.min(BUY, save.money);
    start = t.players[0].stack; moves = {}; badges = []; shown = false; speed = 1; msg();
    for (const box of [$('board'), $('myCards'), ...spots.slice(1).map(x => x.firstChild)]) box.replaceChildren();
    t.start(); draw(); idle('發牌中'); Sound.play('card'); await wait(700);
    await loop();
  }

  async function loop() {
    while (t.phase !== 'over') {
      if (t.phase === 'act' && t.turn === 0) { draw(); Sound.play('turn'); choose(); return; }
      if (t.phase === 'act') {
        const s = t.turn; draw(); idle(t.players[0].folded ? '看他們打完' : `${name(s)}在想`); await wait(500 + Math.random() * 500);
        const d = AI.decide(AI.view(t, s, reads, moves), AI.STYLES[BOTS[s].id]);
        apply(d.move, d.to); await wait(350);
      } else if (t.phase === 'street') {
        if (t.runout && !shown) { shown = true; draw(); Sound.play('card'); await wait(1000); }
        await wait(300); badges = []; t.street(); draw(); Sound.play('card'); await wait(shown ? 1100 : 700);
      } else await finish();
    }
  }
  function apply(m, to) {
    const pre = !t.board.length, bet = t.current > 0, r = t.act(m, to), s = r.seat;
    if (pre && r.move !== 'check') moves[s] = r.move;
    if (s) {
      const text = r.allin ? '全下！' : { fold: '棄牌', check: '過牌', call: '跟注', raise: bet ? `加到 ${fmt(r.bet)}` : `下注 ${fmt(r.bet)}` }[r.move];
      mood(s, 'ok', text); setTimeout(() => { const e = seats[s].querySelector('.say'); if (e.textContent === text) e.textContent = ''; }, 1800);
    }
    Sound.play(r.move === 'fold' ? 'card' : r.move === 'check' ? 'turn' : 'chip'); draw();
  }

  async function finish() {
    const r = t.settle(), me = t.players[0], net = me.stack - start; speed = 1; shown = r.show; badges = [];
    if (r.show) for (const p of t.live) if (p.seat) badges[p.seat] = Cards.handName([...p.hole, ...t.board]);
    draw();
    const top = r.winners.reduce((a, b) => r.won[b] > r.won[a] ? b : a), w = t.players[top];
    if (r.show) {
      const five = new Set(Cards.best([...w.hole, ...t.board]).map(String));
      for (const e of document.querySelectorAll('#he .felt .card')) { const k = e.dataset.k; if (k !== 'x') e.classList.add(five.has(k) ? 'hot' : 'dim'); }
    }
    const with_ = r.show ? `用${Cards.handName([...w.hole, ...t.board])}` : '';
    msg(r.winners.length === 1 ? `${name(top)}${with_}贏得 ${fmt(r.won[top])}` : r.winners.map(s => `${name(s)}拿 ${fmt(r.won[s])}`).join('，'), r.won[0] > 0);
    for (const s of [1, 2, 3]) if (r.won[s]) mood(s, 'win', pick(LINES[BOTS[s].id].win)); else if (!t.players[s].folded) mood(s, 'sad', pick(LINES[BOTS[s].id].sad));
    Sound.play(r.won[0] ? 'win' : me.folded ? 'chip' : 'lose');
    t.players.forEach((p, s) => { reads[s].hands++; if (moves[s] === 'raise') reads[s].raised++; if (moves[s] === 'call') reads[s].called++; });
    save.money += net; save.he.n++; save.he.net += net; if (r.won[0]) { save.he.won++; save.he.best = Math.max(save.he.best, r.won[0]); } store();
    start = me.stack; showMoney(); await refill();
    const spare = Math.min(BUY - me.stack, save.money - me.stack), kids = [button('下一局', () => flow(hand), 'main')];
    if (me.stack && spare > 0) kids.unshift(button(`補到 ${fmt(me.stack + spare)}`, e => { me.stack += spare; start = me.stack; $('myChips').textContent = '桌上 ' + fmt(me.stack); Sound.play('chip'); e.target.disabled = true; }));
    $('heCtl').replaceChildren(el('p', '', me.stack ? `這局${net > 0 ? `淨贏 ${fmt(net)}` : net < 0 ? `淨輸 ${fmt(-net)}` : '不輸不贏'}` : '桌上的代幣輸光了，下一局會重新帶入'), row(...kids));
  }

  function choose() {
    const o = t.options(), mine = (m, to) => flow(async () => { msg(); if (m === 'fold') speed = .4; apply(m, to); idle(''); await wait(350); await loop(); });
    const all = o.toCall === t.players[0].stack;
    $('heCtl').replaceChildren(row(
      button('棄牌', () => mine('fold'), '', !o.toCall),
      button(!o.toCall ? '過牌' : all ? `全下 ${fmt(o.toCall)}` : `跟注 ${fmt(o.toCall)}`, () => mine('call'), 'main'),
      button(t.current ? '加注' : '下注', () => sizing(o, mine), '', !o.canRaise)));
  }
  function sizing(o, mine) {
    const me = t.players[0], word = t.current ? '加到' : '下注', after = t.pot + o.toCall;
    const clamp = v => v >= o.max ? o.max : Math.max(o.min, Math.round(v / 10) * 10);
    const range = el('input'), ok = button('', () => mine('raise', value()), 'main');
    Object.assign(range, { type: 'range', id: 'raiseTo', min: 0, max: Math.ceil((o.max - o.min) / 10), step: 1, value: 0 }); range.setAttribute('aria-label', '金額');
    const value = () => Math.min(o.max, o.min + range.value * 10);
    const show = () => { ok.textContent = value() === o.max ? `全下 ${fmt(o.max)}` : `${word} ${fmt(value())}`; range.setAttribute('aria-valuetext', ok.textContent); };
    const set = v => { range.value = Math.ceil((clamp(v) - o.min) / 10); show(); };
    range.addEventListener('input', show); show();
    const slide = row(range, ok); slide.classList.add('slide');
    $('heCtl').replaceChildren(slide, row(button('返回', choose), button('半池', () => set(me.bet + o.toCall + after / 2)), button('滿池', () => set(me.bet + o.toCall + after)), button('全下', () => set(o.max))));
    range.focus({ preventScroll: true });
  }

  $('heHint').addEventListener('click', () => {
    const v = AI.view(t, 0, reads, moves), eq = Cards.equity(v.hole, v.board, v.cuts, 1500), pct = Math.round(eq * 100);
    const need = Math.round(v.toCall / (v.pot + v.toCall) * 100), fair = 100 / (v.cuts.length + 1);
    const strong = pct > Math.max(fair * 1.45, 40) + v.raises * 7 && v.canRaise;
    const tip = strong ? t.current ? '加注' : '下注' : !v.toCall ? '過牌' : pct >= need + 3 ? '跟注' : '棄牌';
    msg(`勝率約 ${pct}%${v.toCall ? `，跟注需 ${need}%` : ''}。建議${tip}`);
  });

  $('goHe').addEventListener('click', async () => {
    await refill(); go('he');
    t = new Holdem.Table([Math.min(BUY, save.money), BUY, BUY, BUY]); t.button = Math.floor(Math.random() * 4); reads = t.players.map(AI.newRead);
    current = {
      busy: () => t.phase !== 'over' && !t.players[0].folded,
      leaveText: () => `現在離開就算棄牌，已經下的 ${fmt(t.players[0].put)} 枚代幣拿不回來。`,
      quit: () => { const p = t.players[0]; if (t.phase === 'over') return; save.he.n++; save.he.net += p.stack - start; save.money += p.stack - start; store(); },
    };
    flow(hand);
  });
}
