// 五子棋電腦：棋形表加 alpha-beta，並用連續衝四找必勝。在 Worker 裡跑，也可以直接呼叫 think()。
(function (root) {
'use strict';
const inWorker = typeof importScripts === 'function';
if (inWorker) importScripts('rules.js');
const { N, CELLS, X, Y, DIRS } = typeof module !== 'undefined' ? require('./rules.js') : root.Gomoku;

const LEVELS = {
  // depth 最深幾層，noise 評分隨機誤差的比例，miss 沒看到對方活三的機率，vcf 連續衝四看幾手
  1: { depth: 0, ms: 200, noise: .6, miss: .35, vcf: 0 },
  2: { depth: 1, ms: 600, noise: .3, miss: 0, vcf: 0 },
  3: { depth: 3, ms: 1200, noise: 0, miss: 0, vcf: 6 },
  4: { depth: 30, ms: 2500, noise: 0, miss: 0, vcf: 14 },
  hint: { depth: 30, ms: 1000, noise: 0, miss: 0, vcf: 14 },
};

// 棋形：在某格下子後，那一個方向會變成什麼
const TWO = 1, OPEN2 = 2, THREE = 3, OPEN3 = 4, FOUR = 5, OPEN4 = 6, FIVE = 7;
const WORTH = [0, 2, 10, 12, 48, 60, 400, 2000];

// 一個方向前後各四格，每格 2 bit（0 空 1 黑 2 白 3 牆），查表得到棋形。用到才算，算過就記住
const shapes = [null, new Uint8Array(65536).fill(255), new Uint8Array(65536).fill(255)];
const five = a => { let l = 4, r = 4; while (l > 0 && a[l - 1] === 1) l--; while (r < 8 && a[r + 1] === 1) r++; return r - l >= 4; };
function classify(a, memo) {
  const key = a.join(''); if (memo.has(key)) return memo.get(key);
  let out = 0;
  if (five(a)) out = FIVE;
  else {
    let fives = 0; const next = [];
    for (let i = 0; i < 9; i++) if (a[i] === 0) { const c = a.slice(); c[i] = 1; const v = classify(c, memo); next.push(v); if (v === FIVE) fives++; }
    out = fives > 1 ? OPEN4 : fives ? FOUR : next.includes(OPEN4) ? OPEN3 : next.includes(FOUR) ? THREE : next.includes(OPEN3) ? OPEN2 : next.includes(THREE) ? TWO : 0;
  }
  memo.set(key, out); return out;
}
const memo = new Map();
function shape(c, code) {
  const known = shapes[c][code]; if (known !== 255) return known;
  const a = [0, 0, 0, 0, 1, 0, 0, 0, 0];
  for (let i = 0; i < 8; i++) { const v = code >> i * 2 & 3; a[i < 4 ? i : i + 1] = v === 0 ? 0 : v === c ? 1 : 2; }
  return shapes[c][code] = classify(a, memo);
}

// NEAR[s]：放一顆子會影響的 [格子, 方向, 位移]
const NEAR = Array.from({ length: CELLS }, () => []), WALL = new Uint16Array(CELLS * 4);
for (let s = 0; s < CELLS; s++) DIRS.forEach(([dx, dy], d) => { for (let i = 0; i < 8; i++) {
  const k = i < 4 ? i - 4 : i - 3, x = X(s) + dx * k, y = Y(s) + dy * k;
  if (x < 0 || y < 0 || x >= N || y >= N) WALL[s * 4 + d] |= 3 << i * 2; else NEAR[y * N + x].push(s, d, i * 2);
} });
let seed = 77003; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const Z1 = new Int32Array(CELLS * 3).map(rnd), Z2 = new Int32Array(CELLS * 3).map(rnd);

const b = new Uint8Array(CELLS), code = new Uint16Array(CELLS * 4);
const best = [null, new Uint8Array(CELLS), new Uint8Array(CELLS)]; // 該格最強棋形，雙四視同活四
const worth = [null, new Int32Array(CELLS), new Int32Array(CELLS)], total = [0, 0, 0];
let h1 = 0, h2 = 0, count = 0;

function rate(s) {
  for (let c = 1; c < 3; c++) {
    let top = 0, fours = 0, threes = 0, sum = 0;
    for (let d = 0; d < 4; d++) { const v = shape(c, code[s * 4 + d]); if (v > top) top = v; if (v >= FOUR) fours++; else if (v === OPEN3) threes++; sum += WORTH[v]; }
    if (top === FOUR && fours > 1) top = OPEN4;
    if (fours && threes) sum += 200; else if (threes > 1) sum += 120;
    const now = b[s] ? 0 : Math.min(sum, 600);
    total[c] += now - worth[c][s]; worth[c][s] = now; best[c][s] = b[s] ? 0 : top;
  }
}
function put(s, c) { // c 為 0 表示拿起來
  const old = b[s], bits = c || old, near = NEAR[s]; b[s] = c; h1 ^= Z1[bits * CELLS + s]; h2 ^= Z2[bits * CELLS + s]; count += c ? 1 : -1;
  for (let i = 0; i < near.length; i += 3) { code[near[i] * 4 + near[i + 1]] ^= bits << near[i + 2]; if (!b[near[i]]) rate(near[i]); }
  rate(s);
}
function load(moves) {
  b.fill(0); code.set(WALL); worth[1].fill(0); worth[2].fill(0); total[1] = total[2] = 0; h1 = h2 = count = 0;
  for (let s = 0; s < CELLS; s++) rate(s);
  moves.forEach((s, i) => put(s, i % 2 + 1));
}

const WIN = 30000, SIZE = 1 << 17, MASK = SIZE - 1, STOP = {};
const tKey = new Int32Array(SIZE), tMove = new Int16Array(SIZE), tScore = new Int16Array(SIZE), tInfo = new Uint8Array(SIZE);
let stopAt, nodes, cfg;
const tick = () => { if ((++nodes & 255) === 0 && Date.now() > stopAt) throw STOP; };

// 連續衝四：每一步都逼對方擋，直到連五。找到就傳回第一步，否則 -1
function vcf(me, left) {
  tick(); const foe = 3 - me, mine = best[me], his = best[foe]; let must = -1; const tries = [];
  for (let s = 0; s < CELLS; s++) { if (mine[s] === FIVE) return s; if (his[s] === FIVE) must = s; if (mine[s] >= FOUR) tries.push(s); }
  if (left <= 0) return -1;
  tries.sort((p, q) => worth[me][q] - worth[me][p]);
  for (const s of tries) {
    if (must >= 0 && s !== must) continue;
    if (mine[s] === OPEN4 && must < 0) return s;
    put(s, me); let win = false;
    try {
      let block = -1, n = 0, lost = false;
      for (let t = 0; t < CELLS; t++) { if (his[t] === FIVE) lost = true; if (mine[t] === FIVE) { block = t; n++; } }
      if (!lost && n > 1) win = true;
      else if (!lost && n === 1) { put(block, foe); try { win = vcf(me, left - 1) >= 0; } finally { put(block, 0); } }
    } finally { put(s, 0); }
    if (win) return s;
  }
  return -1;
}

// 該考慮哪些點：有立即威脅時只看相關的點
function choices(me, width) {
  const foe = 3 - me, mine = best[me], his = best[foe]; let five = -1, block = -1, open = -1, danger = false;
  for (let s = 0; s < CELLS; s++) { if (mine[s] === FIVE) five = s; else if (his[s] === FIVE) block = s; else if (mine[s] === OPEN4) open = s; else if (his[s] === OPEN4) danger = true; }
  if (five >= 0) return { win: five }; if (block >= 0) return { list: [block] }; if (open >= 0) return { win: open };
  const list = [];
  for (let s = 0; s < CELLS; s++) if (!b[s] && (danger ? mine[s] >= FOUR || his[s] >= FOUR : worth[me][s] + worth[foe][s] > 0)) list.push(s);
  const v = s => worth[me][s] * 1.15 + worth[foe][s];
  return { list: list.sort((p, q) => v(q) - v(p)).slice(0, width) };
}

function search(me, depth, alpha, beta, ply) {
  tick(); if (count === CELLS) return 0;
  const { win, list } = choices(me, ply < 2 ? 18 : 12);
  if (win !== undefined) return WIN - ply;
  if (!list.length) return 0;
  if (depth <= 0 && list.length > 1) {
    if (cfg.vcf && vcf(me, Math.min(cfg.vcf, 5)) >= 0) return WIN - 50 - ply;
    return Math.max(-20000, Math.min(20000, total[me] * 1.5 - total[3 - me])) | 0;
  }
  const slot = (h1 ^ me) & MASK, hit = tKey[slot] === h2 && tInfo[slot], start = alpha;
  if (hit) { const kind = hit & 3, v = tScore[slot];
    if (hit >> 2 >= Math.max(depth, 0) && Math.abs(v) < 25000 && (kind === 1 || kind === 2 && v >= beta || kind === 3 && v <= alpha)) return v;
    const i = list.indexOf(tMove[slot]); if (i > 0) { list.splice(i, 1); list.unshift(tMove[slot]); } }
  let top = -WIN, move = list[0], first = true;
  for (const s of list) {
    put(s, me); let v;
    // 只有一步可走時不算深度，威脅才看得完
    const d = list.length === 1 && ply < 30 ? depth : depth - 1;
    try { if (first) v = -search(3 - me, d, -beta, -alpha, ply + 1);
      else { v = -search(3 - me, d, -alpha - 1, -alpha, ply + 1); if (v > alpha && v < beta) v = -search(3 - me, d, -beta, -alpha, ply + 1); } } finally { put(s, 0); }
    first = false; if (v > top) { top = v; move = s; } if (v > alpha) alpha = v; if (alpha >= beta) break;
  }
  tKey[slot] = h2; tMove[slot] = move; tScore[slot] = top; tInfo[slot] = Math.min(Math.max(depth, 0), 60) << 2 | (top >= beta ? 2 : top > start ? 1 : 3);
  return top;
}

// moves：到目前為止的落子。傳回 {move, score, depth}
function think(moves, level, random = Math.random) {
  cfg = LEVELS[level] || level; load(moves); nodes = 0; stopAt = Date.now() + cfg.ms;
  const me = moves.length % 2 + 1, foe = 3 - me, mid = N * 7 + 7, pick = a => a[Math.floor(random() * a.length)];
  if (!moves.length) return { move: mid, score: 0, depth: 0 };
  if (moves.length === 1) { const x = Math.min(12, Math.max(2, X(moves[0]))), y = Math.min(12, Math.max(2, Y(moves[0])));
    return { move: pick([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([p, q]) => (y + q) * N + x + p).filter(s => !b[s])), score: 0, depth: 0 }; }
  let { win, list } = choices(me, 24);
  if (win !== undefined) return { move: win, score: WIN, depth: 1 };
  if (cfg.miss && random() < cfg.miss && !best[foe].includes(FIVE)) list = [...worth[me].keys()].filter(s => !b[s]).sort((p, q) => worth[me][q] - worth[me][p]).slice(0, 8);
  if (!list.length) list = [...b.keys()].filter(s => !b[s]);
  if (list.length === 1) return { move: list[0], score: 0, depth: 1 };
  const guess = s => (worth[me][s] * 1.15 + worth[foe][s]) * (1 + (random() * 2 - 1) * cfg.noise);
  let roots = list.map(s => ({ s, v: guess(s) })).sort((p, q) => q.v - p.v), depth = 0;
  if (!cfg.depth) return { move: roots[0].s, score: 0, depth };
  tInfo.fill(0);
  try {
    if (cfg.vcf) { const s = vcf(me, cfg.vcf); if (s >= 0) return { move: s, score: WIN - 50, depth: 1 }; }
    for (let d = 1; d <= cfg.depth; d++) {
      let alpha = -WIN; const done = [];
      for (const r of roots) {
        put(r.s, me); let v;
        try { if (cfg.noise || !done.length) v = -search(foe, d - 1, -WIN, cfg.noise ? WIN : -alpha, 1);
          else { v = -search(foe, d - 1, -alpha - 1, -alpha, 1); if (v > alpha) v = -search(foe, d - 1, -WIN, -alpha, 1); } } finally { put(r.s, 0); }
        if (cfg.noise && Math.abs(v) < 20000) v += (random() * 2 - 1) * cfg.noise * 200;
        done.push({ s: r.s, v });
        if (v > alpha) { alpha = v; if (done.length > 1) roots = [{ s: r.s, v }, ...roots.filter(o => o.s !== r.s)]; }
      }
      roots = done.sort((p, q) => q.v - p.v); depth = d;
      if (Math.abs(roots[0].v) > 25000) break;
    }
  } catch (e) { if (e !== STOP) throw e; }
  return { move: roots[0].s, score: Math.round(roots[0].v), depth, nodes };
}

if (inWorker) onmessage = e => { const { id, moves, level } = e.data; postMessage({ id, ...think(moves, level) }); };
const api = { think, LEVELS, shape };
if (typeof module !== 'undefined') module.exports = api; else root.GomokuEngine = api;
})(typeof self !== 'undefined' ? self : this);
