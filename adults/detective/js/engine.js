// 遊戲規則，不碰畫面，方便測試。
const Engine = (() => {
  const COST = { wrong: 10, hint: 10, final: 30 }; // 分鐘
  const fresh = c => ({ id: c.id, has: [], seen: [], pressed: [], used: 0, hints: {}, done: false });
  const has = (s, k) => !k || s.has.includes(k);
  const add = (s, k) => { if (k && !s.has.includes(k)) { s.has.push(k); return true } return false };
  // 現在看得到的證詞；被戳破的那一句仍保留，標成已解決
  const lines = (c, s, who) => c.people[who].st.filter(x => has(s, x.need) && !(x.until && has(s, x.until)));
  const solved = (s, st) => !!st.hit && Object.values(st.hit).some(b => has(s, b));
  const notes = (c, s) => s.has.filter(k => c.clues[k]);

  function look(c, s, spot) {
    const m = spot.more, deep = !!m && has(s, m.need);
    if (!s.seen.includes(spot.id)) s.seen.push(spot.id);
    const got = [];
    if (add(s, spot.gives)) got.push(spot.gives);
    if (deep && !m.act && add(s, m.gives)) got.push(m.gives);
    return { text: deep ? m.text : spot.text, act: deep ? m.act : null, got };
  }
  function press(c, s, st) {
    if (!s.pressed.includes(st.id)) s.pressed.push(st.id);
    return { lines: st.press, got: add(s, st.gives) ? [st.gives] : [] };
  }
  function present(c, s, st, clue) {
    const b = st.hit && st.hit[clue];
    if (b && !has(s, b)) {
      const got = []; const B = c.breaks[b];
      add(s, b); if (B.gives) { add(s, B.gives); got.push(B.gives) }
      return { kind: 'hit', lines: B.lines, got };
    }
    if (st.soft && st.soft[clue]) return { kind: 'soft', lines: [st.soft[clue]], got: [] };
    s.used += COST.wrong;
    return { kind: 'miss', lines: [], got: [] };
  }
  const left = (c, s) => c.ready.filter(k => !has(s, k));
  const ready = (c, s) => !left(c, s).length;
  const hintAt = (c, s) => c.hints.find(h => !h.until || !has(s, h.until));
  function hint(c, s) { // 同一題第一次給方向，第二次給做法；看過的不再扣時間
    const h = hintAt(c, s), key = h.until || 'end', n = s.hints[key] || 0;
    if (n < h.t.length) { s.hints[key] = n + 1; s.used += COST.hint }
    return h.t.slice(0, s.hints[key]);
  }
  function deduce(c, s, pick) {
    const ks = Object.keys(c.finale.slots), ok = ks.filter(k => pick[k] === c.finale.slots[k].a).length;
    if (ok < ks.length) s.used += COST.final; else s.done = true;
    return { ok, all: ks.length, win: ok === ks.length };
  }
  const rank = used => used <= 20 ? 3 : used <= 90 ? 2 : 1;
  const ranks = ['', '見習偵探', '老練偵探', '名偵探'];
  const time = (c, s) => { const t = (c.start + s.used) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0') };
  // 搜證進度：每個地點還有幾處沒看，或有新發現可以再看
  const todo = (c, s, sc) => sc.spots.filter(p => !s.seen.includes(p.id) || (p.more && has(s, p.more.need) && !has(s, p.more.gives))).length;
  return { COST, fresh, has, add, lines, solved, notes, look, press, present, left, ready, hint, hintAt, deduce, rank, ranks, time, todo };
})();
if (typeof module !== 'undefined') module.exports = Engine;
