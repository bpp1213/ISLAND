const $ = id => document.getElementById(id);
const L = Logic, TAU = Math.PI * 2;
const canvas = $('stage'), g = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const rand = (a, b) => a + Math.random() * (b - a);

const FRIENDS = {
  croc: { name: '鱷魚', eyes: [480, 178, 1.96], teeth: 'fang' },
  hippo: { name: '河馬', eyes: [480, 178, 1.12], teeth: 'tooth' },
  lion: { name: '獅子', eyes: [480, 214, 1.3], teeth: 'tooth' },
};
const NUMBERS = ['一', '兩', '三', '四', '五', '六', '七', '八', '九', '十'];
const REST_SECONDS = 20;

// ── 圖片 ──
const names = 'bg counter croc-head hippo-head lion-head eyes-open eyes-happy eyes-blink smile mouth tongue gum-top gum-bottom tooth-up tooth-down fang-up fang-down dirt-up dirt-down bug1 bug1-happy bug2 bug2-happy bug3 bug3-happy bubble foam star spark brush-up brush-down tube paste cup moon'.split(' ');
const art = {};
for (const n of names) { const im = art[n] = new Image(); im.src = `img/${n}.webp`; }
const size = n => { const k = n === 'bg' || n === 'counter' ? 1 : 1.6; return [art[n].naturalWidth / k, art[n].naturalHeight / k]; };
function put(n, x, y, s = 1, r = 0, alpha = 1) { // 以圖片中心為準
  if (!art[n].naturalWidth || s <= 0 || alpha <= 0) return;
  const [w, h] = size(n);
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y);
  if (r) g.rotate(r);
  g.drawImage(art[n], -w * s / 2, -h * s / 2, w * s, h * s);
  g.restore();
}

// ── 存檔：只記聲音、難度，以及今天早晚刷過了沒 ──
const KEY = Isle.key('teeth');
let save = { muted: false, level: 'little', day: '', sun: false, moon: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* 沒有存檔也能玩 */ }
if (!L.LEVELS[save.level]) save.level = 'little';
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 無法存檔時略過 */ } };
function today() {
  const d = new Date(), day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  if (save.day !== day) Object.assign(save, { day, sun: false, moon: false });
  $('sun').classList.toggle('done', save.sun);
  $('moon').classList.toggle('done', save.moon);
}

// ── 狀態 ──
let screen = 'cover', friend = 'croc', wanted = 'game', step = '', stepT = 0, clock = 0;
let round = null, open = 1, openTo = 1, happyT = 0, helped = 0, idle = 0, nagged = false, paused = false, brushT = 0, segment = -1, cheered = false;
let foam = [], bits = [], leaving = [], keyBrush = 0, lastSwish = 0;
const pointers = new Map();
let view = { s: 1, ox: 0, oy: 0, w: 1, h: 1 };

function show(name) {
  screen = document.body.dataset.screen = name;
  pointers.clear();
  layout();
}
function goStep(name) { step = document.body.dataset.step = name; stepT = 0; idle = 0; nagged = false; }
function talk(text, spoken = text) { $('line').textContent = text; Sound.say(spoken); }
function setStars(total, lit) {
  const box = $('stars');
  if (box.children.length !== total) box.innerHTML = '<img src="img/star.webp" alt="">'.repeat(total);
  [...box.children].forEach((s, i) => s.classList.toggle('on', i < lit));
}
const cleanTeeth = () => ({ teeth: Array.from({ length: L.COLS * 2 }, () => ({ dirt: 0, bug: null })) });

function cover() {
  Isle.rest();
  Sound.music(false);
  release();
  window.speechSynthesis?.cancel();
  today();
  round = cleanTeeth();
  round.teeth[5].bug = { kind: 1, tickle: 0 };
  round.teeth[11].bug = { kind: 3, tickle: 0 };
  foam = []; bits = []; leaving = [];
  friend = 'croc'; open = openTo = 1; helped = 0; happyT = 0; paused = false;
  document.body.classList.remove('paused');
  goStep('');
  show('cover');
}
function choose(mode) {
  wanted = mode;
  $('levels').hidden = mode === 'together';
  document.querySelector('#choose h2').textContent = mode === 'together' ? '今天跟誰一起刷？' : '今天幫誰刷牙？';
  show('choose');
  Sound.say(document.querySelector('#choose h2').textContent);
}
function begin(who) {
  Isle.start();
  friend = who;
  foam = []; bits = []; leaving = []; happyT = 0;
  open = openTo = 0;
  if (wanted === 'together') return beginTogether();
  round = L.createRound(save.level);
  setStars(6, 0);
  show('game');
  goStep('hello');
  talk(`我是${FRIENDS[who].name}，請幫我刷牙！`, `嗨！我是${FRIENDS[who].name}。我的牙齒髒髒的，請你幫我刷牙！`);
}

