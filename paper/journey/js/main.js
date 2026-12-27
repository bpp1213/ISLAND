// 流程：封面、選人、捏小人、一個回合一個回合地玩、結束。規則都在 rules.js。
(() => {
  const $ = id => document.getElementById(id), D = DATA, R = Rules, KEY = Isle.key('journey');
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const FIRST = [
    { skin: 0, hair: 0, hairColor: 0, wear: 0, wearColor: 1, extra: 0 }, { skin: 1, hair: 2, hairColor: 1, wear: 1, wearColor: 5, extra: 1 },
    { skin: 1, hair: 1, hairColor: 2, wear: 2, wearColor: 3, extra: 0 }, { skin: 2, hair: 6, hairColor: 0, wear: 4, wearColor: 6, extra: 0 },
  ];
  const store = (() => {
    let old = {}; try { old = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* 讀不到就從頭開始 */ }
    return { people: old.people || D.SEATS.map((s, i) => ({ name: s.name, look: FIRST[i], role: i < 2 ? 'kid' : 'none' })), game: old.game || null, rounds: old.rounds || 12, math: old.math ?? true, muted: !!old.muted };
  })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* 無痕模式存不了，照樣可以玩 */ } };
  const show = name => { document.body.dataset.screen = name; };
  const pressed = (box, i) => [...box.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));

  // ---- 封面 ----
  function home() {
    Isle.rest(); show('home'); Sound.hush();
    $('home').querySelector('.crew').replaceChildren(...store.people.filter((p, i) => p.role !== 'none' || i < 2).slice(0, 4).map(p => Look.canvas(p.look, { joy: true })));
    const g = store.game; $('resume').hidden = !g;
    if (g) $('resume').textContent = g.mode === 'little' ? `接著玩：小小孩版，貼紙 ${g.stickers.length} 張` : `接著玩：大富翁版，第 ${g.round} 輪`;
  }
  const mute = () => document.querySelectorAll('.sound').forEach(b => { b.textContent = Sound.muted ? '聲音關' : '聲音開'; });
  document.querySelectorAll('.sound').forEach(b => { b.onclick = () => { Sound.muted = store.muted = !Sound.muted; save(); mute(); }; });
  Sound.muted = store.muted; mute();
  $('help').onclick = () => $('helpBox').showModal();
  for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });

  // ---- 誰要玩 ----
  let mode = 'little';
  const ROLES = [['kid', '孩子'], ['adult', '大人'], ['bot', '電腦'], ['none', '不玩']], ROUNDS = [[8, '短，約 10 分'], [12, '中，約 15 分'], [18, '長，約 20 分']];
  function setup(m) {
    mode = m; show('setup');
    $('setup').querySelector('h2').textContent = m === 'little' ? '小小孩版：誰要一起玩？' : '大富翁版：誰要一起玩？';
    $('rules').hidden = m === 'little';
    drawSeats();
  }
  function drawSeats() {
    $('seats').replaceChildren(...store.people.map((p, i) => {
      const d = document.createElement('div'); d.className = 'seat' + (p.role === 'none' ? ' off' : ''); d.style.setProperty('--c', D.SEATS[i].color);
      d.innerHTML = `<button type="button" class="who"><b>${esc(p.name)}</b><span>換造型</span></button><div class="seg">${ROLES.map(([r, t]) => `<button type="button" aria-pressed="${p.role === r}">${t}</button>`).join('')}</div>`;
      d.firstChild.prepend(Look.canvas(p.look)); d.firstChild.onclick = () => maker(i);
      [...d.lastChild.children].forEach((b, k) => { b.onclick = () => { p.role = ROLES[k][0]; Sound.play('tap'); save(); drawSeats(); }; });
      return d;
    }));
    const n = store.people.filter(p => p.role !== 'none'), min = mode === 'little' ? 1 : 2, ok = n.length >= min && n.some(p => p.role !== 'bot');
    $('go').disabled = !ok; $('need').textContent = ok ? '' : n.length < min ? `至少要 ${min} 個人` : '至少要有一個真人';
  }
  const seg = (box, list, now, set) => { box.innerHTML = list.map(l => `<button type="button">${l[1]}</button>`).join(''); pressed(box, list.findIndex(l => l[0] === now)); [...box.children].forEach((b, i) => { b.onclick = () => { pressed(box, i); Sound.play('tap'); set(list[i][0]); save(); }; }); };
  seg($('rounds'), ROUNDS, store.rounds, v => { store.rounds = v; });
  seg($('math'), [[true, '要'], [false, '不要']], store.math, v => { store.math = v; });
  $('little').onclick = () => setup('little'); $('big').onclick = () => setup('big'); $('setupBack').onclick = home;
  $('go').onclick = () => {
    const players = store.people.map((p, seat) => ({ ...p, seat })).filter(p => p.role !== 'none');
    store.game = R.create({ mode, players, rounds: store.rounds, math: store.math }); save(); play();
  };

  // ---- 捏小人 ----
  const TABS = [['hair', '頭髮', 'hairColor'], ['wear', '衣服', 'wearColor'], ['extra', '配件'], ['skin', '膚色', 'skin']];
  let who = 0, tab = 0;
  function maker(i) { who = i; tab = 0; $('name').value = store.people[i].name; show('maker'); drawMaker(); }
  function drawMaker() {
    const p = store.people[who], [key, , color] = TABS[tab], set = (k, v) => { p.look = { ...p.look, [k]: v }; Sound.play('tap'); save(); drawMaker(); };
    Look.paint($('face'), p.look);
    $('tabs').innerHTML = TABS.map((t, i) => `<button type="button" role="tab" aria-selected="${i === tab}">${t[1]}</button>`).join('');
    [...$('tabs').children].forEach((b, i) => { b.onclick = () => { tab = i; Sound.play('tap'); drawMaker(); }; });
    $('colors').innerHTML = color ? D.LOOK[color].map((c, i) => `<button type="button" style="background:${c}" aria-label="顏色 ${i + 1}" aria-pressed="${p.look[color] === i}"></button>`).join('') : '';
    [...$('colors').children].forEach((b, i) => { b.onclick = () => set(color, i); });
    $('options').replaceChildren(...(D.NAMES[key] || []).map((n, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', p.look[key] === i);
      b.append(Look.canvas({ ...p.look, [key]: i }, { face: key !== 'wear' }), n); b.onclick = () => set(key, i); return b;
    }));
  }
  $('dice').onclick = () => { store.people[who].look = Look.random(); Sound.play('star'); save(); drawMaker(); };
  $('name').oninput = () => { store.people[who].name = $('name').value.trim() || D.SEATS[who].name; save(); };
  $('name').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) $('name').blur(); };
  $('made').onclick = () => { if (store.people[who].role === 'none') store.people[who].role = 'kid'; save(); setup(mode); };

  // ---- 遊戲畫面 ----
  let s, looks, run = 0, stop = null, asked = false;
  const LEFT = Symbol('離開'), speed = { bot: 1 };
  // 離開時，所有還在等的動作都會停下來
  const until = fn => { const mine = run; return new Promise((ok, no) => { stop = no; fn(v => { if (mine === run) ok(v); else no(LEFT); }); }); };
  const wait = ms => until(ok => setTimeout(ok, ms * speed.bot));
  const me = () => R.me(s), tile = i => D.TILES[i], coin = n => `<span class="money"><img src="img/coin.webp" alt="金幣">${n}</span>`;
  const bot = () => me().role === 'bot', little = () => s.mode === 'little';

  function hud() {
    $('round').textContent = little() ? `貼紙 ${s.stickers.length} / ${D.GOAL}` : `第 ${s.round} / ${s.rounds} 輪`;
    $('players').replaceChildren(...s.players.map((p, i) => {
      const d = document.createElement('div'); d.className = 'chip' + (i === s.cur ? ' now' : ''); d.style.setProperty('--c', D.SEATS[p.seat].color);
      d.append(Look.canvas(looks[i], { face: true }));
      d.insertAdjacentHTML('beforeend', `<div><b>${esc(p.name)}</b>${little() ? `<span><img src="img/star.webp" alt="貼紙">${p.found}</span>` : `<span><img src="img/coin.webp" alt="金幣">${p.coins}</span><span class="shops"><img src="img/house-${p.seat}-2.webp" alt="店">${R.owned(s, i).length}</span>`}</div>`);
      return d;
    }));
    $('album').hidden = !little();
    $('album').innerHTML = Array.from({ length: D.GOAL }, (_, i) => `<i${s.stickers[i] !== undefined ? ` style="background-image:url(img/i-${tile(s.stickers[i]).icon}.webp)"` : ''}></i>`).join('');
    Board.refresh();
  }
  // 卡片。acts：[值, 文字, 樣式]；自己放互動的就用 wire(卡片, 完成)。電腦的回合不用按，停一下就過
  function card({ title, text = '', pic, face, side = '', body = '', acts, nums, wire, say, auto }) {
    const c = $('card'); c.style.setProperty('--c', D.SEATS[me().seat].color);
    c.innerHTML = `<div class="inner"><div class="side">${pic ? `<img class="pic" src="img/${pic}.webp" alt="">` : side}</div><div class="words"><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}${body}<div class="acts${nums ? ' nums' : ''}">${(acts || []).map(a => `<button type="button" class="btn ${a[2] || ''}">${a[1]}</button>`).join('')}</div></div></div>`;
    if (face) { const cv = Look.canvas(looks[s.cur]); cv.classList.add('pic'); c.querySelector('.side').append(cv); }
    if (say !== undefined && !bot()) Sound.say(say);
    if (bot() && !wire) return wait(auto ?? 1500);
    return until(ok => {
      [...c.querySelectorAll('.acts .btn')].forEach((b, i) => { b.onclick = () => { Sound.play('tap'); ok(acts[i][0]); }; });
      wire?.(c, ok);
    });
  }
  const OK = [[true, '好', 'main']];

  // ---- 骰子和轉盤 ----
  const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const pips = n => Array.from({ length: 9 }, (_, i) => `<i${PIPS[n].includes(i) ? ' class="on"' : ''}></i>`).join('');
  async function rollDice(ns) {
    const dice = [...$('card').querySelectorAll('.die')];
    for (let k = 0; k < 9; k++) { dice.forEach(d => { d.innerHTML = pips(1 + Math.floor(Math.random() * 6)); d.style.transform = `rotate(${(k % 2 ? 1 : -1) * 11}deg)`; }); Sound.play('tick'); await wait(75); }
    dice.forEach((d, i) => { d.innerHTML = pips(ns[i]); d.style.transform = ''; });
  }
  async function spin(arrow, turnTo) { // turnTo：停在第幾度
    Sound.play('paper');
    arrow.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${1440 + turnTo}deg)` }], { duration: 1500 * speed.bot, easing: 'cubic-bezier(.15,.7,.2,1)', fill: 'forwards' });
    for (let k = 0; k < 7; k++) { Sound.play('tick'); await wait(90 + k * 32); }
    await wait(300);
  }
  const face = (img, n) => `<button type="button" class="wheel" aria-label="轉"><img src="img/${img}.webp" alt="">${n || ''}<img class="arrow" src="img/arrow.webp" alt=""></button>`;

  // ---- 走路 ----
  async function walk(n) {
    const dir = Math.sign(n), count = Math.abs(n);
    for (let k = 1; k <= count; k++) {
      const home = R.step(s, dir);
      Sound.play('hop', k); if (little()) Sound.say(String(k));
      await Board.hop(s.cur, ms => wait(little() ? ms * 1.9 : ms));
      if (home && !little()) { await lap(); }
    }
    Board.settle(); Board.zoom(null); await wait(350);
  }
  async function lap() {
    R.gain(me(), D.LAP); Sound.play('coin'); hud(); Board.zoom(null);
    await card({ title: '回到小島碼頭！', text: `拿到 ${coin(D.LAP)}`, pic: 'i-start', acts: OK, say: `回到小島碼頭，拿到${D.LAP}枚金幣` });
    await chooseUp(false);
  }
  // 選一間店升級
  async function chooseUp(free) {
    const list = R.upgradable(s, free); if (!list.length) return;
    const i = bot() ? R.Bot.pickUp(s, free) : await pickShop(list, free ? '選一間店，免費升級' : '要升級一間店嗎？', i => free ? '免費' : coin(R.area(i).up));
    if (i === null) return;
    R.upgrade(s, i, free); Sound.play('buy'); hud();
    await card({ title: `${tile(i).name}升級了！`, text: `現在過路費 ${coin(R.toll(s, i))}`, pic: `house-${me().seat}-${s.shops[i].level}`, acts: OK });
  }
  // 在地圖或卡片上選一間店；不要就傳回 null
  let onPick = null;
  async function pickShop(list, title, note) {
    Board.glow(list);
    try {
      return await card({ title, text: '點地圖上發亮的店，或點下面的按鈕', say: title, acts: [...list.map(i => [i, `<span class="item"><img src="img/i-${tile(i).icon}.webp" alt="">${tile(i).name} ${note(i)}</span>`]), [null, '不要']], wire: (_, ok) => { onPick = i => { if (list.includes(i)) ok(i); return list.includes(i); }; } });
    } finally { onPick = null; Board.glow(null); }
  }

  // ---- 孩子算算看：一回合最多一題，算對多一枚 ----
  async function quiz(before, change) {
    const p = me(), after = before + change;
    if (!s.math || p.role !== 'kid' || asked || !change || after < 0 || Math.max(before, after) > 30) return;
    asked = true;
    const wrong = [after - 1, after + 1, after + 2, after - 2].filter(n => n >= 0).sort(() => Math.random() - .5).slice(0, 2), all = [after, ...wrong].sort((a, b) => a - b);
    const coins = Array.from({ length: Math.max(before, after) }, (_, i) => `<img src="img/coin.webp" alt="" class="${i >= Math.min(before, after) ? (change < 0 ? 'out' : 'new') : ''}">`).join('');
    const said = `你有${before}枚，${change < 0 ? '付' : '拿到'}${Math.abs(change)}枚，現在有幾枚？`;
    let clean = true;
    await card({
      title: said, body: `<div class="coins">${coins}</div><p class="sum">${before} ${change < 0 ? '−' : '+'} ${Math.abs(change)} = ？</p>`, say: said,
      acts: [], nums: true, wire: (c, ok) => {
        const box = c.querySelector('.acts');
        for (const n of all) { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: n }); b.onclick = () => { if (n === after) { ok(); return; } clean = false; b.classList.add('no'); b.disabled = true; Sound.play('soft'); Sound.say('再數一次看看'); }; box.append(b); }
      },
    });
    if (clean) R.gain(p, 1);
    hud(); Sound.play('good');
    await card({ title: clean ? '算對了！' : `答案是 ${after}`, text: clean ? `多拿 ${coin(1)}` : '數得很仔細，繼續加油', pic: 'coin', acts: OK, say: clean ? '算對了，多拿一枚金幣' : `答案是${after}` });
  }

  // ---- 套圈圈 ----
  async function ringToss() {
    const pegs = [[18, 2], [50, 4], [82, 3]], kid = me().role === 'kid' || little();
    let prize;
    if (bot()) prize = little() ? 1 : R.Bot.ring(s);
    else {
      prize = await card({
        title: '套圈圈', text: little() ? '圈圈在瓶子上面時，按「丟」' : '套中幾號，就拿幾枚金幣', say: '套圈圈，看準了再丟', acts: [],
        side: `<div class="toss">${pegs.map(([x, v]) => `<img class="peg" src="img/peg.webp" alt="" style="left:${x}%"><b style="left:${x}%">${little() ? '' : v}</b>`).join('')}<img class="hoop" src="img/hoop.webp" alt=""></div>`, body: '<button type="button" class="btn main throw">丟！</button>',
        wire: (c, ok) => {
          const hoop = c.querySelector('.hoop'), t0 = performance.now(), slow = kid ? 1500 : 850; let x = 50, live = true;
          const move = t => { if (!live || !hoop.isConnected) return; x = 50 + 44 * Math.sin((t - t0) / slow * 2); hoop.style.left = x + '%'; requestAnimationFrame(move); };
          requestAnimationFrame(move);
          c.querySelector('.throw').onclick = async e => {
            live = false; e.target.disabled = true; Sound.play('toss');
            const hit = pegs.map(([px, v]) => [Math.abs(px - x), px, v]).sort((a, b) => a[0] - b[0])[0], good = little() || hit[0] < (kid ? 11 : 7);
            const fall = hoop.animate([{ left: x + '%', top: '2%' }, { left: (good ? hit[1] : x) + '%', top: good ? '56%' : '74%' }], { duration: 480, easing: 'ease-in', fill: 'forwards' });
            await fall.finished.catch(() => {}); setTimeout(() => ok(good ? hit[2] : 1), 350);
          };
        },
      });
    }
    if (little()) { Sound.play('star'); await Board.joy(s.cur, wait); await card({ title: '套中了！', text: '大家一起拍拍手', pic: 'star', acts: OK, say: '套中了，大家一起拍拍手' }); return; }
    const before = me().coins; R.gain(me(), prize); Sound.play('coin'); hud();
    await card({ title: prize > 1 ? '套中了！' : '差一點點', text: `拿到 ${coin(prize)}`, pic: 'i-ring', acts: OK, say: `拿到${prize}枚金幣` });
    await quiz(before, prize);
  }

  // ---- 走到一格 ----
  async function arrive(depth = 0) {
    const e = R.land(s), p = me(), t = tile(p.pos);
    if (little()) { await arriveLittle(e, t, depth); return; }
    const before = p.coins, pic = 'i-' + t.icon;
    if (e.type === 'buy') {
      const yes = bot() ? e.can && R.Bot.buy(s) : await card({ title: t.name, text: e.can ? `要買下來嗎？要付 ${coin(e.cost)}<br>別人走到這裡，付你 ${coin(R.area(e.i).toll[0])}` : `要 ${coin(e.cost)}，錢還不夠，下次再來`, pic, acts: e.can ? [[true, '買下來', 'main'], [false, '先不要']] : [[false, '好', 'main']], say: e.can ? `${t.name}，${e.cost}枚金幣，要買嗎？` : `${t.name}，錢還不夠，下次再來` });
      if (!yes) { if (bot()) await card({ title: t.name, text: '電腦先不買', pic }); return; }
      R.buy(s, e.i); Sound.play('buy'); hud(); await Board.joy(s.cur, wait);
      await card({ title: `${t.name}開張了！`, text: `${esc(p.name)}付了 ${coin(e.cost)}`, pic: `house-${p.seat}-1`, acts: OK, say: `${t.name}開張了，${t.hi}` });
      await quiz(before, -e.cost);
    } else if (e.type === 'own') {
      const yes = bot() ? e.can && p.coins - e.cost >= 3 : await card({ title: `回到自己的${t.name}`, text: e.full ? '已經是最棒的店了！' : e.can ? `升級要 ${coin(e.cost)}，過路費會變高` : `升級要 ${coin(e.cost)}，錢還不夠`, pic, acts: e.can ? [[true, '升級', 'main'], [false, '先不要']] : [[false, '好', 'main']], say: e.can ? '回到自己的店，要升級嗎？' : '回到自己的店了' });
      if (!yes) { if (bot()) await card({ title: `回到自己的${t.name}`, pic }); return; }
      R.upgrade(s, e.i); Sound.play('buy'); hud();
      await card({ title: `${t.name}升級了！`, text: `現在過路費 ${coin(R.toll(s, e.i))}`, pic: `house-${p.seat}-${s.shops[e.i].level}`, acts: OK, say: '升級了' });
      await quiz(before, -e.cost);
    } else if (e.type === 'toll') {
      const o = s.players[e.owner], free = p.items.includes('ticket');
      const use = bot() ? free && e.cost >= 3 : await card({ title: `${esc(o.name)}的${t.name}`, text: `過路費 ${coin(e.cost)}`, pic, acts: [[false, '付錢', 'main'], ...(free ? [[true, '用免費券']] : [])], say: `這是${o.name}的店，付${e.cost}枚金幣` });
      if (use) { R.use(s, 'ticket'); Sound.play('good'); hud(); await card({ title: '用免費券！', text: '這次不用付錢', pic: 'ticket', acts: OK, say: '這次不用付錢' }); return; }
      const paid = R.pay(s, e.cost, e.owner); Sound.play('pay'); hud();
      if (paid.help) await card({ title: '阿嬤來幫忙', text: `阿嬤幫忙出了 ${coin(paid.help)}`, pic: 'coin', acts: OK, say: '錢不夠，沒關係，阿嬤來幫忙' });
      else { await card({ title: `付給${esc(o.name)} ${coin(e.cost)}`, pic: 'coin', acts: bot() || s.math && p.role === 'kid' && !asked ? [[true, '好', 'main']] : OK }); await quiz(before, -e.cost); }
    } else if (e.type === 'letter') { await letter(R.draw(s), depth); }
    else if (e.type === 'wheel') { await wheel(depth); }
    else if (e.type === 'ring') { await ringToss(); }
    else if (e.type === 'rest') {
      R.gain(p, 2); Sound.play('coin'); hud();
      await card({ title: '在榕樹下休息', text: `有人請你喝涼茶，還給你 ${coin(2)}`, pic, acts: OK, say: '在榕樹下休息，拿到兩枚金幣' }); await quiz(before, 2);
    } else if (e.type === 'storm') {
      Sound.play('wind');
      if (!e.cost) { await card({ title: '颱風來了！', text: '你還沒有店，躲好就沒事', pic, acts: OK, say: '颱風來了，躲好就沒事' }); return; }
      const paid = R.pay(s, e.cost); hud();
      await card({ title: '颱風來了！', text: `修理店面要 ${coin(e.cost)}${paid.help ? '，阿嬤幫忙出了一些' : ''}`, pic, acts: OK, say: `颱風來了，修理店面要${e.cost}枚金幣` });
      if (!paid.help) { Sound.play('pay'); await quiz(before, -e.cost); }
    } else if (e.type === 'ferry') {
      const list = R.ferryStops(s), go = p.coins >= 2 && list.length;
      const to = bot() ? R.Bot.ferry(s) : go ? await pickShopByBoat(list, pic) : (await card({ title: '渡船頭', text: go === false ? '坐船要 2 枚金幣，下次再坐' : '沒有可以去的店了', pic, acts: OK }), null);
      if (to === null) { if (bot()) await card({ title: '渡船頭', text: '電腦在看海', pic }); return; }
      R.gain(p, -2); p.pos = to; hud(); Sound.play('boat'); await Board.sail(s.cur, wait); Board.zoom(null); await arrive(depth + 1);
    } else await card({ title: '小島碼頭', text: '海風好舒服', pic, acts: OK });
  }
  async function pickShopByBoat(list, pic) {
    if (!await card({ title: '渡船頭', text: `付 ${coin(2)}，坐船去沒人買的店，或自己的店`, pic, acts: [[true, '坐船', 'main'], [false, '不坐']], say: '要坐船嗎？' })) return null;
    Board.glow(list);
    try { return await card({ title: '要去哪裡？', text: '點地圖上發亮的店', pic, say: '點一間發亮的店', acts: [[null, '不坐了']], wire: (_, ok) => { onPick = i => { if (list.includes(i)) ok(i); return list.includes(i); }; } }); }
    finally { onPick = null; Board.glow(null); }
  }
  // 信和轉盤的內容，兩邊共用
  async function effect(c, depth) {
    const p = me(), before = p.coins;
    R.apply(s, c); hud(); if (p.coins !== before) Sound.play(p.coins > before ? 'coin' : 'pay');
    if (c.build) await chooseUp(true);
    if (c.home) { p.pos = 0; await Board.sail(s.cur, wait); await lap(); }
    if (depth < 2 && c.move) { await walk(c.move); await arrive(depth + 1); return; }
    if (depth < 2 && c.again) { const n = R.roll(s); await card({ title: `再走 ${n} 步`, pic: 'remote', acts: OK, say: `再走${n}步` }); await walk(n); await arrive(depth + 1); return; }
    if (p.coins !== before) await quiz(before, p.coins - before);
  }
  const effectText = c => c.move ? (c.move > 0 ? `前進 ${c.move} 步` : `後退 ${-c.move} 步`) : c.coins ? `${c.coins > 0 ? '拿到' : '付'} ${coin(Math.abs(c.coins))}` : c.all ? `每個人都拿到 ${coin(c.all)}` : c.each ? `每個人送你 ${coin(c.each)}` : c.item ? (me().items.length >= R.LIMIT ? '可是道具拿滿 3 個了' : D.ITEMS[c.item].text) : '';
  async function letter(c, depth) {
    Sound.play('paper');
    await card({ title: c.text, text: effectText(c), pic: c.item || 'i-letter', acts: OK, say: c.text });
    await effect(c, depth);
  }
  async function wheel(depth) {
    const k = R.int(s, D.WHEEL.length), c = D.WHEEL[k];
    const prize = D.WHEEL.map((w, i) => { const a = i * Math.PI / 3; return `<span class="prize" style="left:${50 + 28 * Math.sin(a)}%;top:${49.5 - 28 * Math.cos(a)}%">${w.coins || w.all ? `<img src="img/coin.webp" alt="">${w.all ? '全員' + w.all : w.coins}` : `<img src="img/${w.item || 'scooter'}.webp" alt="">${w.again ? '再走' : ''}`}</span>`; }).join('');
    await card({ title: '幸運轉盤', text: '點一下轉盤', side: face('wheel', prize), say: '幸運轉盤，轉轉看', auto: 500, acts: [], wire: bot() ? null : (el, ok) => { el.querySelector('.wheel').onclick = ok; } });
    await spin($('card').querySelector('.arrow'), k * 60);
    Sound.play('good');
    await card({ title: c.text, text: c.item ? effectText(c) : '', pic: c.item || (c.again ? 'scooter' : 'coin'), acts: OK, say: c.text });
    await effect(c, depth);
  }

  async function arriveLittle(e, t, depth) {
    const p = me(), pic = 'i-' + t.icon;
    if (e.type === 'ferry') {
      const to = R.nextSticker(s);
      await card({ title: '坐船囉！', text: '小船要帶你去找貼紙', pic, acts: OK, say: '坐船囉，小船要帶你去找貼紙' });
      p.pos = to; Sound.play('boat'); await Board.sail(s.cur, wait); Board.zoom(null); await sticker(to); return;
    }
    if (e.type === 'sticker') { await sticker(e.i); return; }
    if (e.type === 'letter' && depth < 2) { const c = R.draw(s); Sound.play('paper'); await card({ title: c.text, text: `前進 ${c.move} 步`, pic, acts: OK, say: `${c.text}，前進${c.move}步` }); await walk(c.move); await arrive(depth + 1); return; }
    if (e.type === 'wheel' && depth < 2) { await card({ title: '幸運轉盤', text: '你可以再走一次！', pic, acts: OK, say: '好幸運，再走一次' }); const n = await spinner(); await walk(n); await arrive(depth + 1); return; }
    if (e.type === 'ring') { await ringToss(); return; }
    const [title, text] = e.type === 'rest' ? ['在榕樹下睡午覺', '閉上眼睛，數到三'] : e.type === 'storm' ? ['颱風來了！', '一起用力吹，把雲吹走。呼！'] : e.type === 'start' ? ['回到小島碼頭！', '大家一起揮揮手'] : [t.name, `一起${D.PLAY[R.int(s, D.PLAY.length)]}`];
    if (e.type === 'storm') Sound.play('wind');
    await card({ title, text, pic, acts: [[true, '做到了', 'main']], say: `${title}，${text}` });
    Sound.play('star'); await Board.joy(s.cur, wait);
  }
  async function sticker(i) {
    const t = tile(i); R.collect(s, i); Sound.play('star'); Board.fly(i, $('album').children[s.stickers.length - 1]);
    Sound.say(`拿到${t.name}的貼紙`); await Board.joy(s.cur, wait); await wait(300); hud();
    await card({ title: `拿到貼紙：${t.name}`, text: t.hi, pic: 'i-' + t.icon, acts: OK, say: t.hi });
  }
  async function spinner(first) {
    await card({ title: first ? `輪到${esc(me().name)}` : '再轉一次', side: face('spinner'), text: '點轉盤', acts: [], say: first ? `輪到${me().name}，轉轉盤` : '再轉一次', auto: 600, wire: bot() ? null : (c, ok) => { c.querySelector('.wheel').onclick = ok; } });
    const n = R.roll(s);
    await spin($('card').querySelector('.arrow'), n * 120 - 60);
    $('card').querySelector('h2').textContent = `走 ${n} 步`; Sound.say(`走${n}步`); await wait(700);
    return n;
  }

  // ---- 一個回合 ----
  async function startBig() {
    const p = me(); let dice = 1;
    for (;;) {
      const pick = bot() ? R.Bot.item(s) : null, items = ['remote', 'scooter'].filter(i => p.items.includes(i) && !(dice === 2)), held = p.items.includes('ticket');
      let act = await card({
        title: `輪到${esc(p.name)}`, face: true, text: bot() ? '' : '點骰子出發' + (held ? '。你有免費券' : ''), say: `輪到${p.name}`, auto: 700,
        body: `<div class="dicebox">${`<button type="button" class="die" aria-label="擲骰子">${pips(5)}</button>`.repeat(dice)}</div>`,
        acts: bot() ? [] : items.map(i => [i, `<span class="item"><img src="img/${i}.webp" alt="">用${D.ITEMS[i].name}</span>`]),
        wire: bot() ? null : (c, ok) => c.querySelectorAll('.die').forEach(d => { d.onclick = () => ok('roll'); }),
      });
      if (pick) act = pick[0];
      if (act === 'remote') {
        const n = pick ? pick[1] : await card({ title: '遙控骰子', text: '想走幾步？', pic: 'remote', nums: true, acts: [1, 2, 3, 4, 5, 6].map(n => [n, String(n)]).concat([[0, '不用了']]) });
        if (!n) continue;
        R.use(s, 'remote'); hud(); if (bot()) await card({ title: `用遙控骰子走 ${n} 步`, pic: 'remote' }); return n;
      }
      if (act === 'scooter') { R.use(s, 'scooter'); dice = 2; hud(); if (!bot()) continue; await card({ title: '用滑板車', body: `<div class="dicebox">${`<div class="die">${pips(5)}</div>`.repeat(2)}</div>`, auto: 500 }); }
      const ns = Array.from({ length: dice }, () => R.roll(s)), n = ns.reduce((a, b) => a + b);
      await rollDice(ns); Sound.play('good'); $('card').querySelector('h2').textContent = `走 ${n} 步`; if (!bot()) Sound.say(`走${n}步`); await wait(650);
      return n;
    }
  }
  async function play() {
    run++; stop?.(LEFT); const mine = run;
    s = structuredClone(store.game); looks = s.players.map(p => store.people[p.seat].look);
    show('game'); Board.start(s, looks); hud();
    try {
      while (!s.over) {
        Isle.start();
        asked = false; speed.bot = bot() ? .75 : 1; store.game = structuredClone(s); save(); // 每回合開始時存檔
        hud(); Board.turn(s.cur); Board.settle(); Board.zoom(null);
        await walk(little() ? await spinner(true) : await startBig());
        await arrive(); hud(); await wait(250); R.next(s);
        if (s.mode === 'big' && !s.cur && !s.over) {
          if (s.round % 4 === 1) Isle.done();
          if (Isle.last) { store.game = structuredClone(s); save(); home(); return; }
        }
      }
      store.game = null; save(); finish();
    } catch (e) { if (e !== LEFT && mine === run) throw e; }
  }
  $('leave').onclick = () => { run++; stop?.(LEFT); onPick = null; Board.glow(null); home(); };
  $('resume').onclick = play;

  // 點地圖上的格子看說明
  Board.build(i => {
    if (onPick?.(i)) return;
    const t = tile(i), o = s.shops[i], d = $('info');
    const about = { start: `每次回來拿 ${coin(D.LAP)}，還能升級一間店`, letter: '打開信，看看發生什麼事', ferry: `付 ${coin(2)}，坐船去想去的店`, ring: '套中就有金幣', rest: `休息一下，拿 ${coin(2)}`, wheel: '轉一轉，看運氣', storm: `每間店修理費 ${coin(1)}，最多 3 枚` };
    const small = { start: '小船從這裡出發', shop: s.stickers.includes(i) ? '貼紙已經拿到了' : '這裡有一張貼紙', letter: '打開信，再往前走', ferry: '坐船去找貼紙', ring: '來套圈圈', rest: '睡個午覺', wheel: '可以再走一次', storm: '一起把雲吹走' };
    d.innerHTML = `<img src="img/i-${t.icon}.webp" alt=""><h2 tabindex="-1" autofocus>${t.name}</h2>` + (little() ? `<p>${small[t.kind]}</p>` : t.kind === 'shop'
      ? `<p>${R.area(i).name}${o ? `，${esc(s.players[o.owner].name)}的店` : '，還沒有人買'}</p><table><tr><td>買店</td><td>${coin(R.area(i).price)}</td></tr><tr><td>每次升級</td><td>${coin(R.area(i).up)}</td></tr><tr><td>過路費</td><td>${o ? coin(R.toll(s, i)) : R.area(i).toll.join('、')}</td></tr></table><p>同一條街每多一間自己的店，過路費加 1</p>` : `<p>${about[t.kind]}</p>`) + '<button type="button" class="btn main" data-close>好</button>';
    d.showModal();
  });

  // ---- 結束 ----
  function finish() {
    const box = $('end').firstElementChild; show('end'); Isle.done(); Isle.rest(); Sound.play('win');
    const crowd = list => list.map(() => '<div></div>').join('');
    if (little()) {
      box.innerHTML = `<h2>貼紙收集完成！</h2><p>大家一起完成了小島環遊，好棒！</p><div class="stage">${crowd(s.players)}</div><div class="page">${s.stickers.map(i => `<img src="img/i-${tile(i).icon}.webp" alt="${tile(i).name}">`).join('')}</div><p>讓眼睛休息一下，看看窗外。</p>`;
      s.players.forEach((_, i) => box.querySelectorAll('.stage > div')[i].append(Look.canvas(looks[i], { joy: true })));
      Sound.say('貼紙收集完成，大家好棒！讓眼睛休息一下吧');
    } else {
      const list = R.ranking(s), top = list.filter(p => p.score === list[0].score), names = top.map(p => p.name).join('和');
      // 每個人都有一個稱號
      const most = key => Math.max(...list.map(p => p[key]));
      const title = p => p.score === list[0].score ? '小島島主' : p.shops && p.shops === most('shops') ? '開店大王' : p.coins === most('coins') ? '存錢高手' : p.tolls && p.tolls === most('tolls') ? '人氣老闆' : p.helped ? '阿嬤最疼的人' : '環島旅行家';
      box.innerHTML = `<h2>${esc(names)}是小島島主！</h2><div class="stage">${crowd(list)}</div><table><tr><th>玩家</th><th>金幣</th><th>店的價值</th><th>合計</th></tr>${list.map(p => `<tr><td>${esc(p.name)}<small>${title(p)}</small></td><td>${p.coins}</td><td>${p.worth}<small>${p.shops} 間</small></td><td>${p.score}</td></tr>`).join('')}</table>`;
      list.forEach((p, i) => box.querySelectorAll('.stage > div')[i].append(Look.canvas(looks[p.i], { joy: true })));
      Sound.say(`${names}是小島島主！大家都玩得很棒`);
    }
    box.insertAdjacentHTML('beforeend', '<div class="acts"><button type="button" class="btn">再玩一次</button><button type="button" class="btn main">回首頁</button></div>');
    const [again, back] = box.querySelectorAll('.acts .btn'); again.onclick = () => setup(s.mode); back.onclick = home;
  }
  home();
})();
