// 電腦對手。只拿得到自己的手牌和檯面上看得到的資訊，看不到別人的牌。
const AI = (() => {
  const C = typeof module !== 'undefined' ? require('./cards.js') : Cards;
  // loose：願意用多差的牌跟注。aggro：有好牌時加注的機率。bluff：沒牌硬上的機率。
  const STYLES = {
    fox: { loose: .02, aggro: .8, bluff: .16 },
    owl: { loose: -.05, aggro: .65, bluff: .03 },
    bear: { loose: .08, aggro: .35, bluff: .02 },
  };

  // 記錄每個人翻牌前多常加注、多常跟注，用來猜他的牌大概多好。
  const newRead = () => ({ hands: 6, raised: 1.2, called: 3 });
  const cutFor = (read, move) => {
    const raise = Math.min(1, read.raised / read.hands), enter = Math.min(1, raise + read.called / read.hands);
    return move === 'raise' ? 1 - Math.max(.06, raise) : move === 'call' ? Math.max(0, 1 - Math.max(.15, enter)) : 0;
  };

  // 從牌桌整理出某個座位合法看得到的資訊。moves：每個人翻牌前的動作。
  const view = (t, seat, reads, moves) => {
    const me = t.players[seat];
    return {
      hole: me.hole.slice(), board: t.board.slice(), pot: t.pot, bet: me.bet, bb: t.bb, raises: t.raises, ...t.options(me),
      cuts: t.live.filter(p => p.seat !== seat).map(p => cutFor(reads[p.seat], moves[p.seat])),
    };
  };

  function decide(v, style, rnd = Math.random) {
    const { toCall, pot, canRaise, min, max, bb } = v, fair = 1 / (v.cuts.length + 1);
    const eq = C.equity(v.hole, v.board, v.cuts, 260, rnd) + (rnd() - .5) * .05;
    const odds = toCall / (pot + toCall), stack = max - v.bet;
    const size = k => { // 下注到底池的 k 倍；超過六成籌碼就乾脆全下
      const to = Math.max(min, v.bet + toCall + Math.round((pot + toCall) * k / 10) * 10);
      return to - v.bet > stack * .6 ? max : to;
    };
    const raise = k => {
      const to = size(k);
      return to === max && stack > bb * 8 && eq < .62 ? null : { move: 'raise', to };
    };
    const strong = eq > Math.max(fair * 1.45, .4) + v.raises * .07;
    if (canRaise && strong && rnd() < style.aggro) { const r = raise(.45 + rnd() * .5); if (r) return r; }
    if (canRaise && v.raises < 2 && toCall <= pot * .4 && v.cuts.length < 3 && rnd() < style.bluff) { const r = size(.5); if (r < max) return { move: 'raise', to: r }; }
    if (!toCall) return { move: 'call' };
    // 對手下得越大，手上通常越有東西，所以要求的勝率也跟著提高。
    const caution = v.board.length ? Math.min(.1, toCall / Math.max(pot, 1) * .14) : .02;
    return { move: eq > odds + caution - style.loose ? 'call' : 'fold' };
  }
  return { STYLES, newRead, cutFor, view, decide };
})();
if (typeof module !== 'undefined') module.exports = AI;
