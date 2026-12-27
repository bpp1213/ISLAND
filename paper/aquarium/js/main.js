// 存檔、畫面切換、按鈕
const $ = id => document.getElementById(id);

const Store = {
  key: Isle.key('aquarium'),
  data: Daily.fresh(),
  load() {
    try { Object.assign(this.data, JSON.parse(localStorage.getItem(this.key))); } catch { /* 沒有存檔 */ }
    this.data.fish = this.data.fish.filter(f => f.kind in KINDS || f.strokes?.length);
    this.data.decor = this.data.decor.filter(d => DECOR[d.id]);
    if (!this.data.fish.length) this.data.fish = Fish.friends();
  },
  save() {
    try { localStorage.setItem(this.key, JSON.stringify(this.data)); this.full = false; }
    catch { if (!this.full) { this.full = true; UI.toast('這台裝置存不下了', '請在圖鑑移除幾條魚'); } }
  },
  today() { return Daily.key(new Date()); },
  // 筆畫存太多會把這台裝置的空間用完，連其他遊戲都存不了，所以魚太多時先請孩子整理
  tooMany() { return JSON.stringify(this.data).length > 8e5; },
};

const UI = {
  screen: 'title',
  go(name) {
    Tank.drags.clear();
    clearTimeout(Tank.restTimer);
    this.screen = name;
    name === 'draw' || name === 'birth' ? Isle.start() : Isle.rest();
    for (const id of ['word', 'toast']) $(id).classList.remove('show');
    document.body.dataset.screen = name;
    if (name === 'draw') Pad.resize();
    if (name === 'tank') { Tank.sync(); this.morning(); this.tasks(); Tank.guestAt = Math.max(Tank.guestAt, Tank.time + 8); }
    this.buttons();
  },
  // 新的一天：小魚游過來打招呼
  morning() {
    if (!Daily.start(Store.data, Store.today())) return;
    Store.save();
    Tank.isNight = false; Tank.gather = 4.5; Tank.guestCount = 0;
    Tank.actors.forEach(a => { a.joy = 4.5; a.wish = null; });
    const n = Store.data.visits;
    setTimeout(() => {
      if (this.screen !== 'tank') return;
      Sound.tada();
      this.toast(n === 1 ? '歡迎來到水族箱' : '小魚好想你', n === 1 ? 'Hello, fish!' : `第 ${n} 天`);
      Sound.say(n === 1 ? '歡迎來到水族箱。點點水，餵小魚吃飯' : '你回來了，小魚好想你。肚子餓了，點點水餵牠們', 'Hello!');
      Tank.actors.forEach(a => Tank.hearts(a.x, a.y - 60 * Tank.u, 2));
    }, 900);
  },
  tasks() {
    const t = Daily.tasks(Store.data), was = this.done || {}, now = {};
    for (const k of ['feed', 'wipe', 'pet']) {
      const [n, m] = t[k], el = $('task-' + k);
      now[k] = n >= m || Store.data.gift;
      el.classList.toggle('done', now[k]);
      el.style.setProperty('--p', Store.data.gift ? 1 : n / Math.max(1, m));
      el.setAttribute('aria-label', `${el.dataset.zh} ${n}/${m}`);
      if (now[k] && was[k] === false) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); Sound.shine(); }
    }
    if (t.done && !Store.data.gift && this.done && !this.told) { this.told = true; setTimeout(() => { if (Store.data.gift || UI.screen !== 'tank') return; UI.toast('貝殼要打開了', '點點貝殼'); Sound.say('都照顧好了，點點貝殼看看', 'Open the clam!'); }, 1900); }
    if (!t.done || Store.data.gift) this.told = false;
    this.done = now;
    if (this.screen === 'tank') !Store.data.gift && ['feed', 'wipe', 'pet'].some(k => t[k][0]) ? Isle.start() : Isle.rest();
  },
  hint() { for (const k of ['feed', 'wipe', 'pet']) { const el = $('task-' + k); if (!el.classList.contains('done')) { el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); } } },
  buttons() {
    $('night').setAttribute('aria-pressed', Tank.isNight);
    $('mute').setAttribute('aria-pressed', Sound.muted);
    [...$('foods').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === Tank.food));
    [...$('kinds').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === Pad.kind));
    [...$('crayons').children].forEach((b, i) => b.setAttribute('aria-pressed', i === Pad.color));
    [...$('brushes').children].forEach((b, i) => { b.setAttribute('aria-pressed', i === Pad.brush); });
    $('bucket').disabled = Pad.kind === 'free';
    document.documentElement.style.setProperty('--ink', COLORS[Pad.color].hex);
  },
  show(id, zh, en) {
    const el = $(id);
    el.replaceChildren(Object.assign(document.createElement('b'), { textContent: zh }), Object.assign(document.createElement('span'), { textContent: en }));
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  },
  word(zh, en) { this.show('word', zh, en); },
  toast(zh, en) { this.show('toast', zh, en); },
  icon(b, f, w = 150, h = 120, o = {}) {
    const c = makeCanvas(w * 2, h * 2), g = c.getContext('2d'), q = Fish.body(f), tail = f.kind === 'free' && f.tail !== 'none' ? 90 : 0;
    g.scale(2, 2);
    const s = Math.min(w * 0.94 / (q.W + tail), h * 0.86 / (q.H + (f.hat !== 'none' ? 46 : 10)));
    Fish.draw(g, f, w / 2 + tail * s / 2, h / 2 + (f.hat !== 'none' ? 20 * s : 0), { s, ph: 0.6, amp: 0.4, ...o });
    b.append(c);
  },
};

