// 兩款遊戲共用的畫面工具：存檔、畫面切換、紙牌元件、對話框。
const $ = id => document.getElementById(id);
const START_MONEY = 3000, MIN_BET = 10;
const fmt = n => n.toLocaleString('en-US');

// money 是「上一局結束時」的總代幣。中途關掉網頁，這一局就當作沒發生。
const fresh = () => ({ money: START_MONEY, bj: { n: 0, won: 0, net: 0 }, he: { n: 0, won: 0, net: 0, best: 0 } });
let save = fresh();
try { const s = JSON.parse(localStorage.getItem('adults.' + 'cards.save')); if (s && Number.isFinite(s.money)) save = { ...save, ...s }; } catch {}
const store = () => { try { localStorage.setItem('adults.' + 'cards.save', JSON.stringify(save)); } catch {} };
const showMoney = (n = save.money) => document.querySelectorAll('[data-money]').forEach(e => { e.textContent = fmt(n); });

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const button = (text, fn, cls, off) => { const b = el('button', cls, text); b.type = 'button'; b.disabled = !!off; b.addEventListener('click', fn); return b; };
const row = (...kids) => { const r = el('div', 'row'); r.append(...kids); return r; };
const suitSvg = s => `<svg aria-hidden="true"><use href="#s${s}"/></svg>`;
const COURT = { 9: 'jack', 10: 'queen', 11: 'king' };

// c 是牌的編號；null 是蓋著的牌。
function cardEl(c) {
  const e = el('div', 'card'); e.dataset.k = c ?? 'x'; e.setAttribute('role', 'img');
  if (c == null) { e.classList.add('back'); e.setAttribute('aria-label', '蓋著的牌'); return e; }
  const r = Cards.rank(c), s = Cards.suit(c);
  e.classList.toggle('red', s === 1 || s === 2); e.setAttribute('aria-label', Cards.label(c));
  e.innerHTML = `<b>${Cards.RANKS[r]}</b>${suitSvg(s)}${COURT[r] ? `<img src="img/${COURT[r]}.webp" alt="">` : suitSvg(s)}`;
  return e;
}
// 只更新有變的牌，新牌滑進來、蓋牌翻開。回傳新增幾張。
function showCards(box, cards) {
  let added = 0;
  while (box.children.length > cards.length) box.lastChild.remove();
  cards.forEach((c, i) => {
    const old = box.children[i], key = String(c ?? 'x');
    if (old?.dataset.k === key) return;
    const e = cardEl(c), flip = old?.dataset.k === 'x';
    e.classList.add(flip ? 'flip' : 'deal'); if (!flip) e.style.animationDelay = added++ * 90 + 'ms';
    if (old) old.replaceWith(e); else box.append(e);
  });
  return added;
}

// 換畫面或重新開始時 gen 會加一，舊的流程醒來就自己停下。
let gen = 0, speed = 1;
const STOP = Symbol('stop');
const wait = async ms => { const g = gen; await new Promise(r => setTimeout(r, ms * speed)); if (g !== gen) throw STOP; };
const flow = fn => { gen++; fn().catch(e => { if (e !== STOP) throw e; }); };

let current = null; // 目前這款遊戲：{ busy()、leaveText()、quit() }
function go(id) {
  gen++; for (const s of ['home', 'bj', 'he']) $(s).hidden = s !== id;
  if (id === 'home') { current = null; showMoney(); }
}
const open = id => { $(id).showModal(); $(id).scrollTop = 0; };
const ask = id => new Promise(r => { $(id).addEventListener('close', r, { once: true }); open(id); });
// 代幣不夠再玩一局時，免費補滿。
async function refill() {
  if (save.money >= 20) return;
  await ask('refill'); save.money = START_MONEY; store(); showMoney();
}

document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => open(b.dataset.open)));
document.querySelectorAll('[data-leave]').forEach(b => b.addEventListener('click', () => {
  if (!current.busy()) { current.quit(); go('home'); return; }
  $('leaveText').textContent = current.leaveText(); open('leave');
}));
$('leaveYes').addEventListener('click', () => { $('leave').close(); current?.quit(); go('home'); });
const soundBtn = document.querySelector('[data-sound]');
const soundText = () => { soundBtn.textContent = Sound.on ? '聲音開' : '聲音關'; };
soundBtn.addEventListener('click', () => { Sound.toggle(); soundText(); }); soundText();

const signed = n => (n > 0 ? '+' : '') + fmt(n);
$('openRecord').addEventListener('click', () => {
  const { bj, he } = save, line = (h, a, b) => `<tr><th>${h}</th><td class="n">${a}</td><td class="n">${b}</td></tr>`;
  $('stats').innerHTML = `<table><tbody>${line('', '21 點', '德州撲克')}${line('玩過', bj.n + ' 局', he.n + ' 局')}${line('贏過', bj.won + ' 局', he.won + ' 局')}${line('輸贏', signed(bj.net), signed(he.net))}${line('最大底池', '', he.best ? fmt(he.best) : '還沒有')}</tbody></table>`;
  open('record');
});
$('reset').addEventListener('click', () => { save = fresh(); store(); showMoney(); $('record').close(); });

for (const [name, cards] of [['皇家同花順', [48, 44, 40, 36, 32]], ['同花順', [29, 25, 21, 17, 13]], ['四條', [36, 37, 38, 39, 4]], ['葫蘆', [44, 45, 46, 20, 21]], ['同花', [50, 38, 26, 14, 2]], ['順子', [32, 29, 26, 23, 16]], ['三條', [20, 21, 22, 40, 7]], ['兩對', [48, 49, 28, 30, 5]], ['一對', [40, 41, 24, 14, 3]], ['高牌', [48, 37, 26, 15, 4]]]) {
  const d = el('div'), c = el('div', 'cards'); c.append(...cards.map(cardEl)); d.append(el('span', '', name), c); $('ranks').append(d);
}
$('allGames').hidden = !/\/cards(\/|$)/.test(location.pathname); // 單獨發布時沒有選單
showMoney();
