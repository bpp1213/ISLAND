// 21 點規則：六副牌、莊家 17 點（含軟 17）停牌、21 點賠 3:2、可加倍、分牌（最多四手）、買保險。
const Blackjack = (() => {
  const C = typeof module !== 'undefined' ? require('./cards.js') : Cards;
  const DECKS = 6, MAX_HANDS = 4;
  const value = c => { const r = c >> 2; return r === 12 ? 11 : Math.min(r + 2, 10); };
  const total = cs => {
    let sum = 0, aces = 0;
    for (const c of cs) { const v = value(c); sum += v; if (v === 11) aces++; }
    while (sum > 21 && aces) { sum -= 10; aces--; }
    return { sum, soft: aces > 0 };
  };
  const natural = h => h.cards.length === 2 && !h.split && total(h.cards).sum === 21;

  class Game {
    constructor(money, rnd = Math.random) { this.money = money; this.rnd = rnd; this.shoe = []; this.hands = []; this.dealer = []; this.phase = 'bet'; }
    draw() { return this.shoe.pop(); }
    get hand() { return this.hands[this.active]; }

    // 發牌。剩不到四分之一就重洗，回傳有沒有重洗。
    deal(bet) {
      if (this.phase !== 'bet' || !(bet > 0) || bet > this.money) throw new Error('不能這樣下注');
      const fresh = this.shoe.length < DECKS * 13;
      if (fresh) this.shoe = C.shuffle(C.deck(DECKS), this.rnd);
      this.money -= bet; this.bet = bet; this.insurance = 0; this.active = 0; this.result = null;
      const p = [], d = [];
      p.push(this.draw()); d.push(this.draw()); p.push(this.draw()); d.push(this.draw());
      this.dealer = d; this.hands = [{ cards: p, bet, done: false }];
      this.phase = value(d[0]) === 11 ? 'insurance' : 'play';
      if (this.phase === 'play') this.peek();
      return fresh;
    }
    canInsure() { return this.phase === 'insurance' && this.money >= Math.floor(this.bet / 2); }
    insure(yes) {
      if (this.phase !== 'insurance') return;
      if (yes && this.canInsure()) { this.insurance = Math.floor(this.bet / 2); this.money -= this.insurance; }
      this.phase = 'play'; this.peek();
    }
    // 莊家明牌是 A 或 10 點時先看暗牌；任何一方拿到 21 點就直接結束。
    peek() { if (natural({ cards: this.dealer }) || natural(this.hands[0])) { this.hands[0].done = true; this.phase = 'dealer'; } }

    can(move) {
      if (this.phase !== 'play') return false;
      const h = this.hand;
      if (move === 'hit' || move === 'stand') return true;
      if (h.cards.length !== 2 || this.money < h.bet) return false;
      if (move === 'double') return true;
      return move === 'split' && value(h.cards[0]) === value(h.cards[1]) && this.hands.length < MAX_HANDS;
    }
    play(move) {
      if (!this.can(move)) return false;
      const h = this.hand;
      if (move === 'stand') h.done = true;
      if (move === 'hit') h.cards.push(this.draw());
      if (move === 'double') { this.money -= h.bet; h.bet *= 2; h.doubled = true; h.cards.push(this.draw()); h.done = true; }
      if (move === 'split') {
        this.money -= h.bet;
        const aces = value(h.cards[0]) === 11, other = { cards: [h.cards.pop()], bet: h.bet, done: aces, split: true };
        h.split = true; h.done = aces;
        h.cards.push(this.draw()); other.cards.push(this.draw());
        this.hands.splice(this.active + 1, 0, other);
      }
      for (const x of this.hands) if (total(x.cards).sum >= 21) x.done = true;
      while (this.active < this.hands.length && this.hands[this.active].done) this.active++;
      if (this.active >= this.hands.length) this.phase = 'dealer';
      return true;
    }
    // 莊家補一張牌；不需要再補就回傳 false。
    dealerStep() {
      const needed = this.hands.some(h => total(h.cards).sum <= 21 && !natural(h));
      if (this.phase !== 'dealer' || !needed || total(this.dealer).sum >= 17) return false;
      this.dealer.push(this.draw()); return true;
    }
    settle() {
      if (this.phase !== 'dealer') return null;
      const d = total(this.dealer).sum, dBJ = natural({ cards: this.dealer });
      let back = 0, staked = this.insurance;
      if (this.insurance && dBJ) back += this.insurance * 3;
      for (const h of this.hands) {
        const s = total(h.cards).sum, bj = natural(h);
        h.outcome = s > 21 ? 'bust' : bj && !dBJ ? 'blackjack' : dBJ && !bj ? 'lose' : d > 21 || s > d ? 'win' : s === d ? 'push' : 'lose';
        const pay = { bust: 0, lose: 0, push: h.bet, win: h.bet * 2, blackjack: h.bet + Math.floor(h.bet * 1.5) }[h.outcome];
        back += pay; staked += h.bet;
      }
      this.money += back; this.phase = 'over';
      return this.result = { net: back - staked, dealer: d, dealerBlackjack: dBJ };
    }
    next() { this.phase = 'bet'; this.hands = []; this.dealer = []; this.active = 0; }
  }

  // 基本策略：只看自己的牌和莊家明牌，長期來說最不吃虧的選擇。
  function advise(cards, up, can = () => true) {
    const d = value(up), { sum, soft } = total(cards), in_ = (a, b) => d >= a && d <= b;
    if (can('split') && value(cards[0]) === value(cards[1])) {
      const v = value(cards[0]);
      const yes = v === 11 || v === 8 || (v === 9 && d !== 7 && d < 10) || (v === 7 && d <= 7) || (v === 6 && d <= 6) || (v === 4 && in_(5, 6)) || (v <= 3 && d <= 7);
      if (yes) return 'split';
    }
    if (soft) {
      const dbl = (sum === 18 || sum === 17) ? in_(3, 6) : (sum === 16 || sum === 15) ? in_(4, 6) : sum <= 14 ? in_(5, 6) : false;
      if (dbl && can('double')) return 'double';
      return sum >= 19 || (sum === 18 && d <= 8) ? 'stand' : 'hit';
    }
    if (can('double') && ((sum === 11 && d <= 10) || (sum === 10 && d <= 9) || (sum === 9 && in_(3, 6)))) return 'double';
    return sum >= 17 || (sum >= 13 && d <= 6) || (sum === 12 && in_(4, 6)) ? 'stand' : 'hit';
  }
  return { Game, value, total, natural, advise };
})();
if (typeof module !== 'undefined') module.exports = Blackjack;
