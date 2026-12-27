// 剪紙島檢查：node tests/paper.test.js（需要 Playwright）。加 --shots 資料夾 會存截圖；--only main、endless、last 或 dino,robot 只跑那一段
// 換鑰匙、扣星星、倒數、時間到玩完這一關、貼紙、每天上限、家長設定、進度分開、離線快取。
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), shots = process.argv.includes('--shots') && process.argv[process.argv.indexOf('--shots') + 1];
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
  const open = async ({ short, ...opt } = {}, from = srv) => {
    const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: 'block', ...opt });
    await ctx.addInitScript(s => { if (top === self && !localStorage.getItem('islandGame.v1')) { localStorage.setItem('islandGame.v1', s); localStorage.setItem('islandGame.cloud', '{"prevUid":"t"}') } }, JSON.stringify(SEED));
    if (short) await ctx.route('**/paper/paper.js', async r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(root, 'paper/paper.js'), 'utf8').replace('ASK=150,IDLE=180', 'ASK=5,IDLE=12') }));
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://localhost:${from.address().port}/index.html`); await p.waitForTimeout(600); return p;
  };
  const shot = async (p, n) => { if (shots) await p.screenshot({ path: path.join(shots, n + '.png') }) };
  const enter = async (p, id) => { await p.evaluate(id => { enterKid(id); renderGlobe(3); wi[id] = WL(id).findIndex(w => w.k === 'paper'); PW.open() }, id); await p.waitForTimeout(400) };
  const TAB = { breakfast: 0, teeth: 0, band: 0, feelings: 0, monster: 1, colors: 1, aquarium: 1, puzzle: 1, blocks: 2, fruit: 2, contraption: 2, robot: 2, train: 3, runner: 3, shadow: 3, dino: 3, party: 4, ninja: 4, tower: 4, journey: 4 };
  const choose = async (p, g) => { await p.click(`#pwMain [data-tab="${TAB[g]}"]`); await p.click(`[data-g=${g}]`) };
  const st = p => p.evaluate(() => ({ stars: K().stars, pw: JSON.parse(JSON.stringify(K().pw)), scr: ISLE.screen, left: K().left }));

  // 三組互不相干，同時跑
  const main = async () => {
  console.log('1. 從歡樂星球飛進去');
  let p = await open();
  await p.evaluate(() => { enterKid('a'); renderGlobe(3) }); await p.waitForTimeout(500);
  check('星球上有剪紙島', await p.$$eval('#gList .gch', l => l.some(x => x.textContent.includes('剪紙島'))));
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
  check('一頁 4 款、共 5 頁', (await p.$$('.pwgame')).length === 4 && (await p.$$('#pwMain [data-tab]')).length === 5);
  for (const [w, h] of [[320, 568], [375, 734], [667, 375], [768, 1024], [1180, 820]]) {
    await p.setViewportSize({ width: w, height: h }); const bad = [];
    for (let i = 0; i < 5; i++) {
      await p.click(`#pwMain [data-tab="${i}"]`); await p.waitForTimeout(60);
      bad.push(...await p.evaluate(() => [...document.querySelectorAll('#pwMain .pwtabs button,#pwMain .pwgame')].filter(x => { const r = x.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + .5 || x.scrollWidth > x.clientWidth + 1 }).map(x => x.textContent.trim())));
      if (i > 1) await shot(p, `5-選遊戲-${w}-${i}`);
    }
    check(`${w}×${h} 五頁選單都沒有超出畫面`, !bad.length, bad);
  }
  await p.click('#pwMain [data-tab="3"]');
  check('學齡先看大冒險', (await p.textContent('#pwMain [aria-selected=true]')) === '大冒險'); await shot(p, '5-選遊戲');

  console.log('3. 玩遊戲：鑰匙倒數，每日時間不動');
  const daily = (await st(p)).left;
  for (const g of ['train', 'monster', 'breakfast']) {
    await choose(p, g); await p.waitForTimeout(2600); await shot(p, '6-' + g);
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

  console.log('4. 時間到：玩完這一關才關門，給貼紙不給星星');
  await choose(p, 'breakfast'); await p.waitForTimeout(1500);
  let f = p.frames().find(x => x.url().includes('/breakfast/')); await f.click('[data-level=small]');
  await p.evaluate(() => { K().pw.s = 2 }); await p.waitForTimeout(3500); await shot(p, '8-最後一局');
  check('一局沒玩完，門還開著', !!(await p.$('#pwFrame iframe')) && (await p.textContent('#pwLeft')) === '最後一關');
  await f.evaluate(() => rest()); await p.waitForTimeout(700); await shot(p, '9-貼紙');
  s = await st(p); check('拿到 1 張早餐店貼紙', Object.keys(s.pw.st).length === 1 && Object.keys(s.pw.st)[0].startsWith('breakfast-'), s.pw.st);
  check('星星沒有變多', s.stars === 13, s.stars);
  check('護照蓋章、學習報告有紀錄', await p.evaluate(() => (K().pass.paper || []).length === 1 && K().log[today()].paper.p === 1 && K().log[today()].paper.s > 5));
  await f.evaluate(() => Isle.rest()); await p.waitForTimeout(9500);
  check('關門回到大門', !(await p.$('#pwFrame iframe')) && !!(await p.$('[data-a=buy]')));
  await p.click('#pwBook'); await p.waitForTimeout(300); await shot(p, '10-貼紙簿'); check('貼紙簿一頁 32 格、1 張亮', (await p.$$('.pwst span')).length === 32 && (await p.$$('.pwst span:not(.no)')).length === 1);
  let broken = 0; for (const i of [0, 1, 2, 3, 4]) { await p.click(`#pwPage [data-page="${i}"]`); await p.waitForTimeout(500); broken += await p.$$eval('#pwPage img', l => l.filter(x => !x.naturalWidth).length); }
  check('160 張貼紙的圖都在', broken === 0 && (await p.textContent('#pwBook')).includes('/160'), broken);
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
    await enter(p, id); await p.evaluate(() => { K().pw.s = 300; PW.open() }); await choose(p, 'monster'); await p.waitForTimeout(1800);
    f = p.frames().find(x => x.url().includes('/monster/')); if (id === 'a') await f.evaluate(() => { Store.data.hearts = 9; Store.save() });
    else check('b 看不到 a 的愛心', await f.evaluate(() => Store.data.hearts) === 0);
    await p.click('#pwQuit'); await p.click('[data-y="0"]');
  }
  await p.context().close();
  };

  /* 後來加的十六款：真的開起來，用程式把一局快轉到結束，看有沒有依序說「開始、完成、可以關門」和拿到貼紙 */
  const ROUND = {
    teeth: async f => { await f.evaluate(() => { choose('game'); begin('croc') }); await f.waitForTimeout(300); await f.evaluate(() => { goStep('shine'); stepT = 5 }) },
    band: async f => { await f.click('#free'); await f.waitForTimeout(500); await f.evaluate(() => endShow()) },
    feelings: async f => {
      await f.evaluate(() => { Sound.say = async () => {}; for (const k in Acts) Acts[k] = async () => {}; const plan = Logic.plan; Logic.plan = (...a) => { const l = plan(...a).slice(0, 1); window.want = l[0]; return l } });
      await f.click('#small'); await f.waitForSelector('#tray .face'); await f.waitForTimeout(600); const i = await f.evaluate(() => want.faces.indexOf(want.feeling)); await f.click(`#tray .card:nth-child(${i + 1})`);
      await f.waitForSelector('#tray .tool'); await f.waitForTimeout(600); await f.click('#tray .tool');
    },
    puzzle: async f => { await f.waitForFunction(() => document.getElementById('wait').hidden); await f.click('#match'); await f.waitForTimeout(500); await f.evaluate(() => { finished = ['bus', 'whale']; rest() }) },
    blocks: async f => { await f.click('a[href="#levels"]'); await f.click('#levelList a'); await f.waitForTimeout(500); await f.evaluate(() => { Rules.left = () => 0; for (const key of ['1', 'Enter']) document.getElementById('board').dispatchEvent(new KeyboardEvent('keydown', { key })) }) },
    fruit: async f => {
      await f.evaluate(() => { const load = View.load; View.load = (g, h) => { window.t = [g, h]; load(g, h) } }); await f.click('#play'); await f.waitForTimeout(300); if (await f.$('#tip[open]')) await f.click('#tip button'); await f.waitForTimeout(300);
      await f.evaluate(() => { const [g, h] = t, m = g.moves()[0]; Object.defineProperty(g, 'done', { get: () => true }); h.swap(m.i, m.j); setInterval(() => { View.speed = 8 }, 50) });
    },
    runner: async f => { await f.evaluate(() => { const o = Run.step; Run.step = (s, d) => { if (!s.attract && s.z < 795) { s.z = 795; s.items = [] } o(s, d) } }); await f.click('#stroll') },
    shadow: async f => { await f.evaluate(() => { shadowGame.go('door', 1); const s = shadowGame.scene, a = s.state; s.down({ x: a.lx, y: 300 }, 1); s.move({ x: a.goal[0], y: 300 + a.goal[1] - a.lz }, 1) }) },
    party: async f => {
      await f.evaluate(() => { for (const g of Party.GAMES) { const make = g.make; g.make = (...a) => { const x = make(...a); x.left = .2; return x } } }); await f.click('#toSeats'); await f.click('#go');
      for (let i = 0; i < 3; i++) { await f.click('#skip'); await f.waitForSelector('#next', { state: 'visible', timeout: 20000 }); await f.click('#next') }
    },
  };
  Object.assign(ROUND, {
    contraption: async f => { await f.waitForFunction(() => document.body.dataset.ready); await f.click('#start'); await f.waitForTimeout(400); await f.evaluate(() => { G.things = G.lv.sol.map(q => [...q]); refresh(); document.getElementById('go').click() }) },
    robot: async f => { await f.click('#worlds button'); await f.waitForTimeout(500); await f.evaluate(() => { for (let i = 0; i < 20; i++) { const h = Robot.hint(S.level, S.cards); if (!h || !h.dir) break; addCard(h.dir) } go() }) },
    dino: async f => { await f.click('#play'); await f.waitForTimeout(300); await f.click('#cards button'); await f.waitForFunction(() => mode === 'dig' && !trans); await f.evaluate(() => { hero = newHero(dig.name); startWalk() }); await f.waitForFunction(() => mode === 'walk'); await f.evaluate(() => finish()) },
    // 同一天畫第二條魚不會再給貼紙
    aquarium: async f => {
      await f.click('#startDraw');
      for (const color of [1, 2]) { await f.waitForTimeout(300); await f.evaluate(c => { Pad.color = c; Pad.fill() }, color); await f.click('#magic'); await f.waitForTimeout(1800); await f.click('#birthGo'); if (color === 1) { await f.waitForTimeout(300); await f.click('#toDraw') } }
    },
    colors: async f => { await f.click('#modes [data-mode="small"]'); await f.waitForTimeout(500); await f.evaluate(() => finale()) },
    ninja: async f => {
      await f.evaluate(() => { for (const x of Ninja.GAMES) { const m = x.make; x.make = (...a) => { const g = m(...a); g.update = () => { g.over = true; g.winner = 0 }; return g } } });
      await f.click('#single'); await f.click('#games button'); await f.click('#h1 .kind button:last-child'); await f.click('#h0 .main'); await f.waitForTimeout(200); await f.click('#h0 .main');
    },
    tower: async f => {
      await f.waitForFunction(() => document.getElementById('load').hidden); await f.click('#maps button'); await f.waitForTimeout(300);
      await f.evaluate(() => { game.wave = game.waves - 1; game.coins = 999; RULES.build(game, 'shrimp', 3, 3) || RULES.build(game, 'shrimp', 0, 0); document.getElementById('call').click(); setInterval(() => { if (game && game.state === 'play') { game.queue.length = 0; game.monsters.length = 0 } }, 50) });
    },
  });
  // 小島環遊記：走一回合就當作整局結束
  const tapOn = f => f.evaluate(() => { clearInterval(window.tap); window.tap = setInterval(() => document.querySelector('.throw:not(:disabled),button.die,button.wheel,#card .acts .btn:not(:disabled)')?.click(), 60) });
  ROUND.journey = async f => { await f.evaluate(() => { Rules.next = s => { s.over = true } }); await f.click('#little'); await f.click('#go'); await tapOn(f); await f.waitForFunction(() => document.body.dataset.screen === 'end', null, { timeout: 40000 }); await f.evaluate(() => clearInterval(tap)) };
  const nine = async (id, games) => {
    const p = await open(); await p.evaluate(() => { window.told = []; addEventListener('message', e => e.data && e.data.paper && told.push(e.data.paper)) });
    await enter(p, id); await p.evaluate(() => { K().pw.s = 600; PW.open() });
    for (const g of games) {
      await p.evaluate(() => { told.length = 0 }); await choose(p, g); await p.waitForTimeout(1500);
      const f = p.frames().find(x => x.url().includes(`/paper/${g}/`)); let why = '';
      try { await ROUND[g](f); await p.waitForFunction(() => { const i = told.indexOf('done'); return i > 0 && told.slice(i).includes('rest') }, null, { timeout: 20000 }) } catch (e) { why = e.message.split('\n')[0] }
      const told = await p.evaluate(() => told), s = await st(p); await shot(p, `n-${g}`);
      check(`${g}：開始 → 完成 → 可以關門，拿到 1 張貼紙`, !why && told.indexOf('start') > -1 && told.indexOf('start') < told.indexOf('done') && told.filter(x => x === 'done').length === 1 && Object.entries(s.pw.st).filter(([k]) => k.startsWith(g + '-')).reduce((a, [, n]) => a + n, 0) === 1, [why, told, s.pw.st]);
      await p.evaluate(() => document.getElementById('pwQuit').click()); await p.click('[data-y="0"]');
    }
    const keys = await p.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('islandGame')));
    check(`${id} 的存檔都有自己的代號`, keys.length > 0 && keys.every(k => new RegExp(`^paper\\..+\\.${id}(\\.|$)`).test(k)), keys);
    await p.context().close();
  };
  const files = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? files(path.join(d, x.name)) : [path.join(d, x.name)]);
  check('孩子的遊戲裡沒有大人世界或其他選單的連結', !files(path.join(root, 'paper')).filter(f => /\.(js|html|css)$/.test(f) && /adults|所有遊戲/.test(fs.readFileSync(f, 'utf8'))).length);

  const offline = async () => {
  console.log('9. 真的 service worker：離線能玩，子頁面不會蓋掉首頁');
  let f; const p = await open({ serviceWorkers: 'allow' }, srv2); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(6000); await p.reload(); await p.waitForTimeout(800);
  check('subReady() 回 true', await p.evaluate(() => navigator.serviceWorker.controller && subReady()) === true);
  await enter(p, 'a'); await p.evaluate(() => { K().pw.s = 300; PW.open() }); await choose(p, 'breakfast'); await p.waitForTimeout(2500);
  await p.click('#pwQuit'); await p.click('[data-y="0"]');
  check('首頁快取還是小島', await p.evaluate(async () => (await (await caches.match('index.html')).text()).includes('<title>闖關小島')));
  await p.context().setOffline(true); srv2.closeAllConnections(); await new Promise(r => srv2.close(r));
  await p.reload(); await p.waitForTimeout(1500); check('離線打開是小島', (await p.title()).includes('闖關小島'), await p.title());
  await enter(p, 'a'); await choose(p, 'breakfast'); await p.waitForTimeout(2500);
  f = p.frames().find(x => x.url().includes('/breakfast/')); check('離線打開早餐店', !!f && await f.evaluate(() => typeof openShop === 'function' && document.querySelector('#bear img').naturalWidth > 0).catch(() => false));
  await p.click('#pwQuit'); await p.waitForTimeout(100); if (await p.$('[data-y="0"]')) await p.click('[data-y="0"]');
  await choose(p, 'train'); await p.waitForTimeout(16500); check('離線又沒玩過：說明要先連網路', (await p.textContent('#pwFrame')).includes('連上網路'), await p.textContent('#pwFrame'));
  };

  /* 海底養成缸一人一缸；府城守護隊守完一波離開，下次接著守 */
  const tank = async () => {
    const p = await open(), frame = g => p.frames().find(x => x.url().includes(`/paper/${g}/`)), out = async () => { await p.evaluate(() => document.getElementById('pwQuit').click()); await p.click('[data-y="0"]') };
    for (const id of ['a', 'b']) {
      await enter(p, id); await p.evaluate(() => { K().pw.s = 600; PW.open() }); await choose(p, 'aquarium'); await p.waitForTimeout(1500); const f = frame('aquarium');
      if (id === 'a') await f.evaluate(() => { Store.data.pearls = 7; Store.save() });
      else check('海底養成缸：b 看到的是自己的一缸', await f.evaluate(() => Store.data.pearls) === 0);
      check(`${id} 的水族箱沒有試玩按鈕`, await f.evaluate(() => !document.getElementById('tomorrow') && !document.getElementById('menuLink')));
      await out();
    }
    let f; const load = async () => { await choose(p, 'tower'); await p.waitForTimeout(700); f = frame('tower'); await f.waitForFunction(() => document.getElementById('load').hidden); await f.click('#maps button'); await f.waitForTimeout(200) };
    await load(); await f.evaluate(() => { RULES.build(game, 'shrimp', 3, 3) || RULES.build(game, 'shrimp', 0, 0); document.getElementById('call').click(); setInterval(() => { game.queue.length = 0; game.monsters.length = 0 }, 50) }); await p.waitForTimeout(700);
    await out(); await load();
    const got = await f.evaluate(() => [game.wave, game.snacks.length]); check('府城守護隊：從第 2 波接著守，小吃還在', got.join() === '1,1', got);
    await p.context().close();
  };

  /* 鑰匙時間在關卡中間到了：玩完才關門、玩完一定關門 */
  Object.assign(ROUND, {
    breakfast: async f => { await f.click('[data-level=small]'); await f.waitForTimeout(300); await f.evaluate(() => rest()) },
    train: async f => { await f.click('#start'); await f.click('.level'); await f.waitForTimeout(300); await f.evaluate(() => { Isle.done(); Isle.rest() }) }, // 過關要開完整條路線，這裡只看小島這一邊
    monster: async f => {
      await f.click('#startDraw'); await f.waitForTimeout(500); const q = await (await f.$('#paperWrap')).boundingBox(), m = f.page().mouse, at = (x, y) => [q.x + q.width * x, q.y + q.height * y];
      await m.move(...at(.35, .35)); await m.down(); for (const c of [[.65, .35], [.65, .7], [.35, .7], [.35, .35]]) await m.move(...at(...c), { steps: 8 }); await m.up();
      await f.click('#magic'); await f.waitForTimeout(2500); await f.click('#birthGo');
    },
  });
  const gone = p => p.waitForFunction(() => !document.querySelector('#pwFrame iframe'), null, { timeout: 25000 }).then(() => true, () => false);
  const playing = async p => !!(await p.$('#pwFrame iframe')) && (await p.$eval('#pwNote', e => e.hidden || !e.textContent.includes('大門要關')));
  const lastRound = async games => {
    const p = await open(); await p.evaluate(() => {
      window.told = []; window.cut = false;
      addEventListener('message', e => { const m = e.data && e.data.paper; if (!m || m === 'touch') return; told.push(m); if (m === 'start' && cut) { K().pw.s = 1; cut = false } });
      new MutationObserver(() => { if (!document.querySelector('#pwFrame iframe') && told.length) told.push('關門') }).observe(document.getElementById('pwFrame'), { childList: true });
    });
    await enter(p, 'a');
    for (const g of games) {
      await p.evaluate(() => { K().pw.s = 600; PW.open() }); await choose(p, g); await p.waitForTimeout(1500); await p.evaluate(() => { told.length = 0; cut = true });
      const f = p.frames().find(x => x.url().includes(`/paper/${g}/`)); let why = ''; try { await ROUND[g](f) } catch (e) { why = e.message.split('\n')[0] }
      const shut = await gone(p), told = await p.evaluate(() => told.slice()), at = told.lastIndexOf('關門');
      check(`${g}：最後一關玩完才關門`, shut && told.indexOf('done') > told.indexOf('start') && at > told.indexOf('done') && at > told.indexOf('rest', told.indexOf('done')), [why, told]);
    }
    await p.context().close();
  };
  const endless = async () => {
    console.log('10. 沒有終點的遊戲有自然的結束點；放著不玩會關門');
    const p = await open(); await enter(p, 'a'); let f;
    const load = async g => { await p.evaluate(() => { K().pw.s = 600; PW.open() }); await choose(p, g); await p.waitForTimeout(1500); f = p.frames().find(x => x.url().includes(`/paper/${g}/`)) };
    const up = async () => { await p.evaluate(() => { K().pw.s = 1 }); await p.waitForTimeout(2600) };
    const both = async (name, end) => { const open = await playing(p); await end(); const shut = await gone(p); check(name, open && shut, [open, shut]) };

    await load('runner'); await f.evaluate(() => { const o = Run.step; Run.step = (s, d) => { window.run = s; s.items = s.items.filter(i => !i.obst); o(s, d) } }); await f.click('#sprint'); await f.waitForTimeout(500); await up();
    const goal = await f.evaluate(() => [run.m.goal, Math.round(run.z)]); check('快跑：終點在 200 到 550 公尺外的牌樓', goal[0] % 350 === 0 && goal[0] - goal[1] > 150 && goal[0] - goal[1] <= 550, goal);
    check('最後一關沒有「重新開始」', await f.evaluate(() => getComputedStyle(document.getElementById('restart')).display === 'none'));
    await both('快跑：跑到終點才關門', async () => { await f.evaluate(() => { run.z = run.m.goal - 40 }); await p.waitForTimeout(1500); await shot(p, '14-快跑終點') });

    await load('blocks'); await f.click('a[href="#classic"]'); await f.waitForTimeout(400);
    const count = () => f.evaluate(() => { const g = JSON.parse(localStorage.getItem(Isle.key('blocks'))).games.classic; return [g.pieces, g.tray.filter(Boolean).length] });
    await f.evaluate(() => { const b = document.getElementById('board'); for (const key of ['1', 'Enter']) b.dispatchEvent(new KeyboardEvent('keydown', { key })) }); const one = await count(); await up();
    await both(`方塊挑戰：放完手上三塊才關門（到時已放 ${one[0]} 塊）`, async () => {
      for (let i = 0; i < 40 && await playing(p); i++) await f.evaluate(() => { const b = document.getElementById('board'), k = key => b.dispatchEvent(new KeyboardEvent('keydown', { key })); for (const n of ['1', '2', '3']) { k(n); for (let m = 0; m < 6; m++) k(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'][Math.random() * 4 | 0]); k('Enter') } }).catch(() => {});
    });

    await load('tower'); await f.waitForFunction(() => document.getElementById('load').hidden); await f.click('#maps button'); await f.waitForTimeout(200);
    await f.evaluate(() => { game.coins = 999; RULES.build(game, 'shrimp', 3, 3) || RULES.build(game, 'shrimp', 0, 0); window.sweep = setInterval(() => { if (game && game.state === 'play') { game.queue.length = 0; game.monsters.length = 0 } }, 50); document.getElementById('call').click() }); await up();
    check('府城守護隊：守完一波還沒守完整關，不關門', await playing(p) && await f.evaluate(() => game.wave === 1 && !game.active));
    await both('府城守護隊：守完整關才關門', () => f.evaluate(() => { game.wave = game.waves - 1; document.getElementById('call').click() }));

    await load('journey'); await f.click('#big'); await f.click('#go'); await f.waitForTimeout(300); await up();
    const ring = f; let kept; await both('環遊記大富翁版：玩完這一輪才關門', async () => { await tapOn(ring); await ring.waitForFunction(() => document.body.dataset.screen === 'home', null, { timeout: 60000 }); await ring.evaluate(() => clearInterval(tap)); kept = await ring.textContent('#resume') });
    await load('journey'); check('環遊記：下次從第 2 輪接著玩', kept.includes('第 2 輪') && (await f.textContent('#resume')) === kept, kept);
    await p.evaluate(() => document.getElementById('pwQuit').click()); await p.click('[data-y="0"]');

    await load('aquarium'); await f.click('#startTank'); await f.waitForTimeout(500); await f.evaluate(() => { const a = Tank.actors[0]; Tank.pet(a) }); await up();
    await both('海底養成缸：照顧到一半，打開貝殼才關門', () => f.evaluate(() => { const d = Store.data; d.dirt = []; for (const q of Daily.out(d)) { d.fed[q.id] = 3; d.pet[q.id] = true } UI.tasks(); Tank.tapClam() }));

    await load('colors'); await f.click('#modes [data-mode="free"]'); await f.waitForTimeout(400); await f.evaluate(() => pour('r')); await up();
    await both('魔法調色師自由彩繪：調好的顏色塗上去才關門', () => f.evaluate(() => document.querySelector('#village canvas').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 200, clientY: 200 }))));

    await load('robot'); await f.click('#worlds button'); await f.waitForTimeout(400); await up();
    await f.evaluate(() => document.querySelectorAll('#dots button')[1].click()); check('機器人：最後一關不能換到別關', await f.evaluate(() => S.index) === 0);
    await p.click('#pwQuit'); check('最後一關按離開，會說門要關了', (await p.textContent('#pwAsk')).includes('大門就會關起來')); await p.click('[data-y="0"]');

    await load('dino'); await up(); check('還在選單：直接關門', await gone(p));
    await p.context().close();

    const q = await open({ short: true }); await enter(q, 'a'); await q.evaluate(() => { K().pw.s = 600; PW.open() }); await choose(q, 'monster'); await q.waitForTimeout(1500);
    f = q.frames().find(x => x.url().includes('/monster/')); await f.click('#startDraw'); await q.evaluate(() => { K().pw.s = 1 }); await q.waitForFunction(() => document.getElementById('pwNote').textContent.includes('還在玩嗎'), null, { timeout: 15000 }); await shot(q, '15-還在玩嗎');
    await q.waitForTimeout(3100); await f.click('#paperWrap'); await q.waitForTimeout(300); check('碰一下就繼續玩', await playing(q) && await q.$eval('#pwNote', e => e.hidden));
    check('一直沒人碰就關門', await gone(q)); await q.context().close();
  };

  const only = process.argv.includes('--only') && process.argv[process.argv.indexOf('--only') + 1];
  if (only) await (only === 'main' ? main() : only === 'endless' ? endless() : only === 'last' ? lastRound(Object.keys(TAB)) : nine('a', only.split(','))); else {
  await Promise.all([main(), apart(), offline(), nine('a', ['teeth', 'puzzle', 'runner']), nine('b', ['band', 'blocks', 'shadow']), nine('a', ['feelings', 'fruit', 'party'])]);
  await Promise.all([nine('b', ['contraption', 'robot', 'aquarium']), nine('a', ['dino', 'colors']), nine('b', ['ninja', 'tower', 'journey']), tank()]);
  const all = Object.keys(TAB); await Promise.all([endless(), lastRound(all.slice(0, 10)), lastRound(all.slice(10))]);
  }
  check('沒有程式錯誤', !errs.length, errs);
  await b.close(); console.log(`\n${pass} 通過，${fail} 失敗`); process.exit(fail ? 1 : 0);
})();
