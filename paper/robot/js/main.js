// 小小程式機器人：畫面、排卡片和每一關的流程。規則在 logic.js。
const $ = id => document.getElementById(id);
const pic = name => `img/${name}.webp`;
const image = (name, className = '') => Object.assign(new Image(), { src: pic(name), alt: '', draggable: false, className });
const make = (tag, className = '', ...children) => { const el = document.createElement(tag); el.className = className; el.append(...children); return el; };
const portrait = matchMedia('(orientation: portrait)');

const DIR = {
  up: { zh: '往上', en: 'Up', color: '#4a7fa8' },
  left: { zh: '往左', en: 'Left', color: '#ee8a45' },
  down: { zh: '往下', en: 'Down', color: '#6b9e63' },
  right: { zh: '往右', en: 'Right', color: '#d9503f' },
};
const PLACES = {
  meadow: { name: '草地', friend: 'rabbit', who: '小兔子', item: 'carrot', blocks: ['大樹', '石頭'], hello: '嗶嗶要去找小兔子玩！按箭頭排路線，再按綠色的出發！' },
  beach: { name: '海邊', friend: 'turtle', who: '小烏龜', item: 'shell', blocks: ['椰子樹', '沙堡'], hello: '先撿貝殼，再去找小烏龜！' },
  snow: { name: '雪地', friend: 'penguin', who: '小企鵝', item: 'fish', blocks: ['雪樹', '雪人'], hello: '格子好少喔！先放箭頭，再貼上數字，嗶嗶就會走好多步！' },
  forest: { name: '森林', friend: 'bear', who: '小熊', item: 'honey', blocks: ['大樹', '蘑菇'], hello: '這裡有重複魔法！排好的卡片，嗶嗶會一直重複做！' },
  space: { name: '太空', friend: 'alien', who: '外星小怪', item: 'star', blocks: ['水晶', '天線'], hello: '門關起來了！先踩紅色愛心按鈕，門就會打開！' },
};
const ITEM = { carrot: '紅蘿蔔', shell: '貝殼', fish: '小魚', honey: '蜂蜜', star: '星星' };
// 有新東西的關卡，開頭多說一句
const NEWS = { 'beach-2': '小烏龜前面有兩條路，哪一條有貝殼呢？', 'forest-4': '每一格上面都有蜂蜜，要怎麼重複呢？', 'space-1': '跳進藍色的洞，會從另一個洞跑出來！' };
const GUIDED = ['meadow-0', 'snow-0', 'forest-0']; // 小手全程帶著做的教學關
const DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const STEP = 430; // 走一格的毫秒數

const S = {
  run: 0,           // 每次換畫面就加一，舊流程看到號碼不同就停下來
  world: 0, index: 0, level: null,
  cards: [], picked: -1,
  moving: false, over: false,
  fails: 0, idle: 0, nags: 0,
  done: {},         // 各地方過關的關卡，用位元記
};
const id = () => Robot.WORLDS[S.world].id;
const place = () => PLACES[id()];
const tag = () => `${id()}-${S.index}`;

try { S.done = JSON.parse(localStorage.getItem(Isle.key('robot'))) || {}; } catch { /* 不能存檔也能玩 */ }
const isDone = (world, i) => (S.done[Robot.WORLDS[world].id] >> i & 1) === 1;
function markDone() {
  S.done[id()] |= 1 << S.index;
  try { localStorage.setItem(Isle.key('robot'), JSON.stringify(S.done)); } catch { /* 同上 */ }
}

// ---- 版面 ----
let u = 1, cell = 100;
function layout() {
  const [w, h] = portrait.matches ? [800, 1150] : [1200, 800];
  u = Math.min(innerWidth / w, innerHeight / h);
  document.body.style.setProperty('--u', u + 'px');
  if (!S.level) return;
  const [aw, ah] = portrait.matches ? [760, 530] : [820, 546];
  const size = Math.min(aw / S.level.w, ah / (S.level.h + .3), 150);
  cell = size * u;
  $('board').style.cssText = `--cell: calc(${size} * var(--u)); --cols: ${S.level.w}; --rows: ${S.level.h}; margin-top: calc(var(--cell) * .3)`;
}
addEventListener('resize', layout);

