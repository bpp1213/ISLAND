// 畫面與操作。規則在 engine.js，劇本在 cases.js。
{
const $ = id => document.getElementById(id), app = $('app'), top_ = $('top'), stage = $('stage'), panel = $('panel'), tabs = $('tabs'), sheet = $('sheet');
const E = Engine, KEY = 'detective.v1';
let save = { cases: {}, best: {}, sound: true };
try { Object.assign(save, JSON.parse(localStorage.getItem('adults.' + KEY) || '{}')) } catch {}
const keep = () => { try { localStorage.setItem('adults.' + KEY, JSON.stringify(save)) } catch {} };
Sound.set(save.sound);
let C, S, tab = 'scene', place = 0, who = null, open = null, pick = {}, light = false, beam = [50, 52], run = 0;

const icon = { back: 'M15 5l-7 7 7 7', scene: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5L21 21', people: 'M4 5h16v11H11l-5 4v-4H4z', notes: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3', solve: 'M12 3a6 6 0 0 0-3.5 10.9V17h7v-3.1A6 6 0 0 0 12 3M9.5 21h5' };
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon[k]}"/></svg>`;
const img = (n, a = '') => `<img src="img/${n}.webp" alt="" ${a}>`;
const tag = k => `<b class="who" style="--c:${Cast[k][2]}">${Cast[k][0]}</b>`;
const face = (k, m = 'ok') => `<i class="face" style="background-image:url(img/${k}-${m}.webp)"></i>`;
const on = (root, sel, fn) => root.querySelectorAll(sel).forEach(b => b.addEventListener('click', ev => fn(b.dataset, b, ev)));
const view = v => { app.dataset.view = v; run++ };
const scrollTop = () => { const i = panel.querySelector('.in'); if (i) i.scrollTop = 0 };
const mins = n => n >= 60 ? Math.floor(n / 60) + ' 小時' + (n % 60 ? ' ' + n % 60 + ' 分' : '') : n + ' 分鐘';

/* ---------- 封面與案件 ---------- */
function title() {
  C = S = null; view('title'); shut();
  top_.innerHTML = tabs.innerHTML = '';
  stage.innerHTML = img('bg-office', 'class="bg"') + '<div class="rain"></div>' + img('title', 'class="logo"');
  stage.querySelector('.logo').alt = '深夜偵探社';
  panel.innerHTML = `<div class="in"><p class="lead">雨夜的電話，通常不是打錯的。<br>選一件案子，慢慢來，天亮前都還來得及。</p><div class="files">${Cases.map((c, i) => {
    const s = save.cases[c.id], b = save.best[c.id];
    const st = b != null ? `<em class="done">${E.ranks[E.rank(b)]}</em>` : s ? '<em>調查中</em>' : `<em class="new">${c.level}</em>`;
    return `<button class="file" data-i="${i}">${img('bg-' + c.cover)}<span><small>${c.no}</small><strong>${c.name}</strong>${st}</span></button>` }).join('')}</div>
    <div class="row links"><button data-a="help">怎麼玩</button><button data-a="snd">${save.sound ? '聲音開' : '聲音關'}</button>${/\/detective(\/|$)/.test(location.pathname) ? '<a href="../index.html">所有遊戲</a>' : ''}</div></div>`;
  on(panel, '.file', d => { Sound.fx('paper'); file(Cases[d.i]) });
  on(panel, '[data-a=help]', help);
  on(panel, '[data-a=snd]', (d, b) => { mute(); b.textContent = save.sound ? '聲音開' : '聲音關' });
}
const mute = () => { save.sound = !save.sound; Sound.set(save.sound); keep(); Sound.fx('tap') };
function file(c) {
  const s = save.cases[c.id], b = save.best[c.id];
  show(`<h2><small>${c.no}・${c.level}</small>${c.name}</h2>${img('bg-' + c.cover, 'class="wide"')}<p>${c.blurb}</p>
    <p class="fine">${b != null ? '最佳成績：' + E.ranks[E.rank(b)] + '，多花了 ' + mins(b) + '。' : '大約 15 分鐘。進度會自動記住，隨時可以離開。'}</p>
    <div class="row">${s ? '<button class="btn alt" data-a="new">重新開始</button><button class="btn" data-a="go">繼續調查</button>' : '<button class="btn" data-a="new">接下案子</button>'}</div>`);
  on(sheet, '[data-a=new]', () => begin(c)); on(sheet, '[data-a=go]', () => enter(c));
}
function help() {
  show(`<h2>怎麼玩</h2><ol class="how"><li><b>搜現場</b>拖動手電筒，點可疑的東西。</li><li><b>問口供</b>點一句話可以追問，也可以拿線索反駁。</li><li><b>抓矛盾</b>線索跟說法對不起來，謊話就會被拆穿。</li><li><b>拼真相</b>矛盾都解開之後，把真相拼成一句話。</li></ol>
    <p class="fine">拿錯線索會多花 10 分鐘，問阿滿提示 10 分鐘，推理錯誤 30 分鐘。時間只影響評價，不會失敗。</p><button class="btn" data-a="x">知道了</button>`);
  on(sheet, '[data-a=x]', shut);
}
function begin(c) { shut(); C = c; S = save.cases[c.id] = E.fresh(c); reset(); keep(); preload(); talk(c.intro.lines, c.intro.bg, () => { S.intro = true; keep(); go('scene') }, '跳過開場') }
function enter(c) { shut(); C = c; S = save.cases[c.id]; reset(); preload(); if (!S.intro) return begin(c); go('scene') }
const reset = () => { place = 0; who = open = null; pick = {}; light = false; beam = [50, 52] };
const preload = () => { for (const p of Object.keys(C.people)) for (const m of ['ok', 'sad', 'mad']) new Image().src = `img/${p}-${m}.webp`; C.scenes.forEach(s => new Image().src = `img/bg-${s.id}.webp`) };

