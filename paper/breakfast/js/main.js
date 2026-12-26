// 小熊早餐店：畫面、拖曳和一局的流程。規則在 logic.js。
const $ = id => document.getElementById(id);
const { FOODS, ANIMALS, PLATE_MAX } = Shop;
const pic = name => `img/${name}.webp`;
const image = name => Object.assign(new Image(), { src: pic(name), alt: '', draggable: false });
const portrait = matchMedia('(orientation: portrait)');

const S = {
  run: 0,          // 每次換畫面就加一，舊流程看到號碼不同就停下來
  level: 'small', round: [], index: 0, rounds: 0,
  plate: [],       // [{ id, el }]
  open: false,     // 現在能不能放食物
  tries: 0,        // 這位客人多放了幾次
  idle: 0, nags: 0,
};
const guest = () => S.round[S.index];
const small = () => S.level === 'small';

let u = 1;
function layout() {
  const [w, h] = portrait.matches ? [800, 1150] : [1200, 800];
  u = Math.min(innerWidth / w, innerHeight / h);
  document.body.style.setProperty('--u', u + 'px');
  // 比舞台高的螢幕，多出來的空間分給牆面和櫃台
  document.body.style.setProperty('--lift', (innerHeight - h * u) * 0.35 + 'px');
}
addEventListener('resize', layout);
layout();