// ---- 流程 ----
const STOP = Symbol('換畫面了');
// 流程裡每次等待都經過這裡：等完若已換畫面就中止
function flow(steps) {
  const run = ++S.run;
  const until = async promise => { const value = await promise; if (run !== S.run) throw STOP; return value; };
  steps(until).catch(e => { if (e !== STOP) throw e; });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const say = (text, en) => Sound.say(text, { en });

function screen(name) {
  S.run++;
  S.over = false;
  document.body.dataset.screen = name;
  name === 'play' ? Isle.start() : Isle.rest();
  Sound.hush();
  endDrag();
  hideHand();
  document.body.classList.remove('won');
  $('next').hidden = true;
  $('finish').hidden = true;
}
function setWorld(world) {
  S.world = world;
  const { counts, loop } = Robot.WORLDS[world];
  document.body.dataset.world = id();
  document.body.dataset.kind = loop ? 'loop' : counts ? 'counts' : 'plain';
  $('sky').src = pic(`bg-${id()}`);
}

function showTitle() {
  screen('title');
  setWorld(0);
  const now = Robot.WORLDS.findIndex((w, i) => !w.levels.every((_, j) => isDone(i, j)));
  $('worlds').replaceChildren(...Robot.WORLDS.map((w, i) => {
    const p = PLACES[w.id], view = make('i', '', image(`${p.friend}-happy`));
    view.style.backgroundImage = `url(${pic(`bg-${w.id}`)})`;
    const button = make('button', i === now ? 'now' : '', view, make('b', '', p.name), make('span', '', ...w.levels.map((_, j) => image('spark', isDone(i, j) ? 'done' : ''))));
    button.setAttribute('aria-label', `${p.name}，找${p.who}`);
    button.addEventListener('click', () => {
      const first = w.levels.findIndex((_, j) => !isDone(i, j));
      openLevel(i, Math.max(0, first), true);
    });
    return button;
  }));
}

function openLevel(world, index, hello = false) {
  screen('play');
  setWorld(world);
  S.index = index;
  S.level = Robot.parse(world, index);
  S.cards = [];
  S.picked = -1;
  S.moving = S.over = false;
  S.fails = S.nags = 0;
  S.idle = performance.now();
  $('bulb').classList.remove('call');
  layout();
  drawBoard();
  drawDots();
  drawLine();
  $('friend').src = pic(`${place().friend}-ok`);
  if (S.level.items.length) $('wish').replaceChildren(...S.level.items.map(() => image(place().item)));
  else $('wish').innerHTML = `<img class="way" src="${pic('robot-ok')}" alt=""><svg><use href="#i-play"/></svg>`;
  setGo(false);
  flow(async until => {
    await until(sleep(250));
    guide();
    await until(tellMission(hello));
  });
}
function tellMission(hello = false) {
  const p = place();
  if (hello) return say(p.hello, "Let's go!");
  if (NEWS[tag()]) return say(NEWS[tag()]);
  return say(S.level.items.length ? `撿到${ITEM[p.item]}，再去找${p.who}！` : `幫嗶嗶走到${p.who}那裡！`);
}

function drawDots() {
  $('dots').replaceChildren(...Robot.WORLDS[S.world].levels.map((_, i) => {
    const button = make('button', isDone(S.world, i) ? 'done' : '', image('spark'));
    button.setAttribute('aria-label', `第 ${i + 1} 關`);
    if (i === S.index) button.setAttribute('aria-current', 'step');
    button.addEventListener('click', () => { if (S.over || i !== S.index && !Isle.last) openLevel(S.world, i); });
    return make('li', '', button);
  }));
}

// ---- 地圖 ----
const put = (el, i) => {
  el.style.setProperty('--cx', i % S.level.w);
  el.style.setProperty('--cy', Math.floor(i / S.level.w));
  return el;
};
let parts; // 會變的東西：{ items, doors, buttons, goal, bot }
function drawBoard() {
  const { cells, w, start, goal } = S.level, all = [];
  parts = { items: [], doors: {}, buttons: {} };
  [...cells].forEach((c, i) => {
    if (c === ' ') return;
    all.push(put(image(`tile-${id()}${(i % w + Math.floor(i / w)) % 2 + 1}`, 'tile'), i));
    const add = (name, className) => { const el = put(image(name, className), i); all.push(el); return el; };
    if (c === '#') add(`${id()}${blockKind(i) + 1}`, 'tree');
    if (c === '*') parts.items.push(add(place().item, 'thing item'));
    if (c === 'o') add('hole', 'hole');
    if (c === 'a' || c === 'b') parts.buttons[c.toUpperCase()] = add(`button${c.toUpperCase()}`, 'thing');
    if (c === 'A' || c === 'B') parts.doors[c] = add(`door${c}`, 'door');
  });
  parts.goal = put(image(`${place().friend}-ok`, 'goal'), goal);
  parts.bot = make('div', '', image('robot-ok'));
  parts.bot.id = 'bot';
  $('board').className = '';
  $('board').replaceChildren(...all, parts.goal, put(parts.bot, start));
}
const blockKind = i => (i * 7 + S.index + Math.floor(i / S.level.w)) % 2;
function face(mood) {
  parts.bot.querySelector('img').src = pic(`robot-${mood}`);
  parts.bot.className = mood === 'ok' ? '' : mood;
}
// 東西都放回原位，嗶嗶回到起點
function resetBoard() {
  parts.items.forEach(el => { el.hidden = false; });
  [...$('wish').children].forEach(el => el.classList.remove('got'));
  for (const c in parts.doors) {
    parts.doors[c].classList.remove('open');
    parts.buttons[c].src = pic(`button${c}`);
  }
  parts.bot.querySelector('i')?.remove();
  face('ok');
  put(parts.bot, S.level.start);
  parts.bot.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: .7 }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
}
const clearFeet = () => $('board').querySelectorAll('.foot').forEach(el => el.remove());
function leaveFoot(i, dir) {
  const foot = put(make('b', 'foot'), i);
  foot.style.setProperty('--tone', DIR[dir].color);
  $('board').append(foot);
}
function burst(el, name, count = 7) {
  const box = el.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
  for (let i = 0; i < count; i++) {
    const star = image(name), t = i / count * Math.PI * 2 - 1.2, far = cell * (.8 + i % 3 * .25);
    star.style.width = `${cell * .3}px`;
    star.style.margin = `${cell * -.15}px`;
    $('float').append(star);
    star.animate([{ transform: `translate(${x}px, ${y}px) scale(.2)` }, { transform: `translate(${x + Math.cos(t) * far}px, ${y + Math.sin(t) * far}px) rotate(${i * 50}deg) scale(1)`, offset: .6 }, { transform: `translate(${x + Math.cos(t) * far * 1.1}px, ${y + Math.sin(t) * far + cell * .3}px) rotate(${i * 70}deg) scale(.4)`, opacity: 0 }], { duration: 950, easing: 'ease-out', fill: 'forwards' }).onfinish = () => star.remove();
  }
}

