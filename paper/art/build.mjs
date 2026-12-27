// 重新產生剪紙島的圖：node paper/art/build.mjs [圖名…]（需要 Playwright 和 ffmpeg）
// 輸出到 paper/img/；is-paper（星球上的島）和 ic-paper（圖示）輸出到 art/
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { svg, P, E, R, L, scallop } from './paper.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const both = (x, fn) => fn(x, 1) + fn(x, -1);
const starPath = (x, y, r) => 'M' + Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .5 : r;
  return `${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`;
}).join('L') + 'Z';
const star = (x, y, r, c = 'yellow', lv = 'S') => P(c, starPath(x, y, r), lv);
const cloud = (x, y, k) => P('cream', `M${x - 90 * k} ${y}Q${x - 100 * k} ${y - 44 * k} ${x - 50 * k} ${y - 42 * k}Q${x - 30 * k} ${y - 92 * k} ${x + 16 * k} ${y - 62 * k}Q${x + 66 * k} ${y - 74 * k} ${x + 66 * k} ${y - 34 * k}Q${x + 106 * k} ${y - 30 * k} ${x + 96 * k} ${y}Z`, 'B');
const pine = (x, y, k, a = 'greenD', b = 'green') => R('wood', x - 9 * k, y - 34 * k, 18 * k, 40 * k, 3, 'S')
  + P(a, `M${x} ${y - 150 * k}L${x + 66 * k} ${y - 24 * k}H${x - 66 * k}Z`, 'M') + P(b, `M${x} ${y - 196 * k}L${x + 52 * k} ${y - 88 * k}H${x - 52 * k}Z`, 'M');
const tree = (x, y, k, c) => R('wood', x - 10 * k, y - 80 * k, 20 * k, 84 * k, 4, 'S') + P(c, scallop(x, y - 124 * k, 62 * k, 9, .2), 'M');
const flower = (x, y, c, k = 1) => L('greenD', `M${x} ${y}V${y - 34 * k}`, 6 * k, 'S') + P(c, scallop(x, y - 44 * k, 13 * k, 6, .45), 'S') + E('yellow', x, y - 44 * k, 6 * k, 6 * k, '');

// 大門：門框、屋頂、門板。開和關用同一個尺寸，換圖時不會跳
const frame = back => R(back, 210, 270, 380, 470, 0, '') + P(back, 'M210 290A190 190 0 0 1 590 290Z', '');
const arch = both(0, (_, s) => R('teal', 400 + s * 225 - 45, 300, 90, 452, 10, 'M') + R('tealD', 400 + s * 225 - 60, 716, 120, 44, 8, 'M') + star(400 + s * 225, 520, 26) + E('pink', 400 + s * 225, 610, 14, 14, 'S') + E('pink', 400 + s * 225, 430, 14, 14, 'S'))
  + `<g fill-rule="evenodd">${P('red', 'M130 330A270 270 0 0 1 670 330H590A190 190 0 0 0 210 330Z', 'M')}</g>`
  + [-68, -45, -23, 23, 45, 68].map((d, i) => { const a = (d - 90) * Math.PI / 180; return E(i % 2 ? 'yellow' : 'cream', 400 + Math.cos(a) * 230, 330 + Math.sin(a) * 230, 17, 17, 'S'); }).join('')
  + star(400, 84, 74, 'yellow', 'M') + E('orange', 400, 88, 20, 20, 'S');
const leaf = s => P('purple', `M${400 + s * 2} 752V140A190 190 0 0 ${s > 0 ? 1 : 0} ${400 + s * 190} 330V752Z`, 'M')
  + P('#a98bd0', `M${400 + s * 28} 470V216A146 146 0 0 ${s > 0 ? 1 : 0} ${400 + s * 160} 342V470Z`, 'S') + R('#a98bd0', s > 0 ? 428 : 240, 500, 132, 216, 10, 'S')
  + star(400 + s * 94, 370, 34, 'pink') + P('cream', scallop(400 + s * 94, 610, 30, 6, .4), 'S') + E('yellow', 400 + s * 94, 610, 13, 13, '');