// ── 幫動物刷牙 ──
function advance() { // 這幾步點哪裡都可以
  if (stepT < .5) return;
  if (step === 'hello') { goStep('paste'); Sound.tap(); talk('點一點，擠牙膏'); }
  else if (step === 'paste') { goStep('squeeze'); Sound.squeeze(); }
  else if (step === 'rinse') { goStep('gargle'); openTo = 0; Sound.gargle(); talk('咕嚕咕嚕，漱漱口'); }
}
function startBrushing() {
  goStep('brush');
  talk('用手指刷一刷，搔癢蛀牙蟲！');
}
function handle(events) {
  if (!events.length) return;
  let words = '';
  for (const e of events) {
    const c = L.center(e.tooth ?? 0);
    if (e.type === 'clean') {
      Sound.ting();
      for (let k = 0; k < 2; k++) foam.push({ x: c.x + rand(-22, 22), y: c.y + (e.tooth < L.COLS ? -46 : 50) + rand(-8, 8), s: rand(.35, .6), t: 0 });
      bits.push({ n: 'spark', x: c.x, y: c.y, vx: 0, vy: -30, s: .8, t: 0, life: .8 });
    }
    if (e.type === 'hop') { Sound.hop(); e.bug.from = c.x - (e.tooth - e.from) * L.TOOTH_W; e.bug.hopT = .35; }
    if (e.type === 'bug') {
      Sound.pop(); Sound.giggle();
      leaving.push({ kind: e.bug.kind, x: c.x, y: c.y, t: 0, sway: rand(0, TAU) });
      words = `${NUMBERS[e.count - 1]}隻！`;
    }
    if (e.type === 'zone') { Sound.zone(); words += '這邊亮晶晶！'; }
    if (e.type === 'done') { words = '哇，蛀牙蟲都跑光了！'; goStep('wow'); happyT = 2.4; }
  }
  if (words) talk(words);
  setStars(6, [0, 1, 2, 3, 4, 5].filter(z => L.zoneDone(round, z)).length);
}
function rub(x, y, dist) {
  if (step !== 'brush') return;
  const before = round.teeth.some((t, i) => { const c = L.center(i); return Math.abs(c.x - x) < 62 && Math.abs(c.y - y) < 92; });
  if (!before) return;
  idle = 0; nagged = false;
  if (clock - lastSwish > .11) {
    lastSwish = clock;
    Sound.brush();
    bits.push({ n: 'foam', x: x + rand(-40, 40), y: y + rand(-30, 30), vx: rand(-20, 20), vy: rand(-10, 30), s: rand(.2, .42), t: 0, life: 1.1 });
  }
  handle(L.scrub(round, x, y, dist));
}
function finishGame() {
  Isle.done(); Isle.rest();
  helped++;
  $('endTitle').textContent = '牙齒亮晶晶！';
  $('again').hidden = helped >= 2; // 幫完兩位就只留休息和真的刷牙
  $('myTurn').hidden = false;
  show('end');
  Sound.say(helped >= 2 ? '謝謝你！眼睛累了，休息一下吧。' : '謝謝你！換你刷牙了嗎？');
}