// ---- 出發 ----
function setGo(moving) {
  S.moving = moving;
  $('go').classList.toggle('stop', moving);
  $('go').querySelector('use').setAttribute('href', moving ? '#i-stop' : '#i-play');
  $('go').setAttribute('aria-label', moving ? '停下來' : '出發');
  $('go').classList.toggle('ready', !moving && S.cards.length === S.level.slots);
  $('round').textContent = '';
}
const slot = i => $('line').children[i];

function hop(dir, bump) {
  const [dx, dy] = Robot.DIRS[dir], img = parts.bot;
  if (bump) {
    const x = dx * cell * .34, y = dy * cell * .34;
    return img.animate([{ transform: 'none' }, { transform: `translate(${x}px, ${y}px) rotate(${dx * 10}deg)`, offset: .4 }, { transform: `translate(${x * -.35}px, ${y * -.35}px)`, offset: .75 }, { transform: 'none' }], { duration: STEP, easing: 'ease-out' }).finished;
  }
  return img.animate([{ transform: `translate(${-dx * cell}px, ${-dy * cell}px)` }, { transform: `translate(${-dx * cell / 2}px, ${-dy * cell / 2 - cell * .2}px) rotate(${dx * 7}deg)`, offset: .5 }, { transform: 'none' }], { duration: STEP - 60, easing: 'ease-in-out' }).finished;
}

