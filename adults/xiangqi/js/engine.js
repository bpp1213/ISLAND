// 象棋電腦：迭代加深的 alpha-beta 搜尋。在 Worker 裡跑，也可以直接呼叫 think()。
(function (root) {
'use strict';
const inWorker = typeof importScripts === 'function';
if (inWorker) importScripts('rules.js');
const { Position, at, notation, repetition, ON, K, A, E, H, R, C, P } = typeof module !== 'undefined' ? require('./rules.js') : root.Xiangqi;

const LEVELS = {
  // depth 最深幾層，ms 時間上限，noise 評分的隨機誤差（兵約 40 分），slip 隨手亂走的機率
  1: { depth: 1, ms: 400, noise: 90, slip: .15 },
  2: { depth: 2, ms: 800, noise: 30, slip: 0 },
  3: { depth: 4, ms: 1200, noise: 8, slip: 0 },
  4: { depth: 40, ms: 2500, noise: 0, slip: 0 },
  hint: { depth: 40, ms: 1000, noise: 0, slip: 0 },
};

// 子力加位置分。表格是紅方視角，由上（敵方底線）到下，左右對稱所以只寫左五路
const BASE = [0, 0, 110, 110, 270, 600, 285, 30];
const TABLE = {
  [K]: ['', '', '', '', '', '', '', '0 0 0 -20 -20', '0 0 0 -12 -12', '0 0 0 2 12'],
  [A]: ['', '', '', '', '', '', '', '0 0 0 0 0', '0 0 0 0 8', '0 0 0 2 0'],
  [E]: ['', '', '', '', '', '0 0 0 0 0', '', '-6 0 0 0 8', '', '0 0 2 0 0'],
  [H]: ['0 -4 0 0 -6', '0 6 22 8 2', '4 10 14 20 14', '6 24 18 24 20', '4 14 20 25 26', '2 14 16 22 24', '2 6 14 10 14', '4 2 10 6 8', '-4 2 4 4 -24', '-8 -12 0 -6 -4'],
  [R]: ['8 8 6 14 14', '10 20 14 24 30', '8 10 8 16 16', '10 18 16 22 22', '10 14 14 20 20', '10 18 16 22 22', '4 8 4 14 14', '-2 6 4 12 10', '-4 4 6 12 0', '-16 4 -2 12 -2'],
  [C]: ['8 4 0 -8 -10', '4 4 0 -6 -10', '2 2 0 -8 -6', '0 4 4 2 10', '0 0 0 0 8', '-2 0 4 2 10', '0 0 0 0 4', '4 0 8 6 12', '0 2 4 6 6', '0 0 2 6 6'],
  [P]: ['-4 0 4 10 14', '24 40 62 84 90', '24 38 50 68 72', '22 32 40 42 48', '12 20 26 34 34', '2 0 8 0 10', '-2 0 0 0 12', '', '', ''],
};
const VAL = new Int16Array(16 * 256);
for (let k = 1; k < 8; k++) TABLE[k].forEach((row, y) => { const v = row ? row.split(' ').map(Number) : [0, 0, 0, 0, 0];
  for (let x = 0; x < 9; x++) { const n = BASE[k] + v[x < 5 ? x : 8 - x]; VAL[k << 8 | at(x, y)] = n; VAL[k + 8 << 8 | at(x, 9 - y)] = n; } });

const MATE = 30000, WIN = 29000, SIZE = 1 << 18, MASK = SIZE - 1;
const tKey = new Int32Array(SIZE), tMove = new Uint16Array(SIZE), tScore = new Int16Array(SIZE), tInfo = new Uint8Array(SIZE); // info: depth << 2 | 種類
const EXACT = 1, LOWER = 2, UPPER = 3;
const history = new Int32Array(65536), killers = new Uint16Array(256);

let pos, list, stopAt, nodes;
const STOP = {};

// 輪走方視角的評分：子力位置，加上車馬的靈活度、缺士象的危險
function evaluate() {
  const b = pos.b, s = [0, 0], guard = [0, 0], force = [0, 0];
  for (let y = 3; y < 13; y++) for (let f = y * 16 + 3, end = f + 9; f < end; f++) {
    const p = b[f]; if (!p) continue;
    const c = p >> 3, k = p & 7; s[c] += VAL[p << 8 | f];
    if (k === H) { let open = 0; if (!b[f + 1]) open++; if (!b[f - 1]) open++; if (!b[f + 16]) open++; if (!b[f - 16]) open++; s[c] += open * 5 - 12; force[c] += 2; }
    else if (k === R) { let n = 0; for (const d of [1, -1, 16, -16]) for (let t = f + d; ON[t] && !b[t]; t += d) n++; s[c] += n * 2 - 12; force[c] += 4; }
    else if (k === C) force[c] += 2;
    else if (k === A || k === E) guard[c]++;
  }
  for (let c = 0; c < 2; c++) s[c] -= (4 - guard[c]) * force[c ^ 1] * 2;
  return s[pos.side] - s[pos.side ^ 1] + 6;
}

const tick = () => { if ((++nodes & 1023) === 0 && Date.now() > stopAt) throw STOP; };
const order = (moves, first, ply) => {
  const b = pos.b, score = new Map(), k1 = killers[ply * 2], k2 = killers[ply * 2 + 1];
  for (const m of moves) { const c = b[m >> 8];
    score.set(m, m === first ? 1e9 : c ? 1e8 + BASE[c & 7] * 16 + (c & 7) * 8 - BASE[b[m & 255] & 7] + ((c & 7) === K ? 1e8 : 0) : m === k1 ? 9e7 : m === k2 ? 8e7 : history[m]); }
  return moves.sort((a, z) => score.get(z) - score.get(a));
};
const push = check => list.push({ key: pos.key, check });

// 只看吃子（被將軍時看全部），避免在換子途中停下來誤判
function quiet(alpha, beta, ply, left) {
  tick();
  const check = pos.inCheck();
  if (!check || left <= 0) { const v = evaluate(); if (v >= beta || left <= 0) return v; if (v > alpha) alpha = v; }
  let any = false;
  for (const m of order(pos.moves(!check), 0, ply)) {
    const c = pos.make(m);
    if (pos.inCheck(pos.side ^ 1)) { pos.unmake(m, c); continue; }
    any = true; let v; try { v = -quiet(-beta, -alpha, ply + 1, left - 1); } finally { pos.unmake(m, c); }
    if (v >= beta) return v; if (v > alpha) alpha = v;
  }
  return check && !any ? ply - MATE : alpha;
}

function search(depth, alpha, beta, ply, canNull) {
  tick();
  const rep = repetition(list, pos.side, 2);
  if (rep !== null) return rep === 'draw' ? 0 : rep === pos.side ? ply - WIN : WIN - ply;
  const check = list[list.length - 1].check;
  if (check) depth++;
  if (depth <= 0 || ply > 60) return quiet(alpha, beta, ply, 8);
  const slot = pos.h1 & MASK, hit = tKey[slot] === pos.h2 && tInfo[slot];
  let first = 0;
  if (hit) { first = tMove[slot];
    if (ply && hit >> 2 >= depth) { const kind = hit & 3; let v = tScore[slot];
      if (Math.abs(v) < 20000 && (kind === EXACT || kind === LOWER && v >= beta || kind === UPPER && v <= alpha)) return v; } }
  const pv = beta - alpha > 1;
  // 空步裁剪：讓對手多走一步還是很好，就不必細看。沒有大子時不用
  if (!pv && !check && canNull && depth >= 3 && Math.abs(beta) < 20000 && pos.b.some(p => p >> 3 === pos.side && (p & 7) >= H && (p & 7) < P) && evaluate() >= beta) {
    pos.flip(); push(false); let v;
    try { v = -search(depth - 3, -beta, 1 - beta, ply + 1, false); } finally { list.pop(); pos.flip(); }
    if (v >= beta) return Math.min(v, 20000);
  }
  let best = -MATE, move = 0, n = 0; const start = alpha;
  for (const m of order(pos.moves(), first, ply)) {
    const c = pos.make(m);
    if (pos.inCheck(pos.side ^ 1)) { pos.unmake(m, c); continue; }
    n++; const gives = pos.inCheck(); push(gives); let v;
    try {
      if (n === 1) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        const cut = depth >= 3 && n > 4 && !c && !check && !gives ? (n > 14 ? 2 : 1) : 0;
        v = -search(depth - 1 - cut, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && cut) v = -search(depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && v < beta) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      }
    } finally { list.pop(); pos.unmake(m, c); }
    if (v > best) { best = v; move = m; }
    if (v > alpha) alpha = v;
    if (alpha >= beta) {
      if (!c) { history[m] = Math.min(7e7, history[m] + depth * depth); if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; } }
      break;
    }
  }
  if (!n) return ply - MATE; // 將死和困斃都是輸
  tKey[slot] = pos.h2; tMove[slot] = move; tScore[slot] = best; tInfo[slot] = Math.min(depth, 60) << 2 | (best >= beta ? LOWER : best > start ? EXACT : UPPER);
  return best;
}