/* ---------- 外框 ---------- */
function frame() {
  top_.innerHTML = `<button class="ib" data-a="back" aria-label="回到案件列表">${svg('back')}</button><div class="case"><strong>${C.name}</strong></div><time>${E.time(C, S)}</time><button class="man" data-a="hint" aria-label="問阿滿提示">${face('man')}<span>提示</span></button>`;
  on(top_, '[data-a=back]', title); on(top_, '[data-a=hint]', hint);
  const todo = C.scenes.reduce((n, s) => n + E.todo(C, S, s), 0), ask = Object.keys(C.people).reduce((n, p) => n + fresh(p), 0);
  tabs.innerHTML = [['scene', '現場', todo], ['people', '問話', ask], ['notes', '筆記', 0], ['solve', '推理', E.ready(C, S) ? '!' : 0]].map(([k, n, b]) => `<button data-t="${k}" ${tab === k ? 'aria-current="page"' : ''}>${svg(k)}<span>${n}</span>${b ? `<em>${b}</em>` : ''}</button>`).join('');
  on(tabs, '[data-t]', d => { Sound.fx('tap'); if (d.t === 'people') who = null; go(d.t) });
}
const fresh = p => E.lines(C, S, p).filter(x => !S.pressed.includes(x.id) && !E.solved(S, x)).length;
function go(t) { tab = t; open = null; ({ scene, people, notes, solve })[t](); }

