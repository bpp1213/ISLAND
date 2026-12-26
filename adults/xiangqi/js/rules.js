// 象棋規則：棋盤、走法、將軍判定、勝負與棋譜。瀏覽器、Worker、Node 共用。
(function (root) {
'use strict';
// 棋盤是 16x16 的陣列，外圈留白，走法不必檢查邊界。x 0..8 由左到右，y 0..9 由上（黑）到下（紅）。
const at = (x, y) => (y + 3) * 16 + x + 3, X = s => (s & 15) - 3, Y = s => (s >> 4) - 3;
// 棋子：紅 1..7，黑 9..15，p >> 3 是顏色（0 紅 1 黑），p & 7 是種類
const K = 1, A = 2, E = 3, H = 4, R = 5, C = 6, P = 7;
const NAMES = ['', '帥', '仕', '相', '傌', '俥', '炮', '兵', '', '將', '士', '象', '馬', '車', '包', '卒'];
const START = 'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w';
const LETTERS = { k: K, a: A, e: E, b: E, h: H, n: H, r: R, c: C, p: P };

const ON = new Uint8Array(256), PALACE = new Uint8Array(256), HALF = new Uint8Array(256);
for (let y = 0; y < 10; y++) for (let x = 0; x < 9; x++) {
  const s = at(x, y); ON[s] = 1; HALF[s] = y < 5 ? 1 : 0;
  if (x > 2 && x < 6 && (y < 3 || y > 6)) PALACE[s] = 1;
}
const LINE = [1, -1, 16, -16], DIAG = [17, 15, -17, -15];
// 馬：[蹩腳的位置, 兩個落點]
const HORSE = [[1, 18, -14], [-1, -18, 14], [16, 33, 31], [-16, -33, -31]];

// 局面雜湊用固定種子，存檔與測試結果才會一致
let seed = 20240607;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const Z1 = new Int32Array(16 * 256).map(rnd), Z2 = new Int32Array(16 * 256).map(rnd), T1 = rnd(), T2 = rnd();

class Position {
  constructor(fen = START) {
    this.b = new Uint8Array(256); this.side = 0; this.king = [0, 0]; this.h1 = 0; this.h2 = 0;
    const [rows, turn] = fen.split(' ');
    rows.split('/').forEach((row, y) => { let x = 0;
      for (const ch of row) { if (ch >= '0' && ch <= '9') { x += +ch; continue; }
        const low = ch.toLowerCase(); this.put(at(x++, y), LETTERS[low] + (ch === low ? 8 : 0)); } });
    if (turn === 'b') this.flip();
  }
  put(s, p) { this.b[s] = p; this.h1 ^= Z1[p << 8 | s]; this.h2 ^= Z2[p << 8 | s]; if ((p & 7) === K) this.king[p >> 3] = s; }
  flip() { this.side ^= 1; this.h1 ^= T1; this.h2 ^= T2; }
  get key() { return this.h1 + ',' + this.h2; }
  // 走一步，傳回被吃的棋子。走法編碼是 from | to << 8
  make(m) {
    const f = m & 255, t = m >> 8, p = this.b[f], c = this.b[t];
    this.b[f] = 0; this.h1 ^= Z1[p << 8 | f]; this.h2 ^= Z2[p << 8 | f];
    if (c) { this.h1 ^= Z1[c << 8 | t]; this.h2 ^= Z2[c << 8 | t]; }
    this.put(t, p); this.flip(); return c;
  }
  unmake(m, c) {
    const f = m & 255, t = m >> 8, p = this.b[t];
    this.flip(); this.b[t] = c; this.h1 ^= Z1[p << 8 | t]; this.h2 ^= Z2[p << 8 | t];
    if (c) { this.h1 ^= Z1[c << 8 | t]; this.h2 ^= Z2[c << 8 | t]; }
    this.put(f, p);
  }
  // 這一方的將帥是否正被攻擊（含王見王）
  inCheck(side = this.side) {
    const b = this.b, k = this.king[side], foe = side ? 0 : 8;
    for (let i = 0; i < 4; i++) {
      const d = LINE[i]; let s = k + d, first = true;
      while (ON[s] && !b[s]) { s += d; first = false; }
      if (!ON[s]) continue;
      const p = b[s];
      if (p === foe + R || p === foe + K && i > 1) return true;
      if (first && p === foe + P && (i < 2 || d === (side ? 16 : -16))) return true;
      for (s += d; ON[s] && !b[s]; ) s += d;
      if (ON[s] && b[s] === foe + C) return true;
    }
    // 馬腳在馬的旁邊，也就是將帥的斜角
    for (const d of DIAG) if (!b[k + d]) {
      const h = d > 0 ? 16 : -16, v = d - h;
      if (b[k + d + h] === foe + H || b[k + d + v] === foe + H) return true;
    }
    return false;
  }
  // 所有走法，還沒排除送將。caps 為真時只列吃子
  moves(caps = false, out = []) {
    const b = this.b, side = this.side;
    for (let y = 3; y < 13; y++) for (let f = y * 16 + 3, end = f + 9; f < end; f++) {
      const p = b[f]; if (!p || p >> 3 !== side) continue;
      const add = t => { const c = b[t]; if (c ? c >> 3 !== side : !caps) out.push(f | t << 8); };
      switch (p & 7) {
        case K: for (const d of LINE) if (PALACE[f + d]) add(f + d); break;
        case A: for (const d of DIAG) if (PALACE[f + d]) add(f + d); break;
        case E: for (const d of DIAG) if (!b[f + d] && ON[f + 2 * d] && HALF[f + 2 * d] === side) add(f + 2 * d); break;
        case H: for (const [leg, t1, t2] of HORSE) if (!b[f + leg]) { if (ON[f + t1]) add(f + t1); if (ON[f + t2]) add(f + t2); } break;
        case P: { const d = side ? 16 : -16; if (ON[f + d]) add(f + d);
          if (HALF[f] !== side) { if (ON[f + 1]) add(f + 1); if (ON[f - 1]) add(f - 1); } break; }
        default: { const cannon = (p & 7) === C;
          for (const d of LINE) { let t = f + d;
            while (ON[t] && !b[t]) { if (!caps) out.push(f | t << 8); t += d; }
            if (cannon && ON[t]) for (t += d; ON[t] && !b[t]; ) t += d;
            if (ON[t] && b[t] >> 3 !== side) out.push(f | t << 8);
          } }
      }
    }
    return out;
  }
  safe(m) { const c = this.make(m), bad = this.inCheck(this.side ^ 1); this.unmake(m, c); return !bad; }
  legal() { return this.moves().filter(m => this.safe(m)); }
}

// 重複局面怎麼判。list 是各局面的 {key, check}，最後一個是現在；check 表示輪走方正被將軍。
// times 是出現幾次才算。傳回 null 沒重複、'draw' 和棋、0 或 1 是長將判負的一方。
function repetition(list, side, times = 3) {
  const n = list.length - 1, key = list[n].key; let from = -1, seen = 1;
  for (let i = n - 2; i >= 0; i -= 2) if (list[i].key === key && (from = i, ++seen === times)) break;
  if (seen < times) return null;
  let mine = true, theirs = true;
  for (let i = from + 1; i <= n; i++) if (!list[i].check) { if ((n - i) % 2) theirs = false; else mine = false; }
  // mine：輪走方每次都被將，是對手在長將
  return mine === theirs ? 'draw' : mine ? side ^ 1 : side;
}

const CN = '零一二三四五六七八九', num = (n, side) => side ? String(n) : CN[n];
// 走法翻成棋譜，例如「炮二平五」「馬8進7」。要在走之前呼叫
function notation(pos, m) {
  const f = m & 255, t = m >> 8, p = pos.b[f], side = p >> 3, kind = p & 7;
  const file = s => side ? X(s) + 1 : 9 - X(s);
  const ahead = side ? Y(t) - Y(f) : Y(f) - Y(t);
  const act = ahead === 0 ? '平' : ahead > 0 ? '進' : '退';
  const last = num(ahead === 0 || kind === A || kind === E || kind === H ? file(t) : Math.abs(ahead), side);
  let head = NAMES[p] + num(file(f), side);
  if (kind !== A && kind !== E) {
    const cols = Array.from({ length: 9 }, (_, x) => { const c = [];
      for (let y = 0; y < 10; y++) if (pos.b[at(x, y)] === p) c.push(at(x, y));
      return side ? c.reverse() : c; });
    const same = cols[X(f)], i = same.indexOf(f);
    if (same.length > 1) {
      const order = same.length === 2 ? '前後' : same.length === 3 ? '前中後' : '一二三四五';
      const twin = cols.filter(c => c.length > 1).length > 1;
      head = order[i] + (twin ? num(file(f), side) : NAMES[p]);
    }
  }
  return head + act + last;
}

const QUIET_LIMIT = 120; // 連續 60 回合沒吃子算和棋

// 一盤棋：紀錄、悔棋、勝負
class Game {
  constructor(fen = START) { this.fen = fen; this.pos = new Position(fen); this.log = []; this.list = [this.snap()]; this.judge(); }
  snap() { return { key: this.pos.key, check: this.pos.inCheck() }; }
  get side() { return this.pos.side; }
  get check() { return this.list[this.list.length - 1].check; }
  play(m) {
    if (this.result || !this.legal.includes(m)) return false;
    const text = notation(this.pos, m), piece = this.pos.b[m & 255], took = this.pos.make(m);
    this.log.push({ m, text, piece, took }); this.list.push(this.snap()); this.judge(); return true;
  }
  undo() { const e = this.log.pop(); if (!e) return false; this.list.pop(); this.pos.unmake(e.m, e.took); this.judge(); return true; }
  // result：{winner: 0 | 1 | null, why}
  judge() {
    this.legal = this.pos.legal(); this.result = null;
    const side = this.side;
    if (!this.legal.length) { this.result = { winner: side ^ 1, why: this.check ? '將死' : '困斃' }; return; }
    const rep = repetition(this.list, side);
    if (rep !== null) { this.result = rep === 'draw' ? { winner: null, why: '同一局面出現三次' } : { winner: rep ^ 1, why: '對方長將' }; return; }
    if (!this.pos.b.some(p => (p & 7) >= H)) { this.result = { winner: null, why: '雙方都沒有能進攻的棋子' }; return; }
    let quiet = 0; for (let i = this.log.length - 1; i >= 0 && !this.log[i].took; i--) quiet++;
    if (quiet >= QUIET_LIMIT) this.result = { winner: null, why: '60 回合沒有吃子' };
  }
}

const api = { at, X, Y, K, A, E, H, R, C, P, NAMES, START, ON, Position, Game, notation, repetition };
if (typeof module !== 'undefined') module.exports = api; else root.Xiangqi = api;
})(typeof self !== 'undefined' ? self : this);
