// 多孩子（1～4 位）檢查：node tests/kids.test.js（需要 Playwright）
// 舊資料遷移、孩子管理、依模式切換學習島／著色圖、1 位與 3～4 位的對戰和交易、?beta=1 隔離。
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace('gw.oncontextmenu=e=>e.preventDefault();', 'gw.oncontextmenu=e=>e.preventDefault();window.TT={get S(){return S},KIDS,PRE,WL,W,enterKid,goHome,renderSet,openMod,closeMods,openBank,FAk,tIn,picOk,PICS,get cloudOn(){return cloudOn},KEY,get CK(){return CK},BETA,get cur(){return cur},get DU(){return DU},get BK(){return BK},get TR(){return TR},get CL(){return CL}};');
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/' || u === '/index.html') { s.writeHead(200, { 'Content-Type': 'text/html' }); return s.end(html) }
  const f = path.join(root, u); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end() }
  s.writeHead(200); fs.createReadStream(f).pipe(s);
});
let pass = 0, fail = 0;
const check = (n, ok, info) => { ok ? pass++ : fail++; console.log(`  ${ok ? '✔' : '✘'} ${n}${ok || info === undefined ? '' : '  → ' + JSON.stringify(info)}`) };
// 舊版存檔：alvin／lulu 沒有 mode、avatar
const OLD = { minutes: 15, voice: 'en', kids: {
  alvin: { name: 'Alvin', pet: 'dog', stars: 40, earned: 120, best: {}, owned: [], date: '', left: 0, art: [{ id: 1, p: 'cat2', f: {} }] },
  lulu: { name: 'LuLu', pet: 'cat', stars: 12, earned: 30, best: {}, owned: [], date: '', left: 0 } } };

