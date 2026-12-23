// 兩台對戰：node tests/net.test.js（需要 Playwright，且要能連到 Supabase 即時頻道）
// 一台 iPad、一台 iPhone：家長確認 → 開房間／輸入號碼 → 同步分數 → 同一個結果 → 再玩一次 → 對方離開 → 打錯號碼。
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace('gw.oncontextmenu=e=>e.preventDefault();', 'gw.oncontextmenu=e=>e.preventDefault();window.TT={get S(){return S},get DU(){return DU},get NET(){return NET},get screen(){return screen}};');
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/' || u === '/index.html') { s.writeHead(200, { 'Content-Type': 'text/html' }); return s.end(html) }
  const f = path.join(root, u); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end() }
  s.writeHead(200); fs.createReadStream(f).pipe(s);
});
let pass = 0, fail = 0;
const check = (n, ok, info) => { ok ? pass++ : fail++; console.log(`  ${ok ? '✔' : '✘'} ${n}${ok || info === undefined ? '' : '  → ' + JSON.stringify(info)}`) };
const kid = (name, mode, avatar, pet) => ({ name, mode, avatar, pet, wear: {}, stars: 0, earned: 20, best: {}, owned: [], date: '', left: 600, fed: Date.now() });
const txt = (q, sel) => q.$eval(sel, e => e.textContent.replace(/\s+/g, ''));

(async () => {
  await new Promise(r => srv.listen(0, r)); const URL0 = `http://localhost:${srv.address().port}/index.html`;
  const b = await chromium.launch(); const errs = [];
  const page = async (opt, kids, tag) => {
    const q = await (await b.newContext({ ...opt, serviceWorkers: 'block' })).newPage();
    q.on('pageerror', e => errs.push(tag + ': ' + e.message));
    await q.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} });
    await q.goto(URL0); await q.evaluate(s => localStorage.setItem('islandGame.v1', s), JSON.stringify({ minutes: 15, kids }));
    await q.reload(); await q.waitForTimeout(400); return q;
  };
  const gate = async q => { const t = await q.$eval('#gateQ', e => e.textContent), [x, y] = t.match(/\d+/g).map(Number);
    for (const d of String(t.includes('+') ? x + y : x * y)) await q.click(`#pad [data-x="${d}"]`); await q.click('#pad [data-x="OK"]'); await q.waitForTimeout(150) };
  const A = await page({ viewport: { width: 1194, height: 834 } }, { alvin: kid('Alvin', 'school', 'boy', 'dog'), lulu: kid('LuLu', 'preschool', 'girl', 'cat') }, 'iPad');
  const B = await page({ ...devices['iPhone 13'] }, { k1: kid('小明', 'school', 'boy', 'rabbit') }, 'iPhone');

  console.log('開房間／加入');
  await A.click('#duelBtn'); await A.waitForTimeout(150);
  check('兩位孩子：先問同一台或用兩台', /同一台/.test(await txt(A, '#netBody')) && /用兩台/.test(await txt(A, '#netBody')));
  await A.click('#nTwo'); await A.waitForTimeout(150);
  check('用兩台要先過家長確認', await A.$eval('#gate', e => e.classList.contains('on')));
  await gate(A);
  check('選這台由誰來玩', /由誰來玩/.test(await txt(A, '#kPickT')));
  await A.click('.kpb[data-kp="lulu"]'); await A.click('#nHost');
  await A.waitForSelector('#nCode', { timeout: 12000 }); const code = await txt(A, '#nCode');
  check('出現 4 位數房間碼', /^\d{4}$/.test(code), code);
  check('只有一位孩子也看得到對戰按鈕', !(await B.$eval('#duelBtn', e => e.hidden)));
  await B.click('#duelBtn'); await B.waitForTimeout(150);
  check('一位孩子：直接進家長確認', await B.$eval('#gate', e => e.classList.contains('on')));
  await gate(B); await B.click('#nJoin');
  for (const d of code) await B.click(`#netBody [data-np="${d}"]`); await B.click('#netBody [data-np="OK"]');
  await Promise.all([A.waitForFunction(() => TT.DU.run, null, { timeout: 15000 }), B.waitForFunction(() => TT.DU.run, null, { timeout: 15000 })]);
  check('兩台都開始對戰', true);

  console.log('分數與結果');
  check('各自只有一條跑道', await A.$eval('#lane1', e => getComputedStyle(e).display === 'none') && await B.$eval('#lane1', e => getComputedStyle(e).display === 'none'));
  await A.evaluate(() => TT.DU.lanes[0].score = 7); await B.evaluate(() => TT.DU.lanes[0].score = 4); await A.waitForTimeout(1500);
  check('iPad 看到對手：小明 4 分', /小明4/.test(await txt(A, '#duOpp')), await txt(A, '#duOpp'));
  check('iPhone 看到對手：LuLu 7 分', /LuLu7/.test(await txt(B, '#duOpp')), await txt(B, '#duOpp'));
  await A.evaluate(() => TT.DU.t = .5); await B.evaluate(() => TT.DU.t = 1.5);
  const won = q => q.waitForFunction(() => /贏了|平手/.test(document.querySelector('#duRes').textContent), null, { timeout: 12000 });
  await Promise.all([won(A), won(B)]);
  check('兩台結果一樣：LuLu 贏', /LuLu贏了/.test(await txt(A, '#duRes h2')) && /LuLu贏了/.test(await txt(B, '#duRes h2')));
  check('星星只加給自己這台的孩子（贏 2、輸 1）', await A.evaluate(() => TT.S.kids.lulu.stars) === 2 && await A.evaluate(() => TT.S.kids.alvin.stars) === 0 && await B.evaluate(() => TT.S.kids.k1.stars) === 1);

  console.log('再玩一次／離開');
  await A.click('#duAgain'); await A.waitForTimeout(300);
  check('只有一邊按：等對方', /等對方/.test(await txt(A, '#duAgain')) && !(await A.evaluate(() => TT.DU.run)));
  await B.click('#duAgain');
  await Promise.all([A.waitForFunction(() => TT.DU.run, null, { timeout: 10000 }), B.waitForFunction(() => TT.DU.run, null, { timeout: 10000 })]);
  check('兩邊都按：一起開始第 2 場', true);
  await B.click('#duQuit'); await A.waitForTimeout(1500);
  check('對方離開：顯示斷線', /斷線了/.test(await txt(A, '#duOpp')));
  await A.evaluate(() => TT.DU.t = .3); await A.waitForTimeout(1200);
  check('結果：對方斷線、不能再玩一次', /對方斷線/.test(await txt(A, '#duRes h2')) && await A.$eval('#duAgain', e => e.disabled));
  await A.click('#duHome'); await A.waitForTimeout(150);
  check('回首頁後連線關掉', await A.evaluate(() => TT.screen === 'home' && !TT.NET.ws));

  console.log('打錯號碼');
  await B.click('#duelBtn'); await B.waitForTimeout(150); await gate(B); await B.click('#nJoin');
  for (const d of '0000') await B.click(`#netBody [data-np="${d}"]`); await B.click('#netBody [data-np="OK"]');
  const nf = await B.waitForFunction(() => /找不到房間/.test(document.querySelector('#netBody').textContent), null, { timeout: 20000 }).then(() => true).catch(() => false);
  check('沒有人的房間：顯示找不到', nf);
  check('沒有頁面錯誤', !errs.length, errs);
  console.log(`\n${pass} 通過，${fail} 失敗`); await b.close(); srv.close(); process.exit(fail ? 1 : 0);
})();
