// 象棋的棋盤畫面與操作
{
const { at, X, Y, NAMES, Game, START } = Xiangqi, { $, say } = Kit, board = $('board');
const pieces = new Map(), art = p => `art/p${p}.webp`;
let view = {}, picked = 0, targets = [], tips = [];

const spots = document.createElement('div'); spots.id = 'spots';
for (let i = 0; i < 90; i++) { const b = document.createElement('button'); b.type = 'button'; b.onclick = () => tap(square(i)); spots.append(b); }
const stamp = new Image(); stamp.id = 'stamp'; stamp.alt = '';
board.append(spots, stamp);

const flipped = () => view.cfg?.mode === 'ai' && view.me === 1; // 執黑時把黑方轉到下面
const square = i => flipped() ? at(8 - i % 9, 9 - Math.floor(i / 9)) : at(i % 9, Math.floor(i / 9));
const place = (el, s) => { const x = flipped() ? 8 - X(s) : X(s), y = flipped() ? 9 - Y(s) : Y(s); el.style.left = (x + .5) / 9 * 100 + '%'; el.style.top = (y + .5) * 10 + '%'; };

const clear = () => { picked = 0; targets = []; tips = []; };
function mark() {
  const g = Kit.game, last = g.log[g.log.length - 1];
  for (let i = 0; i < 90; i++) { const s = square(i), p = g.pos.b[s], can = targets.includes(s);
    spots.children[i].className = [can && (p ? 'hit' : 'dot'), last && (s === (last.m & 255) || s === last.m >> 8) && 'last', tips.includes(s) && 'tip'].filter(Boolean).join(' ');
    spots.children[i].setAttribute('aria-label', `${i % 9 + 1} 行 ${Math.floor(i / 9) + 1} 列 ${p ? (p < 8 ? '紅' : '黑') + NAMES[p] : '空'}${can ? '，可以走' : ''}`); }
  for (const [s, el] of pieces) { el.classList.toggle('up', s === picked); el.classList.toggle('danger', g.check && s === g.pos.king[g.side]); }
}
function pick(s) { picked = s; targets = s ? Kit.game.legal.filter(m => (m & 255) === s).map(m => m >> 8) : []; mark(); }

function tap(s) {
  if (!Kit.canMove()) return;
  const g = Kit.game, p = g.pos.b[s];
  if (picked && targets.includes(s)) { const m = picked | s << 8; picked = 0; targets = []; Kit.play(m); return; }
  if (p && p >> 3 === g.side) {
    pick(s === picked ? 0 : s);
    if (picked && !targets.length) say(g.check ? '正被將軍，這顆棋解不了圍' : '這顆棋現在不能走');
    return;
  }
  if (picked && g.pos.moves().includes(picked | s << 8)) { say(g.check ? '這樣走還是被將軍' : '這樣走，將帥會被吃掉'); return; }
  if (p && !picked) say(`現在輪到${g.side ? '黑' : '紅'}方`);
  pick(0);
}

function draw(g, v) {
  const move = v.move; view = v; clear();
  const moving = move !== undefined && pieces.get(move & 255);
  if (moving) { const t = move >> 8; pieces.get(t)?.remove(); pieces.delete(move & 255); pieces.set(t, moving); place(moving, t);
    moving.classList.add('go'); setTimeout(() => moving.classList.remove('go'), 260);
  } else {
    pieces.forEach(el => el.remove()); pieces.clear();
    g.pos.b.forEach((p, s) => { if (!p) return; const el = document.createElement('div'), img = new Image(); img.src = art(p); img.alt = ''; img.draggable = false; el.className = 'piece'; el.append(img);
      if (p > 8 && v.cfg.mode === 'two' && v.cfg.face) el.classList.add('turned'); place(el, s); board.insertBefore(el, spots); pieces.set(s, el); });
  }
  mark();
}
function flash(name) { stamp.src = `art/${name}.webp`; stamp.classList.remove('show'); void stamp.offsetWidth; stamp.classList.add('show'); }

$('log').onclick = () => {
  const log = Kit.game.log.map(e => e.text); let rows = '';
  for (let i = 0; i < log.length; i += 2) rows += `<i>${i / 2 + 1}.</i><b>${log[i]}</b><b>${log[i + 1] || ''}</b>`;
  Kit.sheet(`<h2>棋譜</h2>${rows ? `<div id="moves">${rows}</div>` : '<p>還沒有人走棋。</p>'}`, [['關閉', null, true]]);
};

Kit.start({
  id: 'xiangqi', sides: ['紅方', '黑方'], colors: ['執紅', '執黑'],
  create: () => new Game(), moves: g => g.log.map(e => e.m), payload: g => ({ fen: START, moves: g.log.map(e => e.m) }),
  think: d => XiangqiEngine.think(d.fen, d.moves, d.level),
  avatar: side => art(side ? 9 : 1), alert: g => g.check ? '被將軍！' : '',
  extra: (g, side) => g.log.filter(e => e.took && e.took >> 3 !== side).map(e => e.took).sort((a, b) => a - b).map(p => `<img src="${art(p)}" alt="${NAMES[p]}">`).join(''),
  draw, reset: () => { clear(); stamp.classList.remove('show'); },
  effect(g, sound) { const e = g.log[g.log.length - 1]; e.took ? sound.take() : sound.place();
    if (g.result?.why === '將死') { flash('mate'); sound.alarm(); } else if (g.check) { flash('check'); sound.alarm(); } },
  hint(m) { tips = [m & 255, m >> 8]; mark(); },
  why: r => ({ 將死: '將死，無路可走', 困斃: '困斃，沒有棋可以走', 認輸: '認輸', 對方長將: '連續長將不變，長將的一方判負' })[r.why] || r.why,
  rules: `<h2>象棋規則</h2><p>吃掉對方的將帥就贏。紅方先走，走完換對方。</p><h3>怎麼走</h3><table>
    <tr><td>帥 將</td><td>走一格直或橫，不能出九宮</td></tr><tr><td>仕 士</td><td>走一格斜線，不能出九宮</td></tr><tr><td>相 象</td><td>走田字，不能過河，田字中間有棋就不能走</td></tr>
    <tr><td>俥 車</td><td>直線橫線，不限距離</td></tr><tr><td>傌 馬</td><td>走日字，直向的那一格有棋就會拐馬腳</td></tr><tr><td>炮 包</td><td>走法和車一樣，吃子時中間要剛好隔一顆棋</td></tr><tr><td>兵 卒</td><td>往前一格，過河後可以往左右，不能後退</td></tr></table>
    <h3>輸贏</h3><p>將帥不能直接面對面。無路可走也算輸。</p><p>同一局面出現三次算和棋，但一直將軍的一方判負。連續 60 回合沒吃子算和棋。</p>`,
});
}
