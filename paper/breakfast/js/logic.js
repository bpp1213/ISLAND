// 小熊早餐店的規則：出題、檢查餐盤、組出要唸的句子。不碰畫面，方便測試。
const Shop = (() => {
  const FOODS = {
    egg: { name: '荷包蛋', unit: '顆', en: 'egg' },
    toast: { name: '吐司', unit: '片', en: 'toast' },
    bao: { name: '包子', unit: '個', en: 'bun' },
    riceball: { name: '飯糰', unit: '個', en: 'rice ball' },
    strawberry: { name: '草莓', unit: '顆', en: 'strawberry' },
    banana: { name: '香蕉', unit: '根', en: 'banana' },
    donut: { name: '甜甜圈', unit: '個', en: 'donut' },
    eggroll: { name: '蛋餅', unit: '份', en: 'egg roll' },
    juiceRed: { name: '紅色的果汁', unit: '杯', en: 'red juice', drink: true },
    juiceYellow: { name: '黃色的果汁', unit: '杯', en: 'yellow juice', drink: true },
    juiceGreen: { name: '綠色的果汁', unit: '杯', en: 'green juice', drink: true },
    juicePurple: { name: '紫色的果汁', unit: '杯', en: 'purple juice', drink: true },
  };
  const ANIMALS = {
    rabbit: { name: '小兔子', pitch: 1.5 }, elephant: { name: '大象', pitch: 0.8 }, giraffe: { name: '長頸鹿', pitch: 1.1 },
    cat: { name: '小貓', pitch: 1.4 }, pig: { name: '小豬', pitch: 1.2 }, frog: { name: '青蛙', pitch: 1 },
    penguin: { name: '企鵝', pitch: 1.35 }, lion: { name: '獅子', pitch: 0.85 },
  };
  // 每位客人要幾樣固體食物、各幾份，以及要不要飲料。只有飲料的那位專門練顏色；peek 會把訂單蓋起來考記憶
  const LEVELS = {
    small: { options: 3, guests: [{ counts: [1] }, { counts: [], drink: true }, { counts: [2] }, { counts: [3] }] },
    big: { options: 6, guests: [{ counts: [2, 1] }, { counts: [5] }, { counts: [3, 1], drink: true }, { counts: [2, 3], drink: true }, { counts: [2, 1], peek: true }] },
  };
  const PLATE_MAX = 8;
  const solids = Object.keys(FOODS).filter(id => !FOODS[id].drink);
  const drinks = Object.keys(FOODS).filter(id => FOODS[id].drink);

  function shuffle(list, rng = Math.random) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 一局的客人：[{ animal, order: { 食物: 數量 }, options: [櫃台上的食物], peek }]
  function makeRound(level, rng = Math.random) {
    const { options, guests } = LEVELS[level];
    const animals = shuffle(Object.keys(ANIMALS), rng);
    let previous = [];
    return guests.map((guest, i) => {
      // 上一位點過的排到最後，連續兩位才不會點一樣的
      const pool = shuffle(solids, rng).sort((a, b) => previous.includes(a) - previous.includes(b));
      const cups = shuffle(drinks, rng);
      const order = {};
      guest.counts.forEach((n, k) => { order[pool[k]] = n; });
      if (guest.drink) order[cups[0]] = 1;
      previous = Object.keys(order);

      const onlyDrink = guest.counts.length === 0;
      const extraCups = onlyDrink ? options - 1 : guest.drink ? 1 : 0;
      const shown = [...previous, ...cups.slice(1, 1 + extraCups)];
      shown.push(...pool.slice(guest.counts.length, guest.counts.length + options - shown.length));
      return { animal: animals[i], order, options: shuffle(shown, rng), peek: !!guest.peek };
    });
  }

  const tally = plate => plate.reduce((sum, id) => ({ ...sum, [id]: (sum[id] || 0) + 1 }), {});

  // plate 是盤子上的食物清單
  function check(order, plate) {
    const have = tally(plate), missing = {}, extra = {}, wrong = {};
    for (const id in order) {
      const diff = order[id] - (have[id] || 0);
      if (diff > 0) missing[id] = diff;
      if (diff < 0) extra[id] = -diff;
    }
    for (const id in have) if (!order[id]) wrong[id] = have[id];
    const ok = ![missing, extra, wrong].some(x => Object.keys(x).length);
    return { ok, missing, extra, wrong };
  }

  const DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const digit = n => DIGITS[n];
  const amount = (n, id) => (n === 2 ? '兩' : DIGITS[n]) + FOODS[id].unit;
  const phrase = (n, id) => amount(n, id) + FOODS[id].name;
  const list = order => Object.entries(order).map(([id, n]) => phrase(n, id)).join('，和');

  return { FOODS, ANIMALS, LEVELS, PLATE_MAX, makeRound, check, tally, digit, amount, phrase, list, shuffle };
})();
if (typeof module !== 'undefined') module.exports = Shop;
