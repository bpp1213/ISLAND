// 出題規則，不碰畫面，所以可以單獨測試
const Logic = (() => {
  const D = typeof module !== 'undefined' ? require('./data.js') : Data;
  const LEVELS = { small: { rounds: 4, faces: 2, tools: 2 }, big: { rounds: 4, faces: 3, tools: 3 } };

  const shuffle = (list, rnd) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // 一局的題目：心情和怪獸都不重複。last 是上一局用過的圖，盡量避開
  function plan(level, rnd = Math.random, last = []) {
    const L = LEVELS[level], pool = Object.keys(D.feelings).filter(f => level === 'big' || D.feelings[f].small);
    const who = shuffle(Object.keys(D.monsters), rnd);
    return shuffle(pool, rnd).slice(0, L.rounds).map((feeling, i) => {
      const all = D.events[feeling], fresh = all.filter(e => !last.includes(e.pic));
      const others = shuffle(pool.filter(f => f !== feeling), rnd).slice(0, L.faces - 1);
      return {
        who: who[i % who.length], feeling,
        event: shuffle(fresh.length ? fresh : all, rnd)[0],
        faces: shuffle([feeling, ...others], rnd),
        tools: shuffle(D.feelings[feeling].tools, rnd).slice(0, L.tools),
      };
    });
  }
  const fill = (text, who) => text.replaceAll('{n}', D.monsters[who]);
  return { LEVELS, plan, fill, shuffle };
})();
if (typeof module !== 'undefined') module.exports = Logic;