// ── 跟我一起刷牙 ──
let lock = null;
async function keepAwake() { try { lock = await navigator.wakeLock.request('screen'); if (screen !== 'together') release(); } catch { /* 不支援時略過 */ } }
function release() { lock?.release().catch(() => {}); lock = null; }
function beginTogether() {
  round = L.createRound('big');
  round.teeth.forEach((t, i) => { t.dirt = 1; t.bug = i % 3 === 1 ? { kind: i % 9 % 2 + (i < 9 ? 1 : 2), tickle: 0 } : null; });
  brushT = 0; segment = -1; paused = false;
  document.body.classList.remove('paused');
  setStars(L.STEPS.length, 0);
  show('together');
  goStep('ready');
  talk('拿好牙刷，點一下開始', '拿好你的牙刷，擠一點點牙膏。準備好了，就點一下！');
}
function clearZone(zones) {
  round.teeth.forEach((t, i) => {
    if (!zones.includes(L.zoneOf(i))) return;
    const c = L.center(i);
    t.dirt = 0;
    if (t.bug) { leaving.push({ kind: t.bug.kind, x: c.x, y: c.y, t: 0, sway: rand(0, TAU) }); t.bug = null; Sound.pop(); Sound.giggle(); }
  });
}
function togetherTick(dt) {
  if (step !== 'follow' || paused) return;
  brushT += dt;
  const now = L.stepAt(brushT);
  if (now !== segment) {
    if (segment >= 0) clearZone(L.STEPS[segment].zones);
    segment = now; cheered = false;
    setStars(L.STEPS.length, now);
    if (now >= L.STEPS.length) return finishTogether();
    Sound.zone();
    talk(L.STEPS[now].text);
  }
  const into = brushT - segment * L.STEP_SECONDS, plan = L.STEPS[segment];
  if (!cheered && into > 7.5) { cheered = true; talk(plan.cheer); }
  round.teeth.forEach((t, i) => {
    if (!plan.zones.includes(L.zoneOf(i))) return;
    t.dirt = Math.max(0, Math.min(t.dirt, 1.05 - into / 12));
    if (t.bug) t.bug.tickle = .2;
  });
  const p = guide();
  if (clock - lastSwish > .2) {
    lastSwish = clock;
    Sound.hiss(.12, 3200, .05, { q: .8 });
    bits.push({ n: 'foam', x: p.x + rand(-45, 45), y: p.y + rand(-30, 30), vx: rand(-20, 20), vy: rand(-10, 25), s: rand(.2, .42), t: 0, life: 1.1 });
  }
}
function guide() { // 示範牙刷的位置
  const plan = L.STEPS[Math.min(segment, L.STEPS.length - 1)], into = brushT % L.STEP_SECONDS, wiggle = calm.matches ? 0 : Math.sin(clock * 11);
  if (plan.way) {
    const down = into >= L.STEP_SECONDS / 2, sweep = (1 - Math.cos(into / (L.STEP_SECONDS / 2) * TAU)) / 2;
    return { x: lerp(230, 730, sweep) + wiggle * 14, y: (plan.way === 'chew' ? (down ? 606 : 474) : (down ? 640 : 440)), down, behind: plan.way === 'inside' };
  }
  const z = plan.zones[0], a = L.center((z < 3 ? 0 : L.COLS) + z % 3 * 3 + 1);
  return { x: a.x + Math.sin(into * 1.3) * 55 + Math.cos(clock * 9) * 12, y: a.y + wiggle * 14, down: z >= 3 };
}
function finishTogether() {
  Isle.done(); Isle.rest();
  Sound.music(false);
  release();
  today();
  save[new Date().getHours() < 15 ? 'sun' : 'moon'] = true;
  store();
  goStep('cheer');
  happyT = 99;
  Sound.tada();
  talk('兩分鐘完成，你是刷牙小勇士！', '兩分鐘完成！你是刷牙小勇士！記得漱漱口，再請大人幫你檢查一下。');
}

// ── 休息 ──
function rest() {
  show('rest');
  goStep('rest');
  open = openTo = 0; happyT = 0;
  talk('眼睛休息一下，看看遠遠的地方');
}

