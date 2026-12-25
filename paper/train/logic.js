// 遊戲規則：關卡、鋪軌、找路。這個檔案不碰畫面，所以可以單獨用 node 測試。
const Logic = (() => {
  // 方向編號：0 東、1 南、2 西、3 北
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const opposite = d => (d + 2) % 4;

  // S 車站  H 動物之家  . 空地  T 樹  R 石頭  W 水
  // z 睡著的牛（要鳴笛）  d 很暗的地方（要開燈）  a b c 等車的動物
  // events 是開車途中的驚喜：cow 牛走上鐵軌、night 天黑、broken 鐵軌壞掉
  const LEVELS = [
    { name: '第一次出發', theme: 'meadow', animals: ['cat'], events: [],
      map: ['..T..',
            'S.a.H',
            '.T...'] },
    { name: '兩個好朋友', theme: 'meadow', animals: ['rabbit', 'dog'], events: ['cow'],
      map: ['S..T..',
            '.T.a..',
            'b..T..',
            '..T..H'] },
    { name: '牛牛睡著了', theme: 'beach', animals: ['frog', 'pig'], events: ['broken'],
      map: ['S.W..a',
            '..W.T.',
            '..z...',
            'b.W..H'] },
    { name: '黑黑的森林', theme: 'forest', animals: ['panda', 'bear'], events: ['night'],
      map: ['S..T..a',
            '.T.ddT.',
            'b..dd..',
            '..T.dTH'] },
    { name: '下雪了', theme: 'snow', animals: ['fox', 'penguin', 'giraffe'], events: ['broken', 'cow'],
      map: ['S...T.a',
            '.T.....',
            '.b.R...',
            '.TT.c..',
            '....T.H'] },
    { name: '海邊鐵路', theme: 'beach', animals: ['elephant', 'chick', 'monkey'], events: ['cow', 'broken'],
      map: ['S..W..a.',
            '.T.W.T..',
            'b..z....',
            '.T.W.Td.',
            '...W.cdH'] },
    { name: '過兩條河', theme: 'autumn', animals: ['koala', 'lion', 'tiger'], events: ['night', 'broken'],
      map: ['S.W..bW.',
            '..W.T.z.',
            '.az...Wc',
            '..W.T.W.',
            'T.W...WH'] },
    { name: '大救援', theme: 'snow', animals: ['cat', 'panda', 'elephant'], events: ['cow', 'night', 'broken'],
      map: ['S..T.a..',
            '.R...T..',
            '..dd..b.',
            '.Tdd.R..',
            'c....T.H'] },
  ];

  const TYPES = { '.': 'free', T: 'tree', R: 'rock', W: 'water', z: 'sleep', d: 'dark', S: 'start', H: 'home' };
  const same = (a, b) => a.x === b.x && a.y === b.y;
  const indexIn = (path, p) => path.findIndex(q => same(p, q));

  function parse(def) {
    const level = { ...def, rows: def.map.length, cols: def.map[0].length, cells: [], stops: [] };
    def.map.forEach((row, y) => {
      level.cells.push([...row].map((ch, x) => {
        if (ch === 'S') level.start = { x, y };
        if (ch === 'H') level.home = { x, y };
        const i = 'abc'.indexOf(ch);
        if (i >= 0) level.stops.push({ x, y, kind: def.animals[i] });
        return TYPES[ch] || 'free';
      }));
    });
    return level;
  }

  const typeAt = (level, p) => level.cells[p.y]?.[p.x] ?? 'outside';
  const isWall = type => ['tree', 'rock', 'water', 'outside'].includes(type);
  const missing = (level, path) => level.stops.filter(s => indexIn(path, s) < 0);
  const neighbours = p => DIRS.map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy }));
  const dirBetween = (a, b) => DIRS.findIndex(([dx, dy]) => a.x + dx === b.x && a.y + dy === b.y);

  // 可不可以把鐵軌接到 p？可以就回傳 'ok'，不行就回傳原因
  function check(level, path, p) {
    const end = path[path.length - 1];
    if (dirBetween(end, p) < 0 || same(end, level.home)) return 'far';
    if (indexIn(path, p) >= 0) return 'used';
    const type = typeAt(level, p);
    if (isWall(type)) return 'wall';
    if (type === 'sleep' || type === 'dark') return type;
    if (type === 'home' && missing(level, path).length) return 'missing';
    return 'ok';
  }

  function shuffle(list, rand) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 找出從目前鐵軌尾端，經過所有還沒接的動物，再到家的路。找不到就回傳 null。
  // 睡著的牛和暗處都當作可以走，因為小幫手能解決。
  function findRoute(level, path) {
    const key = p => p.y * level.cols + p.x;
    const used = new Set(path.map(key));
    const wanted = new Set(missing(level, path).map(key));
    const homeKey = key(level.home);
    const end = path[path.length - 1];
    if (key(end) === homeKey) return [];
    let budget = 20000;
    let best = null;

    const open = (p, seen) => !isWall(typeAt(level, p)) && !seen.has(key(p));

    function allReachable(from, seen, left) {
      const flood = new Set([key(from)]);
      const queue = [from];
      let found = 0;
      while (queue.length) {
        for (const n of neighbours(queue.pop())) {
          const k = key(n);
          if (!open(n, seen) || flood.has(k)) continue;
          flood.add(k);
          if (left.has(k)) found++;
          if (k !== homeKey) queue.push(n);
        }
      }
      return found === left.size && flood.has(homeKey);
    }

    // 先走離下一個目標近的方向，提示的路線才會自然
    function walk(at, seen, left, trail) {
      if (budget-- <= 0 || (best && trail.length >= best.length - 1)) return;
      if (!allReachable(at, seen, left)) return;
      const goals = left.size ? level.stops.filter(s => left.has(key(s))) : [level.home];
      const distance = p => Math.min(...goals.map(g => Math.abs(g.x - p.x) + Math.abs(g.y - p.y)));
      const options = neighbours(at)
        .filter(n => open(n, seen) && (key(n) !== homeKey || !left.size))
        .sort((p, q) => distance(p) - distance(q));
      for (const n of options) {
        const k = key(n);
        if (k === homeKey) {
          if (!best || trail.length + 1 < best.length) best = [...trail, n];
          return;
        }
        const had = left.delete(k);
        seen.add(k);
        trail.push(n);
        walk(n, seen, left, trail);
        trail.pop();
        seen.delete(k);
        if (had) left.add(k);
      }
    }
    walk(end, used, wanted, []);
    return best;
  }

  // 驚喜關卡：先隨機走出一條路，再把動物和障礙放上去，所以一定有解
  function randomLevel(kinds, rand = Math.random) {
    const cols = 8, rows = 5;
    const themes = ['meadow', 'beach', 'forest', 'snow', 'autumn'];
    let trail;
    do {
      trail = [{ x: 0, y: Math.floor(rand() * rows) }];
      while (trail.length < 22) {
        const next = shuffle(neighbours(trail[trail.length - 1]), rand).find(n =>
          n.x >= 0 && n.y >= 0 && n.x < cols && n.y < rows && indexIn(trail, n) < 0);
        if (!next) break;
        trail.push(next);
        if (next.x === cols - 1 && trail.length >= 13) break;
      }
    } while (trail.length < 13 || trail[trail.length - 1].x !== cols - 1);

    const map = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => (rand() < 0.4 ? (rand() < 0.75 ? 'T' : 'R') : '.')));
    const put = (i, ch) => { map[trail[i].y][trail[i].x] = ch; };
    const last = trail.length - 1;
    trail.forEach((_, i) => put(i, '.'));
    put(0, 'S');
    put(last, 'H');
    const slot = last / 4;
    ['a', 'b', 'c'].forEach((ch, i) => put(Math.round(slot * (i + 1)), ch));
    put(Math.round(slot * 1.5), 'z');
    put(Math.round(slot * 2.5), 'd');
    return {
      name: '驚喜關卡',
      theme: themes[Math.floor(rand() * themes.length)],
      animals: shuffle(kinds, rand).slice(0, 3),
      events: shuffle(['cow', 'night', 'broken'], rand).slice(0, 2),
      map: map.map(r => r.join('')),
    };
  }

  // 每一格鐵軌碰到哪兩個邊；車站和家只有一邊
  function edges(path, i) {
    return {
      from: i > 0 ? dirBetween(path[i], path[i - 1]) : -1,
      to: i < path.length - 1 ? dirBetween(path[i], path[i + 1]) : -1,
    };
  }
  const SHAPES = ['02', '13', '01', '12', '23', '03'];
  const shapeOf = ({ from, to }) => [from, to].sort().join('');

  // 把整條鐵軌變成「走了多遠」對「在哪裡、朝哪邊」
  function buildTrack(path) {
    const parts = [];
    let total = 0;
    path.forEach((p, i) => {
      const { from, to } = edges(path, i);
      const turn = from >= 0 && to >= 0 && to !== opposite(from);
      const length = from < 0 || to < 0 ? 0.5 : turn ? Math.PI / 4 : 1;
      parts.push({ cx: p.x + 0.5, cy: p.y + 0.5, from, to, turn, length, begin: total });
      total += length;
    });
    function at(distance) {
      const d = Math.min(distance, total);
      const part = parts.find(q => d < q.begin + q.length) || parts[parts.length - 1];
      const t = d - part.begin;
      if (part.turn) {
        const [ax, ay] = DIRS[part.from], [bx, by] = DIRS[part.to];
        const ox = part.cx + (ax + bx) / 2, oy = part.cy + (ay + by) / 2;
        const a0 = Math.atan2(-by, -bx);
        const sweep = Math.atan2(-ay, -ax) - a0;
        const sign = Math.sin(sweep) > 0 ? 1 : -1;
        const a = a0 + sign * t * 2;
        return { x: ox + Math.cos(a) / 2, y: oy + Math.sin(a) / 2, angle: a + sign * Math.PI / 2 };
      }
      const dir = part.to >= 0 ? part.to : opposite(part.from);
      const offset = part.from < 0 ? t : t - 0.5;
      const [dx, dy] = DIRS[dir];
      return { x: part.cx + dx * offset, y: part.cy + dy * offset, angle: Math.atan2(dy, dx) };
    }
    return { parts, total, at };
  }

  // 把途中的驚喜放在沒有動物的格子上，彼此至少隔一格
  function planStops(level, path, rand = Math.random) {
    const track = buildTrack(path);
    const animalAt = i => level.stops.find(s => same(s, path[i]));
    const stops = [];
    const busy = new Set([0, 1, path.length - 1]);
    path.forEach((p, i) => {
      const animal = animalAt(i);
      if (!animal) return;
      busy.add(i);
      stops.push({ type: 'animal', index: i, animal, d: track.parts[i].begin + track.parts[i].length / 2 });
    });
    for (const type of level.events) {
      const free = path.map((_, i) => i).filter(i => !busy.has(i));
      if (!free.length) break;
      const i = free[Math.floor(rand() * free.length)];
      [i - 1, i, i + 1].forEach(k => busy.add(k));
      stops.push({ type, index: i, d: track.parts[i].begin - 0.5 });
    }
    return stops.sort((a, b) => a.d - b.d);
  }

  return { DIRS, LEVELS, SHAPES, parse, check, findRoute, randomLevel, edges, shapeOf, buildTrack,
    planStops, missing, indexIn, same, typeAt, shuffle };
})();
if (typeof module !== 'undefined') module.exports = Logic;
