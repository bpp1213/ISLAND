// 剪紙偶：把 atlas 裡的部位照關節組起來。皮膚和骨頭共用同一套關節。
const Rig = (() => {
  const D = ATLAS_DENSITY, BASE = { x: 500, y: 650 };
  const images = {}, shades = {};
  const load = name => images[name] ??= Object.assign(new Image(), { src: `img/${name}.webp` });
  const ready = name => load(name).complete && load(name).naturalWidth > 0;

  // 另一側的腳用同一張圖加深，第一次用到時做好存起來
  function shade(name, part, kind) {
    const key = `${name} ${part} ${kind}`;
    if (shades[key]) return shades[key];
    const [sx, sy, , , w, h] = ATLAS[name].parts[part][kind], c = document.createElement('canvas'), k = c.getContext('2d');
    c.width = w * D; c.height = h * D;
    k.drawImage(images[name], sx * D, sy * D, w * D, h * D, 0, 0, c.width, c.height);
    k.globalCompositeOperation = 'source-atop';
    k.fillStyle = 'rgba(38,26,70,.36)';
    k.fillRect(0, 0, c.width, c.height);
    return shades[key] = c;
  }
  function blit(g, name, part, kind, alpha, far) {
    const q = ATLAS[name].parts[part]?.[kind];
    if (!q || alpha <= 0) return;
    const [sx, sy, x, y, w, h] = q, old = g.globalAlpha;
    g.globalAlpha = old * alpha;
    if (far) g.drawImage(shade(name, part, kind), x, y, w, h);
    else g.drawImage(images[name], sx * D, sy * D, w * D, h * D, x, y, w, h);
    g.globalAlpha = old;
  }

  // 長出皮膚的順序
  const REVEAL = { tail: 0, backU: 1, backL: 1, body: 2, plates: 3, frontU: 4, frontL: 4, arm: 4, neck: 5, head: 6, jaw: 6 }, STAGES = 7;

  /* o：x、y 是腳底中心；s 大小；flip 1 或 -1；phase 走路進度；amp 步伐大小；skin 0 到 1 長出皮膚的進度；
     eyes 有沒有眼睛；lid 閉眼；jaw 嘴巴張開 0 到 1；head、neck、tail 額外角度；has 目前有的部位；baby 寶寶比例 */
  function draw(g, name, o) {
    if (!ready(name)) return;
    const A = ATLAS[name], P = A.parts, { s = 1, flip = 1, phase = 0, amp = 0, skin = 1, eyes = true, lid = false, jaw = 0, head = 0, neck = 0, tail = 0, has = null, squash = 0, baby = false } = o;
    const swing = Math.sin(phase) * amp, sink = 190 * (1 - Math.cos(swing)), biped = !!P.arm;
    const skinOf = part => Math.min(1, Math.max(0, skin * STAGES - REVEAL[part]));
    const put = (part, far) => { // has 用部位群組判斷，沒挖到的不畫
      const k = skinOf(part);
      if (k < 1) blit(g, name, part, 'bone', 1, far);
      blit(g, name, part, 'skin', k, far);
    };
    const own = (part, group) => P[part] && (!has || has.has(group));
    const turn = ([x, y], a, f, grow = 1) => { g.save(); g.translate(x, y); g.rotate(a); if (grow !== 1) g.scale(grow, grow); g.translate(-x, -y); f(); g.restore(); };
    const leg = (pre, group, at, far) => {
      if (!own(pre + 'U', group)) return;
      const u = Math.sin(phase + at) * amp, bend = Math.max(0, -Math.cos(phase + at)) * amp * 1.5;
      turn(P[pre + 'U'].pivot, u, () => { turn(P[pre + 'L'].pivot, bend, () => put(pre + 'L', far)); put(pre + 'U', far); });
    };
    const frontAt = P.neck ? Math.PI * .85 : Math.PI * 1.1;

    g.save();
    g.translate(o.x, o.y);
    g.scale(s * flip * (1 + squash * .5), s * (1 - squash));
    g.translate(-BASE.x, -BASE.y + sink - Math.abs(Math.sin(phase * 1)) * amp * 6);

    leg('back', 'back', Math.PI, true);
    leg('front', 'front', Math.PI + frontAt, true);
    if (biped && own('arm', 'arm')) { g.save(); g.translate(26, 4); turn(P.arm.pivot, swing * .5 + .15, () => put('arm', true)); g.restore(); }
    if (own('tail', 'tail')) turn(P.tail.pivot, tail, () => put('tail'));
    if (name === 'stego' && own('plates', 'plates')) put('plates');
    const headTree = () => {
      const big = baby ? 1.32 : 1;
      if (own('head', 'head')) turn(P.head.pivot, head, () => turn(P.jaw.pivot, jaw * A.jawAngle, () => put('jaw')), big);
    };
    const headTop = () => {
      if (!own('head', 'head')) return;
      turn(P.head.pivot, head - jaw * .07, () => { put('head'); if (eyes) blit(g, name, lid ? 'lid' : 'eye', 'skin', 1); }, baby ? 1.32 : 1);
    };
    const withNeck = f => (P.neck ? turn(P.neck.pivot, neck, f) : f());
    withNeck(() => { if (own('neck', 'neck')) put('neck'); headTree(); });
    if (own('body', 'body')) put('body');
    if (name !== 'stego' && own('plates', 'plates')) put('plates');
    withNeck(headTop);
    leg('back', 'back', 0, false);
    leg('front', 'front', frontAt, false);
    if (biped && own('arm', 'arm')) turn(P.arm.pivot, swing * -.5, () => put('arm'));
    g.restore();
  }

  // 一塊化石在骨架裡的位置：[中心 x, 中心 y, 寬, 高]
  const boxes = {};
  function box(name, piece) {
    return boxes[name + piece] ??= (() => {
      const all = Logic.PIECES[piece].parts.map(p => ATLAS[name].parts[p].bone);
      const x1 = Math.min(...all.map(b => b[2])), y1 = Math.min(...all.map(b => b[3])), x2 = Math.max(...all.map(b => b[2] + b[4])), y2 = Math.max(...all.map(b => b[3] + b[5]));
      return [(x1 + x2) / 2, (y1 + y2) / 2, x2 - x1, y2 - y1];
    })();
  }
  const points = (name, piece) => { const [cx, cy] = box(name, piece); return Logic.PIECES[piece].parts.flatMap(p => ATLAS[name].parts[p].points.map((v, i) => v - (i % 2 ? cy : cx))); };
  function drawPiece(g, name, piece, x, y, s, rot = 0) { // 以化石中心為準
    if (!ready(name)) return;
    const [cx, cy] = box(name, piece);
    g.save();
    g.translate(x, y); g.rotate(rot); g.scale(s, s); g.translate(-cx, -cy);
    for (const p of Logic.PIECES[piece].parts) blit(g, name, p, 'bone', 1);
    g.restore();
  }
  // 同形狀的單色剪影
  const ghosts = {};
  function ghost(name, piece, color) {
    const key = `${name} ${piece} ${color}`;
    if (ghosts[key]) return ghosts[key];
    if (!ready(name)) return null;
    const [, , w, h] = box(name, piece), c = document.createElement('canvas'), k = c.getContext('2d');
    c.width = w; c.height = h;
    drawPiece(k, name, piece, w / 2, h / 2, 1);
    k.globalCompositeOperation = 'source-in';
    k.fillStyle = color;
    k.fillRect(0, 0, w, h);
    return ghosts[key] = c;
  }
  // 骨架座標換成畫面座標
  const place = (o, [x, y]) => [o.x + (x - BASE.x) * o.s * (o.flip || 1), o.y + (y - BASE.y) * o.s];
  const mouth = name => { const [x, y] = ATLAS[name].parts.jaw.pivot, b = ATLAS[name].parts.jaw.skin; return [b[2] + b[4] * .75, y + 14, x]; };
  return { load, ready, draw, drawPiece, ghost, box, points, place, mouth, STAGES };
})();
