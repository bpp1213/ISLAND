// 大人世界檢查：node tests/adults.test.js（需要 Playwright；雲端用假的伺服器，不會連到 Supabase）
// 只跑其中幾段：node tests/adults.test.js 2 3
// 小門只給管理員帳號看、密碼、自動上鎖、直接打網址進不去、離線首頁不被蓋掉、22 款遊戲都打得開。
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, s) => {
  let u = decodeURIComponent(q.url.split('?')[0]).replace(/^\/ISLAND/, '');
  if (u.endsWith('/')) u += 'index.html';
  const f = path.join(root, u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
let pass = 0, fail = 0;
const check = (n, ok, info) => { ok ? pass++ : fail++; console.log(`  ${ok ? '✔' : '✘'} ${n}${ok || info === undefined ? '' : '  → ' + JSON.stringify(info)}`); };
const only = process.argv.slice(2), want = n => !only.length || only.includes(String(n));
const KID = { name: '小明', mode: 'school', avatar: 'boy', pet: 'dog', stars: 7, earned: 9, best: {}, owned: [], date: '', left: 0 };

(async () => {
  await new Promise(r => srv.listen(0, r));
  const HOME = `http://localhost:${srv.address().port}/ISLAND/`;
  const b = await chromium.launch(), errs = [];
  // who：'admin' 自己家、'guest' 受邀家庭、'' 沒登入
  const open = async (who, { sw = 'block', view = { width: 1180, height: 820 } } = {}) => {
    const ctx = await b.newContext({ viewport: view, serviceWorkers: sw });
    const st = { row: null, pw: 0 };
    await ctx.route(/supabase\.co/, async r => {
      const u = r.request().url(), m = r.request().method(), send = (status, body) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });
      if (m === 'OPTIONS') return send(200, {});
      if (u.includes('is_invite_admin')) return send(200, who === 'admin');
      if (u.includes('grant_type=password')) { st.pw++; return r.request().postDataJSON().password === 'family-pw' ? send(200, { access_token: 'x', refresh_token: 'y' }) : send(400, { msg: 'bad' }); }
      if (u.includes('family_state')) { if (m === 'POST') { st.row = r.request().postDataJSON(); return send(201, null); } if (m === 'PATCH') { st.row = r.request().postDataJSON(); return send(200, [st.row]); } return send(200, st.row ? [st.row] : []); }
      return send(200, []);
    });
    await ctx.route(/googleapis\.com|gstatic\.com/, r => r.abort());
    await ctx.addInitScript(([who, kid]) => {
      if (localStorage.getItem('seeded')) return;
      localStorage.setItem('seeded', '1');
      localStorage.setItem('islandGame.v1', JSON.stringify({ minutes: 10, kids: { a: kid } }));
      if (who) localStorage.setItem('islandGame.cloud', JSON.stringify({ sb: 'https://sashmyptaejdqwewvebi.supabase.co', at: 't', rt: 'r', exp: Date.now() + 3600e3, uid: 'u-' + who, email: 'a@example.com' }));
    }, [who, KID]);
    const p = await ctx.newPage(), req = [];
    p.on('pageerror', e => errs.push(p.url() + ' ' + e.message));
    p.on('request', r => req.push(r.url()));
    await p.goto(HOME); await p.waitForTimeout(2200);
    return { ctx, p, req, st };
  };
  const door = p => p.locator('#adultDoor').isVisible();
  const type = async (p, s) => { for (const c of s) await p.click(`.apin [data-k="${c}"]`); await p.waitForTimeout(350); };
  const gate = async p => {
    const q = await p.locator('#gateQ').textContent(), [, x, op, y] = q.match(/(\d+) ([×+]) (\d+)/);
    for (const c of String(op === '×' ? x * y : +x + +y)) await p.click(`#pad [data-x="${c}"]`);
    await p.click('#pad [data-x="OK"]'); await p.waitForTimeout(300);
  };
  const enter = async p => { await p.click('#adultDoor'); await p.waitForTimeout(300); await gate(p); await type(p, '2580'); await type(p, '2580'); await p.waitForURL(/adults\/index\.html/); };
  // 假裝離開畫面 ms 毫秒再回來
  const away = (p, ms) => p.evaluate(ms => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__h });
    window.__h = true; document.dispatchEvent(new Event('visibilitychange'));
    sessionStorage.setItem('adults.away', Date.now() - ms);
    window.__h = false; document.dispatchEvent(new Event('visibilitychange'));
  }, ms);

  let x, p;
  if (want(1)) {
  console.log('1. 誰看得到小門');
  x = await open('');
  check('沒登入：沒有小門', !await door(x.p));
  await x.p.goto(HOME + 'adults/mahjong/index.html'); await x.p.waitForTimeout(600);
  check('沒登入直接打網址：回小島', x.p.url() === HOME, x.p.url());
  await x.ctx.close();
  x = await open('guest');
  check('受邀家庭：沒有小門', !await door(x.p));
  check('受邀家庭：只載入 door.js，沒有任何大人遊戲的檔案', x.req.filter(u => u.includes('/adults/')).every(u => u.endsWith('/adults/door.js')), x.req.filter(u => u.includes('/adults/')));
  await x.p.goto(HOME + 'adults/'); await x.p.waitForTimeout(600);
  check('受邀家庭直接打網址：回小島', x.p.url() === HOME, x.p.url());
  await x.ctx.close();

  }
  if (want(2)) {
  console.log('2. 小門和密碼');
  x = await open('admin'); p = x.p;
  check('自己家：看得到小門', await door(p));
  check('小門打開前沒有載入大人遊戲', x.req.filter(u => u.includes('/adults/')).every(u => u.endsWith('/adults/door.js')));
  check('首頁文字沒有大人遊戲的名字', !/麻將|牌桌|拉霸|象棋|偵探|地城|大亨/.test(await p.locator('#home').innerText()));
  await p.click('#adultDoor'); await p.waitForTimeout(300);
  check('第一次要先過家長數學題', await p.locator('#gate').isVisible() && !await p.locator('.apin').count());
  await gate(p); await type(p, '2580'); await type(p, '1111');
  check('兩次不一樣要重來', (await p.locator('.apin p').textContent()).includes('兩次不一樣') && !await p.evaluate(() => AdultPin.has()));
  await type(p, '2580'); await type(p, '2580'); await p.waitForURL(/adults\/index\.html/);
  check('設好就進大人世界', await p.locator('h1').textContent() === '大人世界');
  await p.click('#pin'); await type(p, '2580'); await type(p, '4646'); await type(p, '4646');
  check('記得舊密碼：在選單右上角直接改', await p.locator('#pin').textContent() === '改好了');
  await p.click('#pin'); await type(p, '4646'); await type(p, '2580'); await type(p, '2580');
  check('改完後要用新密碼', await p.locator('#pin').textContent() === '改好了');
  check('存檔裡沒有密碼原文', !(await p.evaluate(() => localStorage.getItem('adults.pin'))).includes('2580'));
  await p.click('header a'); await p.waitForURL(HOME); await p.waitForTimeout(1500);
  check('回小島就上鎖', await p.evaluate(() => sessionStorage.getItem('adults.open')) === null);
  await p.goto(HOME + 'adults/'); await p.waitForTimeout(600);
  check('上鎖後打網址也進不去', p.url() === HOME, p.url());
  await p.waitForTimeout(1200); await p.click('#adultDoor'); await p.waitForTimeout(300);
  for (let i = 0; i < 5; i++) await type(p, '0000');
  await p.waitForTimeout(600);
  check('錯 5 次要等一下', /請等 \d+ 秒/.test(await p.locator('.apin p').textContent()) && await p.locator('.apin [data-k="1"]').isDisabled());
  await p.click('.apin [data-k="forgot"]'); await p.fill('.apin input', 'wrong'); await p.click('.apin .word'); await p.waitForTimeout(300);
  check('忘記密碼：帳號密碼錯就不能重設', (await p.locator('.apin p').textContent()).includes('密碼不對'));
  await p.fill('.apin input', 'family-pw'); await p.click('.apin .word'); await p.waitForTimeout(400);
  await type(p, '1379'); await type(p, '1379'); await p.waitForURL(/adults\/index\.html/);
  check('忘記密碼：帳號密碼對就能重設', true);

  await x.ctx.close();
  }
  if (want(3)) {
  console.log('3. 自動上鎖');
  x = await open('admin'); p = x.p; await enter(p);
  await p.goto(HOME + 'adults/xiangqi/index.html'); await p.waitForTimeout(500);
  await away(p, 5e3); await p.waitForTimeout(300);
  check('離開 5 秒：不用密碼', !await p.locator('.apin').count());
  await away(p, 60e3); await p.waitForTimeout(500);
  check('離開 60 秒：蓋住畫面、要密碼', await p.locator('.apin').isVisible() && await p.evaluate(() => getComputedStyle(document.documentElement).visibility) === 'hidden');
  await p.reload(); await p.waitForTimeout(600);
  check('重新整理也躲不掉', await p.locator('.apin').isVisible());
  await type(p, '2580');
  check('密碼對了：回到原本的遊戲', !await p.locator('.apin').count() && p.url().includes('xiangqi') && await p.evaluate(() => getComputedStyle(document.body).visibility) === 'visible');
  await away(p, 700e3); await p.waitForTimeout(1500);
  check('離開超過 10 分鐘：回小島', p.url() === HOME, p.url());
  check('孩子的星星沒有變', await p.evaluate(() => JSON.parse(localStorage.getItem('islandGame.v1')).kids.a.stars) === 7);
  await x.ctx.close();

  }
  if (want(4)) {
  console.log('4. 每款遊戲');
  x = await open('admin'); p = x.p; await enter(p);
  const bad = []; p.on('response', r => { if (r.status() >= 400) bad.push(r.url()); });
  const list = await p.$$eval('nav a', a => a.map(e => [e.getAttribute('href'), e.querySelector('b').textContent]));
  check('選單有 22 款', list.length === 22, list.length);
  for (const [href, name] of list) {
    bad.length = 0; const n = errs.length;
    await p.click(`nav a[href="${href}"]`); await p.waitForTimeout(900);
    await p.locator('a[href="../index.html"]:visible').first().waitFor({ timeout: 6000 }).catch(() => {}); // 有的遊戲要先載入圖
    const link = p.locator('a[href="../index.html"]:visible').first(), can = await link.count();
    const shot = process.env.SHOTS; if (shot) await p.screenshot({ path: path.join(shot, href.split('/')[0] + '.png') });
    if (can) await link.click(); await p.waitForTimeout(300);
    check(`${name}：打得開、回得了選單`, can && p.url() === HOME + 'adults/index.html' && !bad.length && errs.length === n, { url: p.url(), can, bad: bad.slice(0, 3), errs: errs.slice(n) });
    if (!p.url().endsWith('adults/index.html')) await p.goto(HOME + 'adults/index.html');
  }
  const keys = await p.evaluate(() => Object.keys(localStorage).filter(k => !/^(adults\.|islandGame|seeded)/.test(k)));
  check('大人遊戲的存檔都用 adults. 開頭', !keys.length, keys);
  await x.ctx.close();

  }
  if (want(5)) {
  console.log('5. 離線');
  x = await open('admin', { sw: 'allow' }); p = x.p;
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 60e3 });
  await p.reload(); await p.waitForTimeout(2500); await enter(p); await p.waitForTimeout(800);
  await p.goto(HOME); await p.waitForTimeout(1500); await x.ctx.setOffline(true);
  await p.goto(HOME); await p.waitForTimeout(1000);
  check('離線打開還是小島，不是大人世界', await p.title() === '闖關小島', await p.title());
  check('離線也看得到小門', await door(p));
  await p.click('#adultDoor'); await p.waitForTimeout(400); await type(p, '2580'); await p.waitForTimeout(4000);
  check('離線也進得去', await p.locator('h1').first().textContent() === '大人世界', p.url());
  await x.ctx.close();

  }
  check('沒有程式錯誤', !errs.length, errs.slice(0, 5));
  await b.close(); srv.close();
  console.log(`\n通過 ${pass}，失敗 ${fail}`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