const LEGACY=()=>{const k=/beta=1/.test(location.search)?'islandGame.v1.beta':'islandGame.v1';if(!localStorage.getItem(k)&&!sessionStorage.getItem('blank'))localStorage.setItem(k,JSON.stringify({minutes:10,kids:{alvin:{name:'Alvin',mode:'school',avatar:'boy',pet:null,stars:0,earned:0,best:{},owned:[],date:'',left:0},lulu:{name:'LuLu',mode:'preschool',avatar:'girl',pet:null,stars:0,earned:0,best:{},owned:[],date:'',left:0}}}))};/* 舊裝置：已經有 Alvin、LuLu（新裝置現在是空白開始） */
(async () => {
  await new Promise(r => srv.listen(0, r)); const URL0 = `http://localhost:${srv.address().port}/index.html`;
  const b = await chromium.launch(); const errs = [];
  const page = async (url, seed) => {
    const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: 'block' });
    if (!seed) await ctx.addInitScript(LEGACY);
    if (seed) await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('islandGame.v1', s); sessionStorage.setItem('seeded', 1) } }, JSON.stringify(seed));
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForTimeout(500); return p;
  };
  const ev = (p, f, a) => p.evaluate(f, a);
  const click = async (p, sel) => { await p.click(sel); await p.waitForTimeout(120) };

  console.log('1. 舊資料遷移');
  let p = await page(URL0, OLD);
  let r = await ev(p, () => ({ a: [TT.S.kids.alvin.mode, TT.S.kids.alvin.avatar], l: [TT.S.kids.lulu.mode, TT.S.kids.lulu.avatar], keys: TT.KIDS(), stars: TT.S.kids.alvin.stars, art: (TT.S.kids.alvin.art || []).length }));
  check('alvin → 學齡、男孩', r.a.join() === 'school,boy', r.a);
  check('lulu → 幼兒、女孩', r.l.join() === 'preschool,girl', r.l);
  check('key 不變、星星和畫冊都在', r.keys.join() === 'alvin,lulu' && r.stars === 40 && r.art === 1, r);
  r = await ev(p, () => { TT.enterKid('alvin'); const a = { n: TT.WL('alvin').filter(w => !['fun', 'pop'].includes(w.k)).length, th: document.body.dataset.th, pre: document.body.dataset.pre, pics: TT.PICS.filter(x => TT.picOk(x, 'alvin')).map(x => x[3] || 0) };
    TT.goHome(); TT.enterKid('lulu'); const l = { n: TT.WL('lulu').filter(w => !['fun', 'pop'].includes(w.k)).length, th: document.body.dataset.th, pre: document.body.dataset.pre, pics: TT.PICS.filter(x => TT.picOk(x, 'lulu')).map(x => x[3] || 0) }; TT.goHome(); return { a, l } });
  check('學齡：6 座學習島、藍色主題、精緻著色圖', r.a.n === 6 && r.a.th === 'boy' && !r.a.pre && r.a.pics.every(x => x === 0), r.a);
  check('幼兒：5 座學習島、粉紅主題、大按鈕、簡單著色圖', r.l.n === 5 && r.l.th === 'girl' && r.l.pre === '1' && r.l.pics.every(x => x === 2), r.l);

  console.log('2. 家長設定：新增孩子、改名字、模式、頭像');
  await ev(p, () => { TT.renderSet(); TT.openMod('set') });
  await click(p, '#kAdd'); await click(p, '#kAdd');
  r = await ev(p, () => TT.KIDS());
  check('新增 2 位，共 4 位', r.length === 4, r);
  check('新 id 是 kid_xxxx', r.slice(2).every(id => /^kid_[a-z0-9]{4}$/.test(id)), r);
  check('滿 4 位後「新增孩子」按鈕消失', !(await p.$('#kAdd')));
  const k3 = r[2], k4 = r[3];
  await p.fill(`[data-kn="${k3}"]`, '小寶'); await p.press(`[data-kn="${k3}"]`, 'Tab'); await p.waitForTimeout(100);
  await click(p, `[data-km="${k3}:preschool"]`); await click(p, `[data-ka="${k3}:pet"]`);
  r = await ev(p, k => ({ ...TT.S.kids[k] }), k3);
  check('名字、幼兒模式、寵物頭像都存起來', r.name === '小寶' && r.mode === 'preschool' && r.avatar === 'pet', [r.name, r.mode, r.avatar]);
  r = await ev(p, k => { TT.S.kids[k].pet = 'rabbit'; TT.closeMods(); TT.enterKid(k); const o = { th: document.body.dataset.th, pre: document.body.dataset.pre, n: TT.WL(k).length }; TT.goHome(); return o }, k3);
  check('寵物頭像 → 綠色主題、幼兒島', r.th === 'pet' && r.pre === '1' && r.n === 7, r);
  check('寵物頭像的家長確認預設開啟（幼兒）', await ev(p, k => { TT.renderSet(); return !!document.querySelector(`[data-tg="${k}"].on`) }, k3));
  await ev(p, () => TT.closeMods());

  console.log('3. 4 位孩子：首頁、對戰選人');
  r = await ev(p, () => ({ cards: document.querySelectorAll('#kids .kid').length, duel: !document.getElementById('duelBtn').hidden }));
  check('首頁 4 張卡、對戰按鈕在', r.cards === 4 && r.duel, r);
  await click(p, '#duelBtn');
  check('先問同一台或用兩台', await ev(p, () => !!document.getElementById('nSame')));
  await click(p, '#nSame');
  r = await ev(p, () => ({ on: document.getElementById('kPick').classList.contains('on'), n: document.querySelectorAll('#kPickBody .kpb').length, dis: [...document.querySelectorAll('#kPickBody .kpb:disabled')].map(x => x.dataset.kp) }));
  check('跳出選人視窗，4 個頭像', r.on && r.n === 4, r);
  check('還沒選寵物的不能選', r.dis.length === 1 && r.dis[0] === k4, r.dis);
  await click(p, `[data-kp="${k3}"]`); await click(p, '[data-kp="alvin"]');
  r = await ev(p, () => ({ ids: TT.DU.ids, lanes: TT.DU.lanes.map(l => [l.id, l.L]), scr: document.querySelector('.scr.on').id }));
  check('對戰的是選的兩位（小寶用幼兒難度）', r.scr === 'duel' && r.ids.join() === `${k3},alvin` && r.lanes[0][1] === true && r.lanes[1][1] === false, r);
  await ev(p, () => TT.goHome()); await p.waitForTimeout(200);

  console.log('4. 4 位孩子：交換／送禮選對象、信箱顯示寄件人');
  await ev(p, () => { TT.enterKid('alvin'); TT.FAk('alvin').inv.carrot = 6; TT.openBank('mail') });
  await click(p, '[data-new="gift"]');
  check('送禮先選對象（3 位可選）', await ev(p, () => document.getElementById('kPick').classList.contains('on') && document.querySelectorAll('#kPickBody .kpb').length === 3));
  await click(p, `[data-kp="${k3}"]`);
  r = await ev(p, () => ({ to: TT.TR.to, h: document.querySelector('#bTrBody h3').textContent }));
  check('送禮對象是小寶', r.to === k3 && r.h.includes('小寶'), r);
  await ev(p, () => TT.closeMods());
  await click(p, '[data-new="trade"]'); await click(p, `[data-kp="${k3}"]`);
  await click(p, '#bTrBody [data-s="g:carrot:1"]'); await click(p, '#trGo');
  r = await ev(p, k => TT.FAk('alvin').out.map(x => x.to), k3);
  check('交換單寄給小寶', r.join() === k3, r);
  r = await ev(p, k => { TT.goHome(); TT.enterKid(k); TT.openBank('mail'); return { inc: TT.tIn().map(x => x.from), txt: document.getElementById('bBody').textContent } }, k3);
  check('小寶的信箱：寄件人是 Alvin', r.inc.join() === 'alvin' && r.txt.includes('Alvin 給你'), r.inc);
  await ev(p, () => document.querySelector('[data-acc]').click()); await p.waitForTimeout(150);
  if (await ev(p, () => document.getElementById('gate').classList.contains('on'))) { // 幼兒模式預設要家長確認
    const q = await ev(p, () => document.getElementById('gateQ').textContent); const [x, y] = q.match(/\d+/g).map(Number);
    for (const d of String(x * y)) await click(p, `#pad [data-x="${d}"]`); await click(p, '#pad [data-x="OK"]');
  }
  r = await ev(p, k => ({ got: TT.FAk(k).inv.carrot || 0, out: TT.FAk('alvin').out.length }), k3);
  check('小寶答應交換：拿到紅蘿蔔、交換單消失', r.got === 1 && r.out === 0, r);

  console.log('5. 刪除孩子（要按兩次），剩 1 位');
  await ev(p, () => { TT.goHome(); TT.renderSet(); TT.openMod('set') });
  await click(p, `[data-kd="${k4}"]`);
  check('按一次只問「確定？」', (await ev(p, () => TT.KIDS().length)) === 4 && /確定刪除/.test(await p.textContent(`[data-kd="${k4}"]`)));
  await click(p, `[data-kd="${k4}"]`);
  check('按第二次才刪除', (await ev(p, () => TT.KIDS().length)) === 3);
  for (const id of [k3, 'lulu']) { await click(p, `[data-kd="${id}"]`); await click(p, `[data-kd="${id}"]`) }
  r = await ev(p, () => ({ ids: TT.KIDS(), del: !!document.querySelector('[data-kd]'), gone: Object.keys(TT.S.gone || {}).length }));
  check('剩 1 位時仍有刪除按鈕（可以刪到空白，要按兩次）', r.ids.join() === 'alvin' && r.del, r);
  check('刪除紀錄 3 筆（同步時不會被加回來）', r.gone === 3, r);
  await ev(p, () => TT.closeMods());
  r = await ev(p, () => ({ duel: document.getElementById('duelBtn').hidden, one: document.getElementById('kids').classList.contains('n1') }));
  check('只有 1 位：對戰按鈕還在（可以用兩台對戰）', !r.duel && r.one, r);
  await click(p, '#duelBtn');
  check('只有 1 位：按對戰直接進家長確認', await ev(p, () => document.getElementById('gate').classList.contains('on')));
  await ev(p, () => TT.closeMods());
  r = await ev(p, () => { TT.enterKid('alvin'); TT.openBank('mail'); return { tabs: [...document.querySelectorAll('#bTabs .btab')].map(x => x.dataset.tab), tab: TT.BK.tab } });
  check('只有 1 位：銀行沒有交易信箱', r.tabs.join() === 'pig' && r.tab === 'pig', r);
  await ev(p, () => TT.goHome());
  await p.context().close();

  console.log('6. ?beta=1 測試版');
  p = await page(URL0 + '?beta=1');
  r = await ev(p, () => ({ beta: TT.BETA, key: TT.KEY, ck: TT.CK, cloud: TT.cloudOn(), badge: !!document.querySelector('.beta') }));
  check('存檔鍵名加 .beta', r.key === 'islandGame.v1.beta' && r.ck === 'islandGame.cloud.beta', r);
  check('雲端同步關閉、畫面有「測試版」標示', r.beta && !r.cloud && r.badge, r);
  await ev(p, () => { TT.S.kids.alvin.stars = 99; localStorage.setItem('islandGame.v1.beta', JSON.stringify(TT.S)) });
  r = await ev(p, () => localStorage.getItem('islandGame.v1'));
  check('正式存檔沒有被寫到', r === null, r && r.slice(0, 60));
  await p.goto(URL0); await p.waitForTimeout(400);
  check('重新整理（沒帶參數）仍是測試版', await ev(p, () => TT.BETA));
  await p.goto(URL0 + '?beta=0'); await p.waitForTimeout(400);
  check('?beta=0 回到正式版', await ev(p, () => !TT.BETA && TT.KEY === 'islandGame.v1'));

  console.log('7. 新裝置空白開始＋換帳號保護');
  const ctx7 = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: 'block' });
  await ctx7.addInitScript(() => { sessionStorage.setItem('blank', '1'); if (window.speechSynthesis) window.speechSynthesis.speak = () => {} });
  const users = { 'a@x.tw': 'u1', 'b@x.tw': 'u2' }, rows = { u2: { data: { kids: { k9: { name: 'Zoe', mode: 'preschool', avatar: 'girl', pet: 'cat', stars: 5, earned: 9, best: {}, owned: [], date: '', left: 0 } } }, rev: 1 } };
  await ctx7.route('https://udnlqtlnbisvqopwbzqx.supabase.co/**', async rt => {
    const q = rt.request(), u = new URL(q.url()), who = ((q.headers().authorization || '').match(/tok-(\w+)/) || [])[1], body = q.postData() ? JSON.parse(q.postData()) : null;
    const J = (o, st = 200) => rt.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname === '/auth/v1/token') { const id = users[body.email]; return id ? J({ access_token: 'tok-' + id, refresh_token: 'r-' + id, expires_in: 3600, user: { id, email: body.email } }) : J({ error_description: 'bad' }, 400) }
    if (u.pathname === '/rest/v1/family_state') {
      if (q.method() === 'GET') return J(rows[who] ? [rows[who]] : []);
      if (q.method() === 'POST') { rows[who] = { data: body.data, rev: 1 }; return rt.fulfill({ status: 201, body: '' }) }
      if (q.method() === 'PATCH') { rows[who] = { data: body.data, rev: body.rev }; return J([rows[who]]) }
    }
    return J({}, 404);
  });
  p = await ctx7.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL0); await p.waitForTimeout(500);
  const gate = async () => { const t = await p.textContent('#gateQ'), [x, y] = t.match(/\d+/g).map(Number); for (const d of String(x * y)) await click(p, `#pad [data-x="${d}"]`); await click(p, '#pad [data-x="OK"]') };
  r = await ev(p, () => ({ n: TT.KIDS().length, cards: document.querySelectorAll('#kids .kid').length, add: !!document.querySelector('#wAdd'), login: !!document.querySelector('#wLogin'), duel: document.getElementById('duelBtn').hidden }));
  check('新裝置沒有任何孩子，只有歡迎卡', r.n === 0 && r.cards === 0 && r.add && r.login && r.duel, r);
  await click(p, '#wAdd');
  check('新增第一個孩子要先過家長數學題', await ev(p, () => document.getElementById('gate').classList.contains('on')));
  await gate(); await p.waitForTimeout(200);
  r = await ev(p, () => ({ set: document.getElementById('set').classList.contains('on'), ids: TT.KIDS(), foc: document.activeElement && document.activeElement.dataset.kn }));
  check('過關後打開設定、多一位孩子、游標在名字欄', r.set && r.ids.length === 1 && r.foc === r.ids[0], r);
  await p.fill(`[data-kn="${r.ids[0]}"]`, 'Mia'); await p.dispatchEvent(`[data-kn="${r.ids[0]}"]`, 'change'); await p.waitForTimeout(150);
  await ev(p, () => { TT.closeMods(); TT.goHome() });
  r = await ev(p, () => [...document.querySelectorAll('#kids .kid strong')].map(x => x.textContent));
  check('首頁出現 Mia', r.join() === 'Mia', r);
  const login = async em => { await ev(p, () => { TT.renderSet(); TT.openMod('set') }); await p.fill('#clEmail', em); await p.fill('#clPw', 'pw'); await click(p, '#clLogin'); await p.waitForTimeout(500) };
  await login('a@x.tw');
  check('第一次登入、這台有孩子 → 先問要不要帶進去', await ev(p, () => !!document.querySelector('#clKeep') && !TT.cloudOn()));
  await click(p, '#clKeep'); await p.waitForTimeout(600);
  r = await ev(p, () => ({ on: TT.cloudOn(), uid: TT.CL.uid }));
  check('選「帶進去」：登入成功，Mia 上傳到 a 帳號', r.on && r.uid === 'u1' && Object.values(rows.u1.data.kids).map(k => k.name).join() === 'Mia', { r, u1: rows.u1 });
  await click(p, '#clOut');
  check('登出後記得上一個帳號', await ev(p, () => TT.CL.prevUid === 'u1' && !TT.cloudOn()));
  await login('b@x.tw');
  check('換成 b 帳號 → 跳出保護提示', await ev(p, () => !!document.querySelector('#clFresh') && /跟上次不一樣/.test(document.querySelector('.cloudask').textContent)));
  await click(p, '#clCancel');
  check('按取消：沒有登入，資料不動', await ev(p, () => !TT.cloudOn() && TT.KIDS().map(id => TT.S.kids[id].name).join() === 'Mia'));
  await login('b@x.tw'); await click(p, '#clFresh'); await p.waitForTimeout(600);
  r = await ev(p, () => ({ on: TT.cloudOn(), uid: TT.CL.uid, names: TT.KIDS().map(id => TT.S.kids[id].name), bak: !!localStorage.getItem(TT.KEY + '.bak'), rest: !!document.querySelector('#clRest') }));
  check('選「不要帶進去」：這台換成 b 帳號的 Zoe，Mia 先備份', r.on && r.uid === 'u2' && r.names.join() === 'Zoe' && r.bak && r.rest, r);
  check('b 帳號雲端沒有被塞進 Mia', !JSON.stringify(rows.u2).includes('Mia'), rows.u2);
  await click(p, '#clRest');
  check('還原要按兩次', await ev(p, () => TT.KIDS().map(id => TT.S.kids[id].name).join() === 'Zoe'));
  await click(p, '#clRest');
  r = await ev(p, () => ({ on: TT.cloudOn(), prev: TT.CL.prevUid, names: TT.KIDS().map(id => TT.S.kids[id].name), bak: !!localStorage.getItem(TT.KEY + '.bak') }));
  check('還原：登出雲端、Mia 回來、備份清掉', !r.on && r.prev === 'u1' && r.names.join() === 'Mia' && !r.bak, r);
  await login('a@x.tw');
  check('登回原本的 a 帳號：不再詢問，直接同步', await ev(p, () => TT.cloudOn() && TT.CL.uid === 'u1' && !document.querySelector('#clKeep')));
  await ctx7.close();

  check('沒有頁面錯誤', !errs.length, errs);
  console.log(`\n${pass} 通過，${fail} 失敗`);
  await b.close(); srv.close(); process.exit(fail ? 1 : 0);
})();