// ── 每一格 ──
function tick(dt) {
  clock += dt; stepT += dt;
  open += clamp(openTo - open, -dt * 2.4, dt * 2.4);
  happyT = Math.max(0, happyT - dt);
  if (screen === 'game') {
    if (step === 'squeeze' && stepT > 1.5) { goStep('open'); openTo = 1; Sound.aah(); talk('啊～嘴巴張開'); }
    else if (step === 'open' && stepT > 1.7) startBrushing();
    else if (step === 'brush') {
      idle += dt;
      for (const p of pointers.values()) if (p.down) rub(p.x, p.y, dt * 150); // 按著不動也會慢慢刷
      if (step === 'brush' && keyBrush) { const i = L.nextTooth(round), c = L.center(i); rub(c.x, c.y, dt * 420); }
      if (step === 'brush' && idle > 7 && !nagged) { nagged = true; talk('這裡還有喔，刷一刷！'); }
    } else if (step === 'wow' && stepT > 2.4) { goStep('rinse'); talk('點一下杯子，漱漱口'); }
    else if (step === 'gargle' && stepT > 2.2) {
      goStep('spit'); openTo = 1; foam = []; Sound.splash();
      for (let i = 0; i < 16; i++) bits.push({ n: 'bubble', x: rand(300, 660), y: rand(540, 680), vx: rand(-90, 90), vy: rand(-190, -60), s: rand(.15, .45), t: 0, life: rand(.9, 1.7) });
    } else if (step === 'spit' && stepT > .9) { goStep('shine'); happyT = 99; Sound.tada(); talk('亮晶晶！謝謝你，刷牙小勇士！'); }
    else if (step === 'shine' && stepT > 4.2) finishGame();
  }
  if (screen === 'together') { togetherTick(dt); if (step === 'cheer' && stepT > 7) { $('endTitle').textContent = '今天刷好牙了！'; $('again').hidden = $('myTurn').hidden = true; show('end'); } }
  if (step === 'rest' && stepT > REST_SECONDS) cover();
  if ((step === 'shine' || step === 'cheer') && Math.random() < dt * 9) bits.push({ n: Math.random() < .3 ? 'star' : 'spark', x: rand(120, 840), y: rand(300, 760), vx: 0, vy: -40, s: rand(.4, .9), t: 0, life: 1 });
  for (const t of round.teeth) if (t.bug) { t.bug.tickle = Math.max(0, t.bug.tickle - dt); if (t.bug.hopT) t.bug.hopT = Math.max(0, t.bug.hopT - dt); }
  for (const f of foam) f.t += dt;
  for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; }
  bits = bits.filter(b => b.t < b.life);
  for (const b of leaving) { b.t += dt; b.y -= dt * (90 + b.t * 130); b.x += Math.sin(b.t * 3 + b.sway) * 60 * dt; }
  leaving = leaving.filter(b => b.t < 4.5);
}

