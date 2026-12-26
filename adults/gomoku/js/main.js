// 五子棋的棋盤畫面與操作。手指容易點偏，所以先放影子，再點一次或按「落子」才算數
{
const { N, at, X, Y, Game } = Gomoku, { $, say } = Kit, board = $('board');
let ghost = -1, down = null;
board.tabIndex = 0; board.setAttribute('role', 'application'); board.setAttribute('aria-label', '棋盤，用方向鍵移動，按 Enter 落子');

const pos = v => (v * 80 + 40) / 12 + '%';
const add = (cls, s) => { const e = document.createElement('div'); e.className = cls; e.style.left = pos(X(s)); e.style.top = pos(Y(s)); board.append(e); return e; };
const color = side => side === 1 ? 'b' : 'w';

function aim(s) {
  board.querySelectorAll('.ghost,.guide').forEach(e => e.remove()); ghost = s; $('drop').disabled = s < 0;
  if (s < 0) return;
  add('guide h', s).style.left = ''; add('guide v', s).style.top = ''; add('stone ghost ' + color(Kit.game.side), s);
}
function drop() { const s = ghost; if (s < 0 || !Kit.canMove()) return; aim(-1); Kit.play(s); }

const near = e => { const r = board.getBoundingClientRect(), f = (v, len) => Math.round((v / len * 1200 - 40) / 80), x = f(e.clientX - r.left, r.width), y = f(e.clientY - r.top, r.height);
  return x < 0 || y < 0 || x >= N || y >= N ? -1 : at(x, y); };
const free = s => s >= 0 && !Kit.game.b[s];
board.onpointerdown = e => { if (!e.isPrimary || e.button || !Kit.canMove()) return; const s = near(e); down = { was: ghost, moved: false, s };
  try { board.setPointerCapture(e.pointerId); } catch { /* 指標已離開 */ } if (free(s)) aim(s); };
board.onpointermove = e => { if (!Kit.canMove()) return; const s = near(e);
  if (down) { if (s !== down.s) down.moved = true; if (free(s) && s !== ghost) aim(s); } else if (e.pointerType === 'mouse' && s !== ghost) aim(free(s) ? s : -1); };
board.onpointerup = e => { if (!down) return; const d = down; down = null; if (ghost < 0 || near(e) !== ghost) return;
  if (e.pointerType === 'mouse' || !d.moved && d.was === ghost) drop(); else say('再點一次，或按「落子」'); };
board.onpointercancel = () => { down = null; aim(-1); };
board.onpointerleave = e => { if (e.pointerType === 'mouse' && !down) aim(-1); };
board.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!Kit.canMove()) return;
  if (d) { e.preventDefault(); let s = ghost < 0 ? at(7, 7) : ghost, x = X(s), y = Y(s); do { x += d[0]; y += d[1]; } while (x >= 0 && y >= 0 && x < N && y < N && !free(at(x, y))); if (x >= 0 && y >= 0 && x < N && y < N) aim(at(x, y)); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drop(); } };
$('drop').onclick = drop;

function draw(g, { move, over }) {
  board.replaceChildren(); ghost = -1; $('drop').disabled = true;
  g.log.forEach((s, i) => { const e = add('stone ' + color(i % 2 + 1), s); if (s === move) e.classList.add('new'); if (i === g.log.length - 1) e.classList.add('last'); if (over?.line.includes(s)) e.classList.add('five'); });
}

Kit.start({
  id: 'gomoku', sides: ['黑方', '白方'], colors: ['執黑', '執白'],
  create: () => new Game(),
  moves: g => g.log, payload: g => ({ moves: [...g.log] }), think: d => GomokuEngine.think(d.moves, d.level),
  avatar: side => `art/${side ? 'white' : 'black'}.webp`, draw,
  effect: (g, sound) => sound.place(),
  hint(m) { add('stone tip', m); },
  why: r => r.why || (r.winner === null ? '棋盤下滿了' : '連成五顆'),
  rules: '<h2>五子棋規則</h2><p>黑先白後，輪流把棋子放在線的交叉點。橫、直、斜都可以，先連成五顆的人贏。</p><p>這裡用最簡單的玩法：超過五顆也算贏，沒有禁手。先下的人比較有利，兩人對下時建議輪流先手。</p><h3>怎麼放</h3><p>點一下會出現影子，可以拖著調整位置。再點一次，或按「落子」，才會真的放下去。</p>',
});
}