const closed = frame('ink') + leaf(-1) + leaf(1) + arch + E('yellow', 400, 480, 74, 74, 'M') + E('orange', 400, 480, 56, 56, 'S') + P('ink', 'M400 446A20 20 0 0 1 411 483L418 518H382L389 483A20 20 0 0 1 400 446Z', '');
const swing = s => P('purple', `M${400 + s * 188} 752V322L${400 + s * 318} 250V796Z`, 'M') + P('#a98bd0', `M${400 + s * 212} 480V356L${400 + s * 292} 316V478Z`, 'S') + P('#a98bd0', `M${400 + s * 212} 720V516L${400 + s * 292} 516V750Z`, 'S');
const open = frame('yellowL') + P('yellow', scallop(400, 470, 150, 14, .3), 'S') + P('cream', scallop(400, 470, 96, 12, .25), 'S')
  + `<clipPath id="g"><path d="M210 752V330A190 190 0 0 1 590 330V752Z"/></clipPath><g clip-path="url(#g)">${P('hill', 'M190 660Q300 590 420 640Q520 600 620 650V780H190Z', 'S')}${P('green', 'M190 716Q400 660 620 710V780H190Z', 'S')}${star(292, 300, 26, 'pink')}${star(512, 330, 20, 'teal')}</g>`
  + arch + swing(-1) + swing(1);

const key = `<g transform="rotate(35 130 170)">` + R('yellow', 116, 130, 28, 180, 8, 'M') + R('yellow', 136, 236, 50, 24, 5, 'M') + R('yellow', 136, 278, 38, 24, 5, 'M') + '</g>'
  + `<g transform="rotate(35 130 170)">${P('yellow', starPath(130, 84, 84), 'M')}${E('orange', 130, 88, 26, 26, 'S')}</g>`;

const W = 1800, H = 1300;
const scene = R('sky', -30, -30, W + 60, H + 60, 0, '') + E('#c4e6e8', 900, 700, 820, 560, 'B') + E('#dff1ec', 900, 760, 560, 430, 'B')
  + P('yellowL', scallop(1420, 230, 128, 16, .3), 'B') + E('yellow', 1420, 230, 96, 96, 'M')
  + cloud(420, 300, 1.5) + cloud(1040, 170, .95) + cloud(1600, 520, 1.15) + cloud(130, 560, .9)
  + P('#8fbfb8', 'M-30 800Q200 560 470 720Q700 540 980 730Q1240 560 1480 700Q1680 600 1830 720V1330H-30Z', 'B')
  + pine(170, 800, .8, 'tealD', 'teal') + pine(300, 770, .6, 'tealD', 'teal') + pine(1650, 780, .8, 'tealD', 'teal') + pine(1530, 770, .55, 'tealD', 'teal')
  + P('hill', 'M-30 900Q300 740 640 860Q1000 770 1260 860Q1560 760 1830 880V1330H-30Z', 'B')
  + tree(120, 960, 1.35, 'orange') + pine(330, 940, 1.15) + tree(1690, 950, 1.4, 'pink') + pine(1480, 930, 1.1)
  + P('green', 'M-30 1040Q420 900 900 980Q1380 900 1830 1030V1330H-30Z', 'B')
  + P('paper', 'M770 968H1030Q1060 1090 1300 1330H500Q740 1090 770 968Z', 'S') + P('bun', 'M826 968H974Q1000 1100 1130 1330H670Q800 1100 826 968Z', 'S')
  + [[90, 1150, 'red'], [230, 1230, 'yellow'], [390, 1120, 'cream'], [480, 1250, 'pink'], [1340, 1130, 'cream'], [1450, 1240, 'red'], [1590, 1140, 'yellow'], [1720, 1230, 'pink']].map(([x, y, c]) => flower(x, y, c, 1.5)).join('');