function go() {
  if (S.over) return;
  if (S.moving) { S.run++; Sound.hush(); finishRun(); return; }
  if (!S.cards.length) {
    say('先排箭頭，再出發！');
    point($('pad'));
    S.idle = performance.now();
    return;
  }
  endDrag();
  hideHand();
  S.picked = -1;
  clearFeet();
  drawLine();
  setGo(true);
  Sound.hush();
  Sound.play('go');
  const { level } = S, plan = Robot.run(level, S.cards);
  flow(async until => {
    parts.bot.classList.add('busy');
    await until(sleep(350));
    let round = 0, beat = 0;
    for (const s of plan.steps) {
      if (level.loop && s.round !== round) {
        round = s.round;
        $('round').textContent = round;
        if (round > 1) {
          Sound.play('round');
          $('loop').classList.remove('turn');
          void $('loop').offsetWidth;
          $('loop').classList.add('turn');
          await until(sleep(260));
        }
      }
      [...$('line').children].forEach((el, i) => el.classList.toggle('run', i === s.card));
      const { dir, n } = S.cards[s.card], count = slot(s.card).querySelector('em');
      if (count) count.textContent = n - s.i + 1;
      if (s.bump) {
        Sound.play('bump');
        await until(hop(dir, true));
        break;
      }
      Sound.note(beat++);
      put(parts.bot, s.to);
      await until(hop(dir));
      if (s.to !== level.goal) leaveFoot(s.to, dir);
      if (s.item !== undefined) {
        Sound.play('pick');
        burst(parts.items[s.item], 'spark', 5);
        parts.items[s.item].hidden = true;
        $('wish').children[s.state.got.toString(2).replace(/0/g, '').length - 1].classList.add('got');
      }
      if (s.opened) {
        Sound.play('press');
        Sound.play('door');
        parts.buttons[s.opened].src = pic(`pressed${s.opened}`);
        parts.doors[s.opened].classList.add('open');
        await until(sleep(350));
      }
      if (s.portal !== undefined) {
        Sound.play('hole');
        await until(parts.bot.animate([{ transform: 'none' }, { transform: 'scale(0) rotate(240deg)' }], { duration: 260, fill: 'forwards', easing: 'ease-in' }).finished);
        parts.bot.getAnimations().forEach(a => a.cancel());
        put(parts.bot, s.portal);
        await until(parts.bot.animate([{ transform: 'scale(0) rotate(-240deg)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }).finished);
      }
      await until(sleep(60));
    }
    if (plan.result === 'win') await win(until);
    else await miss(until, plan);
  });
}

// 跑完或按停：地圖還原，腳印留著，讓孩子看得出剛剛走到哪裡
function finishRun(bad = -1) {
  setGo(false);
  resetBoard();
  S.picked = bad;
  S.idle = performance.now();
  S.nags = 0;
  drawLine();
  if (bad >= 0) slot(bad).classList.add('oops');
}

async function miss(until, plan) {
  const last = plan.steps[plan.steps.length - 1], p = place();
  S.fails++;
  let words;
  if (plan.result === 'bump') {
    face('dizzy');
    burst(parts.bot, 'spark', 5);
    words = last.bump === 'edge' ? '小心！前面沒有路！'
      : last.bump === 'door' ? `門關著！先去踩${S.level.cells[last.to] === 'A' ? '紅色愛心' : '藍色菱形'}按鈕！`
      : `哎呀！撞到${p.blocks[blockKind(last.to)]}了！`;
  } else {
    parts.bot.append(make('i', '', '？'));
    Sound.play('hmm');
    const full = S.cards.length === S.level.slots;
    words = plan.result === 'circle' ? '一直重複也到不了，換一張看看！'
      : plan.state.at === S.level.goal ? `還有${ITEM[p.item]}沒撿到喔！`
      : full ? '還沒到喔，換一張看看！' : '還沒到喔，再加一張箭頭！';
  }
  await until(Promise.all([say(words), sleep(1300)]));
  finishRun(plan.result === 'bump' ? plan.card : -1);
  if (S.fails >= 2) $('bulb').classList.add('call');
  guide();
  if (plan.result === 'bump') say('這張換掉，再試一次！');
}

async function win(until) {
  S.over = true;
  S.wins = (S.wins || 0) + 1;
  if (S.wins % 2) Isle.done(); // 一關很快，第 1、3、5 關給貼紙
  Isle.rest();
  markDone();
  hideHand();
  setGo(false);
  drawLine();
  $('board').classList.add('met');
  face('happy');
  parts.goal.src = pic(`${place().friend}-happy`);
  parts.goal.classList.add('cheer');
  document.body.classList.add('won');
  Sound.play('cheer');
  burst(parts.goal, 'spark', 9);
  $('dots').children[S.index].firstChild.classList.add('done');
  await until(Promise.all([say(['成功了！', '你好會排！', '哇！到了！'][S.index % 3], ['Great job!', 'Well done!', 'You did it!'][S.index % 3]), sleep(1100)]));
  $('next').hidden = false;
  $('go').classList.remove('ready');
}
$('next').addEventListener('click', () => {
  if (S.index + 1 < Robot.WORLDS[S.world].levels.length) openLevel(S.world, S.index + 1);
  else rest();
});

// 一個地方玩完：嗶嗶充電，一起數到十讓眼睛休息，再出現按鈕
function rest() {
  screen('rest');
  $('buddy').src = pic(`${place().friend}-happy`);
  $('battery').replaceChildren(...Array.from({ length: 10 }, () => make('i')));
  const message = $('message');
  $('sleeper').src = pic('robot-happy');
  $('onward').hidden = S.world + 1 >= Robot.WORLDS.length;
  flow(async until => {
    message.textContent = `${place().name}全部走完了！`;
    Sound.play('cheer');
    await until(say(`${place().name}全部走完了！你是小小程式設計師！`));
    $('sleeper').src = pic('robot-sleep');
    message.textContent = '嗶嗶要充電，看看遠方數到十';
    await until(say('嗶嗶要充電了。你也看看遠方，讓眼睛休息，一起數到十！'));
    for (let i = 1; i <= 10; i++) {
      $('battery').children[i - 1].className = 'on';
      message.textContent = i;
      Sound.note(i - 1);
      await until(Promise.all([sleep(1150), say(DIGITS[i])]));
    }
    $('sleeper').src = pic('robot-happy');
    message.textContent = '充好電了！去喝口水吧';
    $('finish').hidden = false;
    await until(say('充好電了！去喝口水，動一動吧！'));
  });
}
$('onward').addEventListener('click', () => openLevel(S.world + 1, 0, true));
$('maps').addEventListener('click', showTitle);

// ---- 卡片列 ----
function drawLine() {
  const { slots } = S.level;
  $('line').replaceChildren(...Array.from({ length: slots }, (_, i) => {
    const li = make('li'), card = S.cards[i];
    if (!card) return li;
    const button = make('button', '', image(`arrow-${card.dir}`));
    button.setAttribute('aria-label', `第 ${i + 1} 張，${DIR[card.dir].zh}${card.n > 1 ? ` ${card.n} 步` : ''}`);
    if (card.n > 1) button.append(make('em', '', card.n));
    li.className = 'card' + (i === S.picked ? ' picked' : '');
    li.append(button);
    return li;
  }));
  if (!S.moving) $('go').classList.toggle('ready', S.cards.length === slots);
}
// 卡片有變動之後都走這裡
function changed() {
  clearFeet();
  drawLine();
  S.idle = performance.now();
  S.nags = 0;
  guide();
}
const canEdit = () => document.body.dataset.screen === 'play' && !S.moving && !S.over;

// at 有值代表插在那個位置；沒有的話，選到的卡片會被換掉，不然就接在最後
function addCard(dir, at = -1) {
  if (!canEdit()) return;
  if (at < 0 && S.picked >= 0) {
    S.cards[S.picked] = { dir, n: 1 };
  } else if (S.cards.length >= S.level.slots) {
    S.idle = performance.now();
    Sound.play('hmm');
    say('格子滿了！點一張卡片來換，或是按出發！');
    return;
  } else {
    S.cards.splice(at < 0 ? S.cards.length : at, 0, { dir, n: 1 });
  }
  S.picked = -1;
  Sound.play('card');
  say(DIR[dir].zh, DIR[dir].en);
  changed();
}
function erase(i = S.picked >= 0 ? S.picked : S.cards.length - 1) {
  if (!canEdit() || i < 0) return;
  S.cards.splice(i, 1);
  S.picked = -1;
  Sound.play('back');
  changed();
}
function pickCard(i) {
  if (!canEdit()) return;
  S.picked = S.picked === i ? -1 : i;
  Sound.play('card');
  changed();
}
function stick(n) {
  if (!canEdit()) return;
  const card = S.cards[S.picked >= 0 ? S.picked : S.cards.length - 1];
  if (!card) { say('先放一張箭頭，再貼數字！'); return; }
  card.n = card.n === n ? 1 : n;
  S.picked = -1;
  Sound.play('sticker');
  say(card.n > 1 ? `${DIR[card.dir].zh}${n === 2 ? '兩' : DIGITS[n]}步` : '一步');
  changed();
}

$('pad').append(...Object.keys(DIR).map(dir => {
  const button = make('button', '', image(`arrow-${dir}`));
  button.dataset.dir = dir;
  button.setAttribute('aria-label', DIR[dir].zh);
  return button;
}));
$('stickers').append(...Robot.COUNTS.map(n => {
  const button = make('button', '', String(n), make('span', 'pips', ...Array.from({ length: n }, () => make('i'))));
  button.dataset.n = n;
  button.setAttribute('aria-label', `走 ${n} 步`);
  button.addEventListener('click', () => stick(n));
  return button;
}));

// 點一下或拖過去都可以。pad 上的箭頭拖到卡片中間會插隊，卡片拖出去就是拿掉
let drag = null;
function endDrag() {
  if (!drag) return;
  drag.ghost?.remove();
  if (drag.el) drag.el.style.opacity = '';
  document.querySelectorAll('#line .gap').forEach(el => el.classList.remove('gap'));
  drag = null;
}
// 手指在卡片列上的第幾格，不在附近就是 -1
function slotAt(x, y) {
  const box = $('strip').getBoundingClientRect();
  if (y < box.top - 50 * u || y > box.bottom + 40 * u || x < box.left || x > box.right) return -1;
  const at = [...$('line').children].findIndex(el => x < el.getBoundingClientRect().right);
  return at < 0 ? S.level.slots - 1 : at;
}
addEventListener('pointerdown', e => {
  if (e.button > 0 || drag || !canEdit()) return;
  const pad = e.target.closest('#pad [data-dir]'), li = e.target.closest('#line li.card');
  if (!pad && !li) return;
  e.preventDefault();
  hideHand();
  const from = li ? [...$('line').children].indexOf(li) : -1;
  drag = { pointer: e.pointerId, from, dir: pad ? pad.dataset.dir : S.cards[from].dir, x: e.clientX, y: e.clientY, el: li, ghost: null };
});
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pointer) return;
  if (!drag.ghost) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 16) return;
    drag.ghost = image(`arrow-${drag.dir}`, 'drag');
    $('float').append(drag.ghost);
    if (drag.el) drag.el.style.opacity = .25;
  }
  drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  const at = slotAt(e.clientX, e.clientY);
  [...$('line').children].forEach((el, i) => el.classList.toggle('gap', i === at));
});
addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.pointer) return;
  const { from, dir, ghost } = drag, at = slotAt(e.clientX, e.clientY);
  endDrag();
  if (!ghost) { if (from < 0) addCard(dir); else pickCard(from); return; }
  if (from < 0) {
    if (at >= 0) addCard(dir, Math.min(at, S.cards.length));
    else Sound.play('back');
  } else if (at < 0) {
    erase(from);
  } else if (canEdit()) {
    const [card] = S.cards.splice(from, 1);
    S.cards.splice(at, 0, card);
    S.picked = -1;
    Sound.play('card');
    changed();
  }
});
addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.pointer) endDrag(); });
// 鍵盤操作：按 Enter 等於點一下
$('pad').addEventListener('click', e => { const b = e.target.closest('[data-dir]'); if (b && e.detail === 0) addCard(b.dataset.dir); });
$('line').addEventListener('click', e => { const li = e.target.closest('li.card'); if (li && e.detail === 0) pickCard([...$('line').children].indexOf(li)); });

