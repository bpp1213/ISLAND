// 著色圖全檢：node tests/pics.test.js
// 需要 Playwright（Chromium）。會自己開一個本機伺服器載入 index.html，
// 逐張載入 PICS（精緻版、簡單版、舊版），檢查每一塊可塗區域（.rg）至少有一個點真的點得到它，
// 也就是沒有被外框、裝飾線（.ln／.dz）或其他區塊完全蓋住；並實際點一下確認會上色。
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace('gw.oncontextmenu=e=>e.preventDefault();', 'gw.oncontextmenu=e=>e.preventDefault();window.TT={PICS,loadPic,openColor,enterKid,show,get CB(){return CB}};');
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/' || u === '/index.html') { s.writeHead(200, { 'Content-Type': 'text/html' }); return s.end(html) }
  const f = path.join(root, u); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end() }
  s.writeHead(200); fs.createReadStream(f).pipe(s);
});
const LEGACY=()=>{const k=/beta=1/.test(location.search)?'islandGame.v1.beta':'islandGame.v1';if(!localStorage.getItem(k)&&!sessionStorage.getItem('blank'))localStorage.getItem('islandGame.cloud')||localStorage.setItem('islandGame.cloud',JSON.stringify({prevUid:'legacy-test'}));localStorage.setItem(k,JSON.stringify({minutes:10,kids:{alvin:{name:'Alvin',mode:'school',avatar:'boy',pet:null,stars:0,earned:0,best:{},owned:[],date:'',left:0},lulu:{name:'LuLu',mode:'preschool',avatar:'girl',pet:null,stars:0,earned:0,best:{},owned:[],date:'',left:0}}}))};/* 舊裝置：已經有 Alvin、LuLu（新裝置現在是空白開始） */
(async () => {
  await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, serviceWorkers: 'block' }); await ctx.addInitScript(LEGACY);
  const q = await ctx.newPage(); const errs = []; q.on('pageerror', e => errs.push(e.message));
  await q.goto(`http://localhost:${port}/index.html`); await q.waitForTimeout(400);
  await q.evaluate(() => { TT.enterKid('alvin'); TT.openColor() }); await q.waitForTimeout(300);
  const n = await q.evaluate(() => TT.PICS.length);
  let bad = 0, total = 0;
  for (let i = 0; i < n; i++) {
    const r = await q.evaluate(i => {
      TT.loadPic(i);
      const rg = [...document.querySelectorAll('#cSvg .rg')], miss = [];
      rg.forEach((el, j) => {
        const bb = el.getBoundingClientRect(); let hit = null;
        for (let gy = 1; gy < 32 && !hit; gy++) for (let gx = 1; gx < 32 && !hit; gx++) {
          const x = bb.left + bb.width * gx / 32, y = bb.top + bb.height * gy / 32;
          if (document.elementFromPoint(x, y) === el) hit = [x, y];
        }
        if (!hit) miss.push(j); else el.dataset.hx = hit[0] + ',' + hit[1];
      });
      return { id: TT.PICS[i][0], kind: TT.PICS[i][3] || 0, n: rg.length, miss };
    }, i);
    // 實際點一下（每張抽前 3 塊點得到的）確認會上色
    const pts = await q.$$eval('#cSvg .rg[data-hx]', els => els.slice(0, 3).map(e => [e.dataset.j, ...e.dataset.hx.split(',').map(Number)]));
    let colored = 0;
    for (const [j, x, y] of pts) { await q.mouse.click(x, y); await q.waitForTimeout(30); if (await q.evaluate(j => !!TT.CB.fills[j], j)) colored++ }
    total += r.n;
    const ok = !r.miss.length && colored === pts.length;
    if (!ok) bad++;
    console.log(`${ok ? '✔' : '✘'} ${r.id.padEnd(9)} ${['精緻', '舊版', '簡單'][r.kind]} ${String(r.n).padStart(3)} 塊${r.miss.length ? '  點不到：' + r.miss.join(',') : ''}${colored !== pts.length ? `  點了沒上色 ${pts.length - colored} 塊` : ''}`);
  }
  console.log(`\n${n} 張、${total} 塊；${bad ? bad + ' 張有問題' : '全部可以點、可以上色'}${errs.length ? '\n頁面錯誤：' + errs.join(' | ') : ''}`);
  await b.close(); srv.close(); process.exit(bad || errs.length ? 1 : 0);
})();
