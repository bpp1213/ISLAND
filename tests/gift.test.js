// 送禮紀錄檢查：node tests/gift.test.js（需要 Playwright）
// 只送東西、只送金幣、兩者都送，三種情況的收支紀錄都要寫得出送了什麼。
const fs=require('fs'),http=require('http'),path=require('path');const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(root+'/index.html','utf8').replace('gw.oncontextmenu=e=>e.preventDefault();','gw.oncontextmenu=e=>e.preventDefault();window.TT={S,FAk,enterKid,tSend,setTR:v=>TR=v,get cur(){return cur}};');
const srv=http.createServer((q,s)=>{const u=q.url.split('?')[0];if(u==='/'||u==='/index.html'){s.writeHead(200,{'Content-Type':'text/html'});return s.end(html)}const f=path.join(root,decodeURIComponent(u));if(!fs.existsSync(f)){s.writeHead(404);return s.end()}fs.createReadStream(f).pipe(s)});
const LEGACY=()=>{const k=/beta=1/.test(location.search)?'islandGame.v1.beta':'islandGame.v1';if(!localStorage.getItem(k)&&!sessionStorage.getItem('blank'))localStorage.getItem('islandGame.cloud')||localStorage.setItem('islandGame.cloud',JSON.stringify({prevUid:'legacy-test'}));localStorage.setItem(k,JSON.stringify({minutes:10,kids:{alvin:{name:'Alvin',mode:'school',avatar:'boy',pet:null,stars:0,earned:0,best:{},owned:[],date:'',left:0},lulu:{name:'LuLu',mode:'preschool',avatar:'girl',pet:null,stars:0,earned:0,best:{},owned:[],date:'',left:0}}}))};/* 舊裝置：已經有 Alvin、LuLu（新裝置現在是空白開始） */
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch();const c=await b.newContext({serviceWorkers:'block'});await c.addInitScript(LEGACY);const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(`http://localhost:${srv.address().port}/`);await p.waitForTimeout(400);
const r=await p.evaluate(()=>{TT.enterKid('alvin');const f=TT.FAk('alvin');f.inv.carrot=5;f.c=50;const out=[];
for(const give of [{carrot:2},{coin:10},{carrot:1,coin:5}]){TT.setTR({mode:'gift',give,want:{}});TT.tSend();out.push([TT.FAk('alvin').lg.at(-1),TT.FAk('lulu').lg.at(-1)].map(x=>x&&(x.z+' | '+x.a+x.u)))}
return {out,inv:TT.FAk('lulu').inv.carrot,c:[f.c,TT.FAk('lulu').c]}});
const want=[['送禮物給 LuLu：2 個紅蘿蔔 | 0x','Alvin 送的禮物：2 個紅蘿蔔 | 0x'],['送禮物給 LuLu | -10c','Alvin 送的禮物 | 10c'],['送禮物給 LuLu：1 個紅蘿蔔 | -5c','Alvin 送的禮物：1 個紅蘿蔔 | 5c']];
let bad=0;want.forEach((w,i)=>w.forEach((x,j)=>{const ok=r.out[i][j]===x;if(!ok)bad++;console.log(`${ok?'✔':'✘'} ${r.out[i][j]}${ok?'':'  （應為 '+x+'）'}`)}));
if(r.inv!==3){bad++;console.log('✘ LuLu 紅蘿蔔應為 3，實際',r.inv)}
if(errs.length){bad++;console.log('頁面錯誤：',errs)}
console.log(bad?`\n${bad} 項失敗`:'\n全部通過');await b.close();srv.close();process.exit(bad?1:0)})();
