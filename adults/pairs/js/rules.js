// 規則：哪些牌能拿、發一副一定有解的牌、找提示、洗牌。不碰畫面。
// 位置用半張牌當單位：每張牌佔 2x2，z 是第幾層。
(function (root) {
  'use strict';
  const NUM = '一二三四五六七八九', NAMES = [];
  for (const s of '萬筒條') for (const n of NUM) NAMES.push(n + s);
  NAMES.push(...['東風', '南風', '西風', '北風', '紅中', '青發', '白板'], ...'春夏秋冬梅蘭竹菊');
  const name = t => NAMES[t];
  const group = t => t < 34 ? t : t < 38 ? 34 : 38; // 同組的牌可以互配
  const match = (a, b) => group(a) === group(b);

  const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const mix = (list, r) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function slots(level) {
    const out = [];
    level.layers.forEach(([dx, dy, ...rows], z) => rows.forEach((row, y) => {
      const half = row[0] === '>' ? 1 : 0;
      [...row.slice(half)].forEach((c, x) => { if (c === 'X') out.push({ x: (dx + x) * 2 + half, y: (dy + y) * 2, z }); });
    }));
    return out;
  }
  // 每張牌的鄰居：上面壓著誰、左邊右邊靠著誰
  function neighbours(list) {
    return list.map(a => {
      const n = { up: [], left: [], right: [] };
      list.forEach((b, j) => {
        if (Math.abs(a.y - b.y) >= 2) return;
        if (b.z === a.z + 1 && Math.abs(a.x - b.x) < 2) n.up.push(j);
        if (b.z === a.z && b.x === a.x - 2) n.left.push(j);
        if (b.z === a.z && b.x === a.x + 2) n.right.push(j);
      });
      return n;
    });
  }
  // null 代表可以拿；'up' 被壓住，'sides' 左右都被夾住
  function blocked(near, gone, i) {
    const here = j => !gone[j], n = near[i];
    if (n.up.some(here)) return 'up';
    return n.left.some(here) && n.right.some(here) ? 'sides' : null;
  }
  const free = (near, gone) => near.map((_, i) => i).filter(i => !gone[i] && !blocked(near, gone, i));
  function pairs(faces, near, gone) {
    const f = free(near, gone), out = [];
    f.forEach((a, k) => { for (let m = k + 1; m < f.length; m++) if (match(faces[a], faces[f[m]])) out.push([a, f[m]]); });
    return out;
  }

  // 從擺滿的樣子倒著拆：每次拿兩張能拿的牌。照這個順序配對，就一定解得完。
  function peel(near, r) {
    for (let tries = 0; tries < 400; tries++) {
      const gone = near.map(() => false), order = [];
      while (order.length * 2 < near.length) {
        const f = free(near, gone);
        if (f.length < 2) break;
        const [a, b] = mix(f, r);
        gone[a] = gone[b] = true; order.push([a, b]);
      }
      if (order.length * 2 === near.length) return order;
    }
    return null;
  }
  function pick(level, count, r) { // 選出 count / 2 對牌
    const out = [], half = count / 2;
    for (const g of mix([34, 38], r).slice(0, level.flowers)) { const four = mix([0, 1, 2, 3], r).map(k => g + k); out.push([four[0], four[1]], [four[2], four[3]]); }
    const kinds = mix([...Array(34).keys()], r), rest = half - out.length;
    let twice = Math.max(rest - kinds.length, Math.round(rest * (1 - level.single) / 2));
    for (const t of kinds) {
      if (out.length >= half) break;
      out.push([t, t]);
      if (twice > 0 && out.length < half) { out.push([t, t]); twice--; }
    }
    return out;
  }
  const lay = (order, sets, r) => { const faces = []; mix(sets, r).forEach(([p, q], k) => { faces[order[k][0]] = p; faces[order[k][1]] = q; }); return faces; };
  function deal(level, r) {
    const list = slots(level), order = peel(neighbours(list), r);
    return { slots: list, faces: lay(order, pick(level, list.length, r), r), order };
  }
  // 重洗剩下的牌。剩下的位置若怎樣都拆不完（例如兩張疊在一起），就改排成平的幾列。
  function shuffle(list, faces, gone, r) {
    const left = list.map((_, i) => i).filter(i => !gone[i]), by = {};
    for (const i of left) (by[group(faces[i])] ||= []).push(faces[i]);
    const sets = Object.values(by).flatMap(a => { a = mix(a, r); return a.flatMap((t, k) => k % 2 ? [[a[k - 1], t]] : []); });
    let place = left.map(i => list[i]), order = peel(neighbours(place), r), moved = false;
    if (!order) {
      moved = true;
      const wide = Math.min(8, Math.max(2, Math.ceil(Math.sqrt(left.length) / 2) * 2));
      place = left.map((_, k) => ({ x: k % wide * 2, y: Math.floor(k / wide) * 2, z: 0 }));
      order = peel(neighbours(place), r);
    }
    return { slots: place, faces: lay(order, sets, r), order, moved };
  }
  // 試著把剩下的牌解完，回傳順序；試不出來回傳 null（不代表一定無解）
  function solve(list, faces, near, start, r, tries = 60) {
    for (let k = 0; k < tries; k++) {
      const gone = start.slice(), order = [], left = {}, loose = 2 + k % 6 * 2; // 越試越隨機
      const value = i => list[i].z * 2 + (near[i].left.some(j => !gone[j]) || near[i].right.some(j => !gone[j]) ? 1 : 0); // 高的、擋著別人的先拿
      const worth = o => { const v = o.map(value).sort((p, q) => q - p); return v[0] + v[1]; };
      gone.forEach((g, i) => { if (!g) left[group(faces[i])] = (left[group(faces[i])] || 0) + 1; });
      for (;;) {
        const open = {}; for (const i of free(near, gone)) (open[group(faces[i])] ||= []).push(i);
        const can = Object.keys(open).filter(g => open[g].length > 1);
        if (!can.length) break;
        const sure = can.find(g => open[g].length === left[g]); // 剩下的都能拿，先拿不會錯
        const g = sure ?? can.map(c => [worth(open[c]) + r() * loose, c]).sort((p, q) => q[0] - p[0])[0][1];
        const [a, b] = open[g].map(i => [value(i) + r() * loose, i]).sort((p, q) => q[0] - p[0]).map(p => p[1]);
        gone[a] = gone[b] = true; left[g] -= 2; order.push([a, b]);
      }
      if (gone.every(Boolean)) return order;
    }
    return null;
  }
  const stars = helps => helps === 0 ? 3 : helps <= 3 ? 2 : 1;

  const api = { name, group, match, rng, slots, neighbours, blocked, free, pairs, peel, deal, shuffle, solve, stars };
  root.Pairs = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
