// 遊戲規則，不碰畫面，方便測試。
(function (root) {
  // parts 是同一塊化石包含的部位，由下往上畫
  const PIECES = {
    tail: { name: '尾巴', parts: ['tail'] },
    neck: { name: '長長的脖子', parts: ['neck'] },
    body: { name: '身體', parts: ['body'] },
    plates: { name: '背上的板子', parts: ['plates'] },
    head: { name: '頭', parts: ['jaw', 'head'] },
    back: { name: '後腳', parts: ['backL', 'backU'] },
    front: { name: '前腳', parts: ['frontL', 'frontU'] },
    arm: { name: '小小的手', parts: ['arm'] },
  };
  const DINOS = {
    trex: { name: '暴龍', en: 'T. rex', say: 'T rex', fact: '我的牙齒，跟香蕉差不多大！', food: 'meat', pitch: 1, pieces: ['body', 'tail', 'head', 'back', 'arm'] },
    tricera: { name: '三角龍', en: 'Triceratops', fact: '數一數，我的頭上有三根角！', food: 'leaf', pitch: 1.15, pieces: ['body', 'tail', 'head', 'back', 'front'] },
    stego: { name: '劍龍', en: 'Stegosaurus', fact: '我的背上有大板子，尾巴有尖刺！', food: 'leaf', pitch: 1.3, pieces: ['body', 'tail', 'plates', 'head', 'back', 'front'] },
    brachio: { name: '腕龍', en: 'Brachiosaurus', fact: '我的脖子好長，吃得到高高的樹葉！', food: 'leaf', pitch: .8, pieces: ['body', 'tail', 'neck', 'head', 'back', 'front'] },
    ankylo: { name: '甲龍', en: 'Ankylosaurus', fact: '我的尾巴，像一支大槌子！', food: 'leaf', pitch: 1.1, pieces: ['body', 'tail', 'plates', 'head', 'back', 'front'] },
    parasaur: { name: '副櫛龍', en: 'Parasaurolophus', fact: '我的頭冠，可能會像喇叭一樣響！', food: 'leaf', pitch: 1.7, pieces: ['body', 'tail', 'head', 'back', 'front'] },
  };
  const TREASURES = {
    egg: { name: '恐龍蛋', size: 1 },
    ammonite: { name: '菊石', size: .85 },
    amber: { name: '琥珀，裡面有小蟲', size: .85 },
    fernstone: { name: '葉子化石', size: .85 },
    worm: { name: '嗨，蚯蚓', size: .8 },
  };
  // given：一開始就放好的部位。clear：骨頭露出多少算挖到。snap：放開手時離多近會吸住。
  const LEVELS = {
    little: { given: ['body', 'plates', 'neck'], brush: 84, clear: .55, snap: 210, rocks: 1, hits: 2, treasures: 1 },
    big: { given: [], brush: 58, clear: .78, snap: 105, rocks: 3, hits: 3, treasures: 2 },
  };

  const given = (dino, level) => DINOS[dino].pieces.filter(p => LEVELS[level].given.includes(p));
  const wanted = (dino, level) => DINOS[dino].pieces.filter(p => !LEVELS[level].given.includes(p));

  function shuffle(list, rand) {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }

  // 把所有東西不重疊地埋進 area。放不下就一起縮小一點再試，所以一定會成功。
  function scatter(sizes, area, rand = Math.random) {
    const order = sizes.map((_, i) => i).sort((a, b) => sizes[b].w * sizes[b].h - sizes[a].w * sizes[a].h);
    for (let k = 1; ; k *= .94) {
      const put = [];
      const free = (x, y, w, h) => put.every(q => Math.abs(q.x - x) > (q.w + w) / 2 + 14 || Math.abs(q.y - y) > (q.h + h) / 2 + 14);
      const fits = order.every(i => {
        const w = sizes[i].w * k, h = sizes[i].h * k;
        if (w > area.w || h > area.h) return false;
        for (let n = 0; n < 160; n++) {
          const x = area.x + w / 2 + rand() * (area.w - w), y = area.y + h / 2 + rand() * (area.h - h);
          if (free(x, y, w, h)) { put.push({ i, x, y, w, h }); return true; }
        }
        return false;
      });
      if (fits) return put.sort((a, b) => a.i - b.i).map(({ x, y }) => ({ x, y, k }));
    }
  }

  // items：[{ id, kind: 'bone' | 'treasure', x, y, points: [世界座標 x, y, …] }]
  function createDig(items, level, rand = Math.random) {
    const rule = LEVELS[level];
    const list = items.map(q => ({ ...q, left: Array.from({ length: q.points.length / 2 }, (_, i) => [q.points[i * 2], q.points[i * 2 + 1]]), total: q.points.length / 2, found: false }));
    const rocks = shuffle(list.filter(q => q.kind === 'bone'), rand).slice(0, rule.rocks).map(q => ({ x: q.x, y: q.y, r: 92, hits: rule.hits, max: rule.hits }));
    return { rule, items: list, rocks };
  }
  const rockAt = (dig, x, y) => dig.rocks.find(q => q.hits > 0 && Math.hypot(q.x - x, q.y - y) < q.r);
  function hitRock(rock) { rock.hits--; return rock.hits <= 0; }

  // 在 (x, y) 刷一下，回傳剛剛挖到的東西
  function sweep(dig, x, y, r) {
    if (rockAt(dig, x, y)) return [];
    const hidden = q => dig.rocks.some(k => k.hits > 0 && Math.hypot(k.x - q[0], k.y - q[1]) < k.r * .8);
    const out = [];
    for (const q of dig.items) {
      if (q.found) continue;
      q.left = q.left.filter(p => Math.hypot(p[0] - x, p[1] - y) > r || hidden(p));
      if (1 - q.left.length / q.total >= dig.rule.clear) { q.found = true; out.push(q); }
    }
    return out;
  }
  // 骨頭和恐龍蛋都挖到就可以去拼了；其他寶物是驚喜，不強迫
  const dug = dig => dig.items.every(q => q.found || (q.kind === 'treasure' && q.id !== 'egg'));
  const nextHidden = dig => dig.items.find(q => !q.found && (q.kind === 'bone' || q.id === 'egg'));

  const api = { PIECES, DINOS, TREASURES, LEVELS, given, wanted, shuffle, scatter, createDig, rockAt, hitRock, sweep, dug, nextHidden };
  if (typeof module !== 'undefined') module.exports = api; else root.Logic = api;
})(this);