// ── 畫面 ──
function layout() {
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), tall = H > W;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  let s, cx, cy;
  if (screen === 'cover' || screen === 'end') {
    s = tall ? Math.min(W / 1000, H * .46 / 860) : Math.min(W * .56 / 960, H * .84 / 860);
    cx = tall ? W / 2 : W * .7; cy = tall ? H * .4 : H * .45;
  } else {
    s = Math.min(W / 980, H / 990); cx = W / 2; cy = tall ? H * .46 : H * .44;
  }
  view = { s, ox: cx - 480 * s, oy: cy - 430 * s, w: W, h: H, dpr };
}
function drawCounter() {
  const { s, w, h, dpr } = view, top = Math.min(h * .845, h - $('caption').offsetHeight - 46);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = Math.max(w / 1600, .6);
  g.drawImage(art.counter, w / 2 - 800 * k, top - 60 * .5, 1600 * k, 260 * .5);
  g.fillStyle = '#2b858b';
  g.fillRect(0, top + 98, w, h);
  g.setTransform(dpr * s, 0, 0, dpr * s, dpr * view.ox, dpr * view.oy);
}
function drawMouth() {
  const k = ease(open);
  if (k < .04) return put('smile', 480, 600, 1);
  g.save();
  g.translate(480, 540); g.scale(lerp(.8, 1, k), k); g.translate(-480, -540);
  put('mouth', 480, 540);
  put('tongue', 480, 620 + (calm.matches ? 0 : Math.sin(clock * 1.6) * 5));
  const demo = screen === 'together' && step === 'follow' ? guide() : null;
  if (demo?.behind) put(demo.down ? 'brush-down' : 'brush-up', demo.x + 160, demo.y);
  const kind = FRIENDS[friend].teeth;
  round.teeth.forEach((t, i) => {
    const c = L.center(i), dir = i < L.COLS ? 'up' : 'down';
    put(`${kind}-${dir}`, c.x + 1, c.y + (dir === 'up' ? 6 : -6), .96);
    if (t.dirt) put(`dirt-${dir}`, c.x + 1, c.y + (dir === 'up' ? 6 : -6), .96, 0, Math.min(1, .15 + t.dirt));
  });
  put('gum-top', 480, 384);
  put('gum-bottom', 480, 698);
  for (const f of foam) put('foam', f.x, f.y, f.s * Math.min(1, f.t * 5));
  glow();
  round.teeth.forEach((t, i) => {
    if (!t.bug) return;
    const c = L.center(i), b = t.bug, wob = calm.matches ? 0 : 1, laugh = b.tickle > 0, h = (b.hopT || 0) / .35;
    put(`bug${b.kind}${laugh ? '-happy' : ''}`, lerp(c.x, b.from ?? c.x, h), c.y + (i < L.COLS ? 10 : -14) + wob * Math.sin(clock * 3 + i) * 3 - Math.sin(h * Math.PI) * 50, .74, wob * (laugh ? Math.sin(clock * 34) * .16 : Math.sin(clock * 2 + i) * .06));
  });
  if (demo && !demo.behind) put(demo.down ? 'brush-down' : 'brush-up', demo.x + 160, demo.y + (demo.down ? -22 : 22));
  g.restore();
}
function glow() { // 提示現在刷哪一區
  let zones = [];
  if (step === 'brush') { const i = L.nextTooth(round); if (i >= 0) zones = [L.zoneOf(i)]; }
  if (step === 'follow' && segment >= 0 && segment < L.STEPS.length) zones = L.STEPS[segment].zones;
  if (zones.length !== 1) return;
  const z = zones[0], x = L.TOOTH_X + z % 3 * 3 * L.TOOTH_W, y = z < 3 ? 344 : 586;
  g.save();
  g.globalAlpha = calm.matches ? .8 : .6 + Math.sin(clock * 4) * .3;
  g.strokeStyle = '#f3bf4f'; g.lineWidth = 9; g.setLineDash([22, 16]); g.lineCap = 'round';
  g.beginPath(); g.roundRect(x + 2, y, 3 * L.TOOTH_W - 4, 150, 34); g.stroke();
  g.restore();
}
function drawBrush(x, y) { const down = y > 540; put(down ? 'brush-down' : 'brush-up', x + 160, y + (down ? -22 : 22)); }
function drawProps() {
  if (step === 'paste' || step === 'squeeze') {
    const k = step === 'squeeze' ? clamp(stepT / .9, 0, 1) : 0, bob = calm.matches ? 0 : Math.sin(clock * 4) * 10;
    g.fillStyle = '#fffaf0';
    g.beginPath(); g.ellipse(480, 570, 400, 250, 0, 0, TAU); g.fill();
    put('brush-up', 470, 712, 1.3);
    if (k) { g.save(); g.translate(270, 658); g.scale(k * 1.05, Math.min(1, k * 1.4) * 1.05); put('paste', 0, -22); g.restore(); }
    put('tube', 270 + k * 30, 470 + (k ? 0 : bob), 1 - Math.sin(k * Math.PI) * .06);
  }
  if (step === 'rinse' || step === 'gargle') {
    const k = step === 'gargle' ? clamp(stepT / .5, 0, 1) : 0, bob = calm.matches ? 0 : Math.sin(clock * 4) * 12;
    if (k < 1 || stepT < 1) put('cup', lerp(480, 500, k), lerp(560 + bob, 640, k), 1.35, -k * .7, 1 - clamp((stepT - .6) * 3, 0, k ? 1 : 0));
  }
}
function draw() {
  const { s, ox, oy, w, h, dpr } = view;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = Math.max(w / 1600, h / 1400, .5), [bw, bh] = [1600 * k, 1400 * k];
  if (art.bg.naturalWidth) g.drawImage(art.bg, (w - bw) / 2, (h - bh) / 2, bw, bh);
  g.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
  const f = FRIENDS[friend], gargling = step === 'gargle' && !calm.matches;
  g.save();
  g.translate(480, 860);
  g.rotate(gargling ? Math.sin(clock * 16) * .025 : 0);
  g.scale(1 + (gargling ? .025 + Math.sin(clock * 22) * .015 : 0), 1 + (calm.matches ? 0 : Math.sin(clock * 1.7) * .006));
  g.translate(-480, -860);
  put(friend + '-head', 480, 430);
  const asleep = step === 'rest';
  put(asleep || (!happyT && clock % 4.2 < .13) ? 'eyes-blink' : happyT || gargling ? 'eyes-happy' : 'eyes-open', ...f.eyes);
  drawMouth();
  g.restore();
  if (screen !== 'cover' && screen !== 'end') drawCounter();
  for (const b of leaving) { const p = Math.min(1, b.t * 4); put(`bug${b.kind}-happy`, b.x, b.y, .74, Math.sin(b.t * 5) * .2); put('bubble', b.x, b.y, .85 * p); }
  drawProps();
  for (const b of bits) put(b.n, b.x, b.y, b.s * Math.min(1, b.t * 6), 0, Math.min(1, (b.life - b.t) * 3));
  if (step === 'brush') {
    const held = [...pointers.values()];
    held.forEach(p => drawBrush(p.x, p.y));
    const i = L.nextTooth(round), c = i >= 0 && L.center(i);
    if (c && keyBrush) drawBrush(c.x + Math.sin(clock * 20) * 20, c.y);
    else if (c && !held.some(p => p.down) && (idle > 4 || idle < .01 || stepT < 3)) { g.save(); g.globalAlpha = .75; drawBrush(c.x + Math.sin(clock * 6) * 40, c.y); g.restore(); }
  }
  if (step === 'rest') {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = 'rgba(31,39,71,.62)';
    g.fillRect(0, 0, w, h);
    const m = clamp(stepT / REST_SECONDS, 0, 1);
    put('moon', lerp(w * .12, w * .88, m), h * (.3 - Math.sin(m * Math.PI) * .16), Math.max(.7, h / 900));
  }
}

