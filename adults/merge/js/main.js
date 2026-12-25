// 畫面和操作。規則都在 core.js。
(() => {
  const $ = id => document.getElementById(id), KEY = 'merge.save';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const pic = x => `img/${x.k === 'item' ? `${x.c}-${x.t}` : x.k === 'gen' ? `gen-${x.c}` : x.k}.webp`;
  const nameOf = x => x.k === 'gen' ? Core.CHAINS[x.c].name : Core.CHAINS[x.c].items[x.t - 1];
  const say = { box: '紙箱：在旁邊合成就能打開', gift: '禮物盒：點一下打開', wild: '萬能醬：拖到任何小吃上，直接升一級' };
  const WHO = { bear: '黑熊阿伯', rabbit: '兔兔小姐', fox: '狐狸先生', cat: '貓阿嬤', pig: '豬小弟', leopard: '石虎姐' };
  // 街上每樣東西的位置（800 x 1000 的座標），和 art/sprites.mjs 的 pieces 一致
  const SPOT = { fire: [120, 0, 540, 230], wheel: [530, 130, 250, 290], gate: [70, 176, 400, 250], drink: [20, 400, 240, 220], fry: [280, 400, 240, 220], sweet: [540, 400, 240, 220], tainan: [20, 612, 310, 220], ring: [356, 640, 200, 190], cat: [584, 624, 200, 205], seats: [30, 838, 340, 150], pond: [440, 826, 325, 170], lamps: [0, 292, 800, 150] };

  let g, sel = -1, undo = null, note = '', idle;
  try { const s = JSON.parse(localStorage.getItem('adults.' + KEY)); if (Core.valid(s)) g = s; } catch {}
  const resumed = !!g; g ??= Core.start();
  const save = () => { try { localStorage.setItem('adults.' + KEY, JSON.stringify(g)); } catch {} };

  // ---- 棋盤
  const board = $('board');
  board.innerHTML = g.cells.map((_, i) => `<button type="button" class="cell${(i + (i / Core.W | 0)) % 2 ? ' alt' : ''}" data-i="${i}"></button>`).join('');
  const cells = [...board.children], drawn = [];
  const anim = (el, frames, ms, easing = 'ease-out') => calm.matches ? null : el?.animate(frames, { duration: ms, easing });
  const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; };
  function drawBoard() {
    const want = Core.wanted(g);
    g.cells.forEach((x, i) => {
      const el = cells[i], key = x ? pic(x) : '';
      if (drawn[i] !== key) { drawn[i] = key; el.innerHTML = x ? `<img src="${key}" alt="" draggable="false">` : ''; el.dataset.k = x?.k ?? ''; el.setAttribute('aria-label', !x ? '空格' : say[x.k] ?? (x.k === 'gen' ? `${nameOf(x)}，點一下出餐` : `${nameOf(x)}，${x.t} 級`)); }
      el.classList.toggle('want', want.has(i)); el.classList.toggle('sel', i === sel);
    });
  }
  const pop = i => anim(cells[i].firstChild, [{ transform: 'scale(.3)' }, { transform: 'scale(1.2)', offset: .6 }, { transform: 'none' }], 320);
  const flyIn = (i, from) => { const a = mid(from), b = mid(cells[i]); anim(cells[i].firstChild, [{ transform: `translate(${a[0] - b[0]}px,${a[1] - b[1]}px) scale(.3)` }, { transform: 'translate(0,0) scale(1.12)', offset: .8 }, { transform: 'none' }], 260); };
  function burst(el, n = 7) {
    if (calm.matches) return; const [x, y, w] = mid(el);
    for (let i = 0; i < n; i++) { const s = document.createElement('s'), a = i / n * 6.283 + Math.random() * .5, d = w * (.6 + Math.random() * .4); s.style.cssText = `left:${x}px;top:${y}px;background:${['#f3bf4f', '#fffaf0', '#d9503f', '#2f8f95'][i % 4]}`; $('fx').append(s); s.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(200deg) scale(.2)` }], { duration: 480, easing: 'ease-out' }).onfinish = () => s.remove(); }
  }
  function float(el, text) { const [x, y] = mid(el), s = document.createElement('strong'); s.textContent = text; s.style.cssText = `left:${x}px;top:${y}px`; $('fx').append(s); s.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: 'translate(-50%,-190%)', opacity: 1, offset: .7 }, { transform: 'translate(-50%,-220%)', opacity: 0 }], { duration: 1000 }).onfinish = () => s.remove(); }

  // ---- 訂單
  let ordersKey = '';
  function drawOrders() {
    const html = g.orders.map((o, i) => {
      const f = Core.found(g, o), ok = f.every(j => j >= 0);
      return `<button type="button" class="order${ok ? ' ok' : ''}" data-o="${i}" aria-label="${WHO[o.who]}要${o.items.map(x => Core.CHAINS[x.c].items[x.t - 1]).join('和')}，付 ${Core.pay(g, o)} 金幣${ok ? '，可以送餐' : ''}"><img class="who" src="img/who-${o.who}.webp" alt=""><span class="wants">${o.items.map((x, k) => `<span class="${f[k] >= 0 ? 'got' : ''}"><img src="img/${x.c}-${x.t}.webp" alt=""></span>`).join('')}</span><span class="pay">${ok ? '送餐 ' : ''}<img src="img/coin.webp" alt="">${Core.pay(g, o)}</span></button>`;
    }).join('') + (g.orders.length < 3 ? '<div class="order none">掛上燈籠串<br>多一位客人</div>' : '');
    if (html !== ordersKey) { ordersKey = html; $('orders').innerHTML = html; }
  }
  $('orders').onclick = e => {
    const b = e.target.closest('[data-o]'); if (!b) return; const i = +b.dataset.o, o = g.orders[i], who = WHO[o.who];
    sel = -1; undo = null;
    if (!Core.ready(g, o)) { const f = Core.found(g, o), x = o.items[f.indexOf(-1)]; note = `${who}還缺${Core.CHAINS[x.c].items[x.t - 1]}：${Core.CHAINS[x.c].name}的第 ${x.t} 級`; Sound.play('no'); return draw(); }
    const to = mid(b);
    if (!calm.matches) Core.found(g, o).forEach(j => { const a = mid(cells[j]), im = cells[j].firstChild.cloneNode(); im.style.cssText = `left:${a[0]}px;top:${a[1]}px;width:${a[2]}px`; $('fx').append(im); im.animate([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(calc(-50% + ${to[0] - a[0]}px),calc(-50% + ${to[1] - a[1]}px)) scale(.4)` }], { duration: 300, easing: 'ease-in' }).onfinish = () => im.remove(); });
    const res = Core.deliver(g, i); Sound.play('serve'); setTimeout(() => Sound.play('coin'), 240);
    float(b, `+${res.coins}`); note = res.gift ? '送滿 5 張單，禮物盒來了！' : `${who}吃得很開心`;
    draw(); res.put.forEach(pop); anim($('orders').children[i], [{ transform: 'translateX(40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], 350);
  };

  // ---- 說明列與新手引導
  function guide() { // 還沒蓋第一樣東西之前，一步一步帶
    if (g.built.length) return null;
    if (g.coins >= Core.next(g).cost) return { el: $('goal').offsetParent ? $('goal') : $('buy') ?? $('goal'), text: '金幣夠了，去掛燈籠串' };
    const o = g.orders.findIndex(o => Core.ready(g, o)); if (o >= 0) return { el: $('orders').children[o], text: '餐點齊了，點客人送餐' };
    const a = g.cells.findIndex((_, i) => Core.twin(g, i) >= 0); if (a >= 0) return { el: cells[a], to: cells[Core.twin(g, a)], text: '把兩個一樣的拖在一起，會升級' };
    return { el: cells[g.cells.findIndex(x => x?.k === 'gen')], text: '點冰飲攤車，端出茶葉' };
  }
  function drawInfo() {
    const x = g.cells[sel], im = $('infoPic'), act = $('infoAct'), tip = guide(); let text = note; act.hidden = im.hidden = true; act.dataset.do = '';
    if (x) {
      im.hidden = false; im.src = pic(x);
      if (x.k === 'item') {
        text = `${nameOf(x)}（${x.t} 級）` + (x.t < Core.TOP ? `\n兩個合成${Core.CHAINS[x.c].items[x.t]}` : '\n最高級了，等客人來點');
        act.hidden = false; act.dataset.do = 'sell'; act.textContent = Core.SELL[x.t] ? `賣掉 +${Core.SELL[x.t]}` : '丟掉';
      } else text = say[x.k];
    } else if (undo) { act.hidden = false; act.dataset.do = 'undo'; act.textContent = '復原'; }
    else if (!text) text = tip?.text ?? (Core.free(g).length < 3 ? '快沒空位了，先合成或賣掉幾個' : g.orders.some(o => Core.ready(g, o)) ? '有客人的餐點齊了，點他送餐' : '拖曳合成，或點兩下同一個小吃');
    $('infoText').textContent = text;
    document.querySelectorAll('.point').forEach(e => e.classList.remove('point'));
    if (tip) { tip.el.classList.add('point'); tip.to?.classList.add('point'); }
  }
  $('infoAct').onclick = () => {
    if ($('infoAct').dataset.do === 'sell') { const at = cells[sel], before = JSON.stringify(g), res = Core.sell(g, sel); undo = before; note = `賣掉了${nameOf(res.item)}`; sel = -1; if (res.coins) { float(at, `+${res.coins}`); Sound.play('coin'); } else Sound.play('pick'); }
    else if (undo) { const secs = g.stats.secs; g = JSON.parse(undo); g.stats.secs = secs; undo = null; note = '復原了'; Sound.play('pick'); }
    draw();
  };

  // ---- 街道
  let sceneKey = '';
  function drawStreet(fresh) {
    const n = Core.next(g), up = ['drink', ...g.built], key = up.join();
    if (key !== sceneKey) {
      sceneKey = key;
      const order = ['fire', 'wheel', 'gate', 'drink', 'fry', 'sweet', 'lamps', 'tainan', 'ring', 'cat', 'seats', 'pond'], pos = ([x, y, w, h]) => `left:${x / 8}%;top:${y / 10}%;width:${w / 8}%;height:${h / 10}%`;
      const walk = Core.GUESTS.slice(0, 2 + (g.built.length / 2.5 | 0)).map((w, i) => `<img class="walk" src="img/who-${w}.webp" alt="" style="top:${[56, 77.5, 90][i % 3]}%;animation-duration:${26 + i * 5}s;animation-delay:${-i * 7 - 3}s${i % 2 ? ';animation-direction:reverse' : ''}">`).join('');
      $('scene').innerHTML = `<img class="ground" src="img/street.webp" alt="" draggable="false">` + order.filter(k => up.includes(k) || n?.id === k).map(k => `<img class="piece${up.includes(k) ? '' : ' plan'}" data-p="${k}" src="img/st-${k}.webp" alt="${up.includes(k) ? Core.BUILDS.find(b => b.id === k)?.name ?? '冰飲攤' : ''}" style="${pos(SPOT[k])}">`).join('') + walk;
    }
    if (fresh) { const el = $('scene').querySelector(`[data-p="${fresh}"]`); anim(el, [{ transform: 'translateY(-60%) scale(.8)', opacity: 0 }, { transform: 'translateY(0) scale(1.06,.92)', opacity: 1, offset: .6 }, { transform: 'none' }], 620); setTimeout(() => burst(el, 14), 380); }
    $('plan').innerHTML = n ? `<div><b>${n.name}</b><span>${n.gain}</span></div><button type="button" id="buy" class="main" ${g.coins < n.cost ? 'disabled' : ''}>${g.coins < n.cost ? `還差 ${n.cost - g.coins}` : `花 ${n.cost} 蓋`}</button>` : '<div><b>整條夜市都蓋好了</b><span>客人還是一直來，繼續營業吧</span></div>';
    $('carts').innerHTML = Core.chains(g).map(c => { const p = Core.price(g, c); return `<button type="button" data-c="${c}" ${!p || g.coins < p ? 'disabled' : ''}><img src="img/gen-${c}.webp" alt=""><b>${Core.CHAINS[c].name}</b><span>${p ? `升 ${g.lv[c] + 1} 級：${p}` : '3 級，滿級'}</span></button>`; }).join('');
    const goal = $('goal'), pct = n ? Math.min(100, g.coins / n.cost * 100) : 100;
    goal.classList.toggle('ok', !!n && g.coins >= n.cost); goal.querySelector('img').src = `img/st-${n?.id ?? 'fire'}.webp`;
    goal.querySelector('b').textContent = n ? `下一個：${n.name}` : '夜市全部完成'; goal.querySelector('u').style.width = pct + '%'; goal.querySelector('em').textContent = n ? g.coins >= n.cost ? '可以蓋了' : `${g.coins}/${n.cost}` : '看街道';
  }
  $('plan').onclick = e => {
    if (e.target.id !== 'buy') return; const res = Core.build(g); if (!res) return;
    undo = null; note = res.b.chain ? `${res.b.name}開張，攤車推到棋盤上了` : `${res.b.name}蓋好了：${res.b.gain}`; Sound.play('build'); draw(res.b.id); res.put.forEach(pop);
    if (!Core.next(g)) setTimeout(() => { const s = g.stats, m = Math.round(s.secs / 60); $('endText').textContent = `你花了 ${m} 分鐘，送出 ${s.orders} 張單，合成 ${s.merges} 次。攤子可以繼續開。圖鑑收集了 ${Object.keys(g.seen).length} / 28 種。`; $('endBox').showModal(); }, 1100);
  };
  $('carts').onclick = e => { const b = e.target.closest('[data-c]'); if (b && Core.upgrade(g, b.dataset.c)) { undo = null; const c = b.dataset.c; note = `${Core.CHAINS[c].name}升到 ${g.lv[c]} 級，更常端出高級貨`; Sound.play('build'); draw(); burst($('carts').querySelector(`[data-c=${c}] img`), 10); } };
  const show = v => { document.body.dataset.view = v; scrollTo(0, 0); };
  $('goal').onclick = () => { show('street'); Sound.play('pick'); };
  $('toShop').onclick = () => { show('shop'); Sound.play('pick'); };

  let shown = g.coins;
  function draw(fresh) {
    drawBoard(); drawOrders(); drawStreet(fresh); drawInfo(); save();
    $('coins').textContent = g.coins; if (g.coins > shown) anim($('purse'), [{ transform: 'scale(1.2)' }, { transform: 'none' }], 260); shown = g.coins;
    clearTimeout(idle); idle = setTimeout(hint, 7000);
  }
  function hint() { // 發呆一下就晃一晃可以合成的一對
    if (document.body.dataset.view === 'cover') return; const want = Core.wanted(g), a = g.cells.findIndex((_, i) => !want.has(i) && Core.twin(g, i) >= 0); if (a < 0) return;
    [a, Core.twin(g, a)].forEach(i => anim(cells[i].firstChild, [0, -9, 9, -9, 9, 0].map(d => ({ transform: `rotate(${d}deg)` })), 700)); idle = setTimeout(hint, 9000);
  }

  // ---- 棋盤操作：點與拖
  const fresh = i => { const x = g.cells[i]; note = `新小吃：${nameOf(x)}！`; float(cells[i], '新！'); };
  function doMove(a, b) {
    const res = Core.move(g, a, b); if (!res) { Sound.play('no'); return draw(); }
    sel = -1; undo = null; note = '';
    if (res.merged !== undefined) {
      const t = g.cells[b].t; draw(); pop(b); burst(cells[b], 4 + t * 2); Sound.play('merge', t); if (res.fresh) { fresh(b); drawInfo(); }
      if (res.boxes.length) { setTimeout(() => Sound.play('box'), 120); res.boxes.forEach(i => { burst(cells[i], 6); if (g.cells[i]) pop(i); }); }
      if (res.coins) { float($('purse'), `+${res.coins}`); setTimeout(() => Sound.play('coin'), 180); } res.put.forEach(pop);
    } else { Sound.play('pick'); draw(); }
  }
  function press(i) {
    const x = g.cells[i], old = sel;
    if (!x) { sel = -1; undo = null; note = ''; return draw(); }
    if (x.k === 'gen' || x.k === 'gift') {
      const res = Core.tap(g, i); sel = -1; undo = null; note = '';
      if (res.full) { note = '沒有空格了，先合成或賣掉幾個'; Sound.play('no'); draw(); anim(cells[i].firstChild, [0, -5, 5, 0].map(d => ({ transform: `translateX(${d}px)` })), 200); return; }
      draw(); const at = res.made ?? res.opened; if (res.made !== undefined) { flyIn(at, cells[i]); anim(cells[i].firstChild, [{ transform: 'scale(1.1,.88)' }, { transform: 'none' }], 160); Sound.play('pop'); } else { pop(at); burst(cells[at], 10); Sound.play('box'); }
      if (res.fresh) { fresh(at); drawInfo(); } return;
    }
    if (old >= 0 && old !== i && Core.fits(g, old, i)) return doMove(old, i);
    if (old === i) { const j = Core.twin(g, i); if (j >= 0) return doMove(j, i); sel = -1; note = ''; return draw(); }
    sel = i; undo = null; note = ''; Sound.play('pick'); draw();
  }
  let drag = null;
  const cellAt = (x, y) => { const c = document.elementFromPoint(x, y)?.closest('.cell'); return c ? +c.dataset.i : -1; };
  const drop = () => { if (!drag) return; drag.ghost?.remove(); cells[drag.i].classList.remove('lift'); cells[drag.over]?.classList.remove('over', 'fit'); drag = null; };
  board.onpointerdown = e => { if (drag || e.button) return; const c = e.target.closest('.cell'); if (!c) return; e.preventDefault(); drag = { i: +c.dataset.i, id: e.pointerId, x: e.clientX, y: e.clientY, over: -1 }; board.setPointerCapture(e.pointerId); };
  board.onpointermove = e => {
    if (!drag || e.pointerId !== drag.id) return; const x = g.cells[drag.i];
    if (!drag.ghost) {
      if (!x || x.k === 'box' || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      drag.ghost = cells[drag.i].firstChild.cloneNode(); drag.ghost.className = 'ghost'; drag.ghost.style.width = mid(cells[drag.i])[2] * 1.15 + 'px'; $('fx').append(drag.ghost); cells[drag.i].classList.add('lift');
    }
    drag.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-62%)`;
    const o = cellAt(e.clientX, e.clientY); if (o !== drag.over) { cells[drag.over]?.classList.remove('over', 'fit'); drag.over = o; if (o >= 0 && o !== drag.i) cells[o].classList.add('over', ...(Core.fits(g, drag.i, o) ? ['fit'] : [])); }
  };
  board.onpointerup = e => { if (!drag || e.pointerId !== drag.id) return; const { i, ghost } = drag, to = ghost ? cellAt(e.clientX, e.clientY) : i; drop(); if (!ghost) press(i); else if (to >= 0 && to !== i) doMove(i, to); else draw(); };
  board.onpointercancel = drop;
  board.onkeydown = e => { const c = e.target.closest('.cell'); if (!c) return; const i = +c.dataset.i, d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -Core.W, ArrowDown: Core.W }[e.key]; if (d) { e.preventDefault(); cells[i + d]?.focus(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) press(i); } };
  board.oncontextmenu = e => e.preventDefault();

  // ---- 其他按鈕
  const sound = $('sound'), label = () => { sound.textContent = Sound.on ? '聲音開' : '聲音關'; }; label();
  sound.onclick = () => { Sound.toggle(); label(); Sound.play('pick'); };
  $('book').onclick = () => {
    $('bookCount').textContent = `${Object.keys(g.seen).length} / 28`;
    $('pages').innerHTML = Object.entries(Core.CHAINS).map(([c, { name, items }]) => `<h3>${name}</h3><div class="row">${items.map((n, i) => `<figure class="${g.seen[c + (i + 1)] ? '' : 'dark'}"><img src="img/${c}-${i + 1}.webp" alt=""><figcaption>${g.seen[c + (i + 1)] ? n : '？'}</figcaption></figure>`).join('')}</div>`).join('');
    $('bookBox').showModal();
  };
  const reset = $('reset'); let sure = false;
  $('help').onclick = () => { sure = false; reset.textContent = '全部重新開始'; $('helpBox').showModal(); };
  reset.onclick = () => { if (!sure) { sure = true; reset.textContent = '再按一次，清掉所有進度'; return; } g = Core.start(); sel = -1; undo = null; note = ''; sceneKey = ''; $('helpBox').close(); show('shop'); draw(); };
  document.querySelectorAll('dialog').forEach(d => d.onclick = e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  $('endBox').onclose = () => show('street');
  if (location.protocol === 'file:' || location.pathname.includes('/merge/')) $('allGames').hidden = false;
  $('play').textContent = resumed && g.stats.taps ? '繼續營業' : '開始營業';
  $('play').onclick = () => { $('cover').hidden = true; show('shop'); Sound.play('serve'); draw(); };
  setInterval(() => { if (!document.hidden && document.body.dataset.view !== 'cover') { g.stats.secs++; if (g.stats.secs % 15 === 0) save(); } }, 1000);
  document.body.dataset.view = 'cover'; draw();
  // 先把小吃圖抓好，合成時才不會閃
  addEventListener('load', () => Object.keys(Core.CHAINS).forEach(c => { for (let t = 1; t <= Core.TOP; t++) new Image().src = `img/${c}-${t}.webp`; }));
})();
