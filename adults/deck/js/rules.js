// 地城牌組師：規則。不碰畫面，全部狀態都在 g 裡，可以直接存檔，也能在 Node 裡跑測試和模擬。
(function (root) {
  'use strict';
  const D = typeof module !== 'undefined' && module.exports ? require('./data.js') : root.DeckData;
  const { KINDS, CARDS, HEROES, RELICS, POTS, FOES, ACTS, LEVELS, EVENTS } = D;
  const ROWS = 9, COLS = 4, HAND = 5, HAND_MAX = 10, ENERGY = 3;

  // ---- 亂數。種子跟著存檔走，重新整理也不會換結果
  function rnd(g) { g.seed = (g.seed + 0x6d2b79f5) | 0; let t = Math.imul(g.seed ^ (g.seed >>> 15), 1 | g.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const int = (g, a, b) => a + Math.floor(rnd(g) * (b - a + 1));
  const pickOne = (g, list) => list[Math.floor(rnd(g) * list.length)];
  function shuffle(g, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(g) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const has = (g, id) => g.relics.includes(id);
  const say = (g, e) => g.log.push(e);

  // ---- 卡牌
  function spec(c) { const b = CARDS[c.id]; return c.up && b.u ? Object.assign({}, b, b.u) : b; }
  const nameOf = c => CARDS[c.id].n + (c.up ? '＋' : '');
  const mk = (g, id, up) => ({ u: ++g.uid, id, up: up ? 1 : 0 });
  const canUp = c => !c.up && !!CARDS[c.id].u;
  const TXT = {
    dmg: (n, x) => `造成 ${n} 傷害${x > 1 ? ` ${x} 次` : ''}`, all: (n, x) => `對全體造成 ${n} 傷害${x > 1 ? ` ${x} 次` : ''}`,
    dmgCut: n => `這回合每出過一張剪（含這張），造成 ${n} 傷害`, dmgBlk: () => '造成等於護紙的傷害',
    blk: n => `獲得 ${n} 護紙`, blkFold: n => `這回合每出過一張摺（含這張），獲得 ${n} 護紙`, blkX: () => '護紙變成兩倍',
    hold: () => '護紙留到下回合', ink: n => `沾上 ${n} 暈墨`, inkAll: n => `全體沾上 ${n} 暈墨`, inkX: n => `暈墨變成 ${n} 倍`, inkHit: () => '造成等於暈墨的傷害',
    weak: n => `軟爛 ${n} 回合`, weakAll: n => `全體軟爛 ${n} 回合`, vuln: n => `破口 ${n} 回合`, vulnAll: n => `全體破口 ${n} 回合`,
    draw: n => `抽 ${n} 張`, en: n => `獲得 ${n} 點`, burn: n => `移除 ${n} 張手牌`, heal: n => `回復 ${n} 體力`,
    str: n => `獲得 ${n} 鋒利`, dex: n => `獲得 ${n} 厚實`,
    armor: n => `每回合結束時獲得 ${n} 護紙`, wall: () => '護紙不再消失', layers: n => `每出一張摺，對全體造成 ${n} 傷害`,
    tide: n => `每回合開始時，全體沾上 ${n} 暈墨`, wet: () => '敵人的暈墨不再減少', long: n => `每回合多抽 ${n} 張`,
    echo: () => '下一張牌打出兩次', nimble: n => `每次接續，獲得 ${n} 護紙`, chain: n => `每次接續，隨機敵人受 ${n} 傷害`,
  };
  const fxText = fx => fx.map(([op, n, x]) => TXT[op](n, x)).join('，');
  function cardText(c) {
    const s = spec(c);
    if (c.id === 'crease') return '不能打出，只會佔位置';
    if (c.id === 'scrap') return '沒有效果，打出後移除';
    return fxText(s.fx) + (s.wild ? '。可以接在任何牌前面，讓接續一定成立' : '') + (s.out ? '。用完移除' : '') + (s.pow ? '。整場有效' : '');
  }
  const linkText = c => { const l = spec(c).link; return l ? `接${KINDS[l[0]]}：${fxText(l[1])}` : ''; };

  // ---- 開局與地圖
  function newRun(hero, level, seed) {
    const H = HEROES[hero];
    const g = { v: 1, seed: seed | 0, uid: 0, hero, level, hp: H.hp, max: H.hp, gold: 60, deck: [], relics: [], pots: [], slots: 3, act: 0, map: null, at: null, phase: 'map', f: null, rw: null, shop: null, ev: null, pick: null, seen: [], fights: 0, lastFight: '', cut: 0, log: [], st: { kills: 0, elites: 0, links: 0, best: 0, rooms: 0 } };
    g.deck = H.deck.map(id => mk(g, id)); g.relics.push(H.relic);
    g.map = makeMap(g); return g;
  }
  function makeMap(g) {
    const m = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    const node = (r, c) => m[r][c] || (m[r][c] = { t: '', to: [] });
    const starts = shuffle(g, [0, 1, 2, 3]).slice(0, 3); starts.push(int(g, 0, 3));
    for (const s of starts) {
      let c = s; node(0, c);
      for (let r = 0; r < ROWS - 1; r++) {
        // 路線不交叉
        const opts = [c - 1, c, c + 1].filter(n => n >= 0 && n < COLS && !(n > c && m[r][n] && m[r][n].to.includes(c)) && !(n < c && m[r][n] && m[r][n].to.includes(c)));
        const n = pickOne(g, opts); node(r + 1, n);
        if (!m[r][c].to.includes(n)) m[r][c].to.push(n);
        c = n;
      }
    }
    const parents = (r, c) => r ? m[r - 1].filter(p => p && p.to.includes(c)).map(p => p.t) : [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const n = m[r][c]; if (!n) continue;
      if (r === 0) n.t = 'fight'; else if (r === 4) n.t = 'chest'; else if (r === ROWS - 1) n.t = 'rest';
      else {
        const up = parents(r, c), w = { fight: 44, event: 25, elite: r > 2 ? 17 : 0, shop: r > 1 ? 9 : 0, rest: r > 2 && r < ROWS - 2 ? 8 : 0 };
        for (const t of ['elite', 'shop', 'rest']) if (up.includes(t)) w[t] = 0;
        let x = rnd(g) * Object.values(w).reduce((a, b) => a + b, 0);
        for (const t in w) if ((x -= w[t]) < 0) { n.t = t; break; }
      }
    }
    // 每層至少一間紙舖、一隻精英
    for (const [t, rows] of [['shop', [5, 6, 3]], ['elite', [6, 5, 7]]]) if (!m.flat().some(n => n && n.t === t)) {
      const spots = rows.flatMap(r => m[r]).filter(n => n && (n.t === 'fight' || n.t === 'event')); if (spots.length) pickOne(g, spots).t = t;
    }
    return m;
  }
  function choices(g) {
    if (!g.at) return g.map[0].map((n, c) => n ? [0, c] : null).filter(Boolean);
    if (g.at[0] === ROWS - 1) return [[ROWS, 0]];
    return g.map[g.at[0]][g.at[1]].to.map(c => [g.at[0] + 1, c]);
  }
  function enter(g, r, c) {
    if (g.phase !== 'map' || !choices(g).some(p => p[0] === r && p[1] === c)) return false;
    g.at = [r, c]; g.st.rooms++; g.log = [];
    const t = r === ROWS ? 'boss' : g.map[r][c].t, A = ACTS[g.act];
    if (t === 'boss') startFight(g, A.boss, t);
    else if (t === 'elite') startFight(g, fresh(g, A.elites), t);
    else if (t === 'fight') startFight(g, fresh(g, g.fights++ < 2 ? A.easy : A.fights), t);
    else if (t === 'shop') openShop(g);
    else if (t === 'rest') g.phase = 'rest';
    else if (t === 'chest') { g.rw = { gold: int(g, 20, 35), relic: rollRelic(g), from: 'chest' }; g.phase = 'reward'; }
    else {
      const left = Object.keys(EVENTS).filter(e => !g.seen.includes(e)); const id = pickOne(g, left.length ? left : Object.keys(EVENTS));
      g.seen.push(id); g.ev = { id, end: null, got: [] }; g.phase = 'event';
    }
    return true;
  }
  function fresh(g, list) { const l = list.filter(x => x.join() !== g.lastFight); const x = pickOne(g, l.length ? l : list); g.lastFight = x.join(); return x; }

  // ---- 戰鬥
  function startFight(g, ids, type) {
    const L = LEVELS[g.level];
    const f = g.f = { type, turn: 0, en: 0, enMax: ENERGY + (has(g, 'glasslamp') ? 1 : 0), draw: shuffle(g, g.deck.map(c => ({ ...c }))), hand: [], disc: [], exh: [], blk: 0, str: 0, dex: 0, weak: 0, vuln: 0, pw: {}, last: '', cuts: 0, folds: 0, played: 0, linked: 0, tot: 0, hurt: 0, pick: 0, foes: [] };
    f.foes = ids.map((id, i) => {
      const F = FOES[id], hp = Math.round(int(g, F.hp[0], F.hp[1]) * L.hp);
      return { id, k: i, hp, max: hp, blk: 0, str: 0, weak: 0, vuln: 0, ink: 0, m: F.boss || F.elite || F.boom ? 0 : (i + int(g, 0, 1)) % F.seq.length, hit: 0, hate: '', flip: 0 };
    });
    if (has(g, 'stone')) f.str += 2;
    if (has(g, 'whistle') && type !== 'fight') f.str += 2;
    if (has(g, 'bigshears')) { f.str += 2; f.dex += 1; }
    if (has(g, 'inkstick')) f.foes.forEach(e => addInk(g, e, 4));
    if (has(g, 'mask')) f.foes.forEach(e => e.weak = 1);
    if (has(g, 'tapeball')) f.foes.forEach(e => e.vuln = 1);
    g.phase = 'fight'; startTurn(g);
    if (has(g, 'bamboo')) f.blk += 8;
  }
  const alive = g => g.f.foes.filter(e => e.hp > 0);
  function startTurn(g) {
    const f = g.f; f.turn++;
    if (!f.pw.wall && !f.pw.hold) f.blk = 0;
    if (f.pw.hold) f.pw.hold--;
    f.en = f.enMax + (f.turn === 1 && has(g, 'bulb') ? 1 : 0);
    f.last = ''; f.cuts = f.folds = f.played = f.linked = 0;
    for (const e of f.foes) { e.hit = 0; if (FOES[e.id].hate) e.hate = pickOne(g, Object.keys(KINDS)); }
    if (has(g, 'apron')) f.blk += 4;
    if (f.pw.tide) alive(g).forEach(e => addInk(g, e, f.pw.tide));
    draw(g, HAND + (f.pw.long || 0) + (has(g, 'bottomless') ? 1 : 0) + (f.turn === 1 && has(g, 'goldclip') ? 2 : 0));
    say(g, { t: 'turn', n: f.turn });
  }
  function draw(g, n) {
    const f = g.f; let k = 0;
    while (n-- > 0 && f.hand.length < HAND_MAX) {
      if (!f.draw.length) { if (!f.disc.length) break; f.draw = shuffle(g, f.disc); f.disc = []; }
      f.hand.push(f.draw.pop()); k++;
    }
    if (k) say(g, { t: 'draw', n: k });
  }
  function addInk(g, e, n) { if (e.hp <= 0) return; n += has(g, 'blotter') ? 1 : 0; e.ink += n; say(g, { t: 'ink', i: e.k, n }); }
  // 對敵人的傷害。raw 為真時不吃鋒利、軟爛和破口（持續效果、小物、錦囊）
  function hitFoe(g, e, n, raw) {
    const f = g.f; if (e.hp <= 0) return;
    if (!raw) { n += f.str; if (f.weak) n *= .75; if (e.vuln) n *= 1.5; }
    n = Math.max(0, Math.floor(n + 1e-9));
    if (FOES[e.id].flutter && !e.hit && n) n = 1;
    if (n) e.hit = 1;
    const b = Math.min(e.blk, n); e.blk -= b; lose(g, e, n - b, b, 'hit');
  }
  function lose(g, e, n, b, t) {
    e.hp = Math.max(0, e.hp - n); g.st.best = Math.max(g.st.best, n); say(g, { t, i: e.k, n, b });
    if (!e.hp) { g.st.kills++; say(g, { t: 'die', i: e.k }); }
    else if (FOES[e.id].half && !e.flip && e.hp <= e.max / 2) { e.flip = 1; e.ink = e.weak = e.vuln = 0; e.str += 2; say(g, { t: 'flip', i: e.k }); }
  }
  function hitMe(g, n, i) {
    const f = g.f, b = Math.min(f.blk, n); f.blk -= b; n -= b;
    if (n && !f.hurt) { f.hurt = 1; if (has(g, 'charm')) n = Math.ceil(n / 2); }
    g.hp = Math.max(0, g.hp - n); say(g, { t: 'hurt', i, n, b });
    if (!g.hp) { g.phase = 'dead'; say(g, { t: 'dead' }); }
  }
  const gainBlk = (g, n) => { g.f.blk += n; say(g, { t: 'blk', n }); };
  function apply(g, fx, e) {
    const f = g.f, all = () => alive(g);
    for (const [op, n, x = 1] of fx) {
      if (g.phase !== 'fight') return;
      switch (op) {
        case 'dmg': for (let i = 0; i < x; i++) hitFoe(g, e, n); break;
        case 'all': for (let i = 0; i < x; i++) all().forEach(t => hitFoe(g, t, n)); break;
        case 'dmgCut': for (let i = 0; i < f.cuts; i++) hitFoe(g, e, n); break;
        case 'dmgBlk': hitFoe(g, e, f.blk); break;
        case 'blk': gainBlk(g, Math.max(0, n + f.dex)); break;
        case 'blkFold': gainBlk(g, n * f.folds + f.dex); break;
        case 'blkX': gainBlk(g, f.blk * (n - 1)); break;
        case 'ink': addInk(g, e, n); break;
        case 'inkAll': all().forEach(t => addInk(g, t, n)); break;
        case 'inkX': if (e.hp > 0) { const k = e.ink * (n - 1); e.ink += k; say(g, { t: 'ink', i: e.k, n: k }); } break;
        case 'inkHit': hitFoe(g, e, e.ink, 1); break;
        case 'weak': case 'vuln': if (e.hp > 0) { e[op] += n; say(g, { t: op, i: e.k, n }); } break;
        case 'weakAll': all().forEach(t => { t.weak += n; say(g, { t: 'weak', i: t.k, n }); }); break;
        case 'vulnAll': all().forEach(t => { t.vuln += n; say(g, { t: 'vuln', i: t.k, n }); }); break;
        case 'draw': draw(g, n); break;
        case 'en': f.en += n; say(g, { t: 'en', n }); break;
        case 'str': f.str += n; say(g, { t: 'str', n }); break;
        case 'dex': f.dex += n; say(g, { t: 'dex', n }); break;
        case 'heal': heal(g, n); break;
        case 'burn': f.pick += n; break;
        case 'hold': f.pw.hold = 1; break;
        case 'wall': case 'wet': f.pw[op] = 1; break;
        default: f.pw[op] = (f.pw[op] || 0) + n; // armor layers tide long echo nimble chain
      }
    }
  }
  function heal(g, n) { const k = Math.min(n, g.max - g.hp); g.hp += k; if (k) say(g, { t: 'heal', n: k }); return k; }
  const linkOn = (g, c) => { const l = spec(c).link; return !!l && (g.f.last === l[0] || g.f.last === 'any'); };
  const canPlay = (g, c) => g.phase === 'fight' && !g.f.pick && spec(c).c <= g.f.en;
  function play(g, u, i) {
    const f = g.f, at = f.hand.findIndex(c => c.u === u), c = f.hand[at];
    if (!c || !canPlay(g, c)) return false;
    const s = spec(c); let e = f.foes[i];
    if (s.t) { if (!e || e.hp <= 0) { const a = alive(g); if (a.length !== 1) return false; e = a[0]; } }
    f.hand.splice(at, 1); f.en -= s.c; f.played++; f.tot++;
    if (s.k === 'cut') f.cuts++; if (s.k === 'fold') f.folds++;
    const linked = linkOn(g, c), twice = c.id !== 'echo' && f.pw.echo > 0;
    if (twice) f.pw.echo--;
    const before = f.foes.map(t => t.hp + t.blk);
    say(g, { t: 'play', id: c.id, k: s.k, i: e ? e.k : -1, linked });
    for (let r = twice ? 2 : 1; r > 0 && g.phase === 'fight'; r--) { apply(g, s.fx, e); if (linked) apply(g, s.link[1], e); }
    if (linked) {
      g.st.links++; f.linked++;
      if (f.pw.nimble) gainBlk(g, f.pw.nimble);
      if (f.pw.chain && alive(g).length) hitFoe(g, pickOne(g, alive(g)), f.pw.chain, 1);
      if (f.linked === 1 && has(g, 'magnet')) draw(g, 1);
    }
    if (s.k === 'fold' && f.pw.layers) alive(g).forEach(t => hitFoe(g, t, f.pw.layers, 1));
    if (s.k === 'cut' && f.cuts === 3 && has(g, 'fan')) alive(g).forEach(t => hitFoe(g, t, 8, 1));
    if (f.tot % 8 === 0 && has(g, 'stamps')) { f.en++; say(g, { t: 'en', n: 1 }); }
    for (const t of f.foes) {
      const F = FOES[t.id];
      if (s.k === 'cut' && F.thorn && t.hp + t.blk < before[t.k] && g.phase === 'fight') hitMe(g, F.thorn, t.k);
      if (t.hp > 0 && F.hate && t.hate === s.k) { t.blk += F.hate; say(g, { t: 'fblk', i: t.k, n: F.hate }); }
    }
    if (!s.wild) f.last = s.k; else f.last = 'any';
    if (!s.pow) (s.out ? f.exh : f.disc).push(c);
    if (f.pick > f.hand.length) f.pick = f.hand.length;
    check(g); return true;
  }
  function burn(g, u) { const f = g.f, i = f.hand.findIndex(c => c.u === u); if (!f.pick || i < 0) return false; f.exh.push(f.hand.splice(i, 1)[0]); f.pick--; say(g, { t: 'burn' }); return true; }
  function check(g) { if (g.phase === 'fight' && !alive(g).length) win(g); }
  function usePot(g, i) {
    const id = g.pots[i]; if (!id || (g.phase !== 'fight' && id !== 'tea') || (g.f && g.f.pick)) return false;
    g.pots.splice(i, 1);
    if (g.phase === 'fight') { for (const [op, n] of POTS[id].fx) op === 'all' ? alive(g).forEach(e => hitFoe(g, e, n, 1)) : apply(g, [[op, n]]); check(g); } else heal(g, 16);
    return true;
  }
  // 敵人下一招實際會打多少，畫面上的預告就是這個數字
  function intent(g, e) {
    const F = FOES[e.id], m = F.seq[e.m], f = g.f, out = { ...m };
    if (m.d) {
      let d = m.d * LEVELS[g.level].dmg + e.str + (F.mirror ? f.played : 0);
      if (e.weak) d *= .75; if (f.vuln) d *= 1.5;
      out.d = Math.max(0, Math.floor(d + 1e-9)); out.x = m.x || 1;
    }
    return out;
  }
  function incoming(g) {
    let total = 0, blk = g.f.blk + (g.f.pw.armor || 0); if (!g.f.blk && !g.f.pw.armor && has(g, 'thimble')) blk = 6;
    for (let e of alive(g)) if (e.ink < e.hp) {
      // 暈墨會讓它剛好翻頁時，先算進去
      if (FOES[e.id].half && !e.flip && e.ink && e.hp - e.ink <= e.max / 2) e = { ...e, str: e.str + 2, weak: 0 };
      const m = intent(g, e); if (m.d) total += m.d * m.x;
    }
    return { total, loss: Math.max(0, total - blk) };
  }
  function endTurn(g) {
    if (g.phase !== 'fight' || g.f.pick) return false;
    const f = g.f;
    if (f.pw.armor) gainBlk(g, f.pw.armor);
    if (!f.blk && has(g, 'thimble')) gainBlk(g, 6);
    f.disc.push(...f.hand); f.hand = [];
    if (f.weak) f.weak--;
    const hadVuln = f.vuln, acts = f.foes.map(e => e.hp > 0 ? intent(g, e) : null);
    say(g, { t: 'end' });
    for (const e of f.foes) {
      if (e.hp <= 0 || g.phase !== 'fight') continue;
      e.blk = 0;
      if (e.ink) { const n = e.ink; if (!f.pw.wet) e.ink--; lose(g, e, n, 0, 'soak'); if (e.hp <= 0) continue; }
      const m = e.flip && !e.flipped ? intent(g, e) : acts[e.k]; if (e.flip) e.flipped = 1;
      say(g, { t: 'act', i: e.k, m: e.m });
      if (m.d) for (let x = 0; x < m.x && g.phase === 'fight'; x++) hitMe(g, m.d, e.k);
      if (g.phase !== 'fight') break;
      if (m.b) { e.blk += m.b; say(g, { t: 'fblk', i: e.k, n: m.b }); }
      if (m.str) { e.str += m.str; say(g, { t: 'fstr', i: e.k, n: m.str }); }
      if (m.heal) { e.hp = Math.min(e.max, e.hp + m.heal); say(g, { t: 'fheal', i: e.k, n: m.heal }); }
      if (m.weak) { f.weak += m.weak; say(g, { t: 'myweak', n: m.weak }); }
      if (m.vuln) { f.vuln += m.vuln; say(g, { t: 'myvuln', n: m.vuln }); }
      if (m.junk) { for (let j = 0; j < m.junk; j++) f.disc.push(mk(g, 'scrap')); say(g, { t: 'junk', n: m.junk }); }
      if (m.die) { e.hp = 0; say(g, { t: 'die', i: e.k }); }
      e.m = (e.m + 1) % FOES[e.id].seq.length;
      if (e.weak) e.weak--; if (e.vuln) e.vuln--;
    }
    if (g.phase !== 'fight') return true;
    if (hadVuln) f.vuln--;
    check(g); if (g.phase === 'fight') startTurn(g);
    return true;
  }

  // ---- 戰利品
  function rollCard(g, bump, not) {
    const x = rnd(g) - bump, r = x < .07 ? 3 : x < .4 ? 2 : 1;
    return pickOne(g, Object.keys(CARDS).filter(id => CARDS[id].r === r && !not.includes(id)));
  }
  function rollCards(g, bump, rare) {
    const ids = [];
    for (let i = 0; i < 3; i++) ids.push(rare ? pickOne(g, Object.keys(CARDS).filter(id => CARDS[id].r === 3 && !ids.includes(id))) : rollCard(g, bump, ids));
    return ids.map(id => mk(g, id, rnd(g) < g.act * .15));
  }
  const relicPool = (g, r) => Object.keys(RELICS).filter(id => RELICS[id].r === r && !has(g, id));
  const rollRelic = g => { const p = relicPool(g, 1); return p.length ? pickOne(g, p) : null; };
  const rollPot = g => pickOne(g, Object.keys(POTS));
  function win(g) {
    const f = g.f, t = f.type; g.phase = 'won'; say(g, { t: 'win' });
    if (has(g, 'teapot')) heal(g, 5);
    if (t === 'elite') g.st.elites++;
    if (t === 'boss' && g.act === ACTS.length - 1) { g.phase = 'win'; return; }
    let gold = t === 'boss' ? int(g, 80, 95) : t === 'elite' ? int(g, 30, 40) : int(g, 13, 21); if (has(g, 'piggy')) gold = Math.round(gold * 1.3);
    g.rw = { gold, cards: rollCards(g, t === 'elite' ? .1 : 0, t === 'boss'), from: t };
    if (t === 'elite') g.rw.relic = rollRelic(g);
    if (t === 'boss') g.rw.boss = shuffle(g, relicPool(g, 2)).slice(0, 3);
    else if (rnd(g) < .38) g.rw.pot = rollPot(g);
    g.phase = 'reward';
  }
  function gainRelic(g, id) {
    if (!id) return; g.relics.push(id);
    if (id === 'brooch') { g.max += 12; g.hp += 12; }
    if (id === 'glasslamp') { g.max -= 12; g.hp = Math.min(g.hp, g.max); }
    if (id === 'pouch') { g.slots++; for (let i = 0; i < 2; i++) if (g.pots.length < g.slots) g.pots.push(rollPot(g)); }
    if (id === 'seal') upRandom(g, 5);
  }
  function upRandom(g, n) { const l = shuffle(g, g.deck.filter(canUp)).slice(0, n); l.forEach(c => c.up = 1); return l; }
  // 拿一項戰利品：what 是 gold、relic、pot、card（v 是第幾張）、boss（v 是第幾件）
  function take(g, what, v) {
    const r = g.rw; if (g.phase !== 'reward' || !r) return false;
    if (what === 'gold' && r.gold) { g.gold += r.gold; r.gold = 0; }
    else if (what === 'relic' && r.relic) { gainRelic(g, r.relic); r.relic = null; }
    else if (what === 'pot' && r.pot && g.pots.length < g.slots) { g.pots.push(r.pot); r.pot = null; }
    else if (what === 'card' && r.cards && r.cards[v]) { g.deck.push(r.cards[v]); r.cards = null; }
    else if (what === 'boss' && r.boss && r.boss[v]) { gainRelic(g, r.boss[v]); r.boss = null; }
    else return false;
    return true;
  }
  function leave(g) {
    if (!['reward', 'shop', 'rest', 'event'].includes(g.phase) || g.pick) return false;
    const boss = g.phase === 'reward' && g.rw.from === 'boss';
    g.rw = g.shop = g.ev = g.f = null; g.phase = 'map';
    if (boss) { g.act++; g.at = null; g.fights = 0; g.map = makeMap(g); heal(g, Math.round((g.max - g.hp) * .7)); }
    return true;
  }

  // ---- 紙舖、茶水間、事件
  const priceOf = (g, n) => Math.round(n * (has(g, 'ledger') ? .8 : 1));
  function openShop(g) {
    const ids = []; for (const r of [1, 1, 2, 2, 3]) ids.push(pickOne(g, Object.keys(CARDS).filter(id => CARDS[id].r === r && !ids.includes(id))));
    const cost = { 1: 45, 2: 68, 3: 120 }, sale = int(g, 0, 4), rel = shuffle(g, relicPool(g, 1)).slice(0, 2);
    g.shop = { cards: ids.map((id, i) => ({ c: mk(g, id), p: priceOf(g, (cost[CARDS[id].r] + int(g, -5, 5)) * (i === sale ? .5 : 1)), sale: i === sale })), relics: rel.map(id => ({ id, p: priceOf(g, int(g, 125, 155)) })), pots: [rollPot(g), rollPot(g)].map(id => ({ id, p: priceOf(g, int(g, 38, 50)) })), cut: priceOf(g, 60 + g.cut * 25) };
    g.phase = 'shop';
  }
  function buy(g, what, i) {
    const s = g.shop; if (g.phase !== 'shop' || g.pick) return false;
    if (what === 'cut') { if (!s.cut || g.gold < s.cut) return false; g.pick = { op: 'remove', cost: s.cut }; return true; }
    const x = s[what][i]; if (!x || x.sold || g.gold < x.p || (what === 'pots' && g.pots.length >= g.slots)) return false;
    g.gold -= x.p; x.sold = 1;
    if (what === 'cards') g.deck.push(x.c); else if (what === 'relics') gainRelic(g, x.id); else g.pots.push(x.id);
    return true;
  }
  const restHeal = g => Math.round(g.max * .3) + (has(g, 'thermos') ? 12 : 0);
  function rest(g, what) {
    if (g.phase !== 'rest') return false;
    if (what === 'heal') { heal(g, restHeal(g)); return leave(g); }
    if (!g.deck.some(canUp)) return false;
    g.pick = { op: 'up', then: 'leave' }; return true;
  }
  const pickable = (g, c) => g.pick.op === 'up' ? canUp(c) : g.pick.op === 'remove' ? true : c.id !== 'crease';
  function choose(g, u) {
    const p = g.pick; if (!p) return false;
    if (p.op === 'card') { const c = p.cards.find(c => c.u === u); if (!c) return false; g.deck.push(c); g.pick = null; return true; }
    const i = g.deck.findIndex(c => c.u === u), c = g.deck[i]; if (!c || !pickable(g, c)) return false;
    if (p.op === 'up') c.up = 1; else if (p.op === 'dup') g.deck.push(mk(g, c.id, c.up)); else g.deck.splice(i, 1);
    if (p.cost) { g.gold -= p.cost; g.cut++; g.shop.cut = 0; }
    g.pick = null; if (p.then === 'leave') leave(g); return true;
  }
  // 放棄選牌。事件的代價已經付了，所以只有紙舖和茶水間可以退回去
  function cancel(g) { if (!g.pick) return false; g.pick = null; return true; }
  function option(g, i) {
    const ev = g.ev; if (g.phase !== 'event' || !ev || ev.end !== null) return false;
    const o = EVENTS[ev.id].o[i]; if (!o || (o.need && g.gold < o.need)) return false;
    ev.end = o.end; runOps(g, o.ops); return true;
  }
  function runOps(g, ops) {
    const got = g.ev.got;
    for (const [op, a, b, c] of ops) {
      if (op === 'gold') { const n = Math.max(-g.gold, a); g.gold += n; if (n) got.push(n > 0 ? `得到 ${n} 銅錢` : `花掉 ${-n} 銅錢`); }
      else if (op === 'hp') { if (a > 0) got.push(`回復 ${heal(g, a)} 體力`); else { const n = Math.min(-a, g.hp - 1); g.hp -= n; got.push(`受到 ${n} 傷害`); } }
      else if (op === 'max') { g.max += a; g.hp += a; got.push(`體力上限加 ${a}`); }
      else if (op === 'relic') { const id = rollRelic(g); if (id) { gainRelic(g, id); got.push(`得到${RELICS[id].n}：${RELICS[id].d}`); } }
      else if (op === 'pot') { if (g.pots.length < g.slots) { const id = rollPot(g); g.pots.push(id); got.push(`得到${POTS[id].n}：${POTS[id].d}`); } else got.push('錦囊已經滿了，沒有放進去'); }
      else if (op === 'add') { g.deck.push(mk(g, a)); got.push(`牌組多了一張${CARDS[a].n}`); }
      else if (op === 'upRandom') got.push(`升級了${upRandom(g, a).map(x => CARDS[x.id].n).join('、') || '零張牌'}`);
      else if (op === 'roll') { const ok = rnd(g) < a, l = ok ? b : c; if (l.length) runOps(g, l); else got.push('這次沒有贏'); }
      else if (op === 'cards') g.pick = { op: 'card', cards: rollCards(g, .1, a === 3) };
      else if (op === 'pick') { g.pick = { op: a }; if (!g.deck.some(x => pickable(g, x))) { g.pick = null; got.push('沒有適合的牌'); } }
    }
  }

  const clone = g => JSON.parse(JSON.stringify(g));
  // 試打一次，回傳每個敵人會掉多少體力。用在選牌時的預告
  function preview(g, u, i) {
    const t = clone(g); t.log = []; delete t.f.pw.chain; if (!play(t, u, i)) return null;
    return g.f.foes.map((e, k) => ({ loss: e.hp - t.f.foes[k].hp, hit: t.log.some(x => x.t === 'hit' && x.i === k), dead: e.hp > 0 && t.f.foes[k].hp <= 0 }));
  }

  const api = { ROWS, COLS, newRun, makeMap, choices, enter, spec, nameOf, cardText, linkText, fxText, canUp, has, alive, linkOn, canPlay, play, burn, usePot, intent, incoming, endTurn, take, leave, buy, restHeal, rest, choose, cancel, pickable, option, preview, clone, rnd, startFight, HAND_MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DeckRules = api;
})(typeof self !== 'undefined' ? self : this);