// ---- 誕生畫面 ----
const Birth = {
  f: null, t: 0, popped: false,
  start(f) {
    this.f = f; this.t = 0; this.popped = false;
    Store.data.fish.push(f);
    const out = Daily.out(Store.data);
    // 水族箱太擠時，最早來的先回圖鑑休息
    out.slice(0, Math.max(0, out.length - Daily.MAX_OUT)).forEach(q => { q.out = false; });
    Store.save(); Pad.clear();
    Tank.parts = [];
    $('birthName').firstElementChild.textContent = '';
    document.body.classList.add('hatching');
    $('partTail').hidden = $('partFlip').hidden = f.kind !== 'free';
    UI.go('birth'); Sound.magic();
  },
  spot() {
    const { W, H } = Tank, b = Fish.body(this.f), tail = this.f.kind === 'free' && this.f.tail !== 'none' ? 80 : 0, s = Math.min(H * 0.46 / b.H, W * 0.72 / (b.W + tail), H * 0.5 / 270);
    return { x: W / 2 + tail * s / 2, y: H * (H > W ? 0.44 : 0.47), s };
  },
  update(dt) {
    this.t += dt;
    if (!this.popped && this.t > 1.1) {
      this.popped = true;
      document.body.classList.remove('hatching');
      const p = this.spot();
      Sound.tada(); Tank.confetti(p.x, p.y, 60); Tank.bubbles(p.x, p.y, 14, 120);
      this.label();
      Sound.say(`哇，活過來了！我是${this.f.name}`, 'Hello!');
    }
    for (const p of Tank.parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 4; }
    Tank.parts = Tank.parts.filter(p => p.t < p.life);
  },
  label() { $('birthName').firstElementChild.textContent = this.f.name; },
  draw(g) {
    const { W, H } = Tank, c = Math.hypot(W, H);
    g.fillStyle = Paper.paint(PAL.yellow); g.fillRect(0, 0, W, H);
    g.fillStyle = Paper.paint(PAL.yellow2);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + (calm ? 0 : this.t * 0.12); g.beginPath(); g.moveTo(W / 2, H * 0.46); g.arc(W / 2, H * 0.46, c, a, a + TAU / 24); g.fill(); }
    const p = this.spot(), e = Math.max(0, this.t - 1.1), born = this.t > 1.1;
    const shake = born ? 0 : Math.sin(this.t * 60) * 9 * this.t, pop = born ? 1 + Math.exp(-e * 4) * Math.sin(e * 16) * 0.22 : 1 - this.t * 0.12;
    Fish.draw(g, this.f, p.x + shake, p.y + (born ? Math.sin(e * 2) * 8 : 0), { s: p.s * pop, ph: born ? this.t * 4 : 0, amp: born ? 1 : 0, lids: born ? (this.t < 2.4 ? 'happy' : (this.t % 3.4 < 0.13 ? 'shut' : 'open')) : 'shut', mouth: born && this.t < 2.4 ? 0.6 : 0, look: [Math.sin(this.t) * 0.7, 0] });
    Tank.drawParts(g);
  },
  change(key, list) {
    if (!this.popped) return;
    const f = this.f;
    f[key] = list[(list.indexOf(f[key]) + 1) % list.length];
    Fish.redo(f); Store.save(); Sound.pop(); this.t = 1.2;
  },
  rename() {
    if (!this.popped) return;
    this.f.name = pick(FISH_NAMES.filter(n => !Store.data.fish.some(q => q.name === n))) || this.f.name;
    this.label(); Store.save(); Sound.pop(); Sound.say(`我是${this.f.name}`);
  },
  done() {
    if (!this.popped) return;
    if (Store.data.drew !== Store.today()) { Store.data.drew = Store.today(); Store.save(); Isle.done(); }
    UI.go('tank');
    const a = Tank.actors.find(q => q.f === this.f);
    if (a) { Tank.actors.splice(Tank.actors.indexOf(a), 1); Tank.enter(this.f, true); }
    Tank.parts = []; Tank.bubbles(Tank.W / 2, Tank.H * 0.2, 20, 70);
    Sound.splash();
  },
};

