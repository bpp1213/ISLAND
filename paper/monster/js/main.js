// 存檔、畫面切換、按鈕
const $ = id => document.getElementById(id);

const Store = {
  key: Isle.key('monster'),
  data: { mons: [], hearts: 0, flowers: [], muted: false },
  load() {
    try { Object.assign(this.data, JSON.parse(localStorage.getItem(this.key))); } catch { /* 沒有存檔 */ }
    this.data.mons = this.data.mons.filter(m => m.strokes?.length);
    if (!this.data.mons.length) this.data.mons = Monster.friends();
  },
  save() {
    try { localStorage.setItem(this.key, JSON.stringify(this.data)); this.full = false; }
    catch { if (!this.full) { this.full = true; UI.toast('這台裝置存不下了', '請在圖鑑移除幾隻怪獸'); } }
  },
};

const UI = {
  screen: 'title',
  go(name) {
    Island.release();
    this.screen = name;
    if (name === 'draw' || name === 'birth') Isle.start(); else Isle.rest();
    document.body.dataset.screen = name;
    if (name === 'draw') { Island.dance = false; Pad.resize(); this.buttons(); }
    if (name === 'island') Island.sync();
    if (name === 'title') { Island.dance = false; this.buttons(); }
  },
  hearts() {
    const n = Store.data.hearts, next = UNLOCKS.find(u => u.at > n), prev = [...UNLOCKS].reverse().find(u => u.at <= n);
    $('heartCount').textContent = n;
    $('heartBar').style.width = next ? `${(n - (prev?.at || 0)) / (next.at - (prev?.at || 0)) * 100}%` : '100%';
  },
  buttons() {
    $('dance').setAttribute('aria-pressed', Island.dance);
    $('night').setAttribute('aria-pressed', Island.isNight);
    $('mute').setAttribute('aria-pressed', Sound.muted);
    $('mirror').setAttribute('aria-pressed', Pad.mirror);
    $('paperWrap').classList.toggle('mirror', Pad.mirror);
  },
  word(zh, en) {
    const el = $('word');
    el.replaceChildren(Object.assign(document.createElement('b'), { textContent: zh }), Object.assign(document.createElement('span'), { textContent: en }));
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  },
  toast(zh, en) {
    const el = $('toast');
    el.replaceChildren(Object.assign(document.createElement('b'), { textContent: zh }), Object.assign(document.createElement('span'), { textContent: en }));
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  },
  // 畫紙上方的大眼睛跟著手指看
  gaze(x, y) {
    for (const eye of document.querySelectorAll('.peek i')) {
      const r = eye.parentElement.getBoundingClientRect();
      const dx = x === undefined ? 0 : x - r.left - r.width / 2, dy = y === undefined ? 0 : y - r.top - r.height / 2, d = Math.hypot(dx, dy) || 1;
      eye.style.transform = `translate(${dx / d * 26}%, ${dy / d * 26}%)`;
    }
  },
};

