// 規則：純計算，不碰畫面。瀏覽器和 node 測試共用。
const Rules = (() => {
  // 格子的值：0 空的，1 到 7 是動物方塊，8 是等人來救的小雞，9 是冰塊，10 是裂開的冰塊
  const CHICK = 8, ICE = 9, CRACK = 10, COLORS = 7;

  // 每個形狀：圖樣、出現的權重、小小孩模式會不會用到
  const SHAPES = [
    ['x', 3, 5], ['xx', 5, 6], ['x/x', 5, 6], ['xxx', 7, 3], ['x/x/x', 7, 3],
    ['xx/xx', 9, 3], ['xx/x.', 5, 3], ['xx/.x', 5, 3], ['x./xx', 5, 3], ['.x/xx', 5, 3],
    ['xxxx', 7], ['x/x/x/x', 7], ['xxxxx', 4], ['x/x/x/x/x', 4],
    ['xxx/xxx', 6], ['xx/xx/xx', 6], ['xxx/xxx/xxx', 5],
    ['x../xxx', 4], ['..x/xxx', 4], ['xxx/x..', 4], ['xxx/..x', 4],
    ['xx/x./x.', 4], ['xx/.x/.x', 4], ['x./x./xx', 4], ['.x/.x/xx', 4],
    ['xxx/.x.', 4], ['.x./xxx', 4], ['x./xx/x.', 4], ['.x/xx/.x', 4],
    ['xx./.xx', 3], ['.xx/xx.', 3], ['x./xx/.x', 3], ['.x/xx/x.', 3],
    ['xxx/x../x..', 3], ['xxx/..x/..x', 3], ['x../x../xxx', 3], ['..x/..x/xxx', 3],
  ].map(([art, weight, little = 0]) => {
    const rows = art.split('/'), cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'x') cells.push([x, y]); }));
    return { cells, w: rows[0].length, h: rows.length, weight, little };
  });

  const fits = (board, n, shape, x, y) =>
    x >= 0 && y >= 0 && x + shape.w <= n && y + shape.h <= n && shape.cells.every(([a, b]) => !board[(y + b) * n + x + a]);

  const spots = (board, n, shape) => {
    const out = [];
    for (let y = 0; y + shape.h <= n; y++) for (let x = 0; x + shape.w <= n; x++) if (fits(board, n, shape, x, y)) out.push([x, y]);
    return out;
  };
  const canPlace = (board, n, shape) => {
    for (let y = 0; y + shape.h <= n; y++) for (let x = 0; x + shape.w <= n; x++) if (fits(board, n, shape, x, y)) return true;
    return false;
  };

  // 放下一塊，回傳新的盤面和這一步消掉的東西。冰塊第一次只會裂開。
  const place = (board, n, shape, x, y, color = 1) => {
    const next = board.slice();
    for (const [a, b] of shape.cells) next[(y + b) * n + x + a] = color;
    const rows = [], cols = [];
    for (let i = 0; i < n; i++) {
      let row = true, col = true;
      for (let j = 0; j < n; j++) { row &&= next[i * n + j] > 0; col &&= next[j * n + i] > 0; }
      if (row) rows.push(i);
      if (col) cols.push(i);
    }
    const hit = new Set();
    for (const r of rows) for (let j = 0; j < n; j++) hit.add(r * n + j);
    for (const c of cols) for (let j = 0; j < n; j++) hit.add(j * n + c);
    const cleared = [];
    for (const at of hit) {
      const was = next[at];
      next[at] = was === ICE ? CRACK : 0;
      cleared.push({ at, was });
    }
    return { board: next, rows, cols, lines: rows.length + cols.length, cleared };
  };

  // 計分：每格 1 分；一次消越多條、連得越久，分數越高
  const score = (cells, lines, combo, empty) => cells + lines * (lines + 1) * 5 * Math.max(1, combo) + (empty ? 200 : 0);

  const left = board => board.reduce((n, v) => n + (v >= CHICK), 0);

  // 這三塊是不是至少有一種順序和位置可以全部放完。steps 用完就當作不行。
  const solvable = (board, n, shapes, budget = { steps: 4000 }) => {
    if (!shapes.length) return true;
    const tried = new Set();
    for (let i = 0; i < shapes.length; i++) {
      if (tried.has(shapes[i])) continue;
      tried.add(shapes[i]);
      const rest = shapes.filter((_, j) => j !== i);
      for (const [x, y] of spots(board, n, shapes[i])) {
        if (--budget.steps < 0) return false;
        if (solvable(place(board, n, shapes[i], x, y).board, n, rest, budget)) return true;
      }
    }
    return false;
  };

  const pick = (list, weigh, random) => {
    let r = random() * list.reduce((s, i) => s + weigh(i), 0);
    for (const i of list) if ((r -= weigh(i)) < 0) return i;
    return list[list.length - 1];
  };

  // 發三塊，保證至少有一種放得完的方法。hard 從 0 到 1，越高越常出大塊。
  const ALL = SHAPES.map((_, i) => i), LITTLE = ALL.filter(i => SHAPES[i].little);
  const deal = (board, n, { little = false, hard = 0, random = Math.random } = {}) => {
    const list = little ? LITTLE : ALL;
    const weigh = i => little ? SHAPES[i].little : SHAPES[i].weight * (1 + hard * (SHAPES[i].cells.length - 4) * .25);
    let ids;
    for (let t = 0; t < 40; t++) {
      ids = [0, 1, 2].map(() => pick(list, weigh, random));
      if (new Set(ids).size > 1 && solvable(board, n, ids.map(i => SHAPES[i]))) return dress(ids, random);
    }
    // 盤面太擠：一塊一塊挑放得下的，再假裝放下去挑下一塊
    let b = board;
    ids = [0, 1, 2].map(() => {
      const ok = list.filter(i => canPlace(b, n, SHAPES[i]));
      const id = pick(ok.length ? ok : [0], weigh, random);
      const best = spots(b, n, SHAPES[id]).map(([x, y]) => place(b, n, SHAPES[id], x, y)).sort((p, q) => q.lines - p.lines)[0];
      if (best) b = best.board;
      return id;
    });
    return dress(ids, random);
  };
  const dress = (ids, random) => {
    const colors = [1, 2, 3, 4, 5, 6, 7];
    return ids.map(s => ({ s, c: colors.splice(Math.floor(random() * colors.length), 1)[0] }));
  };

  const stuck = (board, n, tray) => !tray.some(p => p && canPlace(board, n, SHAPES[p.s]));

  // 小小孩模式卡住時：掃掉最滿的兩橫排，回傳掃掉的格子
  const sweep = (board, n) => {
    const full = [...Array(n).keys()].map(y => [y, board.slice(y * n, y * n + n).filter(Boolean).length]).sort((a, b) => b[1] - a[1]);
    const next = board.slice(), cleared = [];
    for (const [y] of full.slice(0, 2)) for (let x = 0; x < n; x++) {
      const at = y * n + x;
      if (next[at]) { cleared.push({ at, was: next[at] }); next[at] = 0; }
    }
    return { board: next, cleared };
  };

  return { CHICK, ICE, CRACK, COLORS, SHAPES, fits, spots, canPlace, place, score, left, solvable, deal, stuck, sweep };
})();
if (typeof module !== 'undefined') module.exports = Rules;
