// 大廳、兌獎處與共用的小東西。
const Main = (() => {
  const $ = id => document.getElementById(id), W = Wallet.data;
  const PRIZES = [
    ['soda', '彈珠汽水', 300], ['pinwheel', '風車', 600], ['fish', '金魚一袋', 1000], ['mask', '狐狸面具', 2000],
    ['bear', '小熊玩偶', 3500], ['gacha', '扭蛋機', 6000], ['dragon', '小龍玩偶', 10000], ['wheel', '一座摩天輪', 20000],
  ];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cheerTimer;

  // 掉代幣
  function rain(n) {
    if (calm || !document.body.animate) return;
    for (let i = 0; i < n; i++) {
      const m = new Image(); m.src = 'img/coin.webp'; m.alt = '';
      m.style.cssText = `position:fixed;left:${10 + Math.random() * 80}%;top:-60px;width:${34 + Math.random() * 22}px;pointer-events:none;z-index:4`;
      document.body.append(m);
      m.animate([{ transform: 'none' }, { transform: `translate(${(Math.random() - .5) * 90}px, ${innerHeight + 120}px) rotate(${(Math.random() - .5) * 300}deg)` }], { duration: 1100 + Math.random() * 900, delay: Math.random() * n * 22, easing: 'cubic-bezier(.45,0,.9,.6)', fill: 'backwards' }).onfinish = () => m.remove();
    }
  }
  function cheer(title, text, ms = 2200, coins = 0) {
    const box = $('cheer'), card = box.firstElementChild;
    box.hidden = true; card.children[0].textContent = title; card.children[1].textContent = text; void box.offsetWidth; box.hidden = false;
    clearTimeout(cheerTimer); cheerTimer = setTimeout(() => { box.hidden = true; }, ms);
    if (coins) rain(coins);
  }
  function broke() { if (!$('broke').open) $('broke').showModal(); }
  function refill() { $('broke').close(); if (!Wallet.can(Slots.BETS[0])) { Wallet.add(Wallet.REFILL); Sound.play('win'); rain(12); } }
  $('refill').onclick = refill;
  $('broke').addEventListener('close', refill); // 按返回鍵關掉也一樣送

  function prizes() {
    $('goods').replaceChildren(...PRIZES.map(([id, name, cost]) => {
      const own = W.prizes.includes(id), el = document.createElement('article');
      el.className = own ? 'own' : '';
      el.innerHTML = `<img src="img/prize-${id}.webp" alt=""><b>${name}</b>` + (own ? '<strong>已收藏</strong>' : `<button type="button">${cost.toLocaleString('zh-TW')} 枚</button>`);
      const b = el.querySelector('button');
      if (b) {
        b.disabled = !Wallet.can(cost); b.setAttribute('aria-label', `用 ${cost} 枚換${name}`);
        b.onclick = () => {
          if (!Wallet.can(cost)) return;
          Wallet.add(-cost); W.prizes.push(id); Wallet.save(); prizes();
          if (W.prizes.length === PRIZES.length) { cheer('夜市之王！', '八件獎品全部收齊', 4000, 80); Sound.play('big'); }
          else { cheer(name, '帶回家了！', 1800, 14); Sound.play('win'); }
        };
      }
      return el;
    }));
  }
  function hall() {
    const mine = PRIZES.filter(p => W.prizes.includes(p[0]));
    $('have').textContent = `收藏 ${mine.length}／${PRIZES.length}`;
    $('shelf').innerHTML = (mine.length ? mine.slice(-4) : PRIZES.slice(0, 3)).map(p => `<img src="img/prize-${p[0]}.webp" alt="">`).join('');
  }

  // 說明
  const pct = x => `${Math.round(x * 100)}%`;
  $('pays').innerHTML = Object.entries(Slots.SYMBOLS).filter(e => e[1].pay).sort((a, b) => b[1].pay - a[1].pay).map(([k, s]) => `<div><img src="img/${k}.webp" alt="">${s.name}<b>${s.pay} 倍</b></div>`).join('');
  $('slotHelp').onclick = () => {
    if (!$('slotOdds').textContent) { // 三個滾輪的每一種停法都數一遍
      let hit = 0, over = 0, free = 0, n = Slots.N;
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let c = 0; c < n; c++) { const e = Slots.evaluate([a, b, c]); hit += e.times > 0; over += e.times > 1; free += e.free; }
      const all = n ** 3;
      $('slotOdds').textContent = `每次轉有 ${pct(hit / all)} 會中，其中一半左右只是拿回本錢；真的賺到的約 ${pct(over / all)}。免費轉約 ${Math.round(all / free)} 次一次，中間線 777 是 ${all.toLocaleString('zh-TW')} 次一次。長期平均每押 100 枚拿回約 96 枚，善用保留可以略高於 100。結果在拉下去時就隨機決定，提早按停不會改變結果。`;
    }
    $('odds').showModal(); $('odds').scrollTop = 0;
  };
  const R = Pachinko.REWARD, O = Pachinko.ODDS;
  $('ballPays').innerHTML = [['紅色抽獎洞', `${R.start} 倍，加抽獎一次`], ['黃色小洞', `${R.side} 倍`], ['大獎口', `每顆 ${R.big} 倍，共 ${Pachinko.ROUNDS} 回，每回約 ${Pachinko.ROUND_BALLS} 顆`]].map(r => `<div>${r[0]}<b>${r[1]}</b></div>`).join('');
  $('ballOdds').textContent = `平時每次抽獎中大獎的機率是 1/${O.normal}，連莊模式是 1/${O.hot}，維持 ${O.hotSpins} 次。大獎有一半會進連莊。模擬十萬顆球的平均：打左邊每 100 枚拿回約 100 枚，打中間約 92 枚。力道太小退回來的球不收代幣。`;
  $('ballHelp').onclick = () => $('rules').showModal();
  document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });

  const soundText = () => { $('sound').textContent = Sound.on ? '聲音開' : '聲音關'; $('sound').setAttribute('aria-pressed', Sound.on); };
  $('sound').onclick = () => { Sound.toggle(); soundText(); };

  // 換頁
  const views = { slots: SlotsView, pachinko: PachinkoView };
  let now = null;
  function route() {
    const to = ['slots', 'pachinko', 'prizes'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'hall';
    if (to === now) return;
    views[now]?.close(); now = to;
    for (const id of ['hall', 'slots', 'pachinko', 'prizes']) $(id).hidden = id !== to;
    $('back').hidden = to === 'hall'; menuLink();
    $('cheer').hidden = true; document.querySelectorAll('dialog[open]').forEach(d => d.close());
    if (to === 'hall') hall(); if (to === 'prizes') prizes();
    views[to]?.open();
  }
  const hasMenu = /\/arcade(\/|$)/.test(location.pathname); // 單獨發布時沒有選單，連結就不顯示
  const menuLink = () => { $('allGames').hidden = !(hasMenu && now === 'hall'); };

  $('back').onclick = () => { location.hash = '#hall'; };
  addEventListener('hashchange', route);
  Wallet.show(); soundText();
  setTimeout(route); // 等這個檔案都載入完
  return { cheer, rain, broke };
})();