/* ---------- 現場 ---------- */
function scene() {
  view('scene'); frame(); const sc = C.scenes[place], left = E.todo(C, S, sc);
  stage.innerHTML = `<div class="scene ${light ? 'lit' : ''}" style="--x:${beam[0]}%;--y:${beam[1]}%">${img('bg-' + sc.id)}<i class="dark"></i>${sc.spots.map((p, i) => {
    const seen = S.seen.includes(p.id), again = seen && p.more && E.has(S, p.more.need) && !E.has(S, p.more.gives), [x, y, w, h] = p.box;
    return `<button class="spot ${seen ? 'seen' : ''} ${again ? 'again' : ''}" data-i="${i}" style="left:${x / 9}%;top:${y / 10}%;width:${w / 9}%;height:${h / 10}%" aria-label="${seen ? p.name : '可疑的地方 ' + (i + 1)}"></button>` }).join('')}</div>`;
  panel.innerHTML = `<div class="in">${chips(C.scenes.map((s, i) => [s.name, E.todo(C, S, s), i === place]))}
    <p class="text">${sc.text}</p><p class="fine">${left ? `還有 ${left} 處沒看清楚。拖動手電筒，點可疑的地方。` : '這裡都看過了。點打勾的地方可以再看一次。'}</p>
    <button class="btn alt slim" data-a="light">${light ? '關燈，用手電筒' : '打開電燈'}</button></div>`;
  on(panel, '.chip', d => { Sound.fx('tap'); place = +d.i; beam = [50, 52]; scene() });
  on(panel, '[data-a=light]', () => { Sound.fx('tap'); light = !light; scene() });
  const box = stage.querySelector('.scene');
  const move = e => { const r = box.getBoundingClientRect(); beam = [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100].map(v => Math.max(0, Math.min(100, v))); box.style.setProperty('--x', beam[0] + '%'); box.style.setProperty('--y', beam[1] + '%') };
  let from = null, drag = false;
  box.onpointerdown = e => { from = [e.clientX, e.clientY]; drag = false; move(e) };
  box.onpointermove = e => { if (e.pointerType === 'mouse' || from) move(e); if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) drag = true };
  box.onpointerup = box.onpointercancel = () => { from = null };
  box.onclick = e => { const b = e.target.closest('.spot'); if (drag && e.detail) { drag = false; return } if (b) look(sc.spots[b.dataset.i], b); else { const f = panel.querySelector('.fine'); f.textContent = '這裡沒什麼特別的。' + (left ? `還有 ${left} 處沒看清楚。` : '') } };
}
const chips = a => `<div class="chips">${a.map(([n, c, cur], i) => `<button class="chip" data-i="${i}" ${cur ? 'aria-pressed="true"' : ''}>${n}${c ? `<em>${c}</em>` : ''}</button>`).join('')}</div>`;
function look(p) {
  const r = E.look(C, S, p); keep(); Sound.fx(r.got.length ? 'clue' : 'paper');
  const k = r.got.at(-1) || (p.more && E.has(S, p.more.gives) ? p.more.gives : p.gives);
  const [x, y, w, h] = p.box;
  const pic = k ? img(`ev-${C.id}-${k}`, 'class="wide"') : `<div class="wide crop" style="background-image:url(img/bg-${C.scenes[place].id}.webp);background-position:${Math.max(0, Math.min(100, (x + w / 2 - 225) / 4.5))}% ${Math.max(0, Math.min(100, (y + h / 2 - 170) / 6.6))}%"></div>`;
  const act = r.act && !E.has(S, p.more.gives);
  show(`<h2>${r.got.length ? '<small>新線索</small>' : ''}${r.got.length ? C.clues[r.got.at(-1)].n : p.name}</h2>${pic}<p>${r.text}</p>${act ? '<p class="count" hidden></p>' : ''}<button class="btn" data-a="${act ? 'act' : 'x'}">${act ? '把分針撥到整點' : r.got.length ? '記進筆記' : '繼續找'}</button>`, scene);
  on(sheet, '[data-a=x]', () => { shut(); }); if (act) on(sheet, '[data-a=act]', (d, b) => strike(p, b));
}
function strike(p, b) { // 掛鐘敲十一下
  const el = sheet.querySelector('.count'), my = ++run; let n = 0; b.disabled = true; b.textContent = '聽它敲……'; el.hidden = false;
  const tick = () => { if (my !== run) return; n++; Sound.fx('dong'); el.textContent = n; el.classList.remove('beat'); void el.offsetWidth; el.classList.add('beat');
    if (n < 11) return setTimeout(tick, 620);
    setTimeout(() => { if (my !== run) return; E.add(S, p.more.gives); keep(); gain([p.more.gives], scene, '十一下。可是九點四十的下一次，應該敲十下。') }, 1100) };
  tick();
}