const isle = `<g transform="translate(6 -4)">` + P('tealD', 'M22 236Q30 190 100 176Q170 156 250 170Q340 172 354 236Q190 292 22 236Z', 'M') + P('paper', 'M34 224Q52 176 130 172Q210 158 268 172Q330 180 342 224Q190 270 34 224Z', 'S')
  + P('green', 'M56 208Q80 170 150 168Q210 156 262 170Q312 178 322 206Q190 240 56 208Z', 'S') + pine(292, 200, .62) + tree(92, 200, .62, 'orange') + pine(128, 204, .42)
  + P('purple', 'M152 206V104A42 42 0 0 1 236 104V206Z', 'S') + L('ink', 'M194 66V206', 2, '')
  + both(0, (_, s) => R('teal', 194 + s * 52 - 10, 98, 20, 110, 3, 'S')) + P('red', 'M130 106A64 64 0 0 1 258 106H236A42 42 0 0 0 152 106Z', 'S')
  + [-60, -30, 30, 60].map(d => { const a = (d - 90) * Math.PI / 180; return E('cream', 194 + Math.cos(a) * 53, 106 + Math.sin(a) * 53, 4.5, 4.5, ''); }).join('')
  + star(194, 44, 25, 'yellow', 'M') + E('yellow', 194, 140, 18, 18, 'S') + P('ink', 'M194 130A6 6 0 0 1 197 141L200 151H188L191 141A6 6 0 0 1 194 130Z', '') + flower(268, 218, 'red', .5) + flower(118, 224, 'pink', .5) + '</g>';

export const sprites = {
  scene: [W, H, scene, 1, 5], 'gate-closed': [800, 820, closed, 1], 'gate-open': [800, 820, open, 1], key: [290, 340, key, 1],
  star: [100, 100, star(48, 50, 42, 'yellow', 'M'), 1.6],
  '../../art/is-paper': [380, 270, isle, 1], '../../art/ic-paper': [340, 340, `<g transform="translate(26 0)">${key}</g>`, .6],
};