let last = 0;
function frame(now) {
  const dt = Math.min(1, (now - last) / 1000 || 0);
  last = now;
  tick(screen === 'together' ? dt : Math.min(dt, .1));
  draw();
  requestAnimationFrame(frame);
}

// ── 操作：可以兩個人各用一根手指一起刷 ──
const world = e => ({ x: (e.clientX - view.ox) / view.s, y: (e.clientY - view.oy) / view.s });
function press() {
  if (screen === 'game') advance();
  else if (screen === 'together' && step === 'ready' && stepT > .5) { goStep('follow'); openTo = 1; Sound.music(true); keepAwake(); }
}
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  try { canvas.setPointerCapture(e.pointerId); } catch { /* 模擬觸控時沒有這個指標 */ }
  if (step === 'brush') pointers.set(e.pointerId, { ...world(e), down: true });
  else press();
});
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId), q = world(e);
  if (!p) { if (e.pointerType === 'mouse' && step === 'brush') pointers.set(e.pointerId, { ...q, down: false }); return; }
  const dist = Math.hypot(q.x - p.x, q.y - p.y);
  if (p.down) for (let i = 1, n = Math.ceil(dist / 40); i <= n; i++) rub(lerp(p.x, q.x, i / n), lerp(p.y, q.y, i / n), dist / n);
  p.x = q.x; p.y = q.y;
});
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, e => { const p = pointers.get(e.pointerId); if (p && e.pointerType === 'mouse') p.down = false; else pointers.delete(e.pointerId); });
canvas.addEventListener('pointerleave', e => { if (!pointers.get(e.pointerId)?.down) pointers.delete(e.pointerId); });
addEventListener('keydown', e => {
  if ((e.key !== ' ' && e.key !== 'Enter') || e.target.closest('button, a')) return;
  e.preventDefault();
  if (step === 'brush') keyBrush = 1; else if (!e.repeat) press();
});
addEventListener('keyup', () => { keyBrush = 0; });
document.addEventListener('contextmenu', e => e.preventDefault());

const click = (id, f) => $(id).addEventListener('click', () => { Sound.tap(); f(); });
click('play', () => choose('game'));
click('together', () => choose('together'));
click('home', cover);
click('again', () => choose('game'));
click('myTurn', () => { wanted = 'together'; begin(friend); });
click('rest', rest);
click('pause', () => setPaused(!paused));
function setPaused(on) {
  if (step !== 'follow') return;
  paused = on;
  document.body.classList.toggle('paused', on);
  Sound.music(!on);
  talk(on ? '休息一下，按三角形繼續' : L.STEPS[segment]?.text ?? '繼續刷');
}
$('sound').addEventListener('click', () => { save.muted = !save.muted; Sound.setMuted(save.muted); syncSound(); store(); });
const syncSound = () => $('sound').setAttribute('aria-pressed', !save.muted);
document.querySelectorAll('[data-friend]').forEach(b => b.addEventListener('click', () => { Sound.tap(); begin(b.dataset.friend); }));
const levels = document.querySelectorAll('[data-level]');
const syncLevel = () => levels.forEach(b => b.setAttribute('aria-pressed', b.dataset.level === save.level));
levels.forEach(b => b.addEventListener('click', () => { save.level = b.dataset.level; syncLevel(); store(); Sound.tap(); Sound.say(save.level === 'big' ? '大勇士' : '小小勇士'); }));

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { setPaused(true); Sound.ac?.suspend().catch(() => {}); window.speechSynthesis?.cancel(); release(); }
  else if (step === 'follow') keepAwake();
});
addEventListener('resize', layout);

Sound.setMuted(save.muted);
syncSound(); syncLevel();
cover();
requestAnimationFrame(frame);