// 常見開局，用棋譜寫，由程式自己對照走法
const BOOK = [
  '炮二平五 馬8進7 傌二進三 車9平8 俥一平二 馬2進3 兵七進一 卒7進1 俥二進六 包8平9 俥二平三 包9退1 傌八進七 士4進5',
  '炮二平五 馬8進7 傌二進三 車9平8 俥一平二 包8進4 兵三進一 包2平5',
  '炮二平五 包8平5 傌二進三 馬8進7 俥一平二 車9進1 俥二進六 車9平4',
  '炮二平五 馬2進3 傌二進三 包8平6 俥一平二 馬8進7',
  '傌二進三 卒7進1 兵七進一 馬8進7 傌八進七 馬2進3',
  '兵七進一 包2平3 炮二平五 象3進5',
  '兵七進一 卒7進1 傌八進七 馬8進7',
  '相三進五 包8平5 傌二進三 馬8進7',
  '相三進五 馬8進7 兵七進一 卒7進1',
];
let book;
function openBook() {
  book = new Map();
  for (const line of BOOK) { const p = new Position();
    for (const text of line.split(' ')) { const m = p.legal().find(v => notation(p, v) === text);
      if (!m) throw new Error('開局庫走法錯誤：' + text);
      const k = p.key; if (!book.has(k)) book.set(k, []); book.get(k).push(m); p.make(m); } }
  return book;
}

