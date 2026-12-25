// 冰果室、選關、過關與存檔。
(() => {
  const $ = id => document.getElementById(id), KEY = 'fruit.save', N = LEVELS.length;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const save = { stars: Array(N).fill(0), items: { fork: 2, bomb: 2, mix: 2 }, easy: false, seen: [] };
  try { const s = JSON.parse(localStorage.getItem('adults.' + KEY)); if (s) { s.stars?.slice(0, N).forEach((v, i) => { save.stars[i] = v; }); Object.assign(save.items, s.items); save.easy = !!s.easy; save.seen = s.seen || []; } } catch {}
  const hasMenu = /\/fruit(\/|$)/.test(location.pathname); // 單獨發布時沒有大人選單，連結就不顯示
  if (/\/adults\//.test(document.referrer)) $('allGames').href = '../index.html'; // 從大人選單來的，就回大人選單
  const store = () => { try { localStorage.setItem('adults.' + KEY, JSON.stringify(save)); } catch {} };

  // 佈置：需要的星星、名稱、在場景裡的位置（百分比：左、上、寬）
  const DECO = [
    ['lantern', 5, '一串燈籠', 9, 38, 82], ['plant', 11, '大盆栽', .6, 64, 18], ['cat', 18, '招牌貓', 71.6, 59.4, 17], ['juicer', 26, '果汁機', 15, 58.8, 16],
    ['dog', 35, '看店的小狗', 26.2, 80, 18], ['icer', 45, '剉冰機', 60.6, 56, 13], ['bike', 57, '腳踏車', 56, 79.2, 33], ['rainbow', 72, '一道彩虹', 0, 4, 100],
  ];
  const ITEM = { fork: '叉子', bomb: '榴槤', mix: '攪拌' };
  const TIPS = {
    swap: [['orange', 'orange', 'orange'], '三個連成一線', '滑動水果，跟旁邊的交換。三個一樣就會消除。'],
    cane: [['melon', 'melon', 'melon', 'melon', '>', 'v'], '四個變甘蔗', '點一下甘蔗，清掉一整排。也可以拿它跟旁邊交換。'],
    leaf: [['leaf1', 'leaf2'], '掃落葉', '在落葉上面消除水果，葉子就會掃掉。疊兩層的要掃兩次。'],
    box: [['box1', 'box2'], '打開木箱', '在木箱旁邊消除水果，箱子就會打開。上鎖的要兩次。'],
    bee: [['guava', 'guava', 'guava', 'guava', '>', 'bee'], '方塊變蜜蜂', '四個排成方塊就有蜜蜂，牠會自己飛去幫忙。'],
    chick: [['chick'], '送小雞回家', '把小雞下面的水果消掉，讓牠走到最底下。'],
    bomb: [['pine', 'pine', 'pine', '>', 'bomb'], '轉角變榴槤', '排成 L 或 T 的形狀就有榴槤，會炸開一大圈。'],
    ice: [['grape', 'grape', 'grape', 'grape', 'grape', '>', 'ice'], '五個變彩虹剉冰', '拿剉冰跟一種水果交換，那種水果會全部消掉。兩個道具換在一起更厲害。'],
    net: [['net'], '解開網子', '網子裡的水果不能移動，讓它跟別人連成一線就能解開。'],
  };
  const PRAISE = [, , '好甜！', '多汁！', '大豐收！', '水果大爆炸！'];
  const pic = n => `<img src="img/${n}.webp" alt="">`;
  const decoPic = id => id === 'lantern' ? 'img/lamp.webp' : `img/deco-${id}.webp`;
  const total = () => save.stars.reduce((a, b) => a + b, 0), opened = () => { const i = save.stars.indexOf(0); return i < 0 ? N - 1 : i; };

  let page = 'home', level = 0, game = null, live = 0, busy = false, arm = null, left = {}, extra = 0, gave = false, idle, oldDeco = DECO.filter(d => d[1] <= total()).map(d => d[0]);

  // ---- 換頁 ----
  function show(p) {
    page = p; ['home', 'levels', 'game'].forEach(id => { $(id).hidden = id !== p; });
    $('back').hidden = p === 'home'; $('back').textContent = p === 'game' ? '選關' : '冰果室'; $('allGames').hidden = !(hasMenu && p === 'home');
    $('where').textContent = p === 'game' ? `第 ${level + 1} 關` : '';
    if (p !== 'game') { live++; game = null; clearTimeout(idle); }
    View.run(p === 'game');
    if (p === 'home') home(); if (p === 'levels') levels();
  }
  function home() {
    const sum = total(), got = DECO.filter(d => d[1] <= sum), next = DECO.find(d => d[1] > sum), done = save.stars.every(Boolean);
    const img = ([id, , , x, y, w]) => `<img src="img/deco-${id}.webp" alt="" style="left:${x}%;top:${y}%;width:${w}%"${oldDeco.includes(id) ? '' : ' class="new"'}>`;
    const full = n => `<img src="img/${n}.webp" alt="" style="inset:0;width:100%">`;
    $('shop').innerHTML = full('sky') + got.filter(d => d[0] === 'rainbow').map(img).join('') + full('shop') + got.filter(d => d[0] !== 'rainbow').map(img).join('');
    oldDeco = got.map(d => d[0]);
    $('total').textContent = `${sum} 顆星`; $('nextText').textContent = next ? `再 ${next[1] - sum} 顆，店裡多${next[2]}` : '冰果室佈置完成！';
    $('nextImg').src = next ? decoPic(next[0]) : 'img/star.webp';
    $('play').textContent = done ? '再玩一關' : `開始第 ${opened() + 1} 關`;
    $('mode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.easy === '1') === save.easy)));
  }
  function levels() {
    $('list').innerHTML = LEVELS.map((_, i) => {
      const s = save.stars[i], ok = i <= opened();
      return `<li><button type="button" data-n="${i}" aria-label="第 ${i + 1} 關${s ? `，${s} 顆星` : ''}"${ok ? '' : ' disabled'}${ok && !s ? ' class="now"' : ''}><b>${i + 1}</b>${s ? `<i>${pic('star').repeat(s)}</i>` : ''}</button></li>`;
    }).join('');
    $('list').querySelector('.now')?.scrollIntoView({ block: 'center' });
  }

  // ---- 玩一關 ----
  function start(n) {
    level = n; show('game'); const me = ++live;
    game = new Core.Game(LEVELS[n]); extra = 0; gave = false; busy = false; setArm(null); left = { ...game.left }; View.speed = 1;
    const keys = Object.keys(left), icon = k => k === 'box' ? 'box1' : k === 'leaf' ? 'leaf1' : k === 'chick' ? 'chick' : View.FRUIT[k];
    const label = k => ({ box: '木箱', leaf: '落葉', chick: '小雞' }[k] || ['橘子', '西瓜', '芭樂', '葡萄', '鳳梨', '火龍果'][k]);
    $('goals').className = keys.length > 3 ? 'many' : '';
    $('goals').innerHTML = keys.map(k => `<li data-k="${k}"><img src="img/${icon(k)}.webp" alt="${label(k)}"><b>${left[k]}</b></li>`).join('');
    counts(); $('say').textContent = '';
    View.load(game, {
      ready: () => !busy && page === 'game' && live === me, goal, chain, say,
      swap: (a, b) => go(() => game.swap(a, b)), tap: i => go(() => game.tap(i)), use,
    });
    const tip = LEVELS[n].tip;
    if (tip && !save.seen.includes(tip)) { save.seen.push(tip); store(); showTip(tip); }
    think();
  }
  function showTip(k) {
    const [pics, title, text] = TIPS[k];
    $('tip').querySelector('.show').innerHTML = pics.map(p => p === '>' ? '<i></i>' : pic(p)).join('');
    $('tip').querySelector('h2').textContent = title; $('tip').querySelector('p').textContent = text; $('tip').showModal();
  }
  const limit = () => LEVELS[level].moves + extra;
  function counts() {
    const rest = limit() - game.used;
    $('moves').firstElementChild.textContent = save.easy ? '已走' : '剩下'; $('moves').lastElementChild.textContent = save.easy ? game.used : Math.max(0, rest);
    $('moves').className = !save.easy && rest <= 5 ? 'low' : '';
    document.querySelectorAll('#items button').forEach(b => { const n = save.items[b.dataset.item]; b.lastElementChild.textContent = n; b.disabled = !n; b.setAttribute('aria-pressed', String(arm === b.dataset.item)); });
  }
  function goal(k, i) {
    if (!(left[k] > 0)) return;
    left[k]--;
    const li = $('goals').querySelector(`[data-k="${k}"]`), b = li.querySelector('b'), im = li.querySelector('img');
    b.textContent = left[k] || '完成'; li.className = left[k] ? '' : 'ok'; void li.offsetWidth; li.classList.add('bump');
    if (calm || document.querySelectorAll('.fly').length > 9) return;
    const a = View.spot(i), r = im.getBoundingClientRect(), m = new Image(a.size, a.size); m.src = im.src; m.alt = ''; m.className = 'fly'; document.body.append(m);
    const x0 = a.x - a.size / 2, y0 = a.y - a.size / 2, x1 = r.left + r.width / 2 - a.size / 2, y1 = r.top + r.height / 2 - a.size / 2;
    m.animate([{ transform: `translate(${x0}px,${y0}px)` }, { transform: `translate(${x0 + (x1 - x0) * .3}px,${y0 + 20}px) scale(1.15)`, offset: .3 }, { transform: `translate(${x1}px,${y1}px) scale(${r.width / a.size})` }], { duration: 520, easing: 'ease-in' }).onfinish = () => m.remove();
  }
  function say(t) { const p = $('say'); p.textContent = ''; void p.offsetWidth; p.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => { p.textContent = ''; }, 1000); }
  function chain(n) { if (n >= 2) say(PRAISE[Math.min(n, 5)]); }
  function think() { clearTimeout(idle); idle = setTimeout(() => { if (page === 'game' && !busy && !document.querySelector('dialog[open]')) View.hint(game.moves()[0]); if (page === 'game') think(); }, 6000); }

  async function go(run) {
    if (busy || !game) return false;
    const r = run(); if (!r) return false;
    const me = live, on = () => live === me; busy = true; clearTimeout(idle); counts();
    await View.play(r.steps, on);
    if (!on()) return true;
    if (r.ok && game.done) await finish(on);
    else if (!save.easy && game.used >= limit()) lose();
    else { busy = false; think(); }
    return true;
  }
  function use(i) {
    const k = arm;
    const r = k === 'fork' ? game.fork(i) : game.plant(i);
    if (!r) { Sound.play('no'); return; }
    setArm(null); save.items[k]--; store(); go(() => r);
  }
  function setArm(k) { arm = k; if (game) { View.arm(!!k); counts(); } }

  async function finish(on) {
    const used = game.used, s = Core.stars(LEVELS[level], used), old = save.stars[level], before = total();
    save.stars[level] = Math.max(old, s);
    let gift = null; if (!old) { gift = Object.keys(ITEM)[level % 3]; save.items[gift]++; }
    store(); setArm(null); // 先存檔，看表演時關掉也不會不見
    say('過關！'); Sound.play('win'); View.confetti();
    await View.play(game.party(Math.max(0, limit() - used)), on);
    View.speed = 1; if (!on()) return;
    const deco = DECO.filter(d => d[1] > before && d[1] <= total()), l = LEVELS[level], rest = Math.max(0, l.moves - used);
    $('win').querySelector('.stars').innerHTML = [1, 2, 3].map(k => `<img src="img/star${k <= s ? '' : '0'}.webp" alt=""${k <= s ? ' class="on"' : ''}>`).join('');
    $('win').querySelector('h2').textContent = `第 ${level + 1} 關過關！`;
    $('winText').textContent = s === 3 ? `用了 ${used} 步，滿分！` : `用了 ${used} 步。${l.moves - l.star3} 步以內就有三顆星。`;
    $('gift').innerHTML = (gift ? `<p>${pic(gift)}送你一個「${ITEM[gift]}」</p>` : '') + deco.map(d => `<p><img src="${decoPic(d[0])}" alt="">冰果室多了${d[2]}</p>`).join('');
    $('onward').textContent = level + 1 < N ? '下一關' : '回冰果室'; $('win').showModal();
  }
  function lose() {
    Sound.play('lose'); $('five').hidden = gave;
    $('lose').querySelector('p').textContent = '還差 ' + Object.entries(left).filter(e => e[1] > 0).map(([k, n]) => `${n} ${{ box: '個木箱', leaf: '層落葉', chick: '隻小雞' }[k] || '顆' + ['橘子', '西瓜', '芭樂', '葡萄', '鳳梨', '火龍果'][k]}`).join('、') + '。';
    $('lose').showModal();
  }

  // ---- 按鈕 ----
  $('play').onclick = () => start(opened());
  $('toLevels').onclick = () => show('levels'); $('toHome').onclick = () => show('home');
  $('back').onclick = () => show(page === 'game' ? 'levels' : 'home');
  $('list').onclick = e => { const b = e.target.closest('button'); if (b) start(+b.dataset.n); };
  $('mode').onclick = e => { const b = e.target.closest('button'); if (b) { save.easy = b.dataset.easy === '1'; store(); home(); } };
  $('items').onclick = e => {
    const b = e.target.closest('button'); if (!b || busy || !game) return;
    const k = b.dataset.item; Sound.play('tap');
    if (k !== 'mix') { setArm(arm === k ? null : k); return; }
    setArm(null); save.items.mix--; store(); go(() => game.shuffle());
  };
  const mute = () => { $('sound').textContent = Sound.on ? '聲音開' : '聲音關'; $('sound').setAttribute('aria-pressed', String(Sound.on)); };
  $('sound').onclick = () => { Sound.toggle(); mute(); }; mute();
  $('tip').querySelector('button').onclick = () => $('tip').close();
  const pickWin = f => () => { $('win').returnValue = 'ok'; $('win').close(); f(); };
  $('onward').onclick = pickWin(() => level + 1 < N ? start(level + 1) : show('home'));
  $('again').onclick = pickWin(() => start(level)); $('visit').onclick = pickWin(() => show('home'));
  $('win').addEventListener('cancel', e => { e.preventDefault(); $('win').close(); show('levels'); }); // 按返回鍵
  $('five').onclick = () => { $('lose').close(); gave = true; extra += 5; busy = false; counts(); think(); };
  $('retry').onclick = () => { $('lose').close(); start(level); }; $('quit').onclick = () => { $('lose').close(); show('levels'); };
  $('lose').addEventListener('cancel', e => { e.preventDefault(); $('lose').close(); show('levels'); });
  $('field').addEventListener('pointerdown', () => { if (busy && game?.done) View.speed = 4; }); // 過關表演可以點一下加速

  View.loaded.then(() => show('home'));
})();