// ---- 誕生畫面 ----
const Birth = {
  list: [], t: 0, chosen: 0, popped: false,
  start(groups) {
    this.list = groups.map(strokes => Monster.create(strokes, Pad.H));
    const used = Store.data.mons.map(m => m.name);
    for (const m of this.list) {
      if (used.includes(m.name)) m.name = NAMES.find(n => !used.includes(n)) || m.name;
      used.push(m.name);
    }
    this.t = 0; this.popped = false; this.chosen = 0;
    Store.data.mons.push(...this.list);
    // 島上太擠時，最早來的先回圖鑑休息
    const out = Store.data.mons.filter(m => m.out);
    out.slice(0, Math.max(0, out.length - MAX_OUT)).forEach(m => { m.out = false; });
    Store.save();
    Pad.clear();
    Island.parts = [];
    $('birthName').textContent = '';
    document.body.classList.add('hatching');
    UI.go('birth');
    Isle.done();
    Sound.magic();
  },
  spot(i) {
    const { W, H } = Island, n = this.list.length, tall = H > W;
    const s = Math.min(H * 0.5 / 400, W * 0.8 / n / 380);
    return { x: W * (i + 0.5) / n * 0.9 + W * 0.05, y: H * (tall ? 0.6 : 0.68), s };
  },
  update(dt) {
    this.t += dt;
    if (!this.popped && this.t > 1.1) {
      this.popped = true;
      document.body.classList.remove('hatching');
      Sound.tada();
      this.list.forEach((m, i) => { const p = this.spot(i); Island.confetti(p.x, p.y - m.h * p.s * 0.6, 60 / this.list.length + 14); });
      this.label();
      Sound.say(`哇，活過來了！我是${this.list.map(m => m.name).join('，我是')}`, 'Hello!');
    }
    for (const p of Island.parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 4; }
    Island.parts = Island.parts.filter(p => p.t < p.life);
  },
  label() { $('birthName').textContent = this.list[this.chosen].name; },
  draw(g) {
    const { W, H } = Island, c = Math.hypot(W, H);
    g.fillStyle = Paper.paint(PAL.yellow); g.fillRect(0, 0, W, H);
    g.fillStyle = Paper.paint(PAL.yellow2);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU + (calm ? 0 : this.t * 0.12);
      g.beginPath(); g.moveTo(W / 2, H * 0.45); g.arc(W / 2, H * 0.45, c, a, a + TAU / 24); g.fill();
    }
    this.list.forEach((m, i) => {
      const p = this.spot(i), u = clamp((this.t - 1.1) / 0.7, 0, 1), grow = u === 0 ? 0 : 1 + Math.pow(2, -8 * u) * Math.sin((u * 8 - 0.75) * TAU / 3) * -1;
      const shake = this.t < 1.1 ? Math.sin(this.t * 60) * 9 * this.t : 0, sq = this.t < 1.1 ? 1 - this.t * 0.14 : 1 + Math.exp(-(this.t - 1.1) * 4) * Math.sin((this.t - 1.1) * 16) * 0.3;
      g.fillStyle = 'rgba(150,80,0,.2)'; g.beginPath(); g.ellipse(p.x, p.y, m.w * p.s * 0.45, 16, 0, 0, TAU); g.fill();
      if (this.list.length > 1 && i === this.chosen && u === 1) { g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.ellipse(p.x, p.y, m.w * p.s * 0.52, 22, 0, 0, TAU); g.stroke(); }
      Monster.draw(g, m, p.x + shake, p.y, { s: p.s, t: this.t, grow: Math.max(0, grow), sq, arms: this.t < 4.5 ? 'wave' : 'idle', mouth: this.t < 3 ? 0.7 : 0.15, lids: this.t > 1.1 && this.t < 2.4 ? 'happy' : 'open', look: { x: Math.sin(this.t), y: 0 } });
    });
    Island.drawParts(g);
  },
  tap(x) {
    if (!this.popped) return;
    this.chosen = clamp(Math.floor((x - Island.W * 0.05) / (Island.W * 0.9) * this.list.length), 0, this.list.length - 1);
    this.label();
    Sound.giggle(Monster.voice(this.list[this.chosen]));
    this.t = 1.8;
  },
  change(key, options) {
    if (!this.popped) return;
    const m = this.list[this.chosen];
    m[key] = options[(options.indexOf(m[key]) + 1) % options.length];
    if (key === 'eyes') m.mouth = (m.mouth + 1) % 3;
    Store.save();
    Sound.pop();
    this.t = 1.45;
  },
};

// ---- 圖鑑 ----
const Album = {
  editing: false, sure: null,
  open() { this.editing = false; this.sure = null; this.render(); UI.go('album'); },
  render() {
    const box = $('cards'), scroll = box.scrollTop;
    document.body.classList.toggle('editing', this.editing);
    box.replaceChildren(...Store.data.mons.slice().reverse().map(m => {
      const card = document.createElement('div'), show = document.createElement('button'), c = makeCanvas(300, 300), g = c.getContext('2d');
      const s = Math.min(230 / (Monster.height(m) + 50), 240 / (m.w + 110));
      Monster.draw(g, m, 150, 284, { s, t: 0.4 });
      card.className = 'card' + (m.out ? ' out' : '');
      show.append(c, Object.assign(document.createElement('b'), { textContent: m.name }), Object.assign(document.createElement('small'), { textContent: m.out ? '在島上' : '休息中' }));
      show.onclick = () => this.toggle(m);
      card.append(show);
      if (this.editing) {
        const del = Object.assign(document.createElement('button'), { className: 'del', textContent: this.sure === m ? '確定移除' : '移除' });
        del.onclick = () => this.remove(m);
        card.append(del);
      }
      return card;
    }));
    box.scrollTop = scroll;
  },
  toggle(m) {
    const out = Store.data.mons.filter(q => q.out);
    if (!m.out && out.length >= MAX_OUT) out[0].out = false;
    m.out = !m.out;
    Store.save(); Sound.giggle(Monster.voice(m)); this.render();
  },
  remove(m) {
    if (this.sure !== m) { this.sure = m; this.render(); return; }
    Store.data.mons.splice(Store.data.mons.indexOf(m), 1);
    this.sure = null;
    Store.save(); this.render();
  },
};

// ---- 啟動 ----
const stage = $('stage'), sg = stage.getContext('2d');
let ratio = 1, last = 0;

function resize() {
  ratio = Math.min(devicePixelRatio || 1, 2);
  stage.width = innerWidth * ratio; stage.height = innerHeight * ratio;
  clearTimeout(resize.later);
  if (Island.W) resize.later = setTimeout(() => Island.resize(innerWidth, innerHeight), 180); // 等轉向停下來再重做背景
  else Island.resize(innerWidth, innerHeight);
  if (UI.screen === 'draw') Pad.resize();
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (UI.screen === 'draw' || UI.screen === 'album') return;
  sg.setTransform(ratio, 0, 0, ratio, 0, 0);
  const scene = UI.screen === 'birth' ? Birth : Island;
  scene.update(dt);
  scene.draw(sg);
}

