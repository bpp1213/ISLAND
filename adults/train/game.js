// 遊戲流程：畫面切換、手指操作、火車行駛。規則在 logic.js，圖在 art.js，聲音在 sound.js。
{
  const $ = id => document.getElementById(id);
  const KINDS = Object.keys(Art.ANIMALS).filter(k => k !== 'cow');
  const nameOf = kind => Art.ANIMALS[kind].zh;
  const SPEED = 1.5;          // 每秒幾格
  const NUDGE_AFTER = 8;      // 幾秒沒動作就提醒一次
  const LAMP_CELLS = 4;       // 開燈後，再走幾格天亮
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 進度（只存在這台裝置） ----------
  const SAVE_KEY = 'train-rescue';
  const save = { done: [], friends: [], muted: false };
  try { Object.assign(save, JSON.parse(localStorage.getItem('adults.' + SAVE_KEY))); } catch { /* 沒有舊進度 */ }
  function store() {
    try { localStorage.setItem('adults.' + SAVE_KEY, JSON.stringify(save)); } catch { /* 不能存就算了，照樣能玩 */ }
  }

  // ---------- 畫布 ----------
  const board = $('board');
  const c = board.getContext('2d');
  const backdrop = document.createElement('canvas');
  const night = document.createElement('canvas');
  const view = { w: 0, h: 0, s: 1, x: 0, y: 0, ratio: 1 };

  function fit(canvas) {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    return { w, h, ratio };
  }
  function portrait(kind, size) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size * 2;
    canvas.style.width = canvas.style.height = `${size}px`;
    const k = canvas.getContext('2d');
    k.scale(2, 2);
    Art.animal(k, kind, size / 2, size * 0.6, size * 0.29);
    return canvas;
  }

  // ---------- 一局的狀態 ----------
  // mode：plan 鋪軌、ready 等鳴笛出發、ride 行駛、party 慶祝
  let g = null;
  let levelIndex = 0;
  const px = p => view.x + (p.x + 0.5) * view.s;
  const py = p => view.y + (p.y + 0.5) * view.s;

  function begin(index) {
    levelIndex = index;
    const def = Logic.LEVELS[index] || Logic.randomLevel(KINDS);
    startLevel(def);
  }
  function startLevel(def) {
    const level = Logic.parse(def);
    g = {
      def, level, mode: 'plan', path: [level.start], time: 0, idle: 0,
      drag: null, hint: null, call: null,
      leaving: [], lit: [], particles: [], balloons: [], score: 0,
      track: null, stops: [], d: 0, speed: 0, waiting: null, resume: 0,
      wagons: [], jump: null, broken: -1, cow: null,
      dark: 0, lampUntil: -1, headlamp: 0, hop: 0, chug: 0, cell: 0,
    };
    show('game');
    $('finish').hidden = true;
    panel('tools');
    layout();
    askForTrack();
  }

  function layout() {
    if (!g) return;
    Object.assign(view, fit(board));
    const top = 84, pad = 14;
    const { cols, rows } = g.level;
    view.s = Math.min((view.w - pad * 2) / cols, (view.h - top - pad) / rows);
    view.x = (view.w - view.s * cols) / 2;
    view.y = top + (view.h - top - pad - view.s * rows) / 2;
    backdrop.width = board.width;
    backdrop.height = board.height;
    const b = backdrop.getContext('2d');
    b.scale(view.ratio, view.ratio);
    Art.ground(b, view.w, view.h, g.level.theme);
    g.level.cells.forEach((row, y) => row.forEach((type, x) =>
      Art.tile(b, type, px({ x, y }), py({ x, y }), view.s, g.level.theme)));
    Art.finishGround(b);
    night.width = Math.ceil(view.w / 4);
    night.height = Math.ceil(view.h / 4);
  }

  function show(screen) {
    document.body.dataset.screen = screen;
    if (screen !== 'game') { g = null; Sound.hush(); }
    if (screen === 'map') drawMap();
  }
  function panel(name) {
    for (const id of ['tools', 'pieces', 'ride']) $(id).hidden = id !== name;
  }

  // ---------- 提示：顏色代表輪到誰，藍色是鐵軌隊，紅色是小幫手 ----------
  function ask(who, text, { button = null, english = '', spoken = text } = {}) {
    $('prompt').className = who;
    $('prompt').textContent = english ? `${text} ${english}` : text;
    for (const id of ['whistle', 'light', 'pickup', 'undo']) $(id).classList.toggle('call', id === button);
    g.call = { spoken, english };
    g.idle = 0;
    Sound.say(spoken, english);
  }
  function askForTrack() {
    const next = Logic.missing(g.level, g.path)[0];
    if (next) ask('builder', `用手指畫鐵軌，去接${nameOf(next.kind)}！`);
    else ask('builder', '大家都接到了，把鐵軌畫到家！');
  }
  const refusals = {
    wall: () => ask('builder', '這裡過不去，繞路試試看！'),
    used: () => ask('builder', '這裡有鐵軌了，走別的地方！'),
    sleep: () => ask('helper', '牛牛睡著了，按鳴笛叫醒牠！', { button: 'whistle' }),
    dark: () => ask('helper', '前面好黑，按開燈！', { button: 'light' }),
    missing: () => ask('builder', `還有${nameOf(Logic.missing(g.level, g.path)[0].kind)}在等車喔！`),
  };

  // ---------- 鋪鐵軌 ----------
  const last = list => list[list.length - 1];
  function cellAt(e) {
    const r = board.getBoundingClientRect();
    return {
      x: Math.floor((e.clientX - r.left - view.x) / view.s),
      y: Math.floor((e.clientY - r.top - view.y) / view.s),
    };
  }
  function planChanged() {
    g.offTopic = false;
    g.hint = null;
    g.idle = 0;
    const home = Logic.same(last(g.path), g.level.home);
    if (home && g.mode === 'plan') {
      g.mode = 'ready';
      ask('helper', '鐵軌接好了！按鳴笛出發！', { button: 'whistle' });
    } else if (!home) {
      g.mode = 'plan';
      askForTrack();
    }
  }
  // 接上一格；接不上就說原因。同一格的同一個原因，一次拖曳只說一次
  function lay(p) {
    const result = Logic.check(g.level, g.path, p);
    if (result === 'ok') {
      g.path.push(p);
      Sound.note(g.path.length - 2);
      g.lastRefusal = '';
      const animal = g.level.stops.find(s => Logic.same(s, p));
      if (animal) sparkle(px(p), py(p), 8);
      const before = Logic.missing(g.level, g.path.slice(0, -1)).length;
      const after = Logic.missing(g.level, g.path).length;
      if (before !== after || Logic.same(p, g.level.home) || g.offTopic) planChanged();
      else { g.hint = null; g.idle = 0; }
      return true;
    }
    const key = `${result}${p.x},${p.y}`;
    if (refusals[result] && g.lastRefusal !== key) {
      g.lastRefusal = key;
      Sound.play('nope');
      refusals[result]();
      g.offTopic = true; // 下次接成功時，要把提示換回目標
    }
    return false;
  }
  function cutTo(index) {
    if (index >= g.path.length - 1 || index < 0) return;
    g.path.length = index + 1;
    g.lastRefusal = '';
    Sound.play('undo');
    planChanged();
  }
  function drawToward(p) {
    const back = Logic.indexIn(g.path, p);
    if (back >= 0 && back >= g.path.length - 4) return cutTo(back);
    // 手指滑很快會跳格，一格一格補起來
    for (let i = 0; i < 12; i++) {
      const end = last(g.path);
      const dx = p.x - end.x, dy = p.y - end.y;
      if (!dx && !dy) return;
      const across = { x: end.x + Math.sign(dx), y: end.y };
      const down = { x: end.x, y: end.y + Math.sign(dy) };
      const order = Math.abs(dx) >= Math.abs(dy) ? [across, down] : [down, across];
      const options = order.filter(n => !Logic.same(n, end));
      const good = options.find(n => Logic.check(g.level, g.path, n) === 'ok');
      if (!lay(good || options[0])) return;
    }
  }

  board.addEventListener('pointerdown', e => {
    if (!g) return;
    e.preventDefault();
    Sound.start();
    const p = cellAt(e);
    const r = board.getBoundingClientRect();
    if (popBalloon(e.clientX - r.left, e.clientY - r.top)) return;
    if (g.mode !== 'plan' && g.mode !== 'ready') {
      g.hop = 0.5;
      Sound.play('pop');
      return;
    }
    if (g.drag) return;
    try { board.setPointerCapture(e.pointerId); } catch { /* 模擬觸控時沒有這個指標 */ }
    const index = Logic.indexIn(g.path, p);
    g.drag = { id: e.pointerId, on: index === g.path.length - 1, from: index };
    if (index < 0) {
      const end = last(g.path);
      if (Math.abs(end.x - p.x) + Math.abs(end.y - p.y) === 1) { g.drag.on = true; lay(p); }
      else sparkle(px(end), py(end), 6);
    }
  });
  board.addEventListener('pointermove', e => {
    const drag = g?.drag;
    if (!drag || drag.id !== e.pointerId || (g.mode !== 'plan' && g.mode !== 'ready')) return;
    const p = cellAt(e);
    if (drag.on) {
      if (!Logic.same(p, last(g.path))) drawToward(p);
      return;
    }
    if (Logic.same(p, last(g.path))) { drag.on = true; return; }
    // 從鐵軌中間往空地拉，就從那裡改道
    const index = Logic.indexIn(g.path, p);
    if (index >= 0) drag.from = index;
    else if (drag.from >= 0) {
      const trial = g.path.slice(0, drag.from + 1);
      if (Logic.check(g.level, trial, p) === 'ok') {
        cutTo(drag.from);
        drag.on = true;
        lay(p);
      }
    }
  });
  const endDrag = e => { if (g?.drag?.id === e.pointerId) { g.drag = null; g.lastRefusal = ''; } };
  board.addEventListener('pointerup', endDrag);
  board.addEventListener('pointercancel', endDrag);

  // ---------- 按鈕：用 pointerdown，兩個孩子同時按也都有反應 ----------
  function press(id, action) {
    const b = $(id);
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      b.classList.add('down');
      Sound.start();
      if (g) action();
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
      b.addEventListener(type, () => b.classList.remove('down'));
    }
    // 鍵盤操作沒有 pointerdown，detail 會是 0
    b.addEventListener('click', e => { if (g && e.detail === 0) { Sound.start(); action(); } });
  }
  const planning = () => g.mode === 'plan' || g.mode === 'ready';
  press('undo', () => { if (planning()) { cutTo(g.path.length - 2); g.drag = null; } });
  press('clear', () => { if (planning()) { cutTo(0); g.drag = null; } });
  press('whistle', () => {
    Sound.play('whistle');
    g.hop = 0.8;
    if (g.mode === 'ready') return depart();
    if (g.mode === 'plan' && clearCells('sleep', g.leaving)) {
      ask('builder', '牛牛醒了，可以鋪鐵軌了！');
    }
    if (g.waiting?.type === 'cow') {
      g.leaving.push({ x: g.cow.x, y: g.cow.y, t: 0 });
      g.cow = null;
      solved('牛牛說，對不起，我讓開了！');
    }
  });
  press('light', () => {
    Sound.play('light');
    g.headlamp = 1.5;
    if (g.mode === 'plan' && clearCells('dark', g.lit)) {
      ask('builder', '變亮了，可以鋪鐵軌了！');
    }
    if (g.waiting?.type === 'night') {
      g.lampUntil = g.d + LAMP_CELLS;
      solved('變亮了，繼續開！');
    }
  });
  press('pickup', () => {
    if (g.waiting?.type === 'animal' && !g.jump) {
      Sound.play('hop');
      const { kind } = g.waiting.animal;
      g.jump = { ...g.waiting.animal, t: 0 };
      ask('', `${nameOf(kind)}上車了！`, { english: Art.ANIMALS[kind].en });
    } else {
      Sound.play('pop');
      g.hop = 0.5;
    }
  });
  function clearCells(type, fading) {
    let found = false;
    g.level.cells.forEach((row, y) => row.forEach((t, x) => {
      if (t !== type) return;
      row[x] = 'free';
      fading.push({ x, y, t: 0 });
      found = true;
    }));
    return found;
  }

  // ---------- 開車 ----------
  function depart() {
    g.mode = 'ride';
    g.drag = null;
    g.track = Logic.buildTrack(g.path);
    g.stops = Logic.planStops(g.level, g.path);
    g.total = g.stops.length;
    panel('ride');
    $('score').textContent = g.score;
    ask('', '嘟嘟！出發囉！', { english: "Let's go!" });
  }
  function solved(text) {
    g.waiting = null;
    g.resume = 0.7;
    ask('', text);
  }
  const events = {
    animal: stop => ask('helper', `${nameOf(stop.animal.kind)}在等車，按上車！`, { button: 'pickup' }),
    cow: () => ask('helper', '牛牛擋住了，按鳴笛！', { button: 'whistle' }),
    night: () => ask('helper', '天黑了，按開燈！', { button: 'light' }),
    broken: stop => {
      showPieces(stop.index);
      ask('builder', '鐵軌壞了！哪一塊剛剛好？');
    },
  };

  function drive(dt) {
    const next = g.stops[0];
    const goal = next ? next.d : g.track.total - 0.3;
    if (next && !next.seen && g.d > next.d - 1.3) {
      next.seen = true;
      if (next.type === 'broken') g.broken = next.index;
      if (next.type === 'cow') g.cow = { ...g.path[next.index] };
      if (next.type === 'night') g.dusk = true;
    }
    if (g.jump) {
      g.jump.t += dt / 0.7;
      if (g.jump.t >= 1) {
        g.wagons.push({ kind: g.jump.kind, size: 0 });
        sparkle(px(g.jump), py(g.jump), 10);
        g.jump = null;
        g.waiting = null;
        g.resume = 0.5;
      }
      return;
    }
    if (g.waiting) return;
    if (g.resume > 0) { g.resume -= dt; return; }

    const room = goal - g.d;
    const wish = Math.min(SPEED, Math.max(0.25, room * 2.2));
    g.speed += (wish - g.speed) * Math.min(1, dt * 5);
    g.d = Math.min(goal, g.d + g.speed * dt);
    g.chug += g.speed * dt;
    if (g.chug > 0.33) {
      g.chug = 0;
      Sound.play('chug');
      const p = g.track.at(g.d);
      g.particles.push({ smoke: true, x: view.x + p.x * view.s, y: view.y + p.y * view.s, vx: 0, vy: -view.s * 0.5, t: 0, life: 1.1 });
    }
    const cell = g.track.parts.findIndex(q => g.d < q.begin + q.length);
    if (cell > g.cell) { g.cell = cell; Sound.note(cell - 1); }
    if (g.lampUntil > 0 && g.d > g.lampUntil) { g.dusk = false; g.lampUntil = -1; }

    if (goal - g.d < 0.002) {
      g.speed = 0;
      if (next) { g.waiting = g.stops.shift(); g.idle = 0; events[next.type](next); }
      else arrive();
    }
  }

  function arrive() {
    g.mode = 'party';
    g.dusk = false;
    g.partyTime = 0;
    panel('ride');
    Sound.play('cheer');
    ask('', '大家都平安回家了！', { spoken: '大家都平安回家了！你們合作得真棒！', english: 'Good job!' });
    for (const { kind } of g.level.stops) if (!save.friends.includes(kind)) save.friends.push(kind);
    if (levelIndex < Logic.LEVELS.length && !save.done.includes(levelIndex)) save.done.push(levelIndex);
    store();
    for (let i = 0; i < 5; i++) sparkle(view.w * (0.1 + i * 0.2), view.h * 0.35, 12);
    $('next').textContent = levelIndex < Logic.LEVELS.length - 1 ? '下一關' : '驚喜關卡';
    $('finish').hidden = false;
  }

  // ---------- 修鐵軌：點一下或拖過去都可以 ----------
  function showPieces(index) {
    const right = Logic.shapeOf(Logic.edges(g.path, index));
    const others = Logic.shuffle(Logic.SHAPES.filter(s => s !== right), Math.random).slice(0, 2);
    const box = $('pieces');
    box.replaceChildren(...Logic.shuffle([right, ...others], Math.random).map(shape => {
      const b = document.createElement('button');
      b.dataset.shape = shape;
      b.setAttribute('aria-label', '鐵軌');
      const picture = () => {
        const size = 84;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size * 2;
        canvas.style.width = canvas.style.height = `${size}px`;
        const k = canvas.getContext('2d');
        k.scale(2, 2);
        Art.track(k, size / 2, size / 2, size, +shape[0], +shape[1]);
        return canvas;
      };
      b.append(picture());
      const choose = () => {
        if (g?.waiting?.type !== 'broken') return;
        if (shape === right) {
          Sound.play('fix');
          g.broken = -1;
          sparkle(px(g.path[index]), py(g.path[index]), 14);
          panel('ride');
          solved('修好了！好厲害！');
        } else {
          Sound.play('nope');
          b.classList.remove('wrong');
          void b.offsetWidth; // 重新播放搖頭動畫
          b.classList.add('wrong');
          ask('builder', '不太合，換一塊試試看！');
        }
      };
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        const ghost = picture();
        ghost.id = 'ghost';
        const move = m => {
          if (m.pointerId !== e.pointerId) return;
          ghost.style.left = `${m.clientX}px`;
          ghost.style.top = `${m.clientY}px`;
        };
        const drop = m => {
          if (m.pointerId !== e.pointerId) return;
          ghost.remove();
          removeEventListener('pointermove', move);
          removeEventListener('pointerup', drop);
          removeEventListener('pointercancel', drop);
          const tapped = Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 24;
          const overBoard = m.clientY < $('deck').getBoundingClientRect().top;
          if (m.type === 'pointerup' && (tapped || overBoard)) choose();
        };
        document.body.append(ghost);
        move(e);
        addEventListener('pointermove', move);
        addEventListener('pointerup', drop);
        addEventListener('pointercancel', drop);
      });
      b.addEventListener('click', e => { if (e.detail === 0) choose(); });
      return b;
    }));
    panel('pieces');
  }

  // ---------- 氣球、亮片 ----------
  const COLORS = ['#d9503f', '#f3bf4f', '#6b9e63', '#4a7fa8', '#e98a8f'];
  function sparkle(x, y, count) {
    if (calm) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 140;
      g.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, life: 0.9, color: COLORS[i % 5] });
    }
  }
  function floatBalloons(dt) {
    if (g.mode === 'ride' && g.balloons.length < 3 && Math.random() < dt * 0.45) {
      const r = Math.max(24, view.s * 0.26);
      g.balloons.push({ x: r + Math.random() * (view.w - r * 2), y: view.h + r, r, color: COLORS[Math.floor(Math.random() * 5)] });
    }
    for (const b of g.balloons) b.y -= dt * view.h * 0.11;
    g.balloons = g.balloons.filter(b => b.y > -b.r * 3);
  }
  function popBalloon(x, y) {
    const i = g.balloons.findIndex(b => Math.hypot(b.x - x, b.y - y) < b.r * 1.4);
    if (i < 0) return false;
    const [b] = g.balloons.splice(i, 1);
    sparkle(b.x, b.y, 10);
    Sound.play('pop');
    $('score').textContent = ++g.score;
    return true;
  }

  // ---------- 太久沒動作時，溫柔提醒 ----------
  function nudge() {
    g.idle = 0;
    if (g.mode === 'party') return;
    if (g.mode === 'plan') {
      const route = Logic.findRoute(g.level, g.path);
      if (!route) {
        ask('builder', '這樣走不到家，按退一步！', { button: 'undo' });
        return;
      }
      const blocked = Logic.typeAt(g.level, route[0]);
      if (blocked === 'sleep' || blocked === 'dark') { refusals[blocked](); return; }
      const stop = route.findIndex(p => ['sleep', 'dark'].includes(Logic.typeAt(g.level, p)));
      g.hint = { cells: [last(g.path), ...route.slice(0, stop < 0 ? 4 : Math.min(4, stop))], t: 0 };
    }
    if (g.call) Sound.say(g.call.spoken, g.call.english);
  }

  // ---------- 每一格畫面 ----------
  function update(dt) {
    g.time += dt;
    g.hop = Math.max(0, g.hop - dt);
    g.headlamp = Math.max(0, g.headlamp - dt);
    if (g.mode === 'ride') drive(dt);
    if (g.mode === 'party') g.partyTime += dt;
    const needsPlayer = planning() || (g.waiting && !g.jump);
    if (needsPlayer && !g.drag) g.idle += dt; else g.idle = 0;
    if (g.idle > NUDGE_AFTER) nudge();
    g.dark += ((g.dusk ? 1 : 0) - g.dark) * Math.min(1, dt * 3);
    for (const w of g.wagons) w.size = Math.min(1, w.size + dt * 3);
    for (const list of [g.leaving, g.lit]) list.forEach(o => { o.t += dt; });
    g.leaving = g.leaving.filter(o => o.t < 1);
    g.lit = g.lit.filter(o => o.t < 0.6);
    floatBalloons(dt);
    for (const p of g.particles) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.smoke) p.vy += 320 * dt;
    }
    g.particles = g.particles.filter(p => p.t < p.life);
    if (g.hint) { g.hint.t += dt; if (g.hint.t > 5) g.hint = null; }
  }

  function drawTrain() {
    const s = view.s;
    if (!g.track) {
      const dir = g.path.length > 1 ? Logic.edges(g.path, 0).to : 0;
      Art.engine(c, px(g.path[0]), py(g.path[0]), s, dir * Math.PI / 2, g.headlamp > 0);
      return;
    }
    const place = d => {
      const p = g.track.at(Math.max(0, d));
      const behind = Math.min(0, d); // 還沒出站的車廂排在車站後面
      return {
        x: view.x + (p.x + Math.cos(p.angle) * behind) * s,
        y: view.y + (p.y + Math.sin(p.angle) * behind) * s,
        angle: p.angle,
      };
    };
    for (let i = g.wagons.length - 1; i >= 0; i--) {
      const p = place(g.d - 0.72 * (i + 1));
      Art.wagon(c, p.x, p.y, s, p.angle, g.wagons[i].kind, i, g.wagons[i].size);
    }
    const e = place(g.d);
    Art.engine(c, e.x, e.y, s, e.angle, g.headlamp > 0 || g.lampUntil > 0);
  }

  function drawNight() {
    if (g.dark < 0.01) return;
    const k = night.getContext('2d');
    k.globalCompositeOperation = 'source-over';
    k.clearRect(0, 0, night.width, night.height);
    k.fillStyle = `rgba(31,39,71,${0.78 * g.dark})`;
    k.fillRect(0, 0, night.width, night.height);
    const p = g.track.at(g.d);
    const lampOn = g.lampUntil > 0;
    const reach = view.s * (lampOn ? 2.1 : 0.8) / 4;
    const x = (view.x + (p.x + Math.cos(p.angle) * (lampOn ? 0.8 : 0)) * view.s) / 4;
    const y = (view.y + (p.y + Math.sin(p.angle) * (lampOn ? 0.8 : 0)) * view.s) / 4;
    const hole = k.createRadialGradient(x, y, 0, x, y, reach);
    hole.addColorStop(0, '#000');
    hole.addColorStop(0.6, 'rgba(0,0,0,.8)');
    hole.addColorStop(1, 'rgba(0,0,0,0)');
    k.globalCompositeOperation = 'destination-out';
    k.fillStyle = hole;
    k.fillRect(0, 0, night.width, night.height);
    c.drawImage(night, 0, 0, view.w, view.h);
  }

  function draw() {
    const s = view.s;
    const hop = i => (g.hop > 0 ? Math.abs(Math.sin(g.hop * 9 + i)) * s * 0.12 : 0);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(backdrop, 0, 0);
    c.setTransform(view.ratio, 0, 0, view.ratio, 0, 0);

    Art.station(c, px(g.level.start), py(g.level.start), s);
    g.path.forEach((p, i) => {
      const { from, to } = Logic.edges(g.path, i);
      if (i !== g.broken && (from >= 0 || to >= 0)) Art.trackShadow(c, px(p), py(p), s, from, to);
    });
    g.path.forEach((p, i) => {
      const { from, to } = Logic.edges(g.path, i);
      if (i === g.broken) Art.brokenTrack(c, px(p), py(p), s, g.time);
      else if (from >= 0 || to >= 0) Art.track(c, px(p), py(p), s, from, to);
    });
    if (g.mode === 'plan') {
      const end = last(g.path);
      c.strokeStyle = '#ffffff';
      c.lineWidth = s * 0.05;
      c.beginPath();
      c.arc(px(end), py(end), s * (0.4 + Math.sin(g.time * 4) * 0.04), 0, Math.PI * 2);
      c.stroke();
    }

    // 在鐵軌上的動物站到旁邊等車，才不會擋住鐵軌
    g.level.stops.forEach((a, i) => {
      if (g.wagons.some(w => w.kind === a.kind) || g.jump?.kind === a.kind) return;
      const onTrack = Logic.indexIn(g.path, a) >= 0;
      const lift = onTrack ? s * 0.3 : 0;
      Art.animal(c, a.kind, px(a), py(a) + s * 0.06 - lift - hop(i) - Math.abs(Math.sin(g.time * 2 + i)) * s * 0.03, s * (onTrack ? 0.2 : 0.28));
    });
    g.level.cells.forEach((row, y) => row.forEach((type, x) => {
      const p = { x, y };
      if (type === 'sleep') Art.animal(c, 'cow', px(p), py(p), s * 0.28, { asleep: true });
      if (type === 'dark') Art.darkTile(c, px(p), py(p), s, 1, g.time + x);
    }));
    for (const p of g.lit) Art.darkTile(c, px(p), py(p), s, 1 - p.t / 0.6, 0);

    drawTrain();
    if (g.cow) Art.animal(c, 'cow', px(g.cow), py(g.cow) - hop(0), s * 0.28);
    for (const p of g.leaving) {
      c.globalAlpha = 1 - p.t;
      Art.animal(c, 'cow', px(p), py(p) - p.t * s * 0.9 - Math.abs(Math.sin(p.t * 12)) * s * 0.15, s * 0.28);
      c.globalAlpha = 1;
    }
    if (g.jump) {
      const k = g.jump.t, target = g.track.at(Math.max(0, g.d - 0.72 * (g.wagons.length + 1)));
      const x = px(g.jump) + (view.x + target.x * s - px(g.jump)) * k;
      const y = py(g.jump) - s * 0.3 + (view.y + target.y * s - py(g.jump) + s * 0.3) * k - Math.sin(k * Math.PI) * s * 0.7;
      Art.animal(c, g.jump.kind, x, y, s * 0.24);
    }
    Art.home(c, px(g.level.home), py(g.level.home) - (Logic.same(last(g.path), g.level.home) ? s * 0.34 : 0), s * 0.9);
    drawNight();

    for (const b of g.balloons) Art.balloon(c, b.x + Math.sin(g.time * 1.5 + b.r) * 8, b.y, b.r, b.color);
    for (const p of g.particles) {
      const k = p.t / p.life;
      if (p.smoke) Art.smoke(c, p.x, p.y, s * (0.08 + k * 0.14), 0.75 * (1 - k));
      else {
        c.globalAlpha = 1 - k;
        Art.circle(c, p.x, p.y, 6, p.color);
        c.globalAlpha = 1;
      }
    }
    if (g.hint) {
      const { cells, t } = g.hint;
      const at = (t * 1.4) % cells.length;
      const i = Math.min(cells.length - 1, Math.floor(at));
      const a = cells[i], b = cells[Math.min(cells.length - 1, i + 1)], k = at - i;
      Art.hand(c, px(a) + (px(b) - px(a)) * k, py(a) + (py(b) - py(a)) * k, s);
    }
    if (g.mode === 'party') drawParty();
  }

  function drawParty() {
    c.fillStyle = `rgba(255,246,227,${Math.min(0.88, g.partyTime * 1.5)})`;
    c.fillRect(0, 0, view.w, view.h);
    const count = g.level.stops.length;
    const r = Math.min(view.w / (count * 3.2), view.h * 0.16);
    g.level.stops.forEach((a, i) => {
      const jump = calm ? 0 : Math.abs(Math.sin(g.partyTime * 4 + i * 0.8)) * r * 0.5;
      Art.animal(c, a.kind, view.w / 2 + (i - (count - 1) / 2) * r * 3, view.h * 0.52 - jump, r);
    });
  }

  // ---------- 選關 ----------
  function drawMap() {
    const size = Math.max(44, Math.min(120, innerHeight * 0.13, innerWidth * 0.085));
    const cards = Logic.LEVELS.map((level, i) => {
      const b = document.createElement('button');
      b.className = `level${save.done.includes(i) ? ' done' : ''}`;
      b.style.backgroundColor = Art.THEMES[level.theme].cell;
      const heads = document.createElement('div');
      heads.style.display = 'flex';
      heads.append(...level.animals.map(k => portrait(k, level.animals.length > 2 && innerWidth < 640 ? 32 : size)));
      b.append(heads, `${i + 1} ${level.name}`);
      b.addEventListener('click', () => { Sound.start(); begin(i); });
      return b;
    });
    const surprise = document.createElement('button');
    surprise.className = 'level surprise';
    surprise.innerHTML = '<span class="mark">？</span>驚喜關卡';
    surprise.addEventListener('click', () => { Sound.start(); begin(Logic.LEVELS.length); });
    $('levels').replaceChildren(...cards, surprise);
    $('friends').replaceChildren(...KINDS.map(kind => {
      const p = portrait(kind, innerWidth < 640 ? 34 : 50);
      if (!save.friends.includes(kind)) p.className = 'unknown';
      return p;
    }));
  }

  // ---------- 其他按鈕 ----------
  $('start').addEventListener('click', () => {
    Sound.start();
    Sound.play('whistle');
    show('map');
    Sound.say('今天要去救誰？');
  });
  $('again').addEventListener('click', () => startLevel(g.def));
  $('next').addEventListener('click', () => begin(Math.min(levelIndex + 1, Logic.LEVELS.length)));

  // 長按才會離開，避免小小孩誤觸
  let holding = 0;
  const release = () => { clearTimeout(holding); $('toMap').classList.remove('holding'); };
  $('toMap').addEventListener('pointerdown', () => {
    $('toMap').classList.add('holding');
    holding = setTimeout(() => { release(); show('map'); }, 800);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) $('toMap').addEventListener(type, release);
  $('toMap').addEventListener('click', e => { if (e.detail === 0) show('map'); });

  function applyMute() {
    $('sound').classList.toggle('muted', save.muted);
    Sound.setMuted(save.muted);
  }
  $('sound').addEventListener('click', () => { Sound.start(); save.muted = !save.muted; applyMute(); store(); });
  applyMute();
  $('allGames').hidden = !location.pathname.includes('/train/');
  if (/\/adults\//.test(document.referrer)) $('allGames').href = '../index.html'; // 從大人選單來的，就回大人選單

  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('resize', () => { layout(); if (document.body.dataset.screen === 'map') drawMap(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) Sound.hush(); });

  let before = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - before) / 1000);
    before = now;
    if (g) {
      update(dt);
      draw();
    } else if (document.body.dataset.screen === 'title') {
      const { w, h, ratio } = fit($('titleArt'));
      const k = $('titleArt').getContext('2d');
      k.setTransform(ratio, 0, 0, ratio, 0, 0);
      Art.titleScene(k, w, h, calm ? 0 : now / 1000);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // 給自動測試讀取狀態用，遊戲本身不會用到
  window.trainGame = { get state() { return g; }, view };
}
