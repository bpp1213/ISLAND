// 剪紙世界檢查：node tests/paper.test.js（需要 Playwright）。加 --shots 資料夾 會存截圖
// 換鑰匙、扣星星、倒數、時間到玩完這一局、貼紙、每天上限、家長設定、進度分開、離線快取。
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), shots = process.argv[2] === '--shots' && process.argv[3];
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', json: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('window.ISLE={', 'window.G=G;window.FAk=FAk;for(const n of ["S","cur"])Object.defineProperty(window,n,{get:()=>ISLE[n]});for(const n of ["K","WL","W","wi","today"])setTimeout(()=>window[n]=ISLE[n]);window.ISLE={');
const serve = () => http.createServer((q, s) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
  const f = path.join(root, u); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end() }
  s.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream' });
  if (f === path.join(root, 'index.html')) return s.end(html); fs.createReadStream(f).pipe(s);
});
let pass = 0, fail = 0;
const check = (n, ok, info) => { ok ? pass++ : fail++; console.log(`  ${ok ? '✔' : '✘'} ${n}${ok || info === undefined ? '' : '  → ' + JSON.stringify(info)}`) };
const kid = (name, mode, avatar, pet, stars) => ({ name, mode, avatar, pet, stars, earned: stars, best: {}, owned: [], date: '', left: 0, wear: {}, fed: Date.now(), love: 0, voice: 'zh' });
const SEED = { minutes: 10, voice: 'zh', kids: { a: kid('大寶', 'school', 'boy', 'dog', 23), b: kid('小寶', 'preschool', 'girl', 'cat', 4) } };