const out = fileURLToPath(new URL('../img/', import.meta.url)), root = fileURLToPath(new URL('../', import.meta.url)), tmp = mkdtempSync(join(tmpdir(), 'paper-'));
const only = process.argv.slice(2), want = n => !only.length || only.includes(n);
const browser = await chromium.launch(), page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1800, height: 1300 } });
const webp = (from, to, scale) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', from, '-vf', `scale=iw*${scale / 2}:-1:flags=lanczos`, '-c:v', 'libwebp', '-quality', '84', join(out, to + '.webp')]);
for (const [name, [w, h, body, scale, rough]] of Object.entries(sprites)) {
  if (!want(name.split('/').pop())) continue;
  await page.setContent('<style>*{margin:0}svg{display:block}</style>' + svg(w, h, body, rough || 3));
  const f = join(tmp, name.split('/').pop() + '.png');
  await page.screenshot({ path: f, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
  webp(f, name, scale);
}
// 貼紙：直接用兩款遊戲自己的畫法畫出來，跟遊戲裡看到的一樣
const { writeFileSync } = await import('node:fs');
const save = (name, url) => { const f = join(tmp, name + '.png'); writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-c:v', 'libwebp', '-quality', '86', join(out, name + '.webp')]); };
if (want('stickers')) {
  await page.setContent('<canvas></canvas>');
  for (const f of ['train/art.js']) await page.addScriptTag({ path: join(root, f) });
  for (const [k, u] of await page.evaluate(() => ['dog', 'panda', 'bear', 'chick', 'fox', 'koala', 'monkey', 'tiger'].map(kind => {
    const c = document.createElement('canvas'); c.width = c.height = 260; const g = c.getContext('2d'); Art.animal(g, kind, 130, 156, 74); return [kind, c.toDataURL()];
  }))) save('train-' + k, u);
  await page.goto('about:blank'); await page.setContent('<canvas></canvas>');
  for (const f of ['util', 'paper', 'monster', 'art']) await page.addScriptTag({ path: join(root, `monster/js/${f}.js`) });
  for (const [i, u] of await page.evaluate(() => {
    const base = Monster.friends(), looks = [[0, 0, 'two', 'walk', 'party'], [0, 4, 'one', 'spring', 'crown'], [1, 3, 'lash', 'many', 'antenna'], [1, 0, 'three', 'walk', 'bow'], [2, 5, 'one', 'spring', 'none'], [2, 2, 'two', 'wing', 'sprout'], [0, 6, 'stalk', 'wheel', 'bow'], [1, 1, 'two', 'wing', 'horn']];
    return looks.map(([b, color, eyes, legs, hat], i) => {
      const s = base[b].strokes.map((q, j) => j === base[b].strokes.length - 1 ? q : { ...q, c: color }), m = Monster.create(s, 400, { eyes, legs, hat, mouth: i % 3, seed: 20 + i });
      const c = document.createElement('canvas'); c.width = c.height = 260; const k = Math.min(200 / (Monster.height(m) + 60), 200 / (m.w + 90)); Monster.draw(c.getContext('2d'), m, 130, 240, { s: k, t: .4 }); return [i + 1, c.toDataURL()];
    });
  })) save('monster-' + i, u);
}
// 後來加的遊戲（node paper/art/build.mjs stickers2）：能直接用遊戲圖的就直接用（見 paper.js 的 src），要組合的在這裡拼好
const add = want('stickers2'), at260 = 'const c=document.createElement("canvas");c.width=c.height=260;const g=c.getContext("2d");const im=u=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(u);i.src=u});';
if (add) {
  // 圖檔要從同一個網址讀，canvas 才能存檔
  const { createServer } = await import('node:http'), { readFileSync, existsSync } = await import('node:fs');
  const srv = createServer((q, r) => {
    const f = join(root, decodeURIComponent(q.url.split('?')[0]));
    if (!existsSync(f)) { r.writeHead(404); return r.end(); }
    let b = readFileSync(f);
    if (f.endsWith('shadow/index.html')) b = b.toString().replace('window.shadowGame = {', 'window.shadowGame = { animal, A,');
    r.writeHead(200, { 'Content-Type': { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp' }[f.split('.').pop()] || 'application/octet-stream' }); r.end(b);
  });
  await new Promise(r => srv.listen(0, r));
  const visit = g => page.goto(`http://localhost:${srv.address().port}/${g}/index.html`, { waitUntil: 'networkidle' });
  const all = async (g, list) => { for (const [k, u] of list) save(`${g}-${k}`, u); };
  await visit('blocks');
  await all('blocks', await page.evaluate(`(async()=>{${at260}const t=await im('img/tiles.webp'),w=t.width/6,out=[];for(const i of [12,13,14,15,16,17,18,8]){g.clearRect(0,0,260,260);g.drawImage(t,i%6*w,Math.floor(i/6)*w,w,w,20,20,220,220);out.push([i,c.toDataURL()])}return out})()`));
  await visit('teeth');
  await all('teeth', await page.evaluate(`(async()=>{${at260}const out=[],K=.25,put=async(n,x,y,s=1)=>{const i=await im('img/'+n+'.webp'),w=i.width/1.6*s*K,h=i.height/1.6*s*K;g.drawImage(i,130+(x-480)*K-w/2,130+(y-430)*K-h/2,w,h)};
    for(const f of ['croc','hippo','lion']){g.clearRect(0,0,260,260);await put(f+'-head',480,430);const [x,y]=FRIENDS[f].eyes;await put('eyes-happy',x,y,FRIENDS[f].eyes[2]);await put('smile',480,600);out.push([f,c.toDataURL()])}
    for(const n of ['bug1-happy','bug2-happy','bug3-happy','tube','cup']){const i=await im('img/'+n+'.webp'),k=220/Math.max(i.width,i.height);g.clearRect(0,0,260,260);g.drawImage(i,130-i.width*k/2,130-i.height*k/2,i.width*k,i.height*k);out.push([n.split('-')[0],c.toDataURL()])}return out})()`));
  await visit('band');
  await all('band', await page.evaluate(`(async()=>{${at260}const out=[],L={elephant:['ears','body','sing','trunk'],bear:['body','sing','drum','armL','armR'],frog:['body','bass','sing','arm'],rabbit:['body','sing','armL','armR'],cat:['tail','body','sing','xylo','armL','armR'],fox:['tail','body','uke','sing','arm']};
    for(const w in L){const b=L[w].map(p=>ART[w][p]),x0=Math.min(...b.map(q=>q[0])),y0=Math.min(...b.map(q=>q[1])),x1=Math.max(...b.map(q=>q[0]+q[2])),y1=Math.max(...b.map(q=>q[1]+q[3])),k=240/Math.max(x1-x0,y1-y0);g.clearRect(0,0,260,260);
     for(const [i,p] of L[w].entries())g.drawImage(await im('img/'+w+'-'+p+'.webp'),130+(b[i][0]-(x0+x1)/2)*k,130+(b[i][1]-(y0+y1)/2)*k,b[i][2]*k,b[i][3]*k);out.push([w,c.toDataURL()])}
    return out})()`));
  await visit('puzzle');
  await all('puzzle', await page.evaluate(`(async()=>{${at260}const out=[];for(const n of ['firetruck','elephant','rabbit','giraffe','whale','turtle','plane','bus']){const o=await Art.prepare(n,1);g.clearRect(0,0,260,260);Art.at(g,130,130,235/Math.max(o.w,o.h),o.cx,o.cy,()=>Art.whole(g,o));out.push([n,c.toDataURL()])}return out})()`));
  await visit('shadow');
  await all('shadow', await page.evaluate(`(async()=>{${at260}const {animal,A}=shadowGame,out=[];for(const k of ['rabbit','duck','cat','turtle','elephant','giraffe','octopus','crab']){const t=document.createElement('canvas');t.width=t.height=700;const h=t.getContext('2d');h.translate(350,350);animal(h,A[k],false,.5);
    const d=h.getImageData(0,0,700,700).data;let a=700,b=700,e=0,f=0;for(let y=0;y<700;y++)for(let x=0;x<700;x++)if(d[(y*700+x)*4+3]>40){a=Math.min(a,x);e=Math.max(e,x);b=Math.min(b,y);f=Math.max(f,y)}
    const z=235/Math.max(e-a,f-b);g.clearRect(0,0,260,260);g.drawImage(t,a,b,e-a,f-b,130-(e-a)*z/2,130-(f-b)*z/2,(e-a)*z,(f-b)*z);out.push([k,c.toDataURL()])}return out})()`));
  // 情緒小怪獸是用網頁疊圖的，直接拍照
  await visit('feelings');
  for (const who of ['maomao', 'bobo', 'doudou', 'huhu']) for (const m of ['happy', 'shy']) {
    await page.evaluate(([who, m]) => { document.body.innerHTML = '<div id="pic" style="position:fixed;left:200px;top:200px;width:400px;height:400px"></div>'; document.body.style.background = document.documentElement.style.background = 'none'; const e = new Monster(who).mood(m).el; document.getElementById('pic').append(e); }, [who, m]);
    await page.waitForTimeout(250); const f = join(tmp, 'm.png');
    await page.screenshot({ path: f, omitBackground: true, animations: 'disabled', clip: { x: 0, y: 0, width: 800, height: 800 } });
    save(`feelings-${who}-${m}`, await page.evaluate(async u => { const i = new Image(); i.src = u; await i.decode(); const t = document.createElement('canvas'); t.width = i.width; t.height = i.height; const h = t.getContext('2d'); h.drawImage(i, 0, 0); const d = h.getImageData(0, 0, t.width, t.height).data; let a = 1e4, b = 1e4, e = 0, f = 0; for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) if (d[(y * t.width + x) * 4 + 3] > 40) { a = Math.min(a, x); e = Math.max(e, x); b = Math.min(b, y); f = Math.max(f, y); } const c = document.createElement('canvas'); c.width = c.height = 260; const z = 235 / Math.max(e - a, f - b); c.getContext('2d').drawImage(t, a, b, e - a, f - b, 130 - (e - a) * z / 2, 130 - (f - b) * z / 2, (e - a) * z, (f - b) * z); return c.toDataURL(); }, 'data:image/png;base64,' + readFileSync(f).toString('base64')));
  }
  srv.close();
}
// 2026-12-27 加的七款（stickers3）：機器人、調色師、忍者、守護隊直接用遊戲圖，這三款要畫出來
if (want('stickers3')) {
  const { createServer } = await import('node:http'), { readFileSync, existsSync } = await import('node:fs');
  const srv = createServer((q, r) => { const f = join(root, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp' }[f.split('.').pop()] || 'application/octet-stream' }); r.end(readFileSync(f)); });
  await new Promise(r => srv.listen(0, r));
  // 在大畫布上畫好，再裁掉空白、縮成 260×260
  const trim = 'const T=document.createElement("canvas");T.width=T.height=1400;const h=T.getContext("2d",{willReadFrequently:true});const cut=()=>{const d=h.getImageData(0,0,1400,1400).data;let a=1400,b=1400,e=0,f=0;for(let y=0;y<1400;y++)for(let x=0;x<1400;x++)if(d[(y*1400+x)*4+3]>40){a=Math.min(a,x);e=Math.max(e,x);b=Math.min(b,y);f=Math.max(f,y)}const z=236/Math.max(e-a,f-b);g.clearRect(0,0,260,260);g.imageSmoothingQuality="high";g.drawImage(T,a,b,e-a,f-b,130-(e-a)*z/2,130-(f-b)*z/2,(e-a)*z,(f-b)*z);h.clearRect(0,0,1400,1400);return c.toDataURL()};';
  const draw = async (game, code) => {
    await page.goto(`http://localhost:${srv.address().port}/${game}/index.html`, { waitUntil: 'networkidle' });
    for (const [k, u] of await page.evaluate(`(async()=>{${at260}${trim}const out=[];${code};return out})()`)) save(`${game}-${k}`, u);
  };
  await draw('contraption', `const A=await im('img/atlas.webp');const put=(n,s=5)=>{const [x,y,w,q,u,v]=SPRITES[n],k=A.width/2048>1.2?A.width/2048:1;h.drawImage(A,u*SPRITE_SCALE,v*SPRITE_SCALE,w*SPRITE_SCALE,q*SPRITE_SCALE,700+x*s,700+y*s,w*s,q*s)};
    for(const [k,l] of [['ball-0',['ball-0']],['ball-1',['ball-1']],['ball-2',['ball-2']],['goal',['goal-back','cat-wait','goal-front']],['cat',['cat-happy']],['star',['star']],['box',['box']],['fan',['fan','fan-blade']]]){l.forEach(n=>put(n));out.push([k,cut()])}`);
  await draw('dino', `for(const n of ['trex','tricera','stego','brachio','ankylo','parasaur']){Rig.draw(h,n,{x:700,y:1100,s:1,skin:1,eyes:true});out.push([n,cut()])}for(const n of ['egg','ammonite']){const i=await im('img/'+n+'.webp');h.drawImage(i,300,300);out.push([n,cut()])}`);
  await draw('aquarium', `for(const [i,k] of ['fish','shark','puffer','turtle','jelly','octopus','seahorse'].entries()){Fish.draw(h,{id:'s'+i,kind:k,base:[1,4,2,3,6,5,0][i],strokes:[],w:370,h:290,flip:false,eyes:'round',tail:'fan',hat:'none',seed:1,days:6},700,700,{s:2.4,ph:.6,amp:.4,shade:false});out.push([k,cut()])}const d=Art.decor('ship');h.drawImage(d.c,300,300);out.push(['ship',cut()])`);
  srv.close();
}
await browser.close();
