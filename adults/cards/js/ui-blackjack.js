// 21 點的畫面與流程。
{
  const { Game, total, natural, advise } = Blackjack;
  const NAMES = { hit: '要牌', stand: '停牌', double: '加倍', split: '分牌' };
  const RESULT = { bust: '爆牌', lose: '輸', push: '平手', win: '贏', blackjack: '21 點！' };
  let g, bet = 50;

  const cat = (mood, say = '') => { $('cat').src = `img/cat-${mood}.webp`; $('catSay').textContent = say; };
  const msg = (t = '', good) => { $('bjMsg').textContent = t; $('bjMsg').classList.toggle('good', !!good); };
  const points = cs => { const t = total(cs); return t.soft && t.sum < 21 ? `${t.sum - 10} / ${t.sum}` : t.sum; };

  function draw() {
    showMoney(g.money);
    const hide = g.phase === 'insurance' || g.phase === 'play';
    let added = showCards($('dealerCards'), g.dealer.map((c, i) => hide && i === 1 ? null : c));
    $('dealerSum').textContent = g.dealer.length ? hide ? Blackjack.value(g.dealer[0]) : total(g.dealer).sum : '';
    const box = $('hands'); box.dataset.n = g.hands.length;
    if (!g.hands.length) { // 下注中
      const s = el('p', 'stack'); s.innerHTML = `<i class="chip" style="background-image:url(img/chip-50.webp)"></i>下注 ${fmt(bet)}`; box.replaceChildren(s); return added;
    }
    box.querySelector('.stack')?.remove();
    while (box.children.length > g.hands.length) box.lastChild.remove();
    g.hands.forEach((h, i) => {
      let e = box.children[i];
      if (!e) { e = el('div', 'hand'); e.append(el('div', 'cards'), el('b', 'sum'), el('span', 'bet')); box.append(e); }
      added += showCards(e.children[0], h.cards);
      e.children[1].textContent = natural(h) ? '21 點' : points(h.cards);
      e.children[2].textContent = h.outcome && g.hands.length > 1 ? `${RESULT[h.outcome]}　${fmt(h.bet)}` : `下注 ${fmt(h.bet)}`;
      e.classList.toggle('on', g.phase === 'play' && g.hands.length > 1 && i === g.active);
    });
    return added;
  }

  // 下注：上一局的牌留在桌上，按發牌才收走。
  function betting() {
    const max = save.money; bet = Math.min(Math.max(bet, MIN_BET), Math.floor(max / 10) * 10);
    const chips = row(...[10, 50, 100, 500].map(n => {
      const b = button('', () => { Sound.play('chip'); bet = cleared ? n : bet + n; cleared = false; clearTable(); betting(); }, '', (cleared ? 0 : bet) + n > max);
      b.innerHTML = `<img src="img/chip-${n}.webp" alt="加 ${n}">`; return b;
    })); chips.classList.add('chips');
    $('bjCtl').replaceChildren(chips, row(
      button('重新下注', () => { cleared = true; clearTable(); betting(); }),
      button(cleared ? '先放籌碼' : `發牌　${fmt(bet)}`, () => flow(round), 'main', cleared)));
    if (cleared) { const s = $('hands').querySelector('.stack'); if (s) s.textContent = '點籌碼來下注'; }
  }
  let cleared = false;
  const clearTable = () => { g.next(); msg(); cat('ok', '請下注'); draw(); };

  function playing() {
    const b = m => button(NAMES[m], () => flow(() => move(m)), m === 'hit' || m === 'stand' ? 'main' : '', !g.can(m));
    $('bjCtl').replaceChildren(row(b('hit'), b('stand')), row(b('double'), b('split'), button('提示', () => {
      msg('建議' + NAMES[advise(g.hand.cards, g.dealer[0], m => g.can(m))]);
    })));
  }
  const idle = text => $('bjCtl').replaceChildren(el('p', '', text));

  async function round() {
    if (g.phase !== 'bet') g.next();
    msg(); showCards($('dealerCards'), []); $('hands').replaceChildren();
    const shuffled = g.deal(bet); idle('發牌中'); cat('ok', shuffled ? '洗好牌了' : '');
    draw(); Sound.play('card'); await wait(650);
    if (g.phase === 'insurance') {
      if (g.canInsure()) {
        msg('要買保險嗎？'); const cost = Math.floor(bet / 2);
        const p = el('p', '', `花 ${fmt(cost)}，莊家剛好 21 點就賠 ${fmt(cost * 2)}。長期來說不划算。`);
        const pick = yes => flow(async () => { g.insure(yes); msg(); draw(); await next(); });
        $('bjCtl').replaceChildren(p, row(button('不用', () => pick(false), 'main'), button(`買保險　${fmt(cost)}`, () => pick(true))));
        return;
      }
      g.insure(false);
    }
    await next();
  }
  async function move(m) {
    msg(); g.play(m); Sound.play(m === 'stand' ? 'chip' : 'card'); draw();
    if (g.phase !== 'play') idle(''); else playing();
    await wait(g.phase === 'play' ? 0 : 450); await next();
  }
  async function next() {
    if (g.phase === 'play') { playing(); return; }
    idle('貓莊家開牌'); draw(); Sound.play('card'); await wait(700);
    while (g.dealerStep()) { draw(); Sound.play('card'); await wait(700); }
    const r = g.settle(), n = r.net, one = g.hands.length === 1 && g.hands[0].outcome;
    save.money = g.money; save.bj.n++; save.bj.net += n; if (n > 0) save.bj.won++; store(); draw();
    const why = one === 'bust' ? '爆牌了，' : one === 'blackjack' ? '21 點！' : r.dealerBlackjack ? '莊家 21 點，' : r.dealer > 21 ? '莊家爆牌，' : '';
    msg(why + (n > 0 ? `贏 ${fmt(n)}` : n < 0 ? `輸 ${fmt(-n)}` : '不輸不贏'), n > 0);
    cat(n > 0 ? 'sad' : n < 0 ? 'win' : 'ok', n > 0 ? '手氣不錯嘛' : n < 0 ? '承讓了' : '打平');
    Sound.play(n > 0 ? 'win' : n < 0 ? 'lose' : 'chip');
    await refill(); g.money = save.money; showMoney(); cleared = false; betting();
  }

  $('goBj').addEventListener('click', async () => {
    await refill(); go('bj'); g = new Game(save.money); cleared = false;
    current = {
      busy: () => ['play', 'insurance', 'dealer'].includes(g.phase),
      leaveText: () => `現在離開，已經下的 ${fmt(save.money - g.money)} 枚代幣拿不回來。`,
      quit: () => { if (current.busy()) { save.bj.n++; save.bj.net += g.money - save.money; save.money = g.money; store(); } },
    };
    betting(); clearTable();
  });
}