// fen：起始局面，moves：到目前為止的走法。傳回 {move, score, depth}
function think(fen, moves, level, random = Math.random) {
  const cfg = LEVELS[level] || level;
  pos = new Position(fen); list = [{ key: pos.key, check: pos.inCheck() }];
  for (const m of moves) { pos.make(m); push(pos.inCheck()); }
  const legal = pos.legal(); if (!legal.length) return null;
  const known = (book || openBook()).get(pos.key);
  if (known && cfg.depth > 1) return { move: known[Math.floor(random() * known.length)], score: 0, depth: 0 };
  if (cfg.slip && random() < cfg.slip) return { move: legal[Math.floor(random() * legal.length)], score: 0, depth: 0 };
  tInfo.fill(0); history.fill(0); killers.fill(0); nodes = 0; stopAt = Date.now() + cfg.ms;
  let roots = legal.map(m => ({ m, v: 0, luck: (random() * 2 - 1) * cfg.noise })), depth = 0;
  const saved = list.length;
  try {
    for (let d = 1; d <= cfg.depth; d++) {
      let alpha = -MATE; const done = [];
      for (const r of roots) {
        const c = pos.make(r.m); push(pos.inCheck()); let v;
        try {
          // 有隨機誤差時每一步都要精確分數，否則用窄窗口加速
          if (cfg.noise || !done.length) v = -search(d - 1, -MATE, cfg.noise ? MATE : -alpha, 1, true);
          else { v = -search(d - 1, -alpha - 1, -alpha, 1, true); if (v > alpha) v = -search(d - 1, -MATE, -alpha, 1, true); }
        } finally { list.length = saved; pos.unmake(r.m, c); }
        const total = v + (Math.abs(v) < 20000 ? r.luck : 0);
        done.push({ ...r, v: total });
        if (total > alpha) { alpha = total;
          // 這一層還沒看完就逾時，也可以先採用已經找到的更好走法
          if (done.length > 1) roots = [r, ...roots.filter(o => o !== r)].map(o => o === r ? { ...r, v: total } : o); }
      }
      roots = done.sort((a, z) => z.v - a.v); depth = d;
      if (Math.abs(roots[0].v) > 20000 || roots.length === 1) break;
    }
  } catch (e) { if (e !== STOP) throw e; }
  return { move: roots[0].m, score: Math.round(roots[0].v), depth, nodes };
}

if (inWorker) onmessage = e => { const { id, fen, moves, level } = e.data; postMessage({ id, ...think(fen, moves, level) }); };
const api = { think, LEVELS, openBook };
if (typeof module !== 'undefined') module.exports = api; else root.XiangqiEngine = api;
})(typeof self !== 'undefined' ? self : this);