// ---- 提示 ----
let handMove;
function hideHand() {
  if (handMove) handMove.cancel();
  handMove = null;
  $('hand').hidden = true;
}
function point(el, times = 3) {
  hideHand();
  const box = el.getBoundingClientRect(), x = box.left + box.width * .42, y = box.top + box.height * .5;
  $('hand').hidden = false;
  handMove = $('hand').animate([{ transform: `translate(${x}px, ${y + 34 * u}px)` }, { transform: `translate(${x}px, ${y}px)`, offset: .45 }, { transform: `translate(${x}px, ${y}px) scale(.9)`, offset: .6 }, { transform: `translate(${x}px, ${y + 34 * u}px)` }], { duration: 1100, iterations: times, easing: 'ease-in-out' });
  handMove.onfinish = hideHand;
}
// 指出下一步：先選好要改的卡片，小手再指要按的按鈕
function showHint(times) {
  const h = Robot.hint(S.level, S.cards);
  if (!h) return null;
  const picked = h.do === 'change' || h.do === 'count' ? h.card : -1;
  if (picked !== S.picked) { S.picked = picked; drawLine(); }
  point(h.do === 'go' ? $('go') : h.do === 'count' ? $('stickers').querySelector(`[data-n="${h.n}"]`) : $('pad').querySelector(`[data-dir=${h.dir}]`), times);
  return h;
}
const guide = () => { if (GUIDED.includes(tag()) && canEdit()) showHint(Infinity); };
$('bulb').addEventListener('click', () => {
  if (!canEdit()) return;
  S.idle = performance.now();
  S.fails = 0;
  $('bulb').classList.remove('call');
  const h = showHint(3);
  if (!h) return;
  say(h.do === 'go' ? '排好了，按出發！' : h.do === 'count' ? `貼上數字${DIGITS[h.n]}！` : h.do === 'change' ? `這張換成${DIR[h.dir].zh}！` : `下一張，${DIR[h.dir].zh}！`);
});
// 一陣子沒動作：先再說一次任務，之後提醒可以按燈泡
setInterval(() => {
  if (!canEdit() || drag || document.hidden || S.nags >= 2) return;
  if (performance.now() - S.idle < 16000) return;
  S.idle = performance.now();
  S.nags++;
  if (S.nags === 1) { tellMission(); return; }
  $('bulb').classList.add('call');
  say('要幫忙嗎？按按看燈泡！');
}, 500);

// ---- 按鈕 ----
$('go').addEventListener('click', go);
$('erase').addEventListener('click', () => erase());
$('mission').addEventListener('click', () => { if (canEdit()) { S.idle = performance.now(); tellMission(); } });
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

// 圖片先載好，換表情時才不會閃一下
['robot-ok', 'robot-happy', 'robot-dizzy', 'robot-sleep', 'spark', 'pressedA', 'pressedB', ...Object.keys(DIR).map(d => `arrow-${d}`), ...Object.values(PLACES).flatMap(p => [`${p.friend}-ok`, `${p.friend}-happy`])].forEach(name => { image(name); });
// 放在遊戲合集裡才顯示回選單的連結，單獨發佈時沒有上一層
layout();
showTitle();