// ---- 圖鑑 ----
const Album = {
  editing: false, sure: null,
  open() { this.editing = false; this.sure = null; this.render(); UI.go('album'); },
  render() {
    const page = $('pages'), scroll = page.scrollTop, d = Store.data;
    document.body.classList.toggle('editing', this.editing);
    $('days').textContent = d.visits > 0 ? `來過 ${d.visits} 天` : '';
    $('cards').replaceChildren(...d.fish.slice().reverse().map(f => {
      const card = document.createElement('div'), show = document.createElement('button');
      card.className = 'card' + (f.out ? ' out' : '');
      UI.icon(show, f, 150, 118);
      show.append(Object.assign(document.createElement('b'), { textContent: f.name }), Object.assign(document.createElement('small'), { textContent: `${Daily.stage(f)}，${f.out ? '在水族箱' : '休息中'}` }));
      show.onclick = () => this.toggle(f);
      card.append(show);
      if (this.editing) { const del = Object.assign(document.createElement('button'), { className: 'del', textContent: this.sure === f ? '確定移除' : '移除' }); del.onclick = () => this.remove(f); card.append(del); }
      return card;
    }));
    const sticker = (sprite, name, have, on, click) => {
      const b = document.createElement(click ? 'button' : 'div'), c = makeCanvas(240, 200), g = c.getContext('2d'), k = Math.min(210 / sprite.w, 180 / sprite.h);
      b.className = 'sticker' + (have ? '' : ' unknown') + (on ? ' out' : '');
      g.drawImage(sprite.c, 120 - sprite.w * k / 2, 100 - sprite.h * k / 2, sprite.w * k, sprite.h * k);
      if (!have) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#1f6a74'; g.fillRect(0, 0, 240, 200); }
      b.append(c, Object.assign(document.createElement('small'), { textContent: have ? name : '還沒遇到' }));
      if (click) b.onclick = click;
      return b;
    };
    $('decors').replaceChildren(...Daily.GIFTS.map(id => { const own = d.decor.find(q => q.id === id); return sticker(Art.decor(id), DECOR[id].zh, own, own?.on, own && (() => { own.on = !own.on; Store.save(); Sound.pop(); Sound.say(DECOR[id].zh, DECOR[id].en); this.render(); })); }));
    $('guests').replaceChildren(...GUEST_LIST.map(id => { const own = d.guests.includes(id); return sticker(Art.guest(id), GUESTS[id].zh, own, own, own && (() => { Sound.pop(); Sound.say(GUESTS[id].zh, GUESTS[id].en); UI.word(GUESTS[id].zh, GUESTS[id].en); })); }));
    page.scrollTop = scroll;
  },
  toggle(f) {
    const out = Daily.out(Store.data);
    if (f.out && out.length === 1) { Sound.say('水族箱裡要留一條魚喔'); return; }
    if (!f.out && out.length >= Daily.MAX_OUT) out[0].out = false;
    f.out = !f.out;
    Store.save(); Sound.giggle(Fish.voice(f)); this.render();
  },
  remove(f) {
    if (this.sure !== f) { this.sure = f; this.render(); return; }
    const d = Store.data;
    d.fish.splice(d.fish.indexOf(f), 1);
    if (!d.fish.length) d.fish = Fish.friends();
    if (!Daily.out(d).length) d.fish[0].out = true;
    this.sure = null; Store.save(); this.render();
  },
};

