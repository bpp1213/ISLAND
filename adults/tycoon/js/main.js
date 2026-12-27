// 畫面和操作。規則在 core.js，街景在 scene.js。
(() => {
  const $ = id => document.getElementById(id), D = Data, C = Core, KEY = 'tycoon.save', WEEK = 'tycoon.week';
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('adults.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('adults.' + k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem('adults.' + k); } catch {} } };
  const money = x => (x < 0 ? '−' : '') + '$' + Math.abs(Math.round(x)).toLocaleString('en-US'), pip = (n, max = 5) => `<i class="pips" role="img" aria-label="${n} / ${max}">${'<u class="on"></u>'.repeat(Math.max(0, n))}${'<u></u>'.repeat(Math.max(0, max - n))}</i>`;
  const wide = matchMedia('(min-width: 900px) and (min-height: 560px)');
  const nameOf = id => D.STALLS[id].name, TEMP = { hot: '悶熱', mild: '舒適', cool: '轉涼' }, SKILL = { spd: '手腳', cook: '手藝', charm: '嘴巴' };
  let g = store.get(KEY), n = null, tab = 'stock', sel = null, speed = 1, note = '';
  if (!C.valid(g)) g = null;
  const save = () => store.set(KEY, g), view = v => { document.body.dataset.view = v; scrollTo(0, 0); Scene.size(); };

  // ---- 上方資訊
  function bar() {
    $('date').innerHTML = `<b>第 ${g.day} 晚</b><span>${D.DAYS[C.dow(g)]}</span>`;
    $('star').textContent = g.star.toFixed(1); $('cash').textContent = money(g.cash); $('cash').classList.toggle('low', g.cash < 0);
  }

  // ---- 開市前
  const heatWord = h => h < .75 ? ['冷清', 'cold'] : h < 1.1 ? ['普通', ''] : h < 1.45 ? ['熱門', 'warm'] : ['爆滿', 'hot'];
  function sky() {
    const m = C.mixOf(g), t = g.today, x = g.next, d2 = D.DAYS[(C.dow(g) + 1) % 7];
    $('sky').innerHTML = `<img src="img/icon-${t.rain >= 40 ? 'rain' : t.temp}.webp" alt=""><div><b>今晚${TEMP[t.temp]}，降雨機率 ${t.rain}%</b><span>明天${d2}${TEMP[x.temp]}，降雨機率 ${x.rain}%</span></div>
      <div id="mix">${C.keys.map((k, i) => `<span class="t${i}" style="--p:${Math.round(m[i] * 100)}%"><img src="img/cust-${k}-0.webp" alt=""><em>${D.TYPES[k].name}<br>${Math.round(m[i] * 100)}%</em></span>`).join('')}</div>`;
  }
  const step = (act, id, v, lab) => `<span class="step"><button type="button" data-a="${act}-" data-id="${id}" aria-label="${lab}減少">−</button><b>${v}</b><button type="button" data-a="${act}+" data-id="${id}" aria-label="${lab}增加">+</button></span>`;
  function options(cur) { return `<option value="">沒人顧</option>` + [{ uid: 'boss', who: 'bear', hp: 5 }, ...g.staff].map(p => { const at = g.stalls.find(s => s.staff === p.uid); return `<option value="${p.uid}" ${p.uid === cur ? 'selected' : ''} ${p.uid !== 'boss' && !C.canWork(p) ? 'disabled' : ''}>${p.uid === 'boss' ? '老闆你' : D.WHO[p.who] + ` 體力${p.hp}`}${at && p.uid !== cur ? `（顧${nameOf(at.id)}）` : p.off ? '（請假）' : ''}</option>`; }).join(''); }
  function stockTab() {
    return (g.day === 1 ? `<p class="tip">第一晚大約會有 ${Math.round(C.crowd(g) * .9 / 10) * 10} 人逛夜市，但不是每個人都會買。先決定備幾份、賣多少，再按開市。</p>` : note ? `<p class="tip">${note}</p>` : '') + g.stalls.map(s => {
      const c = C.buyPrice(g, s.id), base = D.STALLS[s.id].cost * (C.perk(g, 'bulk') ? .88 : 1), up = c / base, [w, k] = heatWord(C.heat(g, s.id)), l = s.last, extra = g.deal?.stall === s.id ? `<strong>含團購 ${g.deal.n} 份</strong>` : '';
      return `<article class="row"><img src="img/food-${s.id}.webp" alt=""><div class="head"><b>${nameOf(s.id)}</b><em class="${k}">${w}</em><select data-staff="${s.id}" aria-label="${nameOf(s.id)}誰來顧" class="${s.staff ? '' : 'none'}">${options(s.staff)}</select></div>
        <div class="knobs"><label>備貨${step('target', s.id, s.target, nameOf(s.id) + '備貨')}</label><label>售價${step('price', s.id, '$' + s.price, nameOf(s.id) + '售價')}</label></div>
        <p>進貨 $${c}${up < .88 ? '<strong class="good">便宜</strong>' : up > 1.12 ? '<strong class="bad">偏貴</strong>' : ''}，剩 ${s.stock} 份${extra}<br>${l ? `昨晚賣 ${l.sold} 份${l.out ? `，買不到 ${l.out} 人` : ''}${l.queue ? `，嫌久 ${l.queue} 人` : ''}${l.price ? `，嫌貴 ${l.price} 人` : ''}` : `行情價 $${D.STALLS[s.id].fair}`}</p></article>`;
    }).join('');
  }
  const skills = p => `<dl>${Object.entries(SKILL).map(([k, t]) => `<div><dt>${t}</dt><dd>${pip(p[k])}</dd></div>`).join('')}</dl>`;
  function crewTab() {
    const at = u => g.stalls.find(s => s.staff === u);
    const post = u => `<select data-post="${u}" aria-label="安排崗位"><option value="">${u === 'boss' ? '巡場' : '休息'}</option>${g.stalls.map(s => `<option value="${s.id}" ${s.staff === u ? 'selected' : ''}>顧${nameOf(s.id)}</option>`).join('')}</select>`;
    return `<div class="line"><p>手腳快出餐就快，手藝好可以賣貴一點，嘴巴甜會吸引客人。</p><button type="button" data-a="auto">自動排班</button></div>
      <article class="row crew"><img src="img/crew-bear.webp" alt=""><div class="head"><b>老闆你</b>${post('boss')}</div>${skills({ spd: 3, cook: 3, charm: 3 })}<p>不用薪水，不會累</p></article>`
      + g.staff.map(p => `<article class="row crew"><img src="img/crew-${p.who}.webp" alt=""><div class="head"><b>${D.WHO[p.who]}</b>${C.canWork(p) ? post(p.uid) : `<em class="cold">${p.off ? '今晚請假' : '要休息'}</em>`}</div>${skills(p)}<p><span class="hp ${p.hp < 2 ? 'low' : ''}">體力 ${pip(p.hp)}</span>${money(p.wage)} / 晚${at(p.uid) ? '' : `（休息付 ${money(p.wage * .4)}）`}<button type="button" class="link" data-a="fire" data-id="${p.uid}">請他離開</button></p></article>`).join('')
      + `<h3>來應徵的人 <small>${g.staff.length} / 10 人</small></h3>` + (g.pool.map(p => `<article class="row crew"><img src="img/crew-${p.who}.webp" alt=""><div class="head"><b>${D.WHO[p.who]}</b><button type="button" class="buy" data-a="hire" data-id="${p.uid}" ${g.staff.length >= 10 ? 'disabled' : ''}>雇用</button></div>${skills(p)}<p>${money(p.wage)} / 晚</p></article>`).join('') || '<p class="tip">今天沒有人來應徵，過兩天再看看。</p>');
  }
  const buyBtn = (a, id, cost) => `<button type="button" class="buy" data-a="${a}" data-id="${id}" ${g.cash < cost ? 'disabled' : ''}>${money(cost)}</button>`;
  function goalLine() { const w = C.goalNow(g), left = 7 - C.dow(g); return `<div id="goal"><b>${g.day <= D.NIGHTS ? `第 ${C.week(g) + 1} 週評鑑，還有 ${left} 晚` : `無限營業，第 ${C.week(g) + 1} 週`}</b><span class="${g.stalls.length >= w.stalls ? 'ok' : ''}">${g.stalls.length} / ${w.stalls} 攤</span><span class="${g.star >= w.star ? 'ok' : ''}">${g.star.toFixed(1)} / ${w.star.toFixed(1)} 星</span><span class="${C.weekNet(g) >= w.net ? 'ok' : ''}">本週淨賺 ${money(C.weekNet(g))} / ${money(w.net)}</span></div>`; }
  function growTab() {
    const fresh = Object.keys(D.STALLS).filter(k => !g.stalls.some(s => s.id === k)).sort((a, b) => D.STALLS[a].open - D.STALLS[b].open), fans = k => D.STALLS[k].love.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 2).map(x => D.TYPES[C.keys[x[1]]].name).join('、');
    const keep = k => { const s = D.STALLS[k].spoil; return s < .25 ? '耐放' : s < .5 ? '普通耐放' : s < 1 ? '不耐放' : '隔夜全壞'; }, hot = k => { const h = D.STALLS[k].hot; return h > .3 ? '，涼天好賣' : h < -.3 ? '，熱天好賣' : ''; };
    return (g.day <= D.NIGHTS ? '<p class="tip">達成評鑑，可以三選一拿獎勵。</p>' : '') + (fresh.length ? `<h3>開新攤 <small>${g.stalls.length} / 8 攤</small></h3>` + fresh.map(k => `<article class="row grow"><img src="img/food-${k}.webp" alt=""><div><b>${nameOf(k)}</b><p>行情 $${D.STALLS[k].fair}，成本約 $${D.STALLS[k].cost}<br>${fans(k)}最愛，${keep(k)}${hot(k)}</p></div>${buyBtn('stall', k, D.STALLS[k].open)}</article>`).join('') : '')
      + '<h3>升級攤車</h3>' + g.stalls.map(s => `<article class="row grow"><img src="img/food-${s.id}.webp" alt=""><div><b>${nameOf(s.id)} <small>${s.lv} 級</small></b><p>${s.lv === 1 ? '出餐快三成' : s.lv === 2 ? '出餐再快，客人願意多付 12%' : '已經是招牌攤'}</p></div>${s.lv < 3 ? buyBtn('up', s.id, C.upCost(s)) : '<em>滿級</em>'}</article>`).join('')
      + '<h3>夜市建設</h3>' + Object.entries(D.BUILDS).map(([k, b]) => `<article class="row grow"><img src="img/b-${k}.webp" alt=""><div><b>${b.name}</b><p>${b.gain}</p></div>${C.has(g, k) ? '<em>已完成</em>' : buyBtn('build', k, b.cost)}</article>`).join('')
      + (g.perks.length ? `<h3>評鑑獎勵</h3><ul class="perks">${g.perks.map(k => `<li><b>${D.PERKS[k].name}</b>${D.PERKS[k].gain}</li>`).join('')}</ul>` : '');
  }
  let shownTab = '';
  function prep() {
    bar(); sky(); document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
    const el = $('panel'), a = document.activeElement, key = el.contains(a) && a.dataset.a ? `[data-a="${a.dataset.a}"][data-id="${a.dataset.id}"]` : null;
    el.innerHTML = goalLine() + ({ stock: stockTab, crew: crewTab, grow: growTab })[tab](); if (shownTab !== tab) { el.scrollTop = 0; shownTab = tab; } if (key) el.querySelector(key)?.focus({ preventScroll: true });
    const cost = C.orderCost(g), on = g.stalls.filter(s => s.staff).length, wages = g.staff.reduce((a, p) => a + (g.stalls.some(s => s.staff === p.uid) ? p.wage : p.wage * .4), 0), rent = g.stalls.reduce((a, s) => a + C.rentOf(s), 0);
    $('sum').innerHTML = `進貨 <b class="${cost > g.cash ? 'bad' : ''}">${money(cost)}</b><br>薪水和攤租 ${money(wages + rent)}`;
    $('open').disabled = cost > g.cash || !on; $('open').textContent = !on ? '沒人顧攤' : cost > g.cash ? '現金不夠進貨' : on < g.stalls.length ? `開市（${on} / ${g.stalls.length} 攤）` : '開市';
    save();
  }
  function act(a, id) {
    const s = g.stalls.find(s => s.id === id), was = g.cash; let ok = true, snd = 'tap';
    if (a === 'target+') s.target = Math.min(250, s.target + 5); else if (a === 'target-') s.target = Math.max(0, s.target - 5);
    else if (a === 'price+') s.price = Math.min(D.STALLS[id].fair * 3, s.price + 5); else if (a === 'price-') s.price = Math.max(5, s.price - 5);
    else if (a === 'auto') C.autoShift(g); else if (a === 'hire') { ok = C.hire(g, +id); snd = 'build'; } else if (a === 'fire') return askFire(+id);
    else if (a === 'stall') { ok = C.openStall(g, id); snd = 'build'; if (ok) note = `${nameOf(id)}開張了${g.stalls.at(-1).staff ? '' : '，記得安排人手'}。`; } else if (a === 'up') { ok = C.upgrade(g, id); snd = 'build'; } else if (a === 'build') { ok = C.build(g, id); snd = 'build'; }
    Sound.play(ok ? snd : 'no'); prep(); if (ok && was !== g.cash) $('cash').animate?.([{ transform: 'scale(1.25)' }, { transform: 'none' }], 250);
  }
  // 點一下動一格，按住會連續動
  let hold = 0, held = false; const stop = () => { clearTimeout(hold); hold = 0; };
  $('panel').addEventListener('pointerdown', e => { held = false; const b = e.target.closest('.step button'); if (!b) return; const { a, id } = b.dataset, run = () => { held = true; act(a, id); hold = setTimeout(run, 90); }; stop(); hold = setTimeout(run, 380); });
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, stop); $('panel').addEventListener('scroll', stop);
  $('panel').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (held) { held = false; return; } if (b && !b.disabled) act(b.dataset.a, b.dataset.id); });
  $('panel').addEventListener('contextmenu', e => { if (e.target.closest('.step')) e.preventDefault(); });
  $('panel').addEventListener('change', e => {
    const t = e.target, v = t.value === 'boss' ? 'boss' : +t.value || null;
    if (t.dataset.staff) C.assign(g, t.dataset.staff, v);
    else if (t.dataset.post) { const u = t.dataset.post === 'boss' ? 'boss' : +t.dataset.post; if (t.value) C.assign(g, t.value, u); else g.stalls.forEach(s => { if (s.staff === u) s.staff = null; }); }
    Sound.play('tap'); prep();
  });
  $('tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; Sound.play('tap'); prep(); } };

  // ---- 對話框：按鈕用 data-i，按下後把號碼交給 done
  const box = $('box'); let done = null;
  box.addEventListener('cancel', e => e.preventDefault());
  box.onclick = e => { const b = e.target.closest('[data-i]'); if (b && !b.disabled) done?.(+b.dataset.i, b); };
  function ask(html, fn) { box.innerHTML = html; done = fn; if (!box.open) box.showModal(); box.scrollTop = 0; box.querySelector('h2')?.focus({ preventScroll: true }); }
  const shut = () => { done = null; box.close(); };
  function askFire(uid) { const p = g.staff.find(p => p.uid === uid); ask(`<img class="face" src="img/crew-${p.who}.webp" alt=""><h2 tabindex="-1">請${D.WHO[p.who]}離開？</h2><p>離開後就不會再付薪水，之後他可能會再來應徵。</p><button type="button" data-i="1">請他離開</button><button type="button" class="main" data-i="0">留下來</button>`, i => { if (i) C.fire(g, uid); shut(); prep(); }); }
  const EVPIC = { fair: 'cust-family-0', exam: 'cust-student-0', bus: 'cust-tourist-0', payday: 'cust-worker-0', star: 'cust-tourist-1', check: 'icon-hand', order: 'cust-worker-1' };
  function event() {
    if (!g.event) return; const e = g.event, v = D.EVENTS[e.id], who = g.staff.find(p => p.uid === e.who);
    if (v.staff && !who) { g.event = null; return prep(); }
    ask(`<img class="face" src="img/${v.staff ? 'crew-' + who.who : EVPIC[e.id] ?? 'food-' + e.stall}.webp" alt=""><h2 tabindex="-1">${C.eventText(g, v.title)}</h2><p>${C.eventText(g, v.text)}</p>` + v.opts.map((o, i) => `<button type="button" class="${v.opts.length < 2 ? 'main' : 'opt'}" data-i="${i}" ${C.eventFee(g, o) > g.cash ? 'disabled' : ''}><b>${C.eventText(g, o.t, o)}</b>${o.hint ? `<span>${C.eventText(g, o.hint, o)}</span>` : ''}</button>`).join(''), i => {
      const r = C.choose(g, i); if (!r) return; note = r.msg; Sound.play('tap'); shut(); prep();
    });
  }

  // ---- 營業
  $('open').onclick = () => {
    save(); const x = C.open(g); if (!x) return prep(); n = x; note = ''; if (!n.st[sel]) sel = Object.keys(n.st)[0]; Scene.clear(); Sound.play('open'); view('night');
    $('chips').innerHTML = Object.keys(n.st).map(id => `<button type="button" data-id="${id}" aria-label="${nameOf(id)}"><img src="img/food-${id}.webp" alt=""></button>`).join(''); nightBar(true);
  };
  let actKey = '';
  function nightBar(force) {
    const min = 18 * 60 + Math.min(1, n.t / n.end) * 360, a = sel && n.st[sel]; $('cash').textContent = money(g.cash);
    $('clock').firstChild.textContent = `${Math.floor(min / 60)}:${String(Math.floor(min % 60 / 10) * 10).padStart(2, '0')}`.replace('24:00', '收攤中'); $('clock').querySelector('u').style.width = Math.min(100, n.t / n.end * 100) + '%';
    $('take').textContent = '營業額 ' + money(Object.values(n.st).reduce((t, a) => t + a.rev, 0));
    const key = [sel, n.energy, a?.cut, a?.call > 0, a?.help > 0, a && g.cash >= C.restockPrice(g, sel), n.wet, speed].join(); if (key === actKey && !force) return; actKey = key;
    $('chips').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === sel));
    $('who').textContent = a ? `${nameOf(sel)}，還能出手 ${n.energy} 次` : n.wet ? '下雨了，人潮變少。點一個攤位來幫忙' : '點一個攤位，老闆可以出手幫忙';
    const b = (k, ic, t, s, off, on) => `<button type="button" data-k="${k}" ${off ? 'disabled' : ''} aria-pressed="${!!on}"><img src="img/icon-${ic}.webp" alt=""><b>${t}</b><span>${s}</span></button>`;
    $('acts').innerHTML = b('call', 'horn', '叫賣', a?.call > 0 ? '進行中' : '吸引客人', !a || !n.energy || a.call > 0, a?.call > 0) + b('help', 'hand', '幫忙出餐', a?.help > 0 ? '進行中' : '快兩倍', !a || !n.energy || a.help > 0, a?.help > 0) + b('stock', 'box', '補 10 份', a ? money(C.restockPrice(g, sel)) : '比較貴', !a || g.cash < C.restockPrice(g, sel)) + b('cut', 'tag', a?.cut ? '恢復原價' : '打八折', a?.cut ? '特價中' : '清庫存', !a, a?.cut);
    document.querySelectorAll('[data-speed]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.speed === speed));
  }
  $('chips').onclick = e => { const b = e.target.closest('[data-id]'); if (b) { sel = b.dataset.id; Sound.play('tap'); nightBar(); } };
  $('acts').onclick = e => { const b = e.target.closest('[data-k]'); if (b && !b.disabled && n && sel) { Sound.play(C.act(g, n, sel, b.dataset.k) ? b.dataset.k === 'call' ? 'call' : 'tap' : 'no'); nightBar(true); } };
  $('speed').onclick = e => { const b = e.target.closest('button'); if (!b || !n) return; if (b.id === 'skip') return finish(); speed = +b.dataset.speed; nightBar(); };
  Scene.cv.onclick = e => {
    const i = Scene.hit(e), s = g?.stalls.find(s => s.slot === i); if (i < 0) return;
    if (n) { if (s && n.st[s.id]) { sel = s.id; Sound.play('tap'); nightBar(); } } else if (g.phase === 'prep') { tab = s ? 'stock' : 'grow'; prep(); if (s) $('panel').querySelectorAll('.row')[g.stalls.indexOf(s)]?.scrollIntoView({ block: 'center' }); }
  };
  function finish() { if (!n) return; const x = n; n = null; const r = C.close(g, x); Sound.play('close'); save(); bar(); report(r); }

  // ---- 收攤報表
  function report(r) {
    const line = (t, v, c = '') => `<tr class="${c}"><th scope="row">${t}</th><td>${v < 0 ? '−' : ''}${money(Math.abs(v))}</td></tr>`, ups = r.ups.filter(u => g.staff.some(p => p.uid === u));
    const why = x => [x.out && `買不到 ${x.out}`, x.queue && `嫌久 ${x.queue}`, x.price && `嫌貴 ${x.price}`].filter(Boolean).join('、') || '沒有';
    ask(`<h2 tabindex="-1">第 ${r.day} 晚收攤</h2><p class="net ${r.net < 0 ? 'bad' : 'good'}"><span>${r.net < 0 ? '今晚虧' : '今晚淨賺'}</span><b>${money(Math.abs(r.net))}</b></p>
      <p class="tip">${r.dealFail ? '團購的貨沒交齊，客人不太高興，星等掉了一點。' : ''}${r.loan ? '現金見底，互助會先借你 3,000，之後每晚還 500，共還 3,500。還完之前不能再借。' : r.tip}</p>
      <div class="cols"><table class="sum">${line('營業額', r.rev)}${r.deal ? line('公司團購', r.deal) : ''}${line('進貨', -r.cost)}${line('薪水', -r.wages)}${line('攤租', -r.rent)}${r.back ? line('還款', -r.back) : ''}</table>
      <dl class="facts"><div><dt>來客</dt><dd>${r.visitors} 人</dd></div><div><dt>天氣</dt><dd>${r.wet ? '下雨' : '沒下雨'}</dd></div><div><dt>星等</dt><dd>${g.star.toFixed(1)}（${r.star >= 0 ? '+' : '−'}${Math.abs(r.star).toFixed(2)}）</dd></div></dl></div>
      <table class="stalls"><thead><tr><th>攤位</th><th>賣出</th><th>壞掉</th><th>沒買的原因</th></tr></thead><tbody>${r.rows.map(x => `<tr><th scope="row">${nameOf(x.id)}</th><td>${x.sold} / ${x.start}</td><td>${x.bad}</td><td>${why(x)}</td></tr>`).join('')}</tbody></table>
      ${ups.map(u => { const p = g.staff.find(p => p.uid === u); return `<div class="train" data-u="${u}"><img src="img/crew-${p.who}.webp" alt=""><p>${D.WHO[p.who]}有進步，要練什麼？薪水每晚加 35。</p><div>${Object.entries(SKILL).map(([k, t], i) => `<button type="button" data-i="${i + 1}" ${p[k] >= 5 ? 'disabled' : ''}>${t} ${p[k]}</button>`).join('')}</div></div>`; }).join('')}
      <button type="button" class="main" data-i="0">${g.phase === 'broke' ? '看看怎麼辦' : g.day % 7 === 0 && g.day <= D.NIGHTS ? '看評鑑結果' : '準備下一晚'}</button>`, (i, b) => {
      if (i) { const t = b.closest('.train'), u = +t.dataset.u, k = Object.keys(SKILL)[i - 1]; C.train(g, u, k); r.ups = r.ups.filter(x => x !== u); save(); Sound.play('build'); t.innerHTML = `<p>${D.WHO[g.staff.find(p => p.uid === u).who]}的${SKILL[k]}變好了。</p>`; return; }
      Sound.play('tap'); if (g.phase === 'broke') return broke(); C.afterReport(g); next();
    });
  }
  function next() { save(); if (g.phase === 'review') return review(); shut(); start(); }
  function review() {
    const w = C.goalNow(g), r = g.result && g.day === D.NIGHTS ? g.result : null, ok = g.passed; bar();
    const got = `<ul class="checks"><li class="${g.stalls.length >= w.stalls ? 'ok' : ''}">攤位 ${g.stalls.length} / ${w.stalls}</li><li class="${g.star >= w.star ? 'ok' : ''}">星等 ${g.star.toFixed(1)} / ${w.star.toFixed(1)}</li><li class="${C.weekNet(g) >= w.net ? 'ok' : ''}">本週淨賺 ${money(C.weekNet(g))} / ${money(w.net)}</li></ul>`;
    if (ok) Sound.play('win');
    ask((r ? `<img class="face" src="img/crew-bear.webp" alt=""><h2 tabindex="-1">${r.won ? '整條街都是你的了！' : '28 晚結束'}</h2><p class="title">${r.title}</p><p>總營業額 ${money(r.total)}，開了 ${r.stalls} 攤，${r.star.toFixed(1)} 星。</p>` : `<h2 tabindex="-1">第 ${C.week(g) + 1} 週評鑑${ok ? '通過' : '沒過'}</h2>`) + got
      + (ok && g.offers.length ? `<p>選一個獎勵，之後每晚都有效。</p>` + g.offers.map((k, i) => `<button type="button" class="opt" data-i="${i}"><b>${D.PERKS[k].name}</b><span>${D.PERKS[k].gain}</span></button>`).join('') : `<p>${r ? '夜市可以繼續開，沒有期限。' : '這週沒有獎勵，下週的評鑑還可以追上來。'}</p><button type="button" class="main" data-i="-1">繼續營業</button>`)
      + (r ? '<button type="button" class="plain" data-i="-2">從頭開一家新的</button>' : ''), i => { if (i === -2) { shut(); return fresh(); } C.takePerk(g, i < 0 ? null : g.offers[i]); Sound.play('build'); next(); });
  }
  function broke() {
    const w = store.get(WEEK), can = C.valid(w); save();
    ask(`<h2 tabindex="-1">現金用完了</h2><p>互助會的錢還沒還完，沒辦法再借。${can ? `可以回到第 ${w.day} 晚開市前，換個做法再試一次。` : ''}</p>${can ? `<button type="button" class="main" data-i="1">回到第 ${w.day} 晚</button>` : ''}<button type="button" class="plain" data-i="2">從頭開始</button>`, i => { shut(); if (i === 1) { g = w; tab = 'stock'; note = '回到這週開始的時候了。'; start(true); } else fresh(); });
  }

  // ---- 進入遊戲
  function start(back) {
    n = null; view('prep'); if (g.day % 7 === 1 && !back) store.set(WEEK, g); prep(); $('panel').scrollTop = 0; event();
  }
  function enter() { if (g.phase === 'night') g.phase = 'prep'; if (g.phase === 'prep') return start(); view('prep'); prep(); if (g.phase === 'broke') broke(); else if (g.phase === 'review') review(); else report(g.report); }
  let first = 'tea', level = 'normal';
  function fresh() {
    const draw = () => {
      $('firsts').innerHTML = D.STARTERS.map(k => `<button type="button" data-v="${k}" aria-pressed="${k === first}"><img src="img/food-${k}.webp" alt=""><b>${nameOf(k)}</b><span>${{ hulu: '便宜耐放，家庭最愛', tea: '出餐快，學生最愛', chicken: '賺得多，壞得也快' }[k]}</span></button>`).join('');
      $('levels').innerHTML = Object.entries(D.LEVELS).map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${k === level}"><b>${l.name}</b><span>${l.note}</span></button>`).join('');
    }; draw(); if (!$('newBox').open) $('newBox').showModal();
    $('firsts').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { first = b.dataset.v; draw(); Sound.play('tap'); } }; $('levels').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { level = b.dataset.v; draw(); Sound.play('tap'); } };
  }
  $('begin').onclick = () => { g = C.newGame(level, first, (Math.random() * 2 ** 31) | 0); tab = 'stock'; note = ''; shownTab = ''; $('newBox').close(); start(); };
  function cover() { view('cover'); $('resume').hidden = !g; if (g) $('resume').textContent = `繼續第 ${g.day} 晚`; $('fresh').textContent = g ? '開一家新的' : '開始擺攤'; $('fresh').className = g ? 'second' : 'main'; }
  $('resume').onclick = () => { Sound.play('tap'); enter(); }; $('fresh').onclick = fresh;
  const soundText = () => { $('sound').textContent = Sound.on ? '聲音：開' : '聲音：關'; }; soundText();
  $('sound').onclick = () => { Sound.toggle(); soundText(); Sound.play('tap'); };
  $('menu').onclick = () => $('helpBox').showModal();
  $('quit').onclick = () => { $('helpBox').close(); if (n) { n = null; g = store.get(KEY); } cover(); };
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
  if (/\/tycoon\//.test(location.pathname)) $('allGames').hidden = false;

  let last = 0, clock = 0, coins = 0;
  function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; clock += dt;
    if (n && !document.querySelector('dialog[open]')) { for (let i = 0; i < speed; i++) C.step(g, n, dt); if (n.log.length !== coins) { if (n.log.length) Sound.play('coin'); coins = n.log.length; } nightBar(); }
    const v = document.body.dataset.view; if (v === 'night' || (v === 'prep' && wide.matches)) Scene.draw(g, n, n ? sel : null, clock, dt); coins = 0;
    if (n?.done) finish(); requestAnimationFrame(frame);
  }
  addEventListener('resize', Scene.size); wide.addEventListener('change', Scene.size);
  cover(); requestAnimationFrame(frame);
  if (/[?&]dev/.test(location.search)) window.dev = { get g() { return g; }, set g(x) { g = x; }, get n() { return n; }, start, enter, prep, finish };
})();
