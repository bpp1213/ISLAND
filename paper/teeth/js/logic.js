// 遊戲規則，不碰畫面，方便測試。座標和頭部圖片相同：960×860，嘴巴中心 (480, 540)
(function (root) {
  const COLS = 9, TOOTH_W = 66, TOOTH_X = 183, ROW_Y = [418, 662];
  const LEVELS = {
    little: { dirty: 11, bugs: 6, tooth: 230, bug: 200, hop: false },
    big: { dirty: 18, bugs: 10, tooth: 340, bug: 260, hop: true },
  };
  // 提示順序：上排左到右，再下排右到左
  const ZONE_ORDER = [0, 1, 2, 5, 4, 3];

  // 真的刷牙：八段，每段 15 秒，剛好兩分鐘
  const STEP_SECONDS = 15;
  const STEPS = [
    { zones: [0], text: '先刷上面，這一邊', cheer: '小小力，慢慢刷' },
    { zones: [1], text: '換上面的門牙', cheer: '門牙亮亮的' },
    { zones: [2], text: '上面，換另外一邊', cheer: '最裡面的牙齒也要刷到' },
    { zones: [5], text: '換下面，這一邊', cheer: '蛀牙蟲怕癢，快跑走了' },
    { zones: [4], text: '下面的門牙', cheer: '刷刷刷，好多泡泡' },
    { zones: [3], text: '下面，換另外一邊', cheer: '你刷得好認真' },
    { zones: [0, 1, 2, 3, 4, 5], way: 'chew', text: '嘴巴張大，刷咬東西的地方', cheer: '來來回回，刷一刷' },
    { zones: [0, 1, 2, 3, 4, 5], way: 'inside', text: '最後，刷牙齒的裡面', cheer: '快要完成了，好棒' },
  ];
  const stepAt = seconds => Math.min(STEPS.length, Math.floor(seconds / STEP_SECONDS));

  const zoneOf = i => (i < COLS ? 0 : 3) + Math.floor((i % COLS) / 3);
  const center = i => ({ x: TOOTH_X + (i % COLS + .5) * TOOTH_W, y: ROW_Y[i < COLS ? 0 : 1] });

  function shuffle(list, rand) {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }
  // 每一區先各分到一個，剩下的再隨機，這樣六區都有事做
  function spread(count, rand) {
    const zones = Array.from({ length: 6 }, (_, z) => shuffle([0, 1, 2].map(k => (z < 3 ? 0 : COLS) + (z % 3) * 3 + k), rand));
    const first = zones.map(z => z[0]), rest = shuffle(zones.flatMap(z => z.slice(1)), rand);
    return [...first, ...rest].slice(0, count);
  }

  function createRound(level, rand = Math.random) {
    const rule = LEVELS[level];
    const teeth = Array.from({ length: COLS * 2 }, () => ({ dirt: 0, bug: null }));
    spread(rule.dirty, rand).forEach(i => { teeth[i].dirt = 1; });
    spread(rule.bugs, rand).forEach((i, n) => { teeth[i].bug = { kind: n % 3 + 1, hp: 1, hop: rule.hop && n % 2 === 0, tickle: 0 }; });
    return { rule, teeth, total: rule.bugs, caught: 0 };
  }
  const toothDone = t => t.dirt <= 0 && !t.bug;
  const zoneDone = (round, z) => round.teeth.every((t, i) => zoneOf(i) !== z || toothDone(t));
  const finished = round => round.teeth.every(toothDone);
  function nextTooth(round) {
    for (const z of ZONE_ORDER) {
      const i = round.teeth.findIndex((t, k) => zoneOf(k) === z && !toothDone(t));
      if (i >= 0) return i;
    }
    return -1;
  }

  // 在 (x, y) 刷了 dist 的距離，回傳發生的事
  function scrub(round, x, y, dist) {
    const events = [];
    const zones = [0, 1, 2, 3, 4, 5].filter(z => !zoneDone(round, z));
    const near = round.teeth.map((_, i) => i).filter(i => { const c = center(i); return Math.abs(c.x - x) < 62 && Math.abs(c.y - y) < 92; });
    for (const i of near) {
      const t = round.teeth[i];
      if (t.dirt > 0) {
        t.dirt = Math.max(0, t.dirt - dist / round.rule.tooth);
        if (!t.dirt) events.push({ type: 'clean', tooth: i });
      }
      const bug = t.bug;
      if (!bug) continue;
      bug.hp -= dist / round.rule.bug;
      bug.tickle = .4;
      if (bug.hop && bug.hp < .5) {
        bug.hop = false;
        const to = [i + 1, i - 1].find(k => zoneOf(k) === zoneOf(i) && k >= 0 && !round.teeth[k]?.bug);
        if (to !== undefined) { round.teeth[to].bug = bug; t.bug = null; events.push({ type: 'hop', from: i, tooth: to, bug }); continue; }
      }
      if (bug.hp <= 0) { t.bug = null; round.caught++; events.push({ type: 'bug', tooth: i, bug, count: round.caught }); }
    }
    for (const z of zones) if (zoneDone(round, z)) events.push({ type: 'zone', zone: z });
    if (events.length && finished(round)) events.push({ type: 'done' });
    return events;
  }

  const api = { COLS, TOOTH_W, TOOTH_X, LEVELS, STEPS, STEP_SECONDS, ZONE_ORDER, stepAt, zoneOf, center, createRound, zoneDone, toothDone, finished, nextTooth, scrub };
  if (typeof module !== 'undefined') module.exports = api; else root.Logic = api;
})(this);