// ---- 流程 ----
const STOP = Symbol('換畫面了');
// 流程裡每次等待都經過這裡：等完若已換畫面就中止
function flow(steps) {
  const run = ++S.run;
  const until = async promise => { await promise; if (run !== S.run) throw STOP; };
  steps(until).catch(e => { if (e !== STOP) throw e; });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const guestSays = (text, en) => Sound.say(text, { pitch: ANIMALS[guest().animal].pitch, en });
const bearSays = text => Sound.say(text, { pitch: 0.95 });
const mood = (el, who, how) => { el.querySelector('img').src = pic(`${who}-${how}`); };

function screen(name) {
  document.body.dataset.screen = name;
  S.open = false;
  Sound.hush();
  dropAll();
  hideHand();
  $('finish').hidden = true;
  $('bird').hidden = true;
  mood($('bear'), 'bear', name === 'title' ? 'happy' : 'ok');
}

function showTitle() {
  S.run++;
  Isle.rest();
  screen('title');
}

function openShop(level) {
  Isle.start();
  S.level = document.body.dataset.level = level;
  S.round = Shop.makeRound(level);
  S.index = 0;
  screen('shop');
  $('served').replaceChildren(...S.round.map(() => document.createElement('li')));
  clearGuest();
  flow(async until => {
    await until(bearSays('早安！早餐店開門囉！'));
    for (; S.index < S.round.length; S.index++) await serveGuest(until);
    S.rounds++;
    rest();
  });
}

function clearGuest() {
  $('guest').className = 'at out';
  $('bubble').classList.add('closed');
  $('bell').classList.remove('ready');
  $('tray').replaceChildren();
  S.plate.forEach(p => p.el.remove());
  S.plate = [];
}

let finishOrder; // 盤子正確時呼叫，讓流程往下走
async function serveGuest(until) {
  const { animal, order } = guest(), el = $('guest');
  clearGuest();
  S.tries = S.nags = 0;
  mood(el, animal, 'ok');
  void el.offsetWidth; // 先站到門外，再開始走進來
  Sound.play('door');
  el.className = 'at walk';
  await until(sleep(900));
  el.className = 'at';
  setTray();
  drawOrder();
  $('bubble').classList.remove('closed');
  const correct = new Promise(resolve => { finishOrder = resolve; });
  S.open = true;
  S.idle = performance.now();
  sayOrder(true);
  await until(correct);

  // 送餐，一口一口吃掉，邊吃邊數
  S.open = false;
  dropAll();
  hideHand();
  $('bell').classList.remove('ready');
  $('bubble').classList.add('closed');
  mood($('bear'), 'bear', 'happy');
  Sound.play('bell');
  await until(small() ? sleep(700) : bearSays('全部都對了！一起數一數！'));
  mood(el, animal, 'happy');
  el.classList.add('munch');
  let n = 0;
  for (const { el: food } of [...S.plate]) {
    food.animate([{ transform: 'none' }, { transform: 'translateY(-60%) scale(1.15)', offset: .5 }, { transform: 'translateY(-130%) scale(0)' }], { duration: 480, fill: 'forwards', easing: 'ease-in' });
    Sound.play('munch');
    n++;
    await until(Promise.all([sleep(520), small() ? null : Sound.say(Shop.digit(n))]));
  }
  el.classList.remove('munch');
  hearts();
  await until(guestSays('好好吃！謝謝你！', 'Thank you!'));
  const badge = $('served').children[S.index];
  badge.className = 'done';
  badge.replaceChildren(image(`${animal}-happy`));
  Sound.play('cheer');
  mood($('bear'), 'bear', 'ok');
  el.className = 'at walk out left';
  await until(sleep(950));
}

// 打烊：看看遠方，跟小鳥數到十，再出現按鈕
function rest() {
  Isle.done();
  screen('rest');
  $('party').replaceChildren(...S.round.map(g => image(`${g.animal}-happy`)));
  const message = $('message');
  flow(async until => {
    message.textContent = '今天的早餐賣完囉！';
    mood($('bear'), 'bear', 'happy');
    Sound.play('cheer');
    await until(bearSays('今天的早餐賣完囉！謝謝你，小店員！'));
    message.textContent = '看看窗外，跟小鳥數到十';
    await until(bearSays('讓眼睛休息一下。看看窗外，跟小鳥一起數到十！'));
    const bird = $('bird');
    bird.hidden = false;
    const wide = 165 * u, high = 90 * u;
    for (let i = 1; i <= 10; i++) {
      const at = k => `translate(${wide * (k % 2)}px, ${high * ((k * 3 % 5) / 5)}px) scaleX(${i % 2 ? 1 : -1})`;
      bird.animate([{ transform: at(i - 1) }, { transform: at(i) }], { duration: 900, fill: 'forwards', easing: 'ease-in-out' });
      message.textContent = i;
      Sound.note((i - 1) % 8);
      await until(Promise.all([sleep(1250), Sound.say(Shop.digit(i))]));
    }
    mood($('bear'), 'bear', 'sleep');
    message.textContent = S.rounds > 1 ? `今天開店 ${S.rounds} 次了，去動一動吧` : '小熊要休息了，你也休息一下吧';
    $('finish').hidden = false;
    Isle.rest();
    await until(bearSays(S.rounds > 1 ? `今天已經開店${Shop.digit(Math.min(S.rounds, 10))}次了，去動一動，明天再來吧！` : '小熊要休息了，你也去喝口水吧！'));
  });
}

// ---- 訂單 ----
function drawOrder(hidden = false) {
  const { order } = guest(), box = $('order');
  // 每樣食物各包一個 span，換行時才不會把名字切開
  $('caption').replaceChildren(...(hidden ? ['記得嗎？點這裡再看一次'] : Object.entries(order).map(([id, n]) => `${n} ${FOODS[id].unit}${FOODS[id].name}`))
    .map(text => Object.assign(document.createElement('span'), { textContent: text })));
  if (hidden) {
    box.replaceChildren(Object.assign(document.createElement('b'), { textContent: '？' }));
  } else if (small()) {
    box.replaceChildren(...Object.entries(order).flatMap(([id, n]) => Array.from({ length: n }, () => image(id))));
    markOrder();
  } else {
    box.replaceChildren(...Object.entries(order).map(([id, n]) => {
      const row = document.createElement('span');
      row.append(image(id), String(n));
      return row;
    }));
  }
}
// 小小店員：放一份，泡泡裡就亮一份
const markOrder = () => [...$('order').children].forEach((el, i) => el.classList.toggle('done', i < S.plate.length));

let coverTimer;
function sayOrder(hello = false) {
  const { animal, order, peek } = guest();
  clearTimeout(coverTimer);
  if (peek) {
    drawOrder();
    const run = S.run, index = S.index;
    coverTimer = setTimeout(() => { if (run === S.run && index === S.index && S.open) drawOrder(true); }, 7000);
  }
  const ids = Object.keys(order);
  guestSays(`${hello ? `早安！我是${ANIMALS[animal].name}。` : ''}我想要${Shop.list(order)}。${hello && peek ? '要記住喔！' : ''}`, ids.length === 1 ? FOODS[ids[0]].en : '');
}

function setTray() {
  $('tray').replaceChildren(...guest().options.map(id => {
    const b = document.createElement('button');
    b.dataset.food = id;
    b.setAttribute('aria-label', FOODS[id].name);
    b.append(image(id));
    return b;
  }));
}

// ---- 餐盤 ----
const count = id => S.plate.filter(p => p.id === id).length;

// 盤上的位置：一排最多四個，超過就分前後兩排
function arrange() {
  const n = S.plate.length, back = n > 4 ? Math.floor(n / 2) : 0, size = small() ? 134 : 116;
  S.plate.forEach(({ el }, i) => {
    const inBack = i < back, inRow = inBack ? back : n - back, k = inBack ? i : i - back;
    el.style.setProperty('--s', size);
    el.style.left = `calc(${245 + (k - (inRow - 1) / 2) * (size - 12)} * var(--u))`;
    el.style.top = `calc(${n > 4 ? (inBack ? 14 : 84) : 52} * var(--u))`;
  });
}

function addFood(id, from) {
  const el = document.createElement('i');
  el.append(image(id));
  $('plate').append(el);
  S.plate.push({ id, el });
  arrange();
  const box = el.getBoundingClientRect();
  const dx = from.x - (box.left + box.width / 2), dy = from.y - (box.top + box.height / 2);
  el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: `translate(${dx * .4}px, ${dy * .4 - 40 * u}px)`, offset: .55 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  Sound.note(S.plate.length - 1);
}

function takeFood(item) {
  S.plate.splice(S.plate.indexOf(item), 1);
  item.el.remove();
  arrange();
}

// 把食物放上盤子。回傳 false 表示客人沒收，食物要跳回去
function serve(id, from) {
  if (!S.open) return false;
  const { order } = guest();
  S.idle = performance.now();
  S.nags = 0;
  if (small()) {
    if (!order[id]) {
      shakeHead();
      guestSays(`這是${FOODS[id].name}。我想要${FOODS[Object.keys(order)[0]].name}喔。`);
      return false;
    }
    addFood(id, from);
    markOrder();
    const done = Shop.check(order, S.plate.map(p => p.id)).ok;
    if (done) S.open = false;
    const run = S.run, say = Sound.say(Shop.digit(count(id)));
    if (done) Promise.all([say, sleep(450)]).then(() => { if (run === S.run) finishOrder(); });
    return true;
  }
  if (S.plate.length >= PLATE_MAX) {
    bearSays('盤子放滿囉！');
    return false;
  }
  addFood(id, from);
  return true;
}

// 大店員：自己數好再按鈴
$('bell').addEventListener('click', () => {
  if (!S.open) return;
  S.idle = performance.now();
  S.nags = 0;
  $('bell').classList.remove('ready');
  const { order } = guest(), result = Shop.check(order, S.plate.map(p => p.id));
  if (result.ok) {
    S.open = false;
    finishOrder();
    return;
  }
  Sound.play('hmm');
  if (!S.plate.length) { sayOrder(); return; }
  shakeHead();
  const [wrong] = Object.keys(result.wrong), [extra] = Object.keys(result.extra), [missing] = Object.keys(result.missing);
  if (wrong) {
    S.plate.filter(p => !order[p.id]).forEach(sendBack);
    guestSays(`我沒有點${FOODS[wrong].name}喔。`);
  } else if (extra) {
    const spare = S.plate.filter(p => p.id === extra).slice(-result.extra[extra]);
    S.tries++; // 第一次讓孩子自己拿掉，之後小熊幫忙
    if (S.tries > 1) spare.forEach(sendBack);
    else S.plate.filter(p => p.id === extra).forEach(p => { p.el.classList.remove('extra'); void p.el.offsetWidth; p.el.classList.add('extra'); });
    guestSays(`${FOODS[extra].name}多了${Shop.amount(result.extra[extra], extra)}喔。${S.tries > 1 ? '小熊幫你拿走囉。' : '請拿回去。'}`);
  } else {
    guestSays(`還少${Shop.phrase(result.missing[missing], missing)}喔。`);
  }
});

function sendBack(item) {
  const box = item.el.getBoundingClientRect();
  takeFood(item);
  const ghost = makeGhost(item.id);
  flyHome(ghost, item.id, { x: box.left + box.width / 2, y: box.top + box.height / 2 });
}

function shakeHead() {
  const el = $('guest');
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

function hearts() {
  const box = $('guest').getBoundingClientRect();
  for (let i = 0; i < 6; i++) {
    const el = image(i % 2 ? 'star' : 'heart');
    el.style.cssText = `position:fixed;left:${box.left + box.width * (.1 + .13 * i)}px;top:${box.top + box.height * .3}px;width:${54 * u}px`;
    $('drag').append(el);
    el.animate([{ transform: 'scale(0)' }, { transform: `translateY(${-60 * u}px) scale(1)`, offset: .4 }, { transform: `translateY(${-170 * u}px) scale(.8)`, opacity: 0 }], { duration: 1500, delay: i * 90, fill: 'both', easing: 'ease-out' }).onfinish = () => el.remove();
  }
}

// ---- 拖曳：每根手指各拖各的，兩個孩子可以一起幫忙 ----
const drags = new Map();
const place = (el, x, y) => { el.style.transform = `translate(${x}px, ${y}px)`; };
function makeGhost(id) {
  const el = document.createElement('i');
  el.append(image(id));
  $('drag').append(el);
  return el;
}
function flyHome(el, id, from) {
  const home = document.querySelector(`#tray [data-food=${id}]`);
  Sound.play('back');
  if (!home) { el.remove(); return; }
  const box = home.getBoundingClientRect();
  el.animate([{ transform: `translate(${from.x}px, ${from.y}px)` }, { transform: `translate(${box.left + box.width / 2}px, ${box.top + box.height / 2}px)` }], { duration: 280, fill: 'forwards', easing: 'ease-in-out' }).onfinish = () => el.remove();
}
function dropAll() {
  drags.forEach(d => { d.el.remove(); if (d.item) d.item.el.style.visibility = ''; });
  drags.clear();
  $('plate').classList.remove('glow');
}

addEventListener('pointerdown', e => {
  if (!S.open || e.button > 0) return;
  const source = e.target.closest('#tray [data-food]');
  const item = !small() && S.plate.find(p => p.el.contains(e.target));
  if (!source && !item) return;
  if (item && [...drags.values()].some(d => d.item === item)) return;
  e.preventDefault();
  const id = item ? item.id : source.dataset.food, el = makeGhost(id);
  if (item) item.el.style.visibility = 'hidden';
  drags.set(e.pointerId, { id, el, item, x: e.clientX, y: e.clientY, moved: false });
  place(el, e.clientX, e.clientY);
  $('plate').classList.add('glow');
  hideHand();
  S.idle = performance.now();
  Sound.play('pick');
});
addEventListener('pointermove', e => {
  const d = drags.get(e.pointerId);
  if (!d) return;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14) d.moved = true;
  place(d.el, e.clientX, e.clientY);
});
function endDrag(e, cancelled) {
  const d = drags.get(e.pointerId);
  if (!d) return;
  drags.delete(e.pointerId);
  if (!drags.size) $('plate').classList.remove('glow');
  const at = { x: e.clientX, y: e.clientY };
  // 不必對準盤子：離開下面的食物區就算放上去。只點一下也可以
  const onCounter = at.y < $('tray').getBoundingClientRect().top;
  const wantsPlate = !cancelled && (d.item ? d.moved && onCounter : !d.moved || onCounter);
  if (d.item) {
    d.item.el.style.visibility = '';
    if (wantsPlate || cancelled) { d.el.remove(); return; }
    takeFood(d.item);
    flyHome(d.el, d.id, at);
  } else if (wantsPlate && serve(d.id, at)) {
    d.el.remove();
  } else {
    flyHome(d.el, d.id, at);
  }
}
addEventListener('pointerup', e => endDrag(e, false));
addEventListener('pointercancel', e => endDrag(e, true));
// 鍵盤操作：在食物上按 Enter 等於點一下
$('tray').addEventListener('click', e => {
  const b = e.target.closest('[data-food]');
  if (!b || e.detail !== 0) return;
  const box = b.getBoundingClientRect();
  serve(b.dataset.food, { x: box.left + box.width / 2, y: box.top + box.height / 2 });
});

// ---- 提示：一陣子沒動作，小手示範一次 ----
let handMove;
function hideHand() {
  if (handMove) handMove.cancel();
  handMove = null;
  $('hand').hidden = true;
  document.querySelectorAll('#tray .hint').forEach(b => b.classList.remove('hint'));
}
function hint() {
  const { order, peek } = guest(), result = Shop.check(order, S.plate.map(p => p.id));
  sayOrder();
  if (result.ok) { $('bell').classList.add('ready'); return; }
  const [next] = Object.keys(result.missing);
  if (!next || (peek && S.nags < 2)) return; // 考記憶的那位，先只重說一次訂單
  const food = document.querySelector(`#tray [data-food=${next}]`), a = food.getBoundingClientRect(), b = $('plate').getBoundingClientRect(), hand = $('hand');
  hideHand();
  food.classList.add('hint');
  hand.hidden = false;
  const from = `translate(${a.left + a.width * .45}px, ${a.top + a.height * .45}px)`, to = `translate(${b.left + b.width * .5}px, ${b.top + b.height * .5}px)`;
  handMove = hand.animate([{ transform: from, opacity: 0 }, { transform: from, opacity: 1, offset: .15 }, { transform: to, opacity: 1, offset: .8 }, { transform: to, opacity: 0 }], { duration: 1900, iterations: 2, easing: 'ease-in-out' });
  handMove.onfinish = hideHand;
}
setInterval(() => {
  if (!S.open || drags.size || document.hidden || S.nags >= 3) return;
  if (performance.now() - S.idle < (S.nags ? 14000 : 9000)) return;
  S.nags++;
  S.idle = performance.now();
  hint();
}, 500);

// ---- 按鈕 ----
for (const id of ['guest', 'bubble']) $(id).addEventListener('click', () => { if (S.open) { S.idle = performance.now(); sayOrder(); } });
document.querySelectorAll('#levels button').forEach(b => b.addEventListener('click', () => openShop(b.dataset.level)));
$('again').addEventListener('click', () => openShop(S.level));
$('change').addEventListener('click', showTitle);
$('sound').addEventListener('click', () => {
  const on = $('sound').getAttribute('aria-pressed') !== 'true';
  $('sound').setAttribute('aria-pressed', on);
  Sound.setMuted(on);
});
let holdTimer;
const release = () => { clearTimeout(holdTimer); $('home').classList.remove('hold'); };
$('home').addEventListener('pointerdown', () => { release(); $('home').classList.add('hold'); holdTimer = setTimeout(() => { release(); showTitle(); }, 900); });
for (const type of ['pointerup', 'pointerleave', 'pointercancel']) $('home').addEventListener(type, release);
$('home').addEventListener('click', e => { if (e.detail === 0) showTitle(); });
addEventListener('contextmenu', e => e.preventDefault());

// 圖片先載好，客人進門時才不會閃一下
[...Object.keys(FOODS), ...Object.keys(ANIMALS).flatMap(a => [`${a}-ok`, `${a}-happy`]), 'bear-ok', 'bear-happy', 'bear-sleep', 'saucer', 'heart', 'star'].forEach(name => { image(name); });
showTitle();
