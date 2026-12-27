// 經營規則，不碰畫面。座標用 780 x 1200 的街景。
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : root.Data;
  const W = 780, H = 1200, ROAD = W / 2, ROW = [392, 642, 892, 1142]; // ROW：每排攤位前面排隊的地面高度
  const slotPos = i => ({ side: i % 2 ? 1 : -1, y: ROW[i >> 1] });
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), keys = Object.keys(D.TYPES);
  const rnd = g => { let t = g.r = (g.r + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const int = (g, a, b) => a + Math.floor(rnd(g) * (b - a + 1)), pick = (g, a) => a[Math.floor(rnd(g) * a.length)];
  const has = (g, k) => g.builds.includes(k), perk = (g, k) => g.perks.includes(k);
  const week = g => Math.floor((g.day - 1) / 7), dow = g => (g.day - 1) % 7;
  const round10 = x => Math.round(x / 10) * 10;

  // ---- 開局與每天的準備
  function forecast(g, day) {
    const temp = pick(g, ['hot', 'mild', 'mild', 'cool']), rain = pick(g, [0, 10, 10, 20, 40, 70]);
    return { temp, rain: day <= 2 ? 0 : rain };
  }
  function newGame(level, first, seed) {
    const g = { v: 1, level, r: seed | 0, day: 1, cash: D.LEVELS[level].cash, star: 3, stalls: [], staff: [], pool: [], builds: [], perks: [], market: {}, uid: 0, loan: 0, loans: 0, phase: 'prep', total: 0, hist: [], tip: 0 };
    for (const k in D.STALLS) g.market[k] = 1;
    g.stalls.push(makeStall(first, 0)); g.stalls[0].staff = 'boss';
    g.today = { temp: 'mild', rain: 0 }; g.next = forecast(g, 2);
    fillPool(g); return g;
  }
  const makeStall = (id, slot) => ({ id, slot, lv: 1, stock: 0, target: 25, price: D.STALLS[id].fair, staff: null, last: null });
  const wageOf = s => 120 + 55 * (s.spd + s.cook + s.charm - 3);
  function person(g) {
    const used = [...g.staff, ...g.pool].map(s => s.who), free = Object.keys(D.WHO).filter(w => !used.includes(w));
    if (!free.length) return null;
    const pts = 6 + Math.min(3, week(g)) + int(g, 0, 2), s = { uid: ++g.uid, who: pick(g, free), spd: 1, cook: 1, charm: 1, hp: D.HP, xp: 0, off: false };
    for (let n = pts - 3; n > 0;) { const k = pick(g, ['spd', 'cook', 'charm']); if (s[k] < 5) { s[k]++; n--; } }
    s.wage = wageOf(s); return s;
  }
  function fillPool(g) { g.pool = []; for (let i = 0; i < 3; i++) { const p = person(g); if (p) g.pool.push(p); } }

  // ---- 每攤的即時數字
  const buyPrice = (g, id) => Math.max(1, Math.round(D.STALLS[id].cost * g.market[id] * (perk(g, 'bulk') ? .88 : 1)));
  const need = s => Math.max(0, s.target - s.stock);
  const orderCost = g => g.stalls.reduce((a, s) => a + (s.staff ? need(s) * buyPrice(g, s.id) : 0), 0);
  const worker = (g, s) => s.staff === 'boss' ? { uid: 'boss', who: 'bear', spd: 3, cook: 3, charm: 3, hp: D.HP } : g.staff.find(p => p.uid === s.staff);
  const tempMul = (st, temp) => temp === 'hot' ? 1 - .4 * st.hot : temp === 'cool' ? 1 + .4 * st.hot : 1;
  const rentOf = s => round10(80 + D.STALLS[s.id].open * .025 + (s.lv - 1) * 50);
  const upCost = s => s.lv >= 3 ? 0 : round10(Math.max(2500, D.STALLS[s.id].open) * (s.lv === 1 ? .7 : 1.2));
  const spoilOf = (g, id) => D.STALLS[id].spoil * (has(g, 'freezer') ? .5 : 1) * (perk(g, 'keep') ? .65 : 1);
  const mixOf = g => { const m = D.MIX[dow(g)].slice(), b = g.mood?.type; if (b) m[keys.indexOf(b)] += .35; const t = m.reduce((a, x) => a + x); return m.map(x => x / t); };
  // 今晚的人潮，還沒算下雨
  // 各種加成相乘後開 0.8 次方，避免好事全擠在同一晚時人多到失控
  const crowd = g => (38 + 21 * g.stalls.filter(s => s.staff).length) * (.55 + .15 * g.star) * D.LEVELS[g.level].crowd * boost(g) ** .8;
  const boost = g => D.CROWD[dow(g)] * (g.mood?.crowd ?? 1) * (has(g, 'lamps') ? 1.12 : 1) * (has(g, 'gate') ? 1.18 : 1) * (has(g, 'stage') && dow(g) > 3 ? 1.25 : 1) * (perk(g, 'regular') ? 1.1 : 1);
  const wetMul = g => has(g, 'roof') ? .88 : .6;
  // 今晚這一攤有多熱門：1 是普通的一天。只看當天的條件，不算夜市建設
  function heat(g, id) {
    const st = D.STALLS[id], m = mixOf(g), now = m.reduce((a, x, i) => a + x * st.love[i], 0) * tempMul(st, g.today.temp) * (D.CROWD[dow(g)] * (g.mood?.crowd ?? 1)) ** .8;
    return now / (st.love.reduce((a, x) => a + x, 0) / 4 * 1.05);
  }

  // ---- 準備階段的動作，成功回傳 true
  function openStall(g, id) { const c = D.STALLS[id].open; if (g.stalls.length >= 8 || g.stalls.some(s => s.id === id) || g.cash < c) return false; g.cash -= c; const s = makeStall(id, g.stalls.length); const p = idle(g)[0]; if (p) s.staff = p.uid; g.stalls.push(s); return true; }
  function upgrade(g, id) { const s = g.stalls.find(s => s.id === id), c = upCost(s); if (!c || g.cash < c) return false; g.cash -= c; s.lv++; return true; }
  function build(g, k) { const c = D.BUILDS[k].cost; if (has(g, k) || g.cash < c) return false; g.cash -= c; g.builds.push(k); return true; }
  function hire(g, uid) { const i = g.pool.findIndex(p => p.uid === uid); if (i < 0 || g.staff.length >= 10) return false; const [p] = g.pool.splice(i, 1); g.staff.push(p); const s = g.stalls.find(s => !s.staff); if (s) s.staff = p.uid; return true; }
  function fire(g, uid) { g.staff = g.staff.filter(p => p.uid !== uid); g.stalls.forEach(s => { if (s.staff === uid) s.staff = null; }); }
  const canWork = p => p.hp > 0 && !p.off;
  const idle = g => g.staff.filter(p => canWork(p) && !g.stalls.some(s => s.staff === p.uid));
  function assign(g, id, uid) { const s = g.stalls.find(s => s.id === id), o = uid && g.stalls.find(x => x.staff === uid); if (o && o !== s) o.staff = s.staff; s.staff = uid; }
  function autoShift(g) { // 體力好的先排，好手放在貴的攤位
    const ok = g.staff.filter(canWork).sort((a, b) => (b.hp > 2) - (a.hp > 2) || b.hp - a.hp).slice(0, g.stalls.length), pow = p => p.spd * 1.2 + p.cook + p.charm;
    const ps = [...ok, ...(ok.length < g.stalls.length ? [{ uid: 'boss', spd: 3, cook: 3, charm: 3 }] : [])].sort((a, b) => pow(b) - pow(a));
    // 人手夠的時候老闆只換掉體力見底的人
    const weak = ps.findIndex(p => p.hp <= 1); if (weak >= 0 && !ps.some(p => p.uid === 'boss')) ps[weak] = { uid: 'boss' };
    g.stalls.forEach(s => s.staff = null);
    [...g.stalls].sort((a, b) => D.STALLS[b.id].fair * heat(g, b.id) - D.STALLS[a.id].fair * heat(g, a.id)).forEach((s, i) => s.staff = ps[i]?.uid ?? null);
  }

  // ---- 事件
  function rollEvent(g) {
    g.event = null; g.mood = null;
    if (g.day < 3 || rnd(g) > .6) return;
    const seen = g.lastEvents ?? [], list = Object.entries(D.EVENTS).filter(([k, e]) => !seen.includes(k) && (!e.staff || g.staff.length > 1));
    let r = rnd(g) * list.reduce((a, [, e]) => a + e.w, 0); const [id] = list.find(([, e]) => (r -= e.w) < 0) ?? list[0];
    const st = pick(g, g.stalls), p = g.staff.length ? pick(g, g.staff) : null, n = 8 + 4 * week(g), scale = 1 + week(g) * .8;
    g.event = { id, stall: st.id, who: p?.uid, n, pay: round10(n * D.STALLS[st.id].fair * .95), raise: 60, scale };
    g.lastEvents = [id, ...seen].slice(0, 4);
  }
  const eventFee = (g, o) => o.fee ? round10(o.fee * g.event.scale) : 0;
  function eventText(g, s, o) {
    const e = g.event, p = g.staff.find(p => p.uid === e.who);
    return s.replace('{stall}', D.STALLS[e.stall].name).replace('{who}', p ? D.WHO[p.who] : '').replace('{n}', e.n).replace('{pay}', e.pay).replace('{raise}', e.raise).replace('{fine}', round10(1500 * e.scale)).replace('{fee}', o ? eventFee(g, o) : '');
  }
  const FX = {
    none() {}, fair: g => { g.mood = { type: 'family', crowd: 1.3 }; }, exam: g => { g.mood = { type: 'student', crowd: 1.3 }; }, bus: g => { g.mood = { type: 'tourist', crowd: 1.3 }; }, payday: g => { g.mood = { type: 'worker', crowd: 1.3 }; },
    sale: (g, e) => { g.market[e.stall] = .5; },
    starYes: g => { g.mood = { crowd: 1.35 }; return '影片大受歡迎，今晚人潮多 35%。'; },
    starNo: g => { if (rnd(g) < .4) { g.mood = { crowd: 1.2 }; return '他自己付錢，還是幫你宣傳了。今晚人潮多 20%。'; } return '他拍拍手就走了，今晚一切照舊。'; },
    checkYes: g => { g.star = clamp(g.star + .1, 1, 5); return '稽查順利過關，客人也覺得很乾淨。'; },
    checkNo: (g, e) => { if (rnd(g) < .5) { const f = Math.min(g.cash, round10(1500 * e.scale)); g.cash -= f; g.star = clamp(g.star - .25, 1, 5); return `稽查員來了，罰 ${f} 元，星等也掉了。`; } return '今晚沒有人來稽查，鬆了一口氣。'; },
    fixYes: () => '爐台修好了，火力十足。', fixNo: (g, e) => { g.mood = { slow: e.stall }; return `今晚${D.STALLS[e.stall].name}出餐會慢三成。`; },
    raiseYes: (g, e) => { const p = g.staff.find(p => p.uid === e.who); p.wage += e.raise; p.hp = D.HP; p.spd = Math.min(5, p.spd + 1); return `${D.WHO[p.who]}很開心，做事更俐落了。`; },
    raiseNo: (g, e) => { const p = g.staff.find(p => p.uid === e.who); p.hp = Math.max(0, p.hp - 2); if (!canWork(p)) off(g, p); return `${D.WHO[p.who]}點點頭，看起來有點累。`; },
    leaveYes: (g, e) => { const p = g.staff.find(p => p.uid === e.who); p.off = true; off(g, p); return `${D.WHO[p.who]}謝謝你，明晚會精神滿滿回來。`; },
    leaveNo: (g, e) => { const p = g.staff.find(p => p.uid === e.who); p.hp = Math.max(0, p.hp - 2); if (!canWork(p)) off(g, p); return p.hp ? `${D.WHO[p.who]}答應留下來，但是體力少了 2 格。` : `${D.WHO[p.who]}體力見底，今晚還是得休息。`; },
    orderYes: (g, e) => { g.deal = { stall: e.stall, n: e.n, pay: e.pay }; return `${D.STALLS[e.stall].name}記得多備 ${e.n} 份，開市時會先交貨。`; },
  };
  const off = (g, p) => g.stalls.forEach(s => { if (s.staff === p.uid) s.staff = null; });
  function choose(g, i) { const e = g.event, o = D.EVENTS[e.id].opts[i], fee = eventFee(g, o); if (g.cash < fee) return null; g.cash -= fee; const msg = FX[o.fx](g, e) ?? ''; g.event = null; return { msg }; }

  // ---- 營業
  function open(g) {
    const cost = orderCost(g), open = g.stalls.filter(s => s.staff); if (cost > g.cash || !open.length) return null;
    g.cash -= cost;
    const n = { t: 0, end: 40 + (perk(g, 'late') ? 5 : 0), wet: rnd(g) * 100 < g.today.rain, agents: [], spawn: 0, aid: 0, done: false, cost, pay: 0, extra: 0, energy: 3 + (perk(g, 'horn') ? 2 : 0), happy: 0, judged: 0, visitors: 0, log: [], st: {} };
    for (const s of open) { s.stock += need(s); n.st[s.id] = { id: s.id, s, q: [], sold: 0, rev: 0, want: 0, price: 0, queue: 0, out: 0, prep: 0, call: 0, help: 0, cut: false, start: s.stock, w: { ...worker(g, s) } }; }
    if (g.deal) { const s = g.stalls.find(s => s.id === g.deal.stall), a = n.st[g.deal.stall]; if (a && s.stock >= g.deal.n) { s.stock -= g.deal.n; g.cash += g.deal.pay; n.deal = g.deal.pay; } else { n.dealFail = true; g.star = clamp(g.star - .2, 1, 5); } g.deal = null; }
    n.total = crowd(g) * (n.wet ? wetMul(g) : 1) * n.end / 40; n.mix = mixOf(g); g.phase = 'night'; return n;
  }
  const priceNow = a => a.cut ? Math.round(a.s.price * .8) : a.s.price;
  function weight(g, n, a, ty) { const st = D.STALLS[a.id]; return st.love[ty] * tempMul(st, g.today.temp) * (1 + .12 * (a.w.charm - 3)) * (a.call > 0 ? 3 : 1) * (a.cut ? 1.25 : 1); }
  function decide(g, n, c) {
    c.goal = null; if (n.t > n.end - 2 || c.tries >= 3 || c.left <= 0) return;
    const list = Object.values(n.st).filter(a => !c.seen.includes(a.id)), ws = list.map(a => weight(g, n, a, c.ty)); let r = rnd(g) * (ws.reduce((a, x) => a + x, 0) + .75);
    for (let i = 0; i < list.length; i++) if ((r -= ws[i]) < 0) { c.goal = list[i].id; c.seen.push(c.goal); c.tries++; list[i].want++; return; }
  }
  const wtpOf = (g, a, c) => D.STALLS[a.id].fair * D.TYPES[keys[c.ty]].wtp * c.purse * (1 + .055 * (a.w.cook - 3)) * (a.s.lv === 3 ? 1.12 : 1) * (has(g, 'cat') ? 1.06 : 1) * (perk(g, 'recipe') ? 1.07 : 1);
  const say = (n, c, k) => { c.say = k; c.sayT = 1.6; };
  const judge = (n, v) => { n.happy += v; n.judged++; };
  function miss(g, n, a, c, why) { a[why]++; say(n, c, why); judge(n, { price: .3, queue: .18, out: .18 }[why]); c.state = 'walk'; decide(g, n, c); }
  const speedOf = (g, n, a) => (1 + .13 * (a.w.spd - 3)) * [1, 1.3, 1.6][a.s.lv - 1] * (a.w.hp <= 1 ? .65 : 1) * (a.help > 0 ? 2.2 : 1) * (perk(g, 'drill') ? 1.12 : 1) * (g.mood?.slow === a.id ? .7 : 1);
  // 隊伍第 i 個人站的位置：從攤位前面往路中間排
  const spot = (a, i) => { const p = slotPos(a.s.slot); return { x: ROAD + p.side * (290 - Math.min(i, 5) * 46), y: p.y + (i % 2) * 10 }; };
  const go = (c, x, y, d) => { const dx = x - c.x, dy = y - c.y, l = Math.hypot(dx, dy); if (l <= d) { c.x = x; c.y = y; return true; } c.x += dx / l * d; c.y += dy / l * d; c.face = dx < -1 ? -1 : dx > 1 ? 1 : c.face; return false; };

  function step(g, n, dt) {
    if (n.done) return; n.t += dt;
    // 人潮：剛開市慢慢來，中段最多
    const u = n.t / n.end; if (u < .9) { n.spawn += n.total * dt / n.end * (u < .15 ? .7 : u < .65 ? 1.32 : .85) * (Object.values(n.st).some(a => a.call > 0) ? 1.25 : 1); }
    while (n.spawn >= 1) {
      n.spawn--; n.visitors++; let r = rnd(g), ty = 0; while (ty < 3 && (r -= n.mix[ty]) > 0) ty++;
      const up = rnd(g) < .5, z = (rnd(g) + rnd(g) + rnd(g)) / 1.5 - 1; // z 約在 -1 到 1
      const c = { id: ++n.aid, ty, look: int(g, 0, 1), x: ROAD + (rnd(g) - .5) * 90, y: up ? H + 60 : 150, dir: up ? -1 : 1, lane: (rnd(g) - .5) * 100, purse: 1.26 + z * .58, wait: D.TYPES[keys[ty]].wait * (.75 + rnd(g) * .5) + (has(g, 'seats') ? 1.5 : 0) + (perk(g, 'music') ? 1.5 : 0), left: 1 + (rnd(g) < (has(g, 'seats') ? .7 : .45) ? 1 : 0), v: 125 + rnd(g) * 45, seen: [], tries: 0, state: 'walk', got: 0, face: 1, sayT: 0 };
      decide(g, n, c); n.agents.push(c);
    }
    for (const a of Object.values(n.st)) {
      a.call = Math.max(0, a.call - dt); a.help = Math.max(0, a.help - dt);
      const c = a.q[0]; if (!c || c.state !== 'queue' || !c.there) { a.prep = 0; continue; }
      a.prep += dt * speedOf(g, n, a) / D.STALLS[a.id].serve;
      if (a.prep >= 1) {
        a.prep = 0; a.q.shift(); const p = priceNow(a), tip = perk(g, 'tips') ? Math.round(p * .05) : 0;
        a.s.stock--; a.sold++; a.rev += p + tip; g.cash += p + tip; n.log.push({ k: 'sale', id: a.id, p: p + tip });
        judge(n, clamp(.55 + (wtpOf(g, a, c) / p - 1) * 1.1 - Math.max(0, c.q - 4) * .03, .2, 1)); c.got++; c.left--; c.bag = a.id; c.state = 'walk'; c.q = 0; say(n, c, 'yum'); decide(g, n, c);
      }
    }
    for (const c of n.agents) {
      c.sayT -= dt; const d = c.v * dt;
      if (c.state === 'queue') {
        const a = n.st[c.at], i = a.q.indexOf(c), p = spot(a, i); c.there = go(c, p.x, p.y, d * 1.4); c.q += dt;
        if (c.q > c.wait * 2.6 && i > 0) { a.q.splice(i, 1); miss(g, n, a, c, 'queue'); }
        else if (n.t > n.end + 5) { a.q.splice(i, 1); c.state = 'walk'; c.goal = null; }
      } else if (c.goal) {
        const a = n.st[c.goal], p = slotPos(a.s.slot), x = ROAD + p.side * 62;
        if (Math.abs(c.y - p.y) > 12 && Math.abs(c.x - ROAD) > 95) go(c, ROAD + Math.sign(c.x - ROAD) * 80, c.y, d); // 先走回路上
        else if (go(c, x, p.y, d)) {
          if (priceNow(a) > wtpOf(g, a, c)) miss(g, n, a, c, 'price');
          else if (a.s.stock <= a.q.length) miss(g, n, a, c, 'out');
          else if (a.q.length > c.wait) miss(g, n, a, c, 'queue');
          else { c.state = 'queue'; c.at = a.id; c.there = false; c.q = 0; a.q.push(c); }
        }
      } else if (Math.abs(c.x - ROAD) > 85) go(c, ROAD + Math.sign(c.x - ROAD) * 60, c.y, d);
      else { c.y += c.dir * d; c.x += clamp(ROAD + c.lane - c.x, -d * .4, d * .4); c.gone = c.y < 140 || c.y > H + 70; }
    }
    n.agents = n.agents.filter(c => !c.gone);
    if (n.t > n.end + 5 || (n.t > n.end && !n.agents.some(c => c.state === 'queue' || c.goal))) n.done = true;
  }
  // 老闆出手
  const restockPrice = (g, id) => Math.round(buyPrice(g, id) * 1.6) * 10;
  function act(g, n, id, k) {
    const a = n.st[id]; if (!a || n.done) return false;
    if (k === 'stock') { const c = restockPrice(g, id); if (g.cash < c) return false; g.cash -= c; n.extra += c; a.s.stock += 10; a.start += 10; return true; }
    if (k === 'cut') { a.cut = !a.cut; return true; }
    if (n.energy < 1 || a[k] > 0) return false; n.energy--; a[k] = 8; return true;
  }

  // ---- 收攤
  function close(g, n) {
    while (!n.done) step(g, n, .05);
    const rows = Object.values(n.st).map(a => { const left = a.s.stock, bad = Math.round(left * spoilOf(g, a.id)); a.s.stock = left - bad; a.s.last = { sold: a.sold, want: a.want, price: a.price, queue: a.queue, out: a.out, start: a.start, bad }; return { id: a.id, sold: a.sold, start: a.start, rev: a.rev, price: a.price, queue: a.queue, out: a.out, want: a.want, left: left - bad, bad, lost: bad * buyPrice(g, a.id) }; });
    let wages = 0; const ups = [];
    for (const p of g.staff) {
      const on = Object.values(n.st).some(a => a.w.uid === p.uid); wages += on ? p.wage : Math.round(p.wage * .4);
      if (on) { p.hp--; p.xp++; if (p.xp >= 4 && p.spd + p.cook + p.charm < 15) { p.xp = 0; ups.push(p.uid); } } else p.hp = p.off ? D.HP : Math.min(D.HP, p.hp + 3 + (perk(g, 'bento') ? 1 : 0));
      p.off = false;
    }
    const rent = g.stalls.reduce((a, s) => a + rentOf(s), 0), rev = rows.reduce((a, r) => a + r.rev, 0), back = g.loan ? Math.min(g.loan, 500) : 0;
    g.cash -= wages + rent + back; g.loan -= back;
    const mood = n.judged ? n.happy / n.judged : .5, was = g.star; g.star = clamp(g.star + (clamp(1.1 + mood * 5, 1, 5) - g.star) * .16, 1, 5);
    const rep = { day: g.day, wet: n.wet, rows, rev, cost: n.cost + n.extra, wages, rent, back, deal: n.deal ?? 0, dealFail: !!n.dealFail, net: rev + (n.deal ?? 0) - n.cost - n.extra - wages - rent - back, visitors: n.visitors, star: g.star - was, ups, tip: advice(rows) };
    g.total += rev + rep.deal; g.hist.push(rep.net); g.mood = null; g.report = rep; g.phase = 'report';
    if (g.cash < 0) { if (g.loan > 0) g.phase = 'broke'; else { g.cash += 3000; g.loan = 3500; g.loans++; rep.loan = true; } }
    return rep;
  }
  function advice(rows) {
    const c = []; for (const r of rows) {
      const nm = D.STALLS[r.id].name;
      c.push([r.out * 1.1, `${nm}賣完後還有 ${r.out} 人想買，可以多備一點。`], [r.queue * 1.1, `${nm}有 ${r.queue} 人嫌隊伍太長，換手腳快的人或升級攤車。`], [r.want > 8 && r.price / r.want > .35 ? r.price : 0, `${nm}有 ${r.price} 人覺得太貴，試試降價。`], [r.want > 8 && r.price / r.want < .06 && !r.queue && r.out < 3 ? r.sold * .25 : 0, `${nm}幾乎沒有人嫌貴，可以試著漲一點。`], [r.bad * .6, `${nm}壞掉 ${r.bad} 份，明晚少備一點。`]);
    }
    c.sort((a, b) => b[0] - a[0]); return c[0]?.[0] > 2 ? c[0][1] : '今晚安排得很剛好，明晚照這個節奏走。';
  }
  function train(g, uid, k) { const p = g.staff.find(p => p.uid === uid); if (!p || p[k] >= 5) return false; p[k]++; p.wage += 35; return true; }
  const goalNow = g => { const w = D.GOALS[Math.min(week(g), 3)]; return { stalls: w.stalls, star: +(w.star + D.LEVELS[g.level].star).toFixed(1), net: Math.round(w.net * D.LEVELS[g.level].net / 500) * 500 }; };
  // 這一週到目前為止的淨賺
  const weekNet = g => g.hist.slice(week(g) * 7).reduce((a, x) => a + x, 0);
  const passed = g => { const w = goalNow(g); return g.stalls.length >= w.stalls && g.star >= w.star && weekNet(g) >= w.net; };
  // 報表看完：週日先評鑑，再進到隔天
  function afterReport(g) {
    if (g.phase !== 'report') return;
    if (g.day % 7 === 0 && g.day <= D.NIGHTS) {
      g.passed = passed(g); g.phase = 'review'; g.offers = [];
      if (g.passed) { const l = Object.keys(D.PERKS).filter(k => !perk(g, k)); while (g.offers.length < 3 && l.length) g.offers.push(l.splice(Math.floor(rnd(g) * l.length), 1)[0]); }
      if (g.day === D.NIGHTS) g.result = { title: g.passed ? D.TITLES[0][1] : D.TITLES.find(t => g.stalls.length >= t[0] && t[0] < 8)[1], won: g.passed, total: g.total, stalls: g.stalls.length, star: g.star };
    } else nextDay(g);
  }
  function takePerk(g, k) { if (g.phase !== 'review' || (k && !g.offers.includes(k))) return false; if (k) g.perks.push(k); nextDay(g); return true; }
  function nextDay(g) {
    g.day++; g.today = g.next; g.next = forecast(g, g.day + 1); g.phase = 'prep'; g.report = null; g.offers = null;
    for (const k in g.market) g.market[k] = clamp(1 + (g.market[k] - 1) * .4 + (rnd(g) - .5) * .5, .7, 1.4);
    if (g.day % 2 === 1 || g.pool.length < 2) fillPool(g);
    g.stalls.forEach(s => { const p = g.staff.find(p => p.uid === s.staff); if (p && !canWork(p)) s.staff = null; });
    rollEvent(g);
  }
  const valid = g => !!g && g.v === 1 && Array.isArray(g.stalls) && g.stalls.length > 0 && g.stalls.every(s => D.STALLS[s.id]);

  const Core = { D, W, H, ROAD, ROW, keys, slotPos, newGame, valid, week, dow, buyPrice, need, orderCost, worker, rentOf, upCost, spoilOf, mixOf, crowd, heat, openStall, upgrade, build, hire, fire, idle, canWork, assign, autoShift, eventText, eventFee, choose, open, step, act, restockPrice, priceNow, speedOf, close, train, goalNow, weekNet, passed, afterReport, takePerk, has, perk };
  if (typeof module !== 'undefined') module.exports = Core; else root.Core = Core;
})(this);
