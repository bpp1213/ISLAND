// 小小程式機器人：關卡、執行規則和提示。不碰畫面，瀏覽器和測試共用。
const Robot = (() => {
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const COUNTS = [2, 3, 4];     // 數字貼紙
  const SLOTS_MAX = 8;

  // 地圖符號：S 起點、G 朋友、. 路、# 障礙物、* 要撿的東西、空白是沒有路
  // a/b 按鈕打開同字母的門 A/B，o 是一對傳送洞
  // counts：可以貼數字；loop：整排卡片會一直重複
  const WORLDS = [
    { id: 'meadow', levels: [
      [8, 'S.G'],
      [8, 'S..', '  .', '  G'],
      [8, 'S.#', '#..', '##G'],
      [8, 'G..', '##.', 'S..'],
      [8, '..#G', '.#..', 'S..#'],
      [8, 'S#G', '.#.', '...'],
    ] },
    { id: 'beach', levels: [
      [8, 'S.G', '.*.'],
      [8, '*..', 'S#G', '...'],
      [8, ' * ', 'S.G', ' * '],
      [8, '#*.G', '..#.', 'S.*.'],
      [8, 'S.*', '.#.', '*.G'],
      [8, 'S.# ', '#*.*', 'G.*#'],
    ] },
    { id: 'snow', counts: true, levels: [
      [1, 'S...G'],
      [2, 'S...', '###.', '  #.', '  #G'],
      [4, 'S..#G', '##.#.', ' #...'],
      [4, '....G', '.####', '.#  #', 'S...*'],
      [7, 'S#G..', '.###.', '.#*..', '....#'],
      [8, 'S....', '####.', 'G....', '##.##', ' #..*'],
    ] },
    { id: 'forest', loop: true, levels: [
      [1, 'S...G'],
      [2, 'S.  ', ' .. ', '  ..', '   G'],
      [3, '    .G', '  ... ', 'S..   '],
      [4, 'S.*  ', ' #.# ', '  ..*', '   #.', '    G'],
      [3, '***#', 'S..G'],
      [4, '..*..', 'S#.#G'],
    ] },
    { id: 'space', counts: true, levels: [
      [6, 'a..# ', '#S.AG'],
      [3, 'S.o', '   ', 'G.o'],
      [5, 'S..*', '.##A', 'a# G'],
      [5, '*#o.G', '.# ##', 'S..o#'],
      [7, 'S.*.o', '#####', 'G.A..', '###.o', 'a...*'],
      [8, 'a.B.G', '#.###', '#S.Ab'],
    ] },
  ];

  function parse(world, index) {
    const { counts = false, loop = false, levels } = WORLDS[world];
    const [slots, ...rows] = levels[index], w = rows[0].length;
    const level = { world, index, slots, counts, loop, w, h: rows.length, cells: rows.join(''), items: [], portals: [], start: -1, goal: -1 };
    [...level.cells].forEach((c, i) => {
      if (c === 'S') level.start = i;
      if (c === 'G') level.goal = i;
      if (c === '*') level.items.push(i);
      if (c === 'o') level.portals.push(i);
    });
    return level;
  }

  const fresh = level => ({ at: level.start, got: 0, open: '' });
  const key = s => `${s.at}/${s.got}/${s.open}`;
  const won = (level, s) => s.at === level.goal && s.got === (1 << level.items.length) - 1;

  // 走一格。撞到東西時 bump 是原因，位置不變
  function step(level, s, dir) {
    const [dx, dy] = DIRS[dir], x = s.at % level.w + dx, y = Math.floor(s.at / level.w) + dy;
    if (x < 0 || y < 0 || x >= level.w || y >= level.h) return { state: s, bump: 'edge' };
    const to = y * level.w + x, c = level.cells[to];
    if (c === ' ') return { state: s, bump: 'edge' };
    if (c === '#') return { state: s, bump: 'block', to };
    if ((c === 'A' || c === 'B') && !s.open.includes(c)) return { state: s, bump: 'door', to };
    const next = { ...s, at: to }, seen = { to };
    const item = level.items.indexOf(to);
    if (item >= 0 && !(s.got >> item & 1)) { next.got |= 1 << item; seen.item = item; }
    if ((c === 'a' || c === 'b') && !s.open.includes(c.toUpperCase())) {
      next.open = [...s.open, c.toUpperCase()].sort().join('');
      seen.opened = c.toUpperCase();
    }
    if (c === 'o') { next.at = level.portals.find(p => p !== to); seen.portal = next.at; }
    return { state: next, ...seen };
  }

  // 照著卡片走完。cards: [{ dir, n }]
  // 回傳每一步，以及結果 win / bump / short（走完還沒到）/ circle（重複也到不了）
  function run(level, cards, from = fresh(level)) {
    let state = from;
    const steps = [], rounds = new Set();
    if (won(level, state)) return { steps, state, result: 'win' };
    for (let round = 1; ; round++) {
      for (let card = 0; card < cards.length; card++) {
        for (let i = 1; i <= cards[card].n; i++) {
          const s = step(level, state, cards[card].dir);
          steps.push({ ...s, card, round, i, from: state.at });
          state = s.state;
          if (s.bump) return { steps, state, result: 'bump', card };
          if (won(level, state)) return { steps, state, result: 'win', card };
        }
      }
      if (!level.loop || !cards.length) return { steps, state, result: 'short' };
      if (rounds.has(key(state))) return { steps, state, result: 'circle' };
      rounds.add(key(state));
    }
  }

  const choices = level => Object.keys(DIRS).flatMap(dir => (level.counts ? [1, ...COUNTS] : [1]).map(n => ({ dir, n })));

  // 在前面的卡片不動的情況下，用最少的卡片接完。做不到就回傳 null；prefer 是同樣好時優先的方向
  function solve(level, before = [], prefer) {
    const room = level.slots - before.length;
    const all = choices(level).sort((a, b) => (b.dir === prefer) - (a.dir === prefer));
    if (level.loop) {
      if (before.length && run(level, before).result === 'win') return [];
      let line = [[]];
      for (let n = 1; n <= room; n++) {
        line = line.flatMap(cards => all.map(c => [...cards, c]));
        const found = line.find(cards => run(level, [...before, ...cards]).result === 'win');
        if (found) return found;
      }
      return null;
    }
    const start = run(level, before);
    if (start.result === 'win') return [];
    if (start.result === 'bump') return null;
    const seen = new Set([key(start.state)]);
    let line = [{ state: start.state, cards: [] }];
    for (let n = 1; n <= room; n++) {
      const next = [];
      for (const { state, cards } of line) for (const c of all) {
        const r = run(level, [c], state);
        if (r.result === 'win') return [...cards, c];
        if (r.result === 'bump' || seen.has(key(r.state))) continue;
        seen.add(key(r.state));
        next.push({ state: r.state, cards: [...cards, c] });
      }
      line = next;
    }
    return null;
  }

  // 下一步該做什麼：
  // { do: 'go' } 可以出發、{ do: 'add', dir } 接一張、{ do: 'change', card, dir } 換掉、{ do: 'count', card, n } 貼數字
  function hint(level, cards) {
    for (let k = cards.length; k >= 0; k--) {
      const rest = solve(level, cards.slice(0, k), cards[k] && cards[k].dir);
      if (!rest) continue;
      if (!rest.length) return { do: 'go' };
      const [want] = rest;
      if (k === cards.length) return { do: 'add', dir: want.dir };
      if (cards[k].dir !== want.dir) return { do: 'change', card: k, dir: want.dir };
      if (cards[k].n !== want.n) return { do: 'count', card: k, n: want.n };
    }
    return null;
  }

  return { DIRS, COUNTS, SLOTS_MAX, WORLDS, parse, step, run, solve, hint, fresh };
})();
if (typeof module !== 'undefined') module.exports = Robot;
