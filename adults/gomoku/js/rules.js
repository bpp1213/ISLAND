// 五子棋規則：15 路棋盤，先連成五顆（或更多）的人贏，沒有禁手。瀏覽器、Worker、Node 共用。
(function (root) {
'use strict';
const N = 15, CELLS = N * N, DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const at = (x, y) => y * N + x, X = s => s % N, Y = s => Math.floor(s / N);

// 一盤棋。盤上 1 是黑（先手），2 是白；result.winner 0 是黑，1 是白，null 是和棋
class Game {
  constructor(moves = []) { this.b = new Uint8Array(CELLS); this.log = []; this.result = null; moves.forEach(m => this.play(m)); }
  get side() { return this.log.length % 2 + 1; }
  play(s) {
    if (this.result || !Number.isInteger(s) || s < 0 || s >= CELLS || this.b[s]) return false;
    const c = this.side; this.b[s] = c; this.log.push(s);
    const line = this.line(s, c);
    if (line) this.result = { winner: c - 1, line }; else if (this.log.length === CELLS) this.result = { winner: null, line: [] };
    return true;
  }
  undo() { const s = this.log.pop(); if (s === undefined) return false; this.b[s] = 0; this.result = null; return true; }
  // 經過 s 的五連，沒有就傳回 null
  line(s, c) {
    for (const [dx, dy] of DIRS) {
      const run = [s];
      for (const k of [1, -1]) for (let x = X(s) + dx * k, y = Y(s) + dy * k; x >= 0 && x < N && y >= 0 && y < N && this.b[at(x, y)] === c; x += dx * k, y += dy * k) k > 0 ? run.push(at(x, y)) : run.unshift(at(x, y));
      if (run.length >= 5) return run;
    }
    return null;
  }
}
const api = { N, CELLS, DIRS, at, X, Y, Game };
if (typeof module !== 'undefined') module.exports = api; else root.Gomoku = api;
})(typeof self !== 'undefined' ? self : this);
