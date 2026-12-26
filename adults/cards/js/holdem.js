// 無限注德州撲克規則。畫面每次呼叫一步：act()、street()、settle()，由 phase 決定下一步。
//   phase：'act' 等 turn 這位行動、'street' 該翻下一批公牌、'settle' 該分底池、'over' 這局結束。
const Holdem = (() => {
  const C = typeof module !== 'undefined' ? require('./cards.js') : Cards;

  class Table {
    constructor(stacks, { sb = 10, bb = 20, rnd = Math.random } = {}) {
      this.sb = sb; this.bb = bb; this.rnd = rnd; this.button = -1; this.phase = 'over'; this.board = [];
      this.players = stacks.map((stack, seat) => ({ seat, stack, hole: [], bet: 0, put: 0, folded: true }));
    }
    seatAfter(i, ok = () => true) {
      for (let k = 1; k <= this.players.length; k++) { const p = this.players[(i + k) % this.players.length]; if (ok(p)) return p.seat; }
      return -1;
    }
    start(cards) {
      const has = p => p.stack > 0;
      if (this.phase !== 'over' || this.players.filter(has).length < 2) throw new Error('不能開局');
      this.deck = cards ? cards.slice().reverse() : C.shuffle(C.deck(), this.rnd);
      this.board = []; this.result = null; this.raises = 0;
      for (const p of this.players) Object.assign(p, { hole: [], bet: 0, put: 0, folded: !has(p), acted: false, level: 0 });
      this.button = this.seatAfter(this.button, has);
      const inHand = p => !p.folded, two = this.players.filter(inHand).length === 2;
      this.small = two ? this.button : this.seatAfter(this.button, inHand);
      this.big = this.seatAfter(this.small, inHand);
      for (let k = 0; k < 2; k++) for (let i = 0, s = this.button; i < this.players.length; i++) { s = (s + 1) % this.players.length; if (!this.players[s].folded) this.players[s].hole.push(this.deck.pop()); }
      this.pay(this.players[this.small], this.sb); this.pay(this.players[this.big], this.bb);
      this.current = this.bb; this.minRaise = this.bb;
      this.advance(this.big);
    }
    pay(p, n) { n = Math.min(n, p.stack); p.stack -= n; p.bet += n; p.put += n; }
    get pot() { return this.players.reduce((s, p) => s + p.put, 0); }
    get live() { return this.players.filter(p => !p.folded); }
    canAct(p) { return !p.folded && p.stack > 0; }

    // 目前輪到的人可以做什麼。
    options(p = this.players[this.turn]) {
      const toCall = Math.min(this.current - p.bet, p.stack), max = p.bet + p.stack;
      const rival = this.players.some(q => q !== p && this.canAct(q));
      // 不足額的全下不會重開加注；累積起來夠一次加注才可以。
      const open = !p.acted || this.current - p.level >= this.minRaise;
      const canRaise = rival && open && max > this.current;
      return { toCall, canRaise, min: Math.min(this.current + this.minRaise, max), max };
    }
    // move：'fold'、'call'（不用補錢時就是過牌）、'raise'（to 是這一輪總共下到多少）。
    act(move, to) {
      if (this.phase !== 'act') throw new Error('還不能行動');
      const p = this.players[this.turn], o = this.options(p);
      if (move === 'raise' && o.canRaise) {
        to = Math.max(o.min, Math.min(o.max, Math.round(to)));
        const by = to - this.current;
        this.pay(p, to - p.bet); this.current = to; this.raises++;
        if (by >= this.minRaise) { this.minRaise = by; for (const q of this.players) q.acted = false; }
      } else if (move === 'fold') p.folded = true;
      else { move = 'call'; this.pay(p, o.toCall); }
      p.acted = true; p.level = this.current;
      const done = { seat: p.seat, move: move === 'call' && !o.toCall ? 'check' : move, bet: p.bet, allin: !p.stack && !p.folded };
      this.advance(p.seat);
      return done;
    }
    advance(from) {
      if (this.live.length === 1) { this.phase = 'settle'; return; }
      const free = this.players.filter(p => this.canAct(p)).length;
      const next = this.seatAfter(from, p => this.canAct(p) && (p.bet < this.current || (!p.acted && free > 1)));
      this.turn = next;
      this.phase = next >= 0 ? 'act' : this.board.length === 5 ? 'settle' : 'street';
    }
    // 還有兩人以上，但已經沒有人能再下注，可以先亮牌。
    get runout() { return this.live.length > 1 && this.phase !== 'act' && this.players.filter(p => this.canAct(p)).length <= 1; }
    street() {
      if (this.phase !== 'street') throw new Error('還不能翻牌');
      this.deck.pop(); // 燒牌
      const cards = this.board.length ? [this.deck.pop()] : [this.deck.pop(), this.deck.pop(), this.deck.pop()];
      this.board.push(...cards);
      for (const p of this.players) Object.assign(p, { bet: 0, acted: false, level: 0 });
      this.current = 0; this.minRaise = this.bb; this.raises = 0;
      this.advance(this.button);
      return cards;
    }
    // 分底池。先退回沒人跟的部分，再依投入的金額切出主池和邊池。
    settle() {
      if (this.phase !== 'settle') throw new Error('還不能結算');
      const ps = this.players, won = ps.map(() => 0), show = this.live.length > 1;
      const [a, b] = ps.slice().sort((x, y) => y.put - x.put);
      const back = a.put - b.put;
      if (back) { a.put -= back; a.stack += back; a.bet = Math.max(0, a.bet - back); }
      const total = this.pot, power = ps.map(p => p.folded ? -1 : show ? C.score([...p.hole, ...this.board]) : 0);
      let low = 0;
      for (const top of [...new Set(this.live.map(p => p.put))].sort((x, y) => x - y)) {
        const pot = ps.reduce((s, p) => s + Math.max(0, Math.min(p.put, top) - low), 0);
        const able = ps.filter(p => !p.folded && p.put >= top), best = Math.max(...able.map(p => power[p.seat]));
        const winners = able.filter(p => power[p.seat] === best);
        const share = Math.floor(pot / winners.length); let odd = pot - share * winners.length;
        for (let k = 1; k <= ps.length; k++) { const p = ps[(this.button + k) % ps.length]; if (winners.includes(p)) won[p.seat] += share + (odd-- > 0 ? 1 : 0); }
        low = top;
      }
      ps.forEach(p => { p.stack += won[p.seat]; });
      this.phase = 'over'; this.turn = -1;
      return this.result = { won, show, total, winners: ps.filter(p => won[p.seat] > 0).map(p => p.seat) };
    }
  }
  return { Table };
})();
if (typeof module !== 'undefined') module.exports = Holdem;