/* ---------- 對話 ---------- */
function talk(lines, bg, done, skip) {
  view('talk'); top_.innerHTML = `<div class="case"><strong>${C.name}</strong></div>${skip ? `<button class="skip">${skip}</button>` : ''}`; tabs.innerHTML = '';
  stage.innerHTML = img('bg-' + bg, 'class="bg"') + '<div class="cast"></div>'; const cast = stage.querySelector('.cast'); let i = -1, shown = '', over = false;
  const end = () => { if (!over) { over = true; stage.onclick = null; done() } };
  const next = () => { if (over) return; if (++i >= lines.length) return end(); const [k, m, t] = lines[i].split('|'); if (i) Sound.fx('tap');
    if (k && k !== 'me') { const n = `${k}-${m || 'ok'}`; if (n !== shown) { cast.innerHTML = img(n); if (shown.split('-')[0] !== k) cast.firstChild.className = 'pop'; shown = n } cast.classList.remove('dim') } else cast.classList.add('dim');
    panel.innerHTML = `<div class="in">${k ? tag(k) : ''}<p class="line ${k ? '' : 'say'}">${t}</p></div><button class="next">${i === lines.length - 1 ? '好' : '繼續'}</button>`;
    panel.querySelector('.next').onclick = next; panel.querySelector('.in').onclick = next; panel.querySelector('.next').focus({ preventScroll: true }) };
  stage.onclick = next; const s = top_.querySelector('.skip'); if (s) s.onclick = end; next();
}
function gain(got, then, note) {
  if (!got.length) return then(); const k = got[0], q = C.clues[k]; Sound.fx('clue');
  show(`<h2><small>新線索</small>${q.n}</h2>${pic(k)}${note ? `<p>${note}</p>` : ''}<p>${q.d}</p><button class="btn" data-a="x">記進筆記</button>`, () => gain(got.slice(1), then)); on(sheet, '[data-a=x]', shut);
}
const pic = (k, c = 'wide') => { const q = C.clues[k]; return q.img ? img(`ev-${C.id}-${k}`, `class="${c}"`) : `<div class="${c} said" style="--c:${Cast[q.who][2]};background-image:url(img/${q.who}-ok.webp)"></div>` };

/* ---------- 問話 ---------- */
function people() {
  if (who) return person(); view('people'); frame(); stage.innerHTML = '';
  panel.innerHTML = `<div class="in"><h2>要找誰談？</h2><div class="cards">${Object.keys(C.people).map(p => { const n = fresh(p); return `<button class="card" data-p="${p}">${face(p)}<span><strong>${Cast[p][0]}</strong><small>${Cast[p][1]}</small></span>${n ? `<em>${n} 句沒追問</em>` : '<em class="ok">都問過了</em>'}</button>` }).join('')}</div></div>`;
  on(panel, '.card', d => { Sound.fx('tap'); who = d.p; open = null; person() });
}
function person(mood = 'ok') {
  view('person'); frame(); const st = E.lines(C, S, who);
  stage.innerHTML = img('bg-' + C.people[who].bg, 'class="bg"') + `<div class="cast">${img(who + '-' + mood)}</div><button class="other">換個人問</button>`;
  panel.innerHTML = `<div class="in"><div class="name">${tag(who)}<small>${Cast[who][1]}</small></div>${st.map(x => { const ok = E.solved(S, x), done = S.pressed.includes(x.id);
    return `<div class="st ${ok ? 'broken' : ''} ${open === x.id ? 'open' : ''}"><button class="say" data-s="${x.id}" aria-expanded="${open === x.id}"><span>${x.t}</span>${ok ? '<em>已拆穿</em>' : done ? '<em class="ok">問過</em>' : ''}</button>${open === x.id ? `<div class="row"><button class="btn alt" data-a="press">${done ? '再追問' : '追問'}</button>${ok ? '' : '<button class="btn" data-a="show">拿線索反駁</button>'}</div>` : ''}</div>` }).join('')}<p class="fine">點一句話，可以追問，也可以拿線索反駁。</p></div>`;
  stage.querySelector('.other').onclick = () => { Sound.fx('tap'); who = null; people() };
  on(panel, '.say', d => { Sound.fx('tap'); open = open === d.s ? null : d.s; const y = panel.querySelector('.in').scrollTop; person(); const el = panel.querySelector('.in'); el.scrollTop = y; const o = panel.querySelector('.st.open'); if (o) o.scrollIntoView({ block: 'nearest' }) });
  const cur = st.find(x => x.id === open);
  on(panel, '[data-a=press]', () => { const r = E.press(C, S, cur); keep(); Sound.fx('paper'); talk(r.lines, C.people[who].bg, () => { open = null; gain(r.got, () => wrap(person)) }) });
  on(panel, '[data-a=show]', () => choose(cur));
}
// 條件剛好湊齊時，阿滿提醒一次
function wrap(then) { if (S.told || !E.ready(C, S)) return then(); S.told = true; keep(); talk(['man|happy|偵探，矛盾都解開了。', 'man|ok|到「推理」那一頁，把真相拼出來吧。'], C.people[who].bg, () => go('solve')) }
const no = ['這跟我說的有什麼關係？', '嗯……我不懂你想說什麼。', '你是不是拿錯了？'];
function choose(st) {
  const ks = E.notes(C, S); if (!ks.length) { show('<h2>還沒有線索</h2><p>先去現場看看，或追問其他人。</p><button class="btn" data-a="x">好</button>'); return on(sheet, '[data-a=x]', shut) }
  let sel = null; show(`<div class="quote">${tag(who)}「${st.t}」</div><h3>哪一個線索，跟這句話對不起來？</h3><div class="grid">${ks.map(k => `<button class="clue" data-k="${k}">${pic(k, 'thumb')}<span>${C.clues[k].n}</span></button>`).join('')}</div><div class="foot"><p class="fine">先點一個線索。</p><div class="row"><button class="btn alt" data-a="x">先不要</button><button class="btn" data-a="ok" disabled>就是這個</button></div></div>`);
  on(sheet, '.clue', (d, b) => { Sound.fx('tap'); sel = d.k; sheet.querySelectorAll('.clue').forEach(c => c.setAttribute('aria-pressed', c === b)); sheet.querySelector('.foot p').textContent = C.clues[sel].d; sheet.querySelector('[data-a=ok]').disabled = false });
  on(sheet, '[data-a=x]', shut);
  on(sheet, '[data-a=ok]', () => { shut(); const r = E.present(C, S, st, sel), bg = C.people[who].bg; keep();
    if (r.kind === 'hit') { Sound.fx('hit'); view('talk'); stage.innerHTML = img('bg-' + bg, 'class="bg"') + `<div class="cast">${img(who + '-mad')}</div><div class="slam">矛盾！</div>`; panel.innerHTML = tabs.innerHTML = ''; const my = run; setTimeout(() => my === run && talk(r.lines, bg, () => { open = null; gain(r.got, () => wrap(() => person('sad'))) }), 1100) }
    else { Sound.fx(r.kind === 'miss' ? 'miss' : 'paper'); const l = r.kind === 'miss' ? [`${who}|ok|${no[S.used / 10 % 3]}`, 'man|ok|好像不是這個。我們又多花了十分鐘。'] : [...r.lines, 'man|ok|方向好像有點對，可是還不夠。再找找更直接的。']; talk(l, bg, () => { person() }) } });
}