(async () => {
  const srv = serve(), srv2 = serve(); for (const x of [srv, srv2]) await new Promise(r => x.listen(0, r));
  const b = await chromium.launch(), errs = [];
  const open = async (opt = {}, from = srv) => {
    const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: 'block', ...opt });
    await ctx.addInitScript(s => { if (top === self && !localStorage.getItem('islandGame.v1')) { localStorage.setItem('islandGame.v1', s); localStorage.setItem('islandGame.cloud', '{"prevUid":"t"}') } }, JSON.stringify(SEED));
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://localhost:${from.address().port}/index.html`); await p.waitForTimeout(600); return p;
  };
  const shot = async (p, n) => { if (shots) await p.screenshot({ path: path.join(shots, n + '.png') }) };
  const enter = async (p, id) => { await p.evaluate(id => { enterKid(id); renderGlobe(3); wi[id] = WL(id).findIndex(w => w.k === 'paper'); PW.open() }, id); await p.waitForTimeout(400) };
  const st = p => p.evaluate(() => ({ stars: K().stars, pw: JSON.parse(JSON.stringify(K().pw)), scr: ISLE.screen, left: K().left }));

  // 三組互不相干，同時跑
  const main = async () => {
  console.log('1. 從歡樂星球飛進去');
  let p = await open();
  await p.evaluate(() => { enterKid('a'); renderGlobe(3) }); await p.waitForTimeout(500);
  check('星球上有剪紙世界', await p.$$eval('#gList .gch', l => l.some(x => x.textContent.includes('剪紙世界'))));
  for (const [w, h] of [[320, 568], [375, 734], [667, 375], [1180, 820]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
    check(`${w}×${h} 島名沒有被切掉`, await p.$$eval('#gList .gch b', l => l.every(x => x.scrollWidth <= x.clientWidth && x.scrollHeight <= x.clientHeight + 3)));
  }
  await p.evaluate(() => { const i = G.list.indexOf(WL(cur).findIndex(w => w.k === 'paper')); gToIsland(i) }); await p.waitForTimeout(1500); await shot(p, '1-星球');
  await p.click('#gGo'); await p.waitForTimeout(2200);
  let s = await st(p); check('降落後看到大門', s.scr === 'paper' && !!(await p.$('.pwgate')), s); await shot(p, '2-大門');

  console.log('2. 換鑰匙');
  await p.click('[data-a=buy]'); await p.waitForTimeout(200); await shot(p, '3-確認');
  await p.click('[data-y="0"]'); s = await st(p); check('按「先不要」不扣星星', s.stars === 23 && s.pw.n === 0, s);
  await p.click('[data-a=buy]'); await p.click('[data-y="1"]'); await p.waitForTimeout(1500); await shot(p, '4-開門'); await p.waitForTimeout(1600);
  s = await st(p); check('扣 10 顆、一把 600 秒', s.stars === 13 && s.pw.n === 1 && s.pw.s === 600, s);
  check('帳本有記錄', await p.evaluate(() => FAk('a').lg.some(x => x.z.includes('鑰匙') && x.a === -10)));
  check('出現 3 款遊戲', (await p.$$('.pwgame')).length === 3); await shot(p, '5-選遊戲');

  console.log('3. 玩遊戲：鑰匙倒數，每日時間不動');
  const daily = (await st(p)).left;
  for (const g of ['train', 'monster', 'breakfast']) {
    await p.click(`[data-g=${g}]`); await p.waitForTimeout(2600); await shot(p, '6-' + g);
    const f = p.frames().find(x => x.url().includes(`/paper/${g}/`));
    check(`${g} 打得開`, !!f && !(await p.$('.pwwait >> text=打不開')) && await f.evaluate(() => !!document.body.dataset.screen));
    if (g === 'train') { await f.click('#start'); await f.click('.level'); await p.waitForTimeout(400) }
    if (g === 'monster') { await f.click('#startIsland'); await p.waitForTimeout(300) }
    await p.click('#pwQuit'); await p.waitForTimeout(150); if (g === 'train') await shot(p, '7-離開');
    await p.click('[data-y="0"]'); await p.waitForTimeout(150);
    check(`${g} 關得掉`, !(await p.$('#pwFrame iframe')) && !!(await p.$('.pwgames')));
  }
  s = await st(p); check('鑰匙有在倒數', s.pw.s < 600 && s.pw.s > 580, s.pw); check('每日時間沒少', s.left === daily, [s.left, daily]);
  const rested = s.pw.s; await p.waitForTimeout(2200); check('沒在玩就不倒數', (await st(p)).pw.s === rested);

  console.log('4. 時間到：玩完這一局才關門，給貼紙不給星星');
  await p.click('[data-g=breakfast]'); await p.waitForTimeout(1500);
  let f = p.frames().find(x => x.url().includes('/breakfast/')); await f.click('[data-level=small]');
  await p.evaluate(() => { K().pw.s = 2 }); await p.waitForTimeout(3500); await shot(p, '8-最後一局');
  check('一局沒玩完，門還開著', !!(await p.$('#pwFrame iframe')) && (await p.textContent('#pwLeft')) === '最後一局');
  await f.evaluate(() => rest()); await p.waitForTimeout(700); await shot(p, '9-貼紙');
  s = await st(p); check('拿到 1 張早餐店貼紙', Object.keys(s.pw.st).length === 1 && Object.keys(s.pw.st)[0].startsWith('breakfast-'), s.pw.st);
  check('星星沒有變多', s.stars === 13, s.stars);
  check('護照蓋章、學習報告有紀錄', await p.evaluate(() => (K().pass.paper || []).length === 1 && K().log[today()].paper.p === 1 && K().log[today()].paper.s > 5));
  await f.evaluate(() => Isle.rest()); await p.waitForTimeout(6500);
  check('關門回到大門', !(await p.$('#pwFrame iframe')) && !!(await p.$('[data-a=buy]')));
  await p.click('#pwBook'); await p.waitForTimeout(300); await shot(p, '10-貼紙簿'); check('貼紙簿 24 格、1 張亮', (await p.$$('.pwst span')).length === 24 && (await p.$$('.pwst span:not(.no)')).length === 1);
  await p.click('[data-y="1"]');

  console.log('5. 每天上限、星星不夠、隔天');
  await p.click('[data-a=buy]'); await p.click('[data-y="1"]'); await p.waitForTimeout(2900);
  await p.evaluate(() => { K().pw.s = 0; K().stars = 50; PW.open() }); check('兩把用完就不能再換', !(await p.$('[data-a=buy]')) && (await p.textContent('.pwbuy')).includes('明天'));
  await p.evaluate(() => { K().pw.d = '2026-1-1'; K().pw.s = 300; PW.open() }); s = await st(p); check('隔天：昨天剩的時間歸零、又能換', s.pw.s === 0 && s.pw.n === 0 && !!(await p.$('[data-a=buy]')) && Object.keys(s.pw.st).length === 1, s.pw);
  await enter(p, 'b'); check('幼兒 4 顆星：還差 1 顆', (await p.textContent('.pwbuy')).includes('再 1 顆')); await shot(p, '11-星星不夠');
  await p.click('[data-a=earn]'); check('去闖關 → 第一個星球', (await p.evaluate(() => [ISLE.screen, G.pl])).join() === 'globe,0');

  console.log('6. 每日時間用完後也能用鑰匙');
  await p.evaluate(() => { K().stars = 9; K().left = 0; sleep() }); await p.waitForTimeout(200); await shot(p, '12-時間到');
  await p.click('#sleepPaper'); await p.waitForTimeout(200); await p.click('[data-a=buy]'); await p.click('[data-y="1"]'); await p.waitForTimeout(2900);
  s = await st(p); check('幼兒扣 5 顆', s.stars === 4 && s.pw.s === 600, s); await p.click('#pwBack'); check('回到時間到的畫面', (await st(p)).scr === 'sleep');

  console.log('7. 家長設定');
  await p.evaluate(() => { goHome(); renderSet(); openMod('set') });
  await p.click('[data-pw="m:1"]'); await p.click('[data-pw="a:-1"]'); await p.click('[data-pwg=a]');
  check('改成 15 分、9 顆；送一把加 900 秒', await p.evaluate(() => S.pw.m === 15 && S.pw.a === 9 && S.pw.p === 5 && S.kids.a.pw.s === 900), await p.evaluate(() => [S.pw, S.kids.a.pw]));
  await p.evaluate(() => document.querySelector('[data-pw]').scrollIntoView()); await shot(p, '13-設定');
  for (let i = 0; i < 2; i++) await p.click('[data-pw="x:-1"]'); check('0 把＝關閉', await p.evaluate(() => S.pw.x === 0));
  await p.context().close();
  };

  const apart = async () => {
  console.log('8. 每個孩子的遊戲進度分開');
  let f; const p = await open(); await p.evaluate(() => { for (const id in S.kids) { S.kids[id].stars = 50 } });
  for (const id of ['a', 'b']) {
    await enter(p, id); await p.evaluate(() => { K().pw.s = 300; PW.open() }); await p.click('[data-g=monster]'); await p.waitForTimeout(1800);
    f = p.frames().find(x => x.url().includes('/monster/')); if (id === 'a') await f.evaluate(() => { Store.data.hearts = 9; Store.save() });
    else check('b 看不到 a 的愛心', await f.evaluate(() => Store.data.hearts) === 0);
    await p.click('#pwQuit'); await p.click('[data-y="0"]');
  }
  await p.context().close();
  };

  const offline = async () => {
  console.log('9. 真的 service worker：離線能玩，子頁面不會蓋掉首頁');
  let f; const p = await open({ serviceWorkers: 'allow' }, srv2); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(6000); await p.reload(); await p.waitForTimeout(800);
  check('subReady() 回 true', await p.evaluate(() => navigator.serviceWorker.controller && subReady()) === true);
  await enter(p, 'a'); await p.evaluate(() => { K().pw.s = 300; PW.open() }); await p.click('[data-g=breakfast]'); await p.waitForTimeout(2500);
  await p.click('#pwQuit'); await p.click('[data-y="0"]');
  check('首頁快取還是小島', await p.evaluate(async () => (await (await caches.match('index.html')).text()).includes('<title>闖關小島')));
  await p.context().setOffline(true); srv2.closeAllConnections(); await new Promise(r => srv2.close(r));
  await p.reload(); await p.waitForTimeout(1500); check('離線打開是小島', (await p.title()).includes('闖關小島'), await p.title());
  await enter(p, 'a'); await p.click('[data-g=breakfast]'); await p.waitForTimeout(2500);
  f = p.frames().find(x => x.url().includes('/breakfast/')); check('離線打開早餐店', !!f && await f.evaluate(() => typeof openShop === 'function' && document.querySelector('#bear img').naturalWidth > 0).catch(() => false));
  await p.click('#pwQuit'); await p.waitForTimeout(100); if (await p.$('[data-y="0"]')) await p.click('[data-y="0"]');
  await p.click('[data-g=train]'); await p.waitForTimeout(16500); check('離線又沒玩過：說明要先連網路', (await p.textContent('#pwFrame')).includes('連上網路'), await p.textContent('#pwFrame'));
  };

  await Promise.all([main(), apart(), offline()]);
  check('沒有程式錯誤', !errs.length, errs);
  await b.close(); console.log(`\n${pass} 通過，${fail} 失敗`); process.exit(fail ? 1 : 0);
})();
