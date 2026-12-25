// 怪獸島的場景、食物與裝飾（剪紙拼貼）
const S = Shape;
const Art = {
  food(kind) {
    const layers = {
      apple: [['red', 'M0-16Q-40-42-44 2Q-40 46 0 38Q40 46 44 2Q40-42 0-16Z'], ['wood', S.strip([0, -14], [1, -28], [8, -40], 7), 'S'], ['leaf', S.ell(22, -32, 17, 8, -0.4), 'S'], ['tongue', S.ell(-24, -4, 7, 11, 0.3), 'N']],
      chili: [['red', 'M-36-26C-36 22 2 44 46 36C16 26 4 0-2-28Z'], ['leaf', S.ell(-18, -28, 23, 10), 'S'], ['leaf', S.strip([-18, -30], [-20, -42], [-10, -46], 8), 'S']],
      soda: [['pink', S.strip([4, -14], [6, -36], [22, -46], 9), 'S'], ['blue', 'M-29-20H29L20 42H-20Z'], ['white', S.rect(-33, -28, 66, 12, 5), 'S'], ['sky', S.ell(-8, 6, 7), 'S'], ['sky', S.ell(9, 21, 5), 'S'], ['sky', S.ell(7, -5, 4), 'S']],
      cake: [['woodL', S.rect(-37, -8, 74, 45, 7)], ['pink', S.rect(-37, 13, 74, 9, 2), 'S'], ['white', 'M-42-16H42V0Q32 17 21 0Q11 17 0 0Q-11 17-21 0Q-32 17-42 0Z', 'S'], ['blue', S.rect(-5, -36, 10, 24, 3), 'S'], ['orange', 'M0-54Q14-38 0-34Q-14-38 0-54Z', 'S']],
      icecream: [['woodL', 'M-23 0H23L0 48Z'], ['sky', S.fur(-15, -8, 17, 16, 7, 0.08), 'S'], ['pink', S.fur(15, -8, 17, 16, 7, 0.08), 'S'], ['cream', S.fur(0, -28, 18, 17, 7, 0.08), 'S'], ['red', S.ell(2, -46, 8), 'S']],
      mushroom: [['cream', S.ell(0, 20, 16, 25)], ['purple', 'M-43 8Q-40-42 0-42Q40-42 43 8Q0 24-43 8Z'], ['white', S.ell(-17, -10, 9), 'S'], ['white', S.ell(10, -22, 7), 'S'], ['white', S.ell(25, -3, 6), 'S']],
    };
    return Paper.sprite('food-' + kind, 130, 134, 62, 64, layers[kind]);
  },
  heart() { return Paper.sprite('heart', 60, 60, 28, 28, [['red', S.heart(0, 0, 18), 'S']]); },
  star(color = 'star') { return Paper.sprite('star' + color, 56, 56, 26, 26, [[color, S.star(0, 0, 22), 'S']]); },
  flower(i) {
    const c = ['red', 'orange', 'white', 'yellow2', 'sky', 'purple', 'pink'][i], petals = Array.from({ length: 5 }, (_, n) => [c, S.ell(13 * Math.cos(n / 5 * TAU - 1.57), -46 + 13 * Math.sin(n / 5 * TAU - 1.57), 10), 'S']);
    return Paper.sprite('flower' + i, 64, 90, 30, 80, [['leafD', S.strip([0, -46], [4, -24], [0, 0], 6), 'S'], ...petals, ['yellow', S.ell(0, -46, 8), 'S']]);
  },
  grass() { return Paper.sprite('grass', 72, 58, 32, 48, [['leafD', 'M-16 0Q-16-16-24-26Q-6-20-3-6Q-3-26 4-38Q9-22 7-6Q12-20 26-24Q17-14 17 0Z', 'S']]); },
  poop() {
    return Paper.sprite('poop', 116, 120, 54, 104, [['pink', S.ell(0, -14, 42, 17), 'S'], ['orange', S.ell(1, -34, 32, 15), 'S'], ['yellow', S.ell(-1, -52, 22, 13), 'S'], ['leafL', 'M-13-62Q-4-92 11-90Q4-80 13-64Q0-56-13-62Z', 'S'],
      ['white', S.ell(-12, -32, 8), 'S'], ['white', S.ell(12, -32, 8), 'S'], ['ink', S.ell(-11, -31, 4.5), 'N'], ['ink', S.ell(11, -31, 4.5), 'N']]);
  },
  tree(c) {
    return Paper.sprite('tree-' + c, 190, 250, 90, 220, [['wood', S.strip([0, -80], [3, -40], [0, 0], 22, 28)], [c, S.fur(0, -124, 62, 70, 11, 0.06)], ['leafL', S.ell(-20, -150, 16, 11, -0.5), 'N']]);
  },
  cloudSprite() { return Paper.sprite('cloud', 250, 150, 118, 84, [['white', S.cloud(0, 0, 1), 'B']]); },
  sun() { return Paper.sprite('sun', 290, 290, 135, 135, [['sun', S.star(0, 0, 112, 14, 0.8), 'B'], ['sunC', S.ell(0, 0, 74), 'B']]); },
  moon() { return Paper.sprite('moon', 240, 240, 110, 110, [['moon', 'M30-84A88 88 0 1 0 84 40A74 74 0 0 1 30-84Z', 'B']]); },
  balloonSprite() {
    return Paper.sprite('balloon', 250, 340, 115, 118, [['wood', S.strip([-52, 74], [-40, 110], [-26, 140], 5), 'S'], ['wood', S.strip([52, 74], [40, 110], [26, 140], 5), 'S'], ['red', S.ell(0, 0, 96, 100)], ['yellow', S.ell(0, 0, 58, 99), 'S'], ['red', S.ell(0, 0, 24, 98), 'S'], ['woodL', S.rect(-33, 138, 66, 44, 10)], ['wood', S.rect(-38, 134, 76, 13, 6), 'S']]);
  },
  castle() {
    const tower = (x, w, h) => [['pink', S.rect(x - w / 2, -h, w, h + 20, 3)], ['purple', `M${x - w * 0.68} ${-h}L${x} ${-h - w * 1.25}L${x + w * 0.68} ${-h}Z`], ['yellow2', S.ell(x, -h + 32, 9, 13), 'S']];
    return Paper.sprite('castle', 270, 300, 130, 264, [...tower(-66, 54, 105), ...tower(66, 54, 105), ...tower(0, 84, 145), ['redD', 'M-17 20V-22Q0-50 17-22V20Z', 'S']]);
  },
  cap() {
    return Paper.sprite('cap', 250, 170, 118, 126, [['red', 'M-104 0Q-98-108 0-108Q98-108 104 0Q0 32-104 0Z'], ['white', S.ell(-52, -38, 15), 'S'], ['white', S.ell(-6, -74, 18), 'S'], ['white', S.ell(46, -50, 16), 'S'], ['white', S.ell(76, -12, 10), 'S'], ['white', S.ell(4, -14, 12), 'S']]);
  },
  stem() { return Paper.sprite('stem', 100, 110, 45, 88, [['cream', S.ell(0, -36, 32, 40)]]); },
  bubble() { return Paper.sprite('bubble', 160, 170, 74, 74, [['white', S.ell(-30, 62, 15), 'S'], ['white', S.fur(0, 0, 60, 60, 10, 0.05)]]); },

  trampoline(g, x, y, r, press) {
    const k = r / 100;
    Paper.put(g, this.stem(), x, y, k); Paper.put(g, this.cap(), x, y - 34 * k * (1 - press * 0.4), k * (1 + press * 0.14), k * (1 - press * 0.42));
  },

  // 島嶼背景：[白天, 晚上] 兩張
  backgrounds(W, H, unlocked, spots) {
    const D = Math.min(devicePixelRatio || 1, 2, 1900 / Math.max(W, H)), hz = H * 0.4, size = Math.min(W, H), u = size / 800, r = seeded(5);
    // 四周多做一圈，剪邊的起伏才不會在畫面邊緣露出縫
    const E = 14, big = makeCanvas((W + E * 2) * D, (H + E * 2) * D), g = big.getContext('2d');
    const sheet = (color, d, depth = 'B') => { Paper.cut(g, D * u, E / u, E / u, PAL[color], d, depth); };
    const X = v => v / u, Y = v => v / u, w = X(W), h = Y(H), z = Y(hz);
    const put = (s, x, y, k) => { g.setTransform(D, 0, 0, D, E * D, E * D); Paper.put(g, s, x, y, k * u); };
    // 花邊海浪
    const waves = (y, step, a) => { let d = `M${-step * 2} ${h}V${y}`; for (let x = -step * 2; x < w + step * 2; x += step) d += `Q${x + step / 2} ${y - a} ${x + step} ${y}`; return d + `V${h}Z`; };
    const hill = (y, k = 1) => `M-60 ${y + h * 0.05}C${w * 0.25} ${y - h * 0.03 * k} ${w * 0.7} ${y - h * 0.02 * k} ${w + 60} ${y + h * 0.035}V${h + 90}H-60Z`;

    sheet('sky', `M-60-60H${w + 60}V${h}H-60Z`, 'N');
    if (unlocked.includes('rainbow')) {
      const R = Math.min(w * 0.4, z * 0.88);
      ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'sky'].forEach((c, i) => sheet(c, S.ell(w * 0.42, z + 20, R - i * R * 0.065), 'S'));
    }
    if (unlocked.includes('castle')) put(this.castle(), W * 0.15, hz - 34 * u, H * 0.17 / u / 270);
    sheet('hillF', S.ell(w * 0.13, z + 46, Math.max(150, w * 0.17), 90)); sheet('hillF', S.ell(w * 0.66, z + 40, Math.max(90, w * 0.11), 60));
    sheet('teal', waves(z + 8, 74, 24)); sheet('tealD', waves(z + 40, 96, 26));
    sheet('cream', hill(h * 0.478)); sheet('hillF', hill(h * 0.512));
    put(this.tree('leaf'), W * 0.06, H * 0.585, 1.1); put(this.tree('leaf2'), W * 0.945, H * 0.575, 0.95);
    if (W > H) { put(this.tree('leaf2'), W * 0.135, H * 0.565, 0.66); put(this.tree('leaf'), W * 0.875, H * 0.56, 0.6); }
    sheet('hillN', hill(h * 0.6, 1.6));
    const p = spots.pond;
    sheet('gravel', S.ell(X(p.x), Y(p.y), X(p.rx) * 1.1, Y(p.ry) * 1.2), 'S'); sheet('blue', S.ell(X(p.x), Y(p.y), X(p.rx), Y(p.ry)), 'S');
    sheet('sky', S.ell(X(p.x - p.rx * 0.25), Y(p.y - p.ry * 0.3), X(p.rx) * 0.42, Y(p.ry) * 0.2), 'N');
    sheet('green', hill(h * 0.86, 0.7), 'M');
    for (let i = 0; i < 13; i++) {
      const x = W * (i + r()) / 13, y = H * lerp(0.64, 0.98, r());
      if (Math.abs(x - p.x) < p.rx * 1.2 && Math.abs(y - p.y) < p.ry * 1.8) continue;
      put(this.grass(), x, y, 0.7 + y / H * 0.35);
    }

    // 晚上：同一張圖蓋上深藍色，再貼月亮和星星
    const day = makeCanvas(W * D, H * D), dg = day.getContext('2d');
    dg.drawImage(big, -E * D, -E * D);
    const night = makeCanvas(day.width, day.height), n = night.getContext('2d');
    n.drawImage(day, 0, 0);
    n.globalCompositeOperation = 'multiply'; n.fillStyle = '#4b5596'; n.fillRect(0, 0, night.width, night.height);
    n.globalCompositeOperation = 'source-over'; n.setTransform(D, 0, 0, D, 0, 0);
    for (let i = 0; i < 26; i++) Paper.put(n, this.star(), r() * W, r() * hz * 0.8, u * (0.25 + r() * 0.5));
    Paper.put(n, this.moon(), W * 0.8, H * 0.2, u * 0.75);
    dg.setTransform(D, 0, 0, D, 0, 0);
    Paper.put(dg, this.sun(), W * 0.8, H * 0.2, u * 0.78);
    return [day, night];
  },
};