/* ---------- 筆記 ---------- */
function notes() {
  view('notes'); frame(); stage.innerHTML = ''; const ks = E.notes(C, S), all = Object.keys(C.clues).length;
  const grid = a => a.length ? `<div class="grid">${a.map(k => `<button class="clue" data-k="${k}">${pic(k, 'thumb')}<span>${C.clues[k].n}</span></button>`).join('')}</div>` : '<p class="fine">還沒有。</p>';
  panel.innerHTML = `<div class="in"><h2>辦案筆記<small class="r">${ks.length} / ${all}</small></h2><h3>現場找到的</h3>${grid(ks.filter(k => C.clues[k].img))}<h3>別人說的</h3>${grid(ks.filter(k => C.clues[k].who))}</div>`;
  on(panel, '.clue', d => { Sound.fx('paper'); const q = C.clues[d.k]; show(`<h2>${q.n}</h2>${pic(d.k)}<p>${q.d}</p>${q.who ? `<p class="fine">${Cast[q.who][0]}說的。</p>` : ''}<button class="btn" data-a="x">收起來</button>`); on(sheet, '[data-a=x]', shut) });
}

/* ---------- 推理 ---------- */
function solve() {
  view('solve'); frame(); stage.innerHTML = ''; const F = C.finale, br = Object.keys(C.breaks), n = br.filter(b => E.has(S, b)).length;
  if (!E.ready(C, S)) {
    const near = n === br.length;
    panel.innerHTML = `<div class="in"><h2>還不能下結論</h2><p class="text">${near ? '謊話都拆穿了，可是還漏掉一個關鍵說法。再找人追問看看。' : '還有人的說法跟線索對不起來。把矛盾都拆穿，真相才拼得起來。'}</p><div class="meter" role="img" aria-label="拆穿 ${n} 個，共 ${br.length} 個">${br.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div><p class="fine">已經拆穿 ${n} 個，共 ${br.length} 個矛盾。</p><button class="btn" data-a="go">回去問話</button></div>`;
    return on(panel, '[data-a=go]', () => { who = null; go('people') }) }
  const full = Object.keys(F.slots).every(k => pick[k] != null);
  panel.innerHTML = `<div class="in"><h2>${F.ask}</h2><p class="truth">${F.text.replace(/\{(\w+)\}([，。]?)/g, (_, k, end) => `<span class="nb"><button class="blank ${pick[k] != null ? 'set' : ''}" data-k="${k}">${pick[k] != null ? F.slots[k].o[pick[k]] : F.slots[k].n}</button>${end}</span>`)}</p><p class="fine" id="res">點空格選答案。需要的話，可以先回筆記再看一次線索。</p><button class="btn" data-a="ok" ${full ? '' : 'disabled'}>這就是真相</button></div>`;
  on(panel, '.blank', d => { Sound.fx('tap'); const s = F.slots[d.k]; show(`<h2>${s.n}？</h2><div class="opts">${s.o.map((o, i) => `<button class="opt" data-i="${i}" ${pick[d.k] === i ? 'aria-pressed="true"' : ''}>${o}</button>`).join('')}</div>`); on(sheet, '.opt', o => { Sound.fx('paper'); pick[d.k] = +o.i; shut(); solve() }) });
  on(panel, '[data-a=ok]', () => { const r = E.deduce(C, S, pick);
    if (!r.win) { Sound.fx('miss'); keep(); solve(); const e = $('res'); e.className = 'verdict'; e.innerHTML = `<b>${r.all} 格裡對了 ${r.ok} 格。</b>又過了 30 分鐘，再想想看。`; return }
    const b = save.best[C.id]; save.best[C.id] = b == null ? S.used : Math.min(b, S.used); const used = S.used; delete save.cases[C.id]; keep();
    Sound.fx('win'); talk(C.ending.lines, C.ending.bg, () => report(used)) });
}
function report(used) {
  view('end'); const c = C, i = Cases.indexOf(c), nx = Cases[i + 1], r = E.rank(used); tabs.innerHTML = ''; top_.innerHTML = `<div class="case"><strong>${c.name}</strong></div>`;
  stage.innerHTML = img('bg-' + c.cover, 'class="bg"') + '<div class="stamp">破案</div>';
  panel.innerHTML = `<div class="in"><h2><small>這次的評價</small>${E.ranks[r]}</h2><p class="fine">${used ? '多花了 ' + mins(used) + '。' + (r < 3 ? '20 分鐘以內就是名偵探。' : '') : '沒有多花一分鐘，太厲害了。'}</p><h3>那天晚上</h3><ol class="time">${c.ending.truth.map(([t, x]) => `<li><b>${t}</b><span>${x}</span></li>`).join('')}</ol><p class="last">${c.ending.last}</p><div class="row"><button class="btn alt" data-a="home">回偵探社</button>${nx ? '<button class="btn" data-a="next">看下一件</button>' : ''}</div></div>`;
  on(panel, '[data-a=home]', title); on(panel, '[data-a=next]', () => { title(); file(nx) });
}

