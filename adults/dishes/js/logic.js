// 不碰畫面的規則，瀏覽器和 node 測試共用。
const Logic = (() => {
  const rand = n => Math.floor(Math.random() * n);
  const shuffle = list => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // 每場三局：手速、腦力、默契各抽一種，順序隨機，盡量不抽上一場玩過的。
  const pickGames = (games, last = []) => shuffle(['手速', '腦力', '默契'].map(kind => {
    const pool = games.filter(g => g.kind === kind), fresh = pool.filter(g => !last.includes(g.id));
    return (fresh.length ? fresh : pool)[rand((fresh.length ? fresh : pool).length)].id;
  }));

  // 猜拳：0 剪刀、1 石頭、2 抹布。後一個贏前一個。
  const rpsAnswer = (shown, order) => (shown + { win: 1, lose: 2, tie: 0 }[order]) % 3;

  // 數量題的四個選項：包含正解、不重複、不小於 0，由小到大。
  const countOptions = n => {
    const start = Math.max(0, n - rand(4));
    return [0, 1, 2, 3].map(i => start + i);
  };

  // 冰箱題：從 items 拿走一個，選項是它加上三個還在的。
  const fridge = (all, size) => {
    const items = shuffle(all).slice(0, size), missing = items[0], left = items.slice(1);
    return { items: shuffle(items), missing, left: shuffle(left), options: shuffle([missing, ...left.slice(0, 3)]) };
  };

  // 誰更接近：回傳 0、1，或平手 null。沒有按的人是 null。
  const closer = (a, b) => {
    if (a === null && b === null) return null;
    if (a === null) return 1;
    if (b === null) return 0;
    return a === b ? null : a < b ? 0 : 1;
  };

  // 疊碗：比數量，一樣多就比誰歪得少。
  const stackWinner = (a, b) => a.count !== b.count ? (a.count > b.count ? 0 : 1) : closer(a.tilt, b.tilt);

  return { rand, shuffle, pickGames, rpsAnswer, countOptions, fridge, closer, stackWinner };
})();
if (typeof module !== 'undefined') module.exports = Logic;
