// 從舊版搬進度：node tests/oldmove.test.js（需要 Playwright）
// 貼搬家碼 → 預覽 → 合併；重複貼不重複加、只補差額、壞掉的碼會擋下、不認得的欄位不收。
const fs = require('fs'), http = require('http'), path = require('path'); const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(root + '/index.html', 'utf8').replace('gw.oncontextmenu=e=>e.preventDefault();', 'gw.oncontextmenu=e=>e.preventDefault();window.TT={get S(){return S},renderSet,openMod,get merge3(){return merge3},get strip(){return strip}};');
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0]; if (u === '/') { s.writeHead(200, { 'Content-Type': 'text/html' }); return s.end(html) } const f = path.join(root, decodeURIComponent(u)); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end() } fs.createReadStream(f).pipe(s) });
const sum = t => { let h = 2166136261; for (let i = 0; i < t.length; i++)h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0; return h.toString(36) };
const enc = o => { const b = Buffer.from(JSON.stringify(o)).toString('base64url'); return `ISLAND1.${b}.${sum(b)}` };
const A = { pet: 'eel', stars: 20, earned: 50, love: 6, popBest: 30, best: { e1: 3, e2: 2, a1: 1 }, owned: ['coral'], wear: { left: 'coral' }, art: [{ p: 'cat', f: { 0: '#e53935' } }] };
const L = { pet: 'cat', stars: 5, earned: 9, love: 1, best: { m1: 2 }, owned: ['cap'], wear: { head: 'cap' } };
const code = (a = A, l = L, x = 'dev00001') => enc({ v: 1, x, kids: { alvin: a, lulu: l } });
const kid = (name, mode, o) => ({ name, mode, avatar: 'boy', pet: null, stars: 0, earned: 0, best: {}, owned: [], date: '', left: 0, ...o });
let bad = 0; const check = (n, ok, i) => { if (!ok) bad++; console.log(`${ok ? '✔' : '✘'} ${n}${ok ? '' : '  → ' + JSON.stringify(i)}`) };
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), errs = [];
  const page = async S => { const c = await b.newContext({ serviceWorkers: 'block' }); await c.addInitScript(s => { if (s && !localStorage.getItem('islandGame.v1')) localStorage.setItem('islandGame.v1', s) }, S && JSON.stringify(S)); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForTimeout(300); await p.evaluate(() => { TT.renderSet(); TT.openMod('set'); document.querySelector('#oim').open = true }); await p.waitForTimeout(50); return p };
  const read = async (p, t) => { await p.fill('#oiTxt', t); await p.click('#oiRead'); return p.textContent('#oiMsg') };
  const go = async p => { await p.click('#oiGo'); await p.waitForTimeout(150); return p.textContent('#oiMsg') };
  const kids = p => p.evaluate(() => JSON.parse(localStorage.getItem('islandGame.v1')).kids);

  let p = await page({ minutes: 10, kids: { alvin: kid('Alvin', 'school', { pet: 'dog', stars: 7, earned: 40, love: 2, popBest: 12, best: { e1: 1, e3: 3 }, owned: ['party'], wear: { head: 'party' }, snap: { '2026-12-20': { e: 30, s: 3 } } }), kid_ab12: kid('lulu', 'preschool', {}) } });
  await read(p, code().replace(/(.{40})/g, '$1\n'));/* LINE 可能會折行 */
  check('預設對到同編號、同名的孩子', (await p.$$eval('[data-oi]', x => x.map(y => y.value).join())) === 'alvin,kid_ab12');
  await go(p); let k = await kids(p), a = k.alvin, l = k.kid_ab12;
  check('星星、累積、愛心相加', a.stars === 27 && a.earned === 90 && a.love === 8, a);
  check('關卡和點點樂取最高', a.best.e1 === 3 && a.best.e2 === 2 && a.best.e3 === 3 && a.popBest === 30, a);
  check('原本的寵物和穿戴不變、舊配件保留', a.pet === 'dog' && a.wear.head === 'party' && a.owned.includes('coral') && a.owned.includes('party'), a);
  check('畫搬過來', a.art.length === 1 && a.art[0].p === 'cat', a.art);
  check('週報不把搬來的星星算成這週賺的', a.snap['2026-12-20'].e === 80 && a.snap['2026-12-20'].s === 23, a.snap);
  check('還沒有寵物的孩子沿用舊寵物和穿戴', l.pet === 'cat' && l.wear.head === 'cap' && l.stars === 5, l);
  await read(p, code()); await go(p); k = await kids(p);
  check('同一組碼貼兩次不重複加', k.alvin.stars === 27 && k.alvin.earned === 90 && k.alvin.art.length === 1, k.alvin);
  await read(p, code({ ...A, stars: 23, earned: 56 })); await go(p); k = await kids(p);
  check('舊版又玩了一下再搬，只補差額', k.alvin.stars === 30 && k.alvin.earned === 96, k.alvin);
  await read(p, code()); await p.selectOption('[data-oi=alvin]', 'new'); let m = await go(p);
  check('搬過的不能再放給別的孩子', /已經搬給別的孩子/.test(m) && Object.keys(await kids(p)).length === 2, m);
  await p.selectOption('[data-oi=alvin]', 'kid_ab12'); m = await go(p); check('兩份不能放給同一個孩子', /不能放給同一個/.test(m), m);
  await read(p, code(A, L, 'dev00002')); await go(p); k = await kids(p);
  check('另一台舊裝置的進度另外加', k.alvin.stars === 50 && k.kid_ab12.stars === 10, [k.alvin.stars, k.kid_ab12.stars]);
  const mm = await p.evaluate(() => { const l = TT.strip(TT.S), base = JSON.parse(JSON.stringify(l)); delete base.kids.alvin.oi; base.kids.alvin.stars = 7; const o = TT.merge3(base, l, base); return [o.kids.alvin.stars, Object.keys(o.kids.alvin.oi).length] });
  check('雲端合併後星星和搬過的紀錄都在', mm[0] === 50 && mm[1] === 2, mm);

  p = await page(null); await read(p, code()); await go(p); k = await kids(p);
  check('新裝置：自動新增兩位孩子，模式正確', k.alvin.mode === 'school' && k.lulu.mode === 'preschool' && k.lulu.avatar === 'girl' && k.alvin.stars === 20, k);
  check('空的搬家碼', /不是搬家碼/.test(await read(p, 'hello')));
  check('少貼一段會擋下', /不完整|不是搬家碼/.test(await read(p, code().replace(/.{12}(\.[0-9a-z]+)$/, '$1'))));
  check('舊版沒進度', /沒有進度/.test(await read(p, code({ stars: 0 }, {}))));
  await read(p, code({ ...A, stars: 1e9, best: { e1: 99, '<b>': 3 }, owned: ['<img src=x onerror=alert(1)>', 'coral'], art: [{ p: 'cat', f: { 0: '"/><script>' } }, { p: 'nope', f: {} }] }, L, 'dev00003')); await go(p); k = await kids(p);
  check('不認得的內容不收', k.alvin.best.e1 === 3 && !k.alvin.best['<b>'] && k.alvin.owned.join() === 'coral' && k.alvin.art.every(x => !JSON.stringify(x).includes('script')) && k.alvin.stars < 2e5, k.alvin);
  if (process.env.OLD_HTML) {/* 真的舊版頁面產生的碼 */
    const c = await b.newContext({ permissions: ['clipboard-read', 'clipboard-write'], viewport: { width: 1180, height: 820 } }), o = await c.newPage(); o.on('pageerror', e => errs.push('old: ' + e.message));
    await c.addInitScript(s => { if (!localStorage.getItem('islandGame.v1')) localStorage.setItem('islandGame.v1', s) }, JSON.stringify({ minutes: 10, kids: { alvin: { ...A, name: 'Alvin', date: '', left: 0 }, lulu: { ...L, name: 'LuLu', date: '', left: 0 } } }));
    await o.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: fs.readFileSync(process.env.OLD_HTML, 'utf8') }) : r.abort());
    await o.goto('http://localhost/'); await o.screenshot({ path: '/tmp/w/old1.png' }); await o.click('#mvOpen'); await o.click('#mvCopy'); await o.waitForTimeout(100); await o.screenshot({ path: '/tmp/w/old2.png' });
    const t = await o.evaluate(() => navigator.clipboard.readText()), t2 = await o.evaluate(() => { document.querySelector('#move [data-close]').click(); document.querySelector('#mvOpen').click(); return document.querySelector('#mvCode').value });
    check('舊頁：每次產生同一個裝置編號', t === t2);
    p = await page(null); await p.setViewportSize({ width: 820, height: 1180 }); await read(p, t); await p.locator('#oim').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/w/new.png' }); await go(p); k = await kids(p);
    check('舊頁的碼在新版搬得進來', k.alvin.stars === 20 && k.lulu.stars === 5 && k.alvin.pet === 'eel', k);
    await p.setViewportSize({ width: 390, height: 800 }); await read(p, t); await p.locator('#oim').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/w/new-m.png' });
  }
  check('沒有頁面錯誤', !errs.length, errs);
  console.log(bad ? `\n${bad} 項失敗` : '\n全部通過'); await b.close(); srv.close(); process.exit(bad ? 1 : 0)
})();