/* ---------- 提示與彈出紙張 ---------- */
function hint() {
  const h = E.hintAt(C, S), key = h.until || 'end', n = S.hints[key] || 0; Sound.fx('tap');
  const body = a => `<div class="hint">${face('man', 'happy')}<div>${a.length ? a.map(t => `<p>${t}</p>`).join('') : '<p>卡住了嗎？要不要聽聽我的想法？</p>'}</div></div>`;
  const draw = () => { const m = S.hints[key] || 0; show(`<h2>問阿滿</h2>${body(h.t.slice(0, m))}<div class="row"><button class="btn ${m < h.t.length ? 'alt' : ''}" data-a="x">${m ? '我知道了' : '先自己想'}</button>${m < h.t.length ? `<button class="btn" data-a="ask">${m ? '講清楚一點' : '給我方向'}<small>多花 10 分鐘</small></button>` : ''}</div>`); on(sheet, '[data-a=x]', shut); on(sheet, '[data-a=ask]', () => { E.hint(C, S); keep(); Sound.fx('paper'); top_.querySelector('time').textContent = E.time(C, S); draw() }) };
  draw();
}
let after = null, back = null;
function show(html, then) { if (sheet.hidden) back = document.activeElement; after = then || null; sheet.innerHTML = `<div role="dialog" aria-modal="true" tabindex="-1">${html}</div>`; sheet.hidden = false; sheet.firstChild.focus({ preventScroll: true }) }
function shut() { if (sheet.hidden) return; sheet.hidden = true; sheet.innerHTML = ''; run++; const f = after; after = null; if (f) f(); else if (back && back.isConnected) back.focus({ preventScroll: true }) }
sheet.addEventListener('click', e => { if (e.target === sheet) shut() });
addEventListener('keydown', e => { if (e.key === 'Escape') shut() });
title();
}