function setup() {
  document.documentElement.style.setProperty('--grain', `url(${Paper.grain.toDataURL()})`);
  Store.load();
  Sound.muted = Store.data.muted;
  Pad.init();
  resize();
  Island.sync();
  UI.hearts();
  UI.go('title');

  COLORS.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'crayon' + (c.rainbow ? ' rainbow' : '');
    b.style.setProperty('--c', c.hex);
    b.setAttribute('aria-label', `${c.zh} ${c.en}`);
    b.setAttribute('aria-pressed', i === Pad.color);
    b.onclick = () => {
      Pad.color = i;
      [...$('crayons').children].forEach((q, n) => q.setAttribute('aria-pressed', n === i));
      document.documentElement.style.setProperty('--ink', c.hex);
      Sound.tap(); UI.word(c.zh, c.en); Sound.say(c.zh, c.en);
    };
    $('crayons').append(b);
  });
  document.documentElement.style.setProperty('--ink', COLORS[Pad.color].hex);
  [...$('brushes').children].forEach((b, i) => { b.onclick = () => {
    Pad.brush = i; Sound.tap();
    [...$('brushes').children].forEach((q, n) => q.setAttribute('aria-pressed', n === i));
  }; });

  // 食物盤：可以點，也可以拖
  for (const kind of Object.keys(FOODS)) {
    const b = document.createElement('button'), c = makeCanvas(150, 150);
    Paper.put(c.getContext('2d'), Art.food(kind), 74, 78, 1.25);
    b.append(c);
    b.setAttribute('aria-label', `${FOODS[kind].zh} ${FOODS[kind].en}`);
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      Sound.pop();
      Island.drags.set(e.pointerId, { food: Island.spawnFood(kind, e.clientX, e.clientY), x: e.clientX, y: e.clientY, far: false });
    });
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); Island.tossFood(Island.spawnFood(kind, 0, 0)); } });
    $('foods').append(b);
  }

  stage.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (UI.screen === 'birth') Birth.tap(e.clientX);
    else if (UI.screen === 'island') Island.down(e.pointerId, e.clientX, e.clientY);
  });
  addEventListener('pointermove', e => Island.move(e.pointerId, e.clientX, e.clientY));
  addEventListener('pointerup', e => Island.up(e.pointerId));
  addEventListener('pointercancel', e => Island.up(e.pointerId));

  const on = (id, fn) => { $(id).onclick = () => { Sound.unlock(); Sound.tap(); fn(); UI.buttons(); }; };
  const goDraw = () => { UI.go('draw'); Sound.say('畫一隻怪獸吧', "Let's draw a monster!"); };
  const goIsland = () => { UI.go('island'); Sound.say('怪獸島', 'Monster Island'); };
  on('startDraw', goDraw); on('startIsland', goIsland);
  on('toDraw', goDraw); on('drawBack', () => UI.go('island')); on('home', () => UI.go('title'));
  on('undo', () => Pad.undo());
  on('clear', () => { if (Pad.strokes.length) { Pad.clear(); Sound.noise(0.35, { freq: 1500, to: 500, vol: 0.3 }); } });
  on('mirror', () => { Pad.mirror = !Pad.mirror; Sound.say(Pad.mirror ? '魔法鏡子' : '', Pad.mirror ? 'Magic mirror' : ''); });
  on('magic', () => {
    if (!Pad.ready()) {
      $('paperWrap').classList.remove('nudge'); void $('paperWrap').offsetWidth; $('paperWrap').classList.add('nudge');
      Sound.say('先在紙上畫一畫', 'Draw here!');
      return;
    }
    Birth.start(Pad.split());
  });
  on('partEyes', () => Birth.change('eyes', EYES)); on('partLegs', () => Birth.change('legs', LEGS)); on('partHat', () => Birth.change('hat', HATS));
  on('birthGo', () => UI.go('island'));
  on('dance', () => Island.setDance(!Island.dance));
  on('night', () => Island.setNight(!Island.isNight));
  on('mute', () => { Store.data.muted = !Sound.muted; Sound.setMuted(Store.data.muted); Store.save(); });
  on('album', () => Album.open()); on('albumBack', () => UI.go('island'));

  // 家長用：長按 2 秒才會出現「移除」
  let hold;
  $('manage').addEventListener('pointerdown', () => {
    if (Album.editing) { Album.editing = false; Album.sure = null; Album.render(); return; }
    $('manage').classList.add('holding');
    hold = setTimeout(() => { Album.editing = true; $('manage').classList.remove('holding'); Album.render(); }, 2000);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) $('manage').addEventListener(type, () => { clearTimeout(hold); $('manage').classList.remove('holding'); });

  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('gesturestart', e => e.preventDefault());
  addEventListener('resize', resize);
  requestAnimationFrame(frame);
}
setup();
