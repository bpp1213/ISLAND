/* 剪紙島：大門、鑰匙、選遊戲、貼紙簿。遊戲在 paper/<名字>/，用 iframe 開，透過 paper/bridge.js 傳話。
   孩子的資料 k.pw = { d: 日期, n: 今天換了幾把, s: 鑰匙剩幾秒, st: { 貼紙: 張數 } }；家長設定 I.S.pw = { a, p, m, x } */
window.PW=(()=>{
const I=window.ISLE,{$,K,PRE,W,WL,KIDS,IC,wi,synth,hx,today,save,pick}=I;// 其他用到的（T、tone、show…）是 index.html 的函式
const RULE={a:10,p:5,m:10,x:2};// 預設規則：學齡 10 顆星、幼兒 5 顆星、一把 10 分鐘、每天 2 把（家長設定可以改）
const RANGE={a:[1,50,1],p:[1,50,1],m:[5,30,5],x:[0,5,1]};
/* 時間到之後，這一關一定可以玩完，沒有秒數上限。怕關卡開著沒人玩：ASK 秒沒碰先問，IDLE 秒沒碰就關門；一直在玩就每 NAG 秒提醒一次 */
const ASK=150,IDLE=180,NAG=180;
const IMG='paper/img/';
/* 每款 8 張貼紙；src 沒寫就是 paper/img/<遊戲>-<貼紙>.webp。加遊戲：放資料夾、接 bridge.js 的訊號、在這裡加一行、在 TABS 選一頁 */
const own=(g,end='')=>x=>`paper/${g}/img/${x}${end}.webp`;
const GAMES=[
 {k:'breakfast',n:'小熊早餐店',st:['rabbit','elephant','giraffe','cat','pig','frog','penguin','lion'],src:own('breakfast','-happy')},
 {k:'teeth',n:'刷牙小勇士',st:['croc','hippo','lion','bug1','bug2','bug3','tube','cup']},
 {k:'band',n:'動物樂團',st:['bear','rabbit','elephant','cat','frog','fox','star','bee'],src:x=>x==='star'||x==='bee'?`paper/band/img/song-${x}.webp`:`${IMG}band-${x}.webp`},
 {k:'feelings',n:'情緒小怪獸',st:['maomao-happy','bobo-happy','doudou-happy','huhu-happy','maomao-shy','bobo-shy','doudou-shy','huhu-shy']},
 {k:'monster',n:'畫畫怪獸',st:[1,2,3,4,5,6,7,8]},
 {k:'puzzle',n:'影子拼拼樂',st:['firetruck','elephant','rabbit','giraffe','whale','turtle','plane','bus']},
 {k:'blocks',n:'方塊爆爆樂',st:[12,13,14,15,16,17,18,8]},
 {k:'fruit',n:'水果消消樂',st:['orange','melon','guava','grape','pine','pitaya','chick','bee'],src:own('fruit')},
 {k:'train',n:'小火車救援隊',st:['dog','panda','bear','chick','fox','koala','monkey','tiger']},
 {k:'runner',n:'台南巷弄快跑',st:['beef','shrimp','toast','mango','tofu','ricecake','noodle','tea'],src:own('runner')},
 {k:'shadow',n:'光影魔法',st:['rabbit','duck','cat','turtle','elephant','giraffe','octopus','crab']},
 {k:'party',n:'全家派對',tag:'2～4 人',st:['bear-win','bunny-win','chick-win','mon-win','ele-ok','boat-0','pillow-1','star'],src:own('party')},
 {k:'colors',n:'魔法調色師',st:['rabbit','elephant','giraffe','cat','pig','frog','penguin','lion'],src:own('colors','-happy')},
 {k:'aquarium',n:'海底養成缸',st:['fish','shark','puffer','turtle','jelly','octopus','seahorse','ship']},
 {k:'contraption',n:'紙箱機關王',st:['ball-0','ball-1','ball-2','goal','cat','star','box','fan']},
 {k:'robot',n:'小小程式機器人',st:['robot-happy','robot-dizzy','robot-sleep','rabbit-happy','turtle-happy','penguin-happy','bear-happy','alien-happy'],src:own('robot')},
 {k:'dino',n:'恐龍挖挖樂',st:['trex','tricera','stego','brachio','ankylo','parasaur','egg','ammonite']},
 {k:'ninja',n:'紙片忍者對決',tag:'1～2 人',st:['cat-win','fox-win','rabbit-win','frog-win','star-cat','star-fox','star-rabbit','star-frog'],src:own('ninja')},
 {k:'tower',n:'府城守護隊',st:['shrimp-3','beef-3','fish-3','ice-3','toast-3','tea-3','lion','m-bossN-full'],src:own('tower')},
 {k:'journey',n:'小島環遊記',tag:'1～4 人',st:['lantern','teddy','kite','lion','candy','corn','ferry','start'],src:x=>`paper/journey/img/i-${x}.webp`}];
const pic=(g,x)=>g.src?g.src(x):`${IMG}${g.k}-${x}.webp`;
/* 一頁最多四款，一次不用選太多。幼兒先看動物朋友、學齡先看大冒險，之後記住上次看的（只記在這台） */
const TABS=[{n:'動物朋友',ic:'paper/breakfast/img/bear-happy.webp',g:['breakfast','teeth','band','feelings']},
 {n:'畫畫玩色',ic:`${IMG}aquarium-fish.webp`,g:['monster','colors','aquarium','puzzle']},
 {n:'動動腦',ic:`${IMG}blocks-13.webp`,g:['blocks','fruit','contraption','robot']},
 {n:'大冒險',ic:`${IMG}train-dog.webp`,g:['train','runner','shadow','dino']},
 {n:'一起玩',ic:'paper/ninja/img/cat-win.webp',g:['party','journey','ninja','tower']}];
const tabNow=()=>{let t=null;try{t=localStorage.getItem('paper.page.'+I.cur)}catch(e){}return TABS[t]?+t:PRE()?0:3};
const setTab=i=>{try{localStorage.setItem('paper.page.'+I.cur,i)}catch(e){}};
const inTab=i=>TABS[i].g.map(k=>GAMES.find(g=>g.k===k));
const tabsHTML=(at,a)=>`<div class="pwtabs" role="tablist">${TABS.map((t,i)=>`<button role="tab" aria-selected="${i===at}" data-${a}="${i}"><img src="${t.ic}" alt="">${t.n}</button>`).join('')}</div>`;
const TOTAL=GAMES.reduce((a,g)=>a+g.st.length,0);
const rule=()=>({...RULE,...(I.S.pw||{})}),price=()=>PRE()?rule().p:rule().a;
/* 每次都從 K() 拿最新的：雲端同步會換掉裡面的物件 */
function pw(k=K()){const p=k.pw=k.pw&&typeof k.pw==='object'?k.pw:{d:'',n:0,s:0};p.st=p.st||{};if(p.d!==today()){p.d=today();p.n=0;p.s=0}return p}
const left=()=>Math.max(0,rule().x-pw().n),mins=s=>s>=60?`${Math.ceil(s/60)} 分鐘`:`${s} 秒`;
const have=()=>GAMES.reduce((a,g)=>a+g.st.filter(x=>pw().st[g.k+'-'+x]>0).length,0);

document.body.insertAdjacentHTML('beforeend',`<section class="scr" id="paper" aria-label="剪紙島">
 <header class="pwtop"><button class="pwb pwround" id="pwBack" aria-label="回到星球">${IC.back}</button><h1>剪紙島</h1><button class="pwb" id="pwBook"></button><div class="pwb pwstar" id="pwStar"></div></header>
 <div id="pwMain"></div>
 <div id="pwPlay" hidden><header class="pwbar"><button class="pwb pwround" id="pwQuit" aria-label="離開遊戲">${IC.back}</button><b id="pwName"></b><span class="pwtime"><img src="${IMG}key.webp" alt=""><i><u id="pwFill"></u></i><b id="pwLeft"></b></span></header>
  <div id="pwFrame"></div><p id="pwNote" role="status" hidden></p><div id="pwGot" hidden></div></div>
 <div id="pwAsk" hidden><div class="pwcard" role="dialog" aria-modal="true"></div></div></section>`);
const main=$('#pwMain'),play=$('#pwPlay'),note=$('#pwNote'),askBox=$('#pwAsk');
let P=null,from='globe',busyDoor=false;// P：正在玩的這一次

/* ---- 大門和選遊戲 ---- */
function top(){$('#pwStar').innerHTML=`<img src="${IMG}star.webp" alt="星星"><b>${K().stars}</b>`;
 $('#pwBook').innerHTML=`貼紙簿 <b>${have()}/${TOTAL}</b>`}
function render(){top();if(busyDoor)return;const k=K(),p=pw(),c=price();
 if(p.s>0){const tab=tabNow();main.className='open';
  main.innerHTML=`<p class="pwsay"><img src="${IMG}key.webp" alt="">鑰匙還能玩 <b>${mins(p.s)}</b></p>
  ${tabsHTML(tab,'tab')}<div class="pwgames n${TABS[tab].g.length}">${inTab(tab).map(g=>`<button class="pwgame" data-g="${g.k}"><img src="${IMG}cover-${g.k}.webp" alt=""><b>${g.n}</b>${g.tag?`<i>${g.tag}</i>`:''}<small>貼紙 ${g.st.filter(x=>p.st[g.k+'-'+x]>0).length}/${g.st.length}</small></button>`).join('')}</div>`;return}
 const none=left()<1,poor=!none&&k.stars<c;main.className='shut';
 main.innerHTML=`<div class="pwgate"><img src="${IMG}gate-closed.webp" alt="關著的大門"></div><div class="pwbuy">${none
  ?`<p>${rule().x?'今天的門關起來了，明天再來玩！':'剪紙島今天休息！'}</p>`
  :poor?`<p>再 <b>${c-k.stars}</b> 顆星星，就能換一把鑰匙！</p>${from==='sleep'?'':'<button class="pwgo" data-a="earn">去闖關賺星星</button>'}`
  :`<button class="pwgo red" data-a="buy"><img src="${IMG}key.webp" alt="">換鑰匙<span><img src="${IMG}star.webp" alt="星星">${c}</span></button><p>一把玩 ${rule().m} 分鐘，今天還能換 ${left()} 把</p>`}</div>`}
function hello(){const k=K(),c=price();
 if(pw().s>0)T('歡迎來到剪紙島！選一個遊戲吧！','Welcome to Paper Island! Pick a game!');
 else if(left()<1)T('今天的門關起來了，明天再來玩！','The gate is closed for today. Come back tomorrow!');
 else if(k.stars<c)T(`再${c-k.stars}顆星星，就能換一把鑰匙！`,`You need ${c-k.stars} more stars for a key!`);
 else T(`用${c}顆星星換一把鑰匙，就能打開大門！`,`Trade ${c} stars for a key to open the gate!`)}
function open(o){from=o||'globe';busyDoor=false;closeAsk();render();show('paper');hello()}
function leave(){closeAsk();if(from==='sleep'||K().left<=0)return sleep();renderGlobe();show('globe')}

/* ---- 小視窗 ---- */
let onYes=null;
function ask(html,yes,no,fn){onYes=fn;askBox.firstElementChild.innerHTML=`${html}<div><button class="pwgo" data-y="1">${yes}</button><button class="pwgo quiet" data-y="0">${no}</button></div>`;askBox.hidden=false}
function closeAsk(){askBox.hidden=true;onYes=null}
askBox.onclick=e=>{const b=e.target.closest('[data-y]'),t=e.target.closest('[data-page]');if(t){tone(600,.06);return page(+t.dataset.page)}if(b){const f=b.dataset.y==='1'&&onYes;closeAsk();tone(600,.06);if(f)f()}else if(e.target===askBox)closeAsk()};

/* ---- 換鑰匙 ---- */
function askBuy(){const c=price();T(`要用${c}顆星星換一把鑰匙嗎？`,`Trade ${c} stars for a key?`);
 ask(`<img class="big" src="${IMG}key.webp" alt=""><p>要用 <b>${c}</b> 顆星星換一把鑰匙嗎？</p><small>你有 ${K().stars} 顆，換完剩 ${K().stars-c} 顆</small>`,'換鑰匙','先不要',buy)}
function buy(){const k=K(),c=price(),p=pw();if(busyDoor||p.s>0||left()<1||k.stars<c){render();return}
 k.stars-=c;blog(I.cur,'🗝️','剪紙島的鑰匙',-c,'s');p.n++;p.s=rule().m*60;save();top();
 busyDoor=true;const g=$('.pwgate');$('.pwbuy').innerHTML='<p>大門打開了！</p>';
 g.insertAdjacentHTML('beforeend',`<img class="pwkey" src="${IMG}key.webp" alt="">`);tone(520,.1);
 const who=I.cur,still=()=>I.screen==='paper'&&I.cur===who&&busyDoor;
 setTimeout(()=>{if(!still())return;g.innerHTML=`<img src="${IMG}gate-open.webp" alt="打開的大門">`;g.classList.add('pop');[0,.12,.24,.36].forEach((d,i)=>tone(523*[1,1.25,1.5,2][i],.25,'triangle',d));T('大門打開了！','The gate is open!')},1000);
 setTimeout(()=>{if(!still())return;busyDoor=false;render()},2700)}

/* ---- 貼紙簿 ---- */
function book(){const at=tabNow();
 ask(`<h2>貼紙簿</h2><div id="pwPage"></div><small>玩完一局，就會拿到一張貼紙</small>`,'關起來','',null);page(at);
 askBox.querySelector('.quiet').remove();T('這是你的貼紙簿！','This is your sticker book!')}
function page(at){const st=pw().st;$('#pwPage').innerHTML=tabsHTML(at,'page')+inTab(at).map(g=>`<h3>${g.n}</h3><div class="pwst">${g.st.map(x=>{const n=st[g.k+'-'+x]||0;return `<span class="${n?'':'no'}"><img src="${pic(g,x)}" alt="${n?'拿到的貼紙':'還沒拿到'}">${n>1?`<b>×${n}</b>`:''}</span>`}).join('')}</div>`).join('')}

/* ---- 玩遊戲 ---- */
async function start(id){const g=GAMES.find(x=>x.k===id);if(!g||P||pw().s<=0)return render();
 try{synth&&synth.cancel()}catch(e){}
 const me=P={g,who:I.cur,busy:false,ready:false,over:0,end:0,quiet:0,won:0};$('#pwName').textContent=g.n;note.hidden=true;$('#pwGot').hidden=true;play.hidden=false;bar();
 $('#pwFrame').innerHTML='<p class="pwwait">準備中…</p>';
 if(!await subReady()){if(P===me)stuck('小島剛更新好，請把小島關掉再打開一次');return}
 if(P!==me)return;
 const f=document.createElement('iframe');f.title=g.n;f.src=`paper/${g.k}/index.html#k=${encodeURIComponent(I.cur)}`;me.f=f;$('#pwFrame').appendChild(f);
 me.wait=setTimeout(()=>{if(P===me&&!me.ready)stuck('打不開遊戲，第一次玩要先連上網路')},15000)}
function stuck(t){$('#pwFrame').innerHTML=`<p class="pwwait">${t}</p>`}
function stop(){if(!P)return;clearTimeout(P.wait);P=null;$('#pwFrame').innerHTML='';play.hidden=true;note.hidden=true;$('#pwGot').hidden=true;try{synth&&synth.cancel()}catch(e){}save()}
const quit=()=>{stop();render()};
function bar(){const s=pw().s;$('#pwLeft').textContent=P&&P.over?'最後一關':mins(s);$('#pwFill').style.transform=`scaleX(${Math.min(1,s/(rule().m*60)).toFixed(3)})`}
let noteT=0;function say2(t,ms){note.textContent=t;note.hidden=false;clearTimeout(noteT);if(ms)noteT=setTimeout(()=>{note.hidden=true},ms)}
/* 關門：先說一聲，5 秒後回到大門；剛過關就多留一下，看完結果 */
function finish(){if(!P||P.end)return;const me=P;P.end=1;closeAsk();say2('時間到囉，大門要關起來了！');tone(660,.2);tone(523,.3,'sine',.2);
 setTimeout(()=>{if(P!==me)return;quit();T(left()?'鑰匙的時間用完囉！':'鑰匙的時間用完囉，明天再來玩！',left()?'Your key has run out!':'Your key has run out. See you tomorrow!')},Date.now()-P.won<30000?8000:5000)}
setInterval(()=>{if(!P)return;
 if(I.screen!=='paper'||I.cur!==P.who||!K())return stop();
 if(!P.ready||P.end||document.hidden)return;const p=pw();
 logEnt(K(),'paper').s++;
 if(p.s>0){p.s--;if(p.s%5===0)save();if(p.s===60){say2('還剩一分鐘喔',5000);tone(880,.15)}}
 if(p.s<=0){if(!P.busy)finish();else if(!P.over++){P.quiet=0;say2('時間到囉，玩完這一關就回家',6000);tone(660,.2);P.f.contentWindow.postMessage({isle:'last'},'*')}
  else if(++P.quiet>=IDLE)finish();else if(P.quiet===ASK)say2('還在玩嗎？碰一下畫面就繼續');else if(P.over%NAG===0&&P.quiet<ASK)say2('這是最後一關，玩完就回家囉',6000)}
 bar()},1000);
addEventListener('message',e=>{if(!P||!P.f||e.source!==P.f.contentWindow||!e.data)return;const m=e.data.paper;
 if(m==='ready')P.ready=true;else if(m==='start')P.busy=true;else if(m==='rest'){P.busy=false;if(P.over)finish()}else if(m==='done'){P.won=Date.now();reward()}else if(m==='touch')awake()});
/* 有人在玩：重新算，問過的話收起來 */
function awake(){if(!P)return;if(P.quiet>=ASK&&!P.end)note.hidden=true;P.quiet=0}
play.addEventListener('pointerdown',awake);askBox.addEventListener('pointerdown',awake);
/* 完成一局：給還沒有的貼紙，都有了就給張數最少的；不給星星 */
function reward(){const g=P.g,k=K(),p=pw(),n=x=>p.st[g.k+'-'+x]||0,low=Math.min(...g.st.map(n)),x=pick(g.st.filter(y=>n(y)===low));
 p.st[g.k+'-'+x]=low+1;const X=islandDone(islStage(k,W()),null);save();
 const b=$('#pwGot');b.innerHTML=`<img src="${pic(g,x)}" alt=""><b>${low?'再一張貼紙！':'新貼紙！'}</b>`;b.hidden=true;void b.offsetWidth;b.hidden=false;setTimeout(()=>{b.hidden=true},3200);
 if(X.stamp)setTimeout(()=>{if(P)stampFx(I.cur,'paper',X)},3300)}

main.onclick=e=>{const g=e.target.closest('[data-g]'),a=e.target.closest('[data-a]'),t=e.target.closest('[data-tab]');if(busyDoor)return;
 if(t){tone(600,.06);setTab(+t.dataset.tab);return render()}
 if(g){tone(600,.08);start(g.dataset.g)}else if(a&&a.dataset.a==='buy'){tone(600,.08);askBuy()}else if(a){renderGlobe(0);show('globe');T('去闖關賺星星吧！','Let us play some levels and earn stars!')}};
$('#pwBack').onclick=leave;$('#pwBook').onclick=()=>{tone(600,.08);book()};
$('#pwQuit').onclick=()=>{if(!P)return;if(!P.ready||P.end)return quit();ask(`<p>要離開這個遊戲嗎？</p><small>${P.over?'時間到了，離開之後大門就會關起來':'鑰匙剩下的時間會留著，今天還能用'}</small>`,'繼續玩','離開',null);askBox.querySelector('.quiet').onclick=quit};
addEventListener('pagehide',()=>{if(P)save()});

/* ---- 「今天的遊戲時間到囉」畫面：鑰匙時間另外算，所以這裡也能進大門 ---- */
$('#sleepBed').insertAdjacentHTML('beforebegin','<button class="act" id="sleepPaper" hidden>🗝️ 剪紙島</button>');
$('#sleepPaper').onclick=()=>{const i=WL(I.cur).findIndex(w=>w.k==='paper');if(i<0)return;wi[I.cur]=i;open('sleep')};
function sleepBtn(){$('#sleepPaper').hidden=!(pw().s>0||(left()>0&&K().stars>=price()))}

/* ---- 家長設定 ---- */
function setHTML(){const r=rule(),row=(t,k,u)=>`<div class="srow" style="margin-top:12px"><span>${t}</span><div class="stp"><button data-pw="${k}:-1">−</button><b>${r[k]}${u}</b><button data-pw="${k}:1">+</button></div></div>`;
 return `<div class="kman"><b>🗝️ 剪紙島的鑰匙</b>${row('學齡模式的價格','a',' 顆')}${row('幼兒模式的價格','p',' 顆')}${row('一把可以玩','m',' 分')}${row('每人每天最多','x',' 把')}
 ${KIDS().map(id=>{const p=pw(I.S.kids[id]);return `<div class="srow" style="margin-top:12px"><span>${hx(I.S.kids[id].name)}：今天換了 ${p.n} 把${p.s>0?`，還剩 ${mins(p.s)}`:''}</span><button class="btn" data-pwg="${id}" style="width:auto">送一把</button></div>`}).join('')}
 <p class="hint" style="text-align:start">鑰匙當天有效，不算在每天的遊戲時間裡；時間到時，正在玩的那一關可以玩完再結束；放著 3 分鐘沒人碰就會關門。每天 0 把就是關閉。送的鑰匙不扣星星，也不算把數。</p></div>`}
$('#setBody').addEventListener('click',e=>{const b=e.target.closest('[data-pw]'),g=e.target.closest('[data-pwg]');if(!b&&!g)return;e.stopPropagation();
 if(b){const [k,d]=b.dataset.pw.split(':'),[lo,hi,by]=RANGE[k];I.S.pw={...rule(),[k]:Math.max(lo,Math.min(hi,rule()[k]+d*by))}}
 else pw(I.S.kids[g.dataset.pwg]).s+=rule().m*60;
 save();renderSet()},true);
return{open,sleepBtn,setHTML}})();
