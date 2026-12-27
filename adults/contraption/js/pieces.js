// 機關的尺寸和規則。長度單位是「格」，1 格在畫面上是 100 個點，y 軸往下
const W = 12, H = 7.5;
const ROOM = { left: .2, right: 11.8, top: .2, bottom: 7.2 };
const BALL_R = .28, STAR_R = .34;
const DOMINO = { w: .16, h: .9, xs: [-1, -.5, 0, .5, 1] };

// box: 佔用的範圍 [中心 x, 中心 y, 寬, 高]。turn: 轉一次的角度，0 是不能轉。flip: 只能左右翻面
const PIECES = {
  ramp: { name: '斜坡', box: [[0, 0, 2.4, .24]], turn: 15, max: 75 },
  domino: { name: '骨牌', box: [[0, -.45, 2.6, 1.1]], turn: 0 },
  spring: { name: '彈簧', box: [[0, 0, .9, .6]], turn: 15, max: 60 },
  conveyor: { name: '輸送帶', box: [[0, 0, 2.4, .4]], turn: 180, flip: true },
  fan: { name: '電風扇', box: [[0, 0, .9, .9]], turn: 45 },
  seesaw: { name: '蹺蹺板', box: [[0, .3, .7, .7], [0, 0, 2.6, .5]], turn: 180, flip: true },
  box: { name: '紙箱', box: [[0, 0, 1, 1]], turn: 0 },
  plank: { name: '長板', box: [[0, 0, 3, .24]], turn: 90 },
  crate: { name: '小箱子', box: [[0, 0, .6, .6]], turn: 0 },
  button: { name: '按鈕', box: [[0, 0, .8, .24]], turn: 90 },
  gate: { name: '閘門', box: [[0, 0, .24, 1.6]], turn: 90 },
};
const GOAL = { w: 1.4, h: 1, wall: .12 };

const rad = a => a * Math.PI / 180;
const snap = v => Math.round(v * 4) / 4;

// 下一個角度。有上限的零件會停在上限
function turned(type, a, dir) {
  const p = PIECES[type];
  if (!p.turn) return a;
  if (p.flip) return a ? 0 : 180;
  const n = a + dir * p.turn;
  if (p.max) return Math.max(-p.max, Math.min(p.max, n));
  return ((n + 180) % 360 + 360) % 360 - 180;
}

// 佔用範圍的四個角。長板可以指定長度
function corners([type, x, y, a = 0, len]) {
  const flat = PIECES[type]?.flip;
  const c = flat ? 1 : Math.cos(rad(a)), s = flat ? 0 : Math.sin(rad(a));
  const boxes = type === 'goal' ? [[0, 0, GOAL.w, GOAL.h]] : type === 'ball' || type === 'star' ? [[0, 0, .56, .56]] : PIECES[type].box;
  return boxes.map(([cx, cy, w, h]) => {
    if (type === 'plank' && len) w = len;
    return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([i, j]) => { const u = cx + i / 2, v = cy + j / 2; return [x + u * c - v * s, y + u * s + v * c]; });
  });
}
function polyHit(p, q, slack) {
  for (const poly of [p, q]) for (let i = 0; i < 4; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % 4], l = Math.hypot(bx - ax, by - ay), nx = (by - ay) / l, ny = (ax - bx) / l;
    const a = p.map(v => v[0] * nx + v[1] * ny), b = q.map(v => v[0] * nx + v[1] * ny);
    if (Math.min(Math.max(...a) - Math.min(...b), Math.max(...b) - Math.min(...a)) <= slack) return false;
  }
  return true;
}
const overlap = (p, q, slack = .08) => corners(p).some(a => corners(q).some(b => polyHit(a, b, slack)));
const inRoom = p => corners(p).flat().every(([x, y]) => x > ROOM.left - .05 && x < ROOM.right + .05 && y > ROOM.top - .05 && y < ROOM.bottom + .05);

// 對齊格線。底邊靠近地板或別的零件上緣時，剛好放上去
function settle([type, x, y, a = 0, ...rest], others = []) {
  x = snap(x); y = snap(y);
  if (type !== 'ball' && type !== 'star' && (PIECES[type]?.flip || !(a % 90))) {
    const edges = p => { const v = corners(p).flat(); return { l: Math.min(...v.map(q => q[0])), r: Math.max(...v.map(q => q[0])), t: Math.min(...v.map(q => q[1])), b: Math.max(...v.map(q => q[1])) }; };
    const me = edges([type, x, y, a, ...rest]);
    const tops = others.filter(q => ['plank', 'box', 'conveyor'].includes(q[0]) && !((q[3] || 0) % 90)).map(edges).filter(e => e.l < me.r - .1 && e.r > me.l + .1).map(e => e.t);
    const best = [ROOM.bottom, ...tops].map(t => t - me.b).sort((p, q) => Math.abs(p) - Math.abs(q))[0];
    if (Math.abs(best) <= .2) y = Math.round((y + best) * 100) / 100;
  }
  return [type, x, y, a, ...rest];
}

// 關卡裡不能重疊的東西
const solids = lv => [...lv.balls.map(b => ['ball', ...b]), ['goal', ...lv.goal], ...lv.fixed];
const canPlace = (lv, placed, p) => inRoom(p) && ![...solids(lv), ...placed].some(q => overlap(p, q));

if (typeof module !== 'undefined') module.exports = { W, H, ROOM, BALL_R, STAR_R, DOMINO, PIECES, GOAL, rad, snap, settle, turned, corners, overlap, inRoom, canPlace, solids };