// ---- 啟動 ----
const stage = $('stage'), sg = stage.getContext('2d');
let ratio = 1, last = 0;

function resize() {
  ratio = Math.min(devicePixelRatio || 1, 2);
  stage.width = innerWidth * ratio; stage.height = innerHeight * ratio;
  clearTimeout(resize.later);
  if (Tank.W) resize.later = setTimeout(() => Tank.resize(innerWidth, innerHeight), 180); // 等轉向停下來再重做背景
  else Tank.resize(innerWidth, innerHeight);
  if (UI.screen === 'draw') Pad.resize();
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (UI.screen === 'draw' || UI.screen === 'album') return;
  sg.setTransform(ratio, 0, 0, ratio, 0, 0);
  const scene = UI.screen === 'birth' ? Birth : Tank;
  scene.update(dt); scene.draw(sg);
}

function setup() {
  document.documentElement.style.setProperty('--grain', `url(${Paper.grain.toDataURL()})`);
  Store.load();
  Sound.muted = Store.data.muted;
  Pad.init();
  resize();
  Tank.sync();

  COLORS.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'crayon' + (c.rainbow ? ' rainbow' : '');
    b.style.setProperty('--c', c.hex);
    b.setAttribute('aria-label', `${c.zh} ${c.en}`);
    b.onclick = () => { Pad.color = i; Sound.tap(); UI.word(c.zh, c.en); Sound.say(c.zh, c.en); UI.buttons(); };
    $('crayons').append(b);
  });
  [...$('brushes').children].forEach((b, i) => { b.onclick = () => { Pad.brush = i; Sound.tap(); if (i === 3) Sound.say('倒顏料，點點小魚', 'Pour the paint'); UI.buttons(); }; });

  // 選一種海洋朋友，或是自己畫
  KIND_LIST.forEach((kind, i) => {
    const b = document.createElement('button'), k = KINDS[kind], zh = k?.zh || '自己畫', en = k?.en || 'My own';
    b.dataset.kind = kind;
    if (k) UI.icon(b, { kind, base: [1, 4, 2, 3, 6, 5, 0][i], strokes: [], flip: false, eyes: 'round', hat: 'none', seed: 1 }, 92, 72, { shade: false });
    else b.insertAdjacentHTML('beforeend', '<svg><use href="#i-pencil"/></svg>');
    b.append(Object.assign(document.createElement('span'), { textContent: zh }));
    b.onclick = () => { Pad.setKind(kind); Sound.pop(); Sound.say(k ? `幫${zh}上顏色` : '畫什麼都可以，頭畫在右邊', en); UI.word(zh, en); UI.buttons(); };
    $('kinds').append(b);
  });

  for (const kind of Object.keys(FOODS)) {
    const b = document.createElement('button'), c = makeCanvas(140, 140), g = c.getContext('2d');
    if (kind === 'pellet') [[46, 50], [92, 44], [54, 94], [98, 92]].forEach(([x, y], i) => Paper.put(g, Art.food(kind, i), x, y, 1.9)); else Paper.put(g, Art.food(kind), 70, 72, 1.95);
    b.dataset.kind = kind;
    b.append(c);
    b.setAttribute('aria-label', `${FOODS[kind].zh} ${FOODS[kind].en}`);
    b.onclick = () => { Tank.food = kind; Sound.pop(); UI.word(FOODS[kind].zh, FOODS[kind].en); Sound.say(FOODS[kind].zh, FOODS[kind].en); Tank.sprinkle(rand(0.3, 0.7) * Tank.W, Tank.H * 0.16); UI.buttons(); };
    $('foods').append(b);
  }

  stage.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (UI.screen === 'tank') Tank.down(e.pointerId, e.clientX, e.clientY);
    else if (UI.screen === 'birth' && Birth.popped) { Sound.giggle(Fish.voice(Birth.f)); Birth.t = 1.2; }
  });
  addEventListener('pointermove', e => Tank.move(e.pointerId, e.clientX, e.clientY));
  addEventListener('pointerup', e => Tank.up(e.pointerId));
  addEventListener('pointercancel', e => Tank.up(e.pointerId));

  const on = (id, fn) => { $(id).onclick = () => { Sound.unlock(); Sound.tap(); fn(); UI.buttons(); }; };
  const goDraw = () => { UI.go('draw'); Sound.say('選一個朋友，幫牠上顏色', 'Pick and paint!'); };
  on('startDraw', goDraw); on('toDraw', goDraw);
  on('startTank', () => UI.go('tank')); on('drawBack', () => UI.go('tank')); on('home', () => UI.go('title'));
  on('undo', () => Pad.undo());
  on('clear', () => { Pad.clear(); Sound.noise(0.35, { freq: 1500, to: 500, vol: 0.3 }); });
  on('magic', () => {
    if (!Pad.ready()) {
      $('paperWrap').classList.remove('nudge'); void $('paperWrap').offsetWidth; $('paperWrap').classList.add('nudge');
      Sound.say('先畫上顏色吧', 'Paint first!');
      return;
    }
    if (Store.tooMany()) { UI.toast('小魚太多了', '請大人在圖鑑移除幾條'); Sound.say('小魚太多了，請大人幫忙整理圖鑑'); return; }
    Birth.start(Fish.create(Pad.kind, Pad.strokes, Pad.kind === 'free' ? null : Pad.base, Store.data.fish.map(f => f.name)));
  });
  on('partEyes', () => Birth.change('eyes', EYES)); on('partTail', () => Birth.change('tail', TAILS)); on('partHat', () => Birth.change('hat', HATS));
  on('partFlip', () => Birth.change('flip', [false, true])); on('birthName', () => Birth.rename()); on('birthGo', () => Birth.done());
  on('night', () => { $('night').classList.remove('call'); Tank.setNight(!Tank.isNight); });
  on('mute', () => { Store.data.muted = !Sound.muted; Sound.setMuted(Store.data.muted); Store.save(); });
  on('album', () => Album.open()); on('albumBack', () => UI.go('tank'));
  on('task-feed', () => { UI.word('點點水，餵小魚', 'Feed the fish'); Sound.say('點點水，餵小魚', 'Feed the fish'); });
  on('task-wipe', () => { UI.word('擦擦玻璃', 'Wipe the glass'); Sound.say('用手指擦掉綠綠的水草', 'Wipe the glass'); });
  on('task-pet', () => { UI.word('摸摸小魚', 'Pet the fish'); Sound.say('摸摸小魚，跟牠打招呼', 'Say hello'); });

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
  // 放著過夜再打開，也算新的一天
  document.addEventListener('visibilitychange', () => { if (!document.hidden && UI.screen === 'tank') { UI.morning(); UI.tasks(); UI.buttons(); } });
  addEventListener('resize', resize);
  UI.go('title');
  requestAnimationFrame(frame);
}
setup();
