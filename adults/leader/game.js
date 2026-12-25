// 畫面與流程。文字來自 story.js，規則來自 engine.js。
(function(){
const {people,habits,days,team,endings}=Story,E=Engine;
const $=id=>document.getElementById(id),app=$('app'),panel=$('panel'),cast=$('cast'),sheet=$('sheet');
const color={zhe:'#1f4f57',yun:'#b0502c',wei:'#8f6118',shan:'#6b3f5b',an:'#2a3556',lin:'#45445e'};
const img=n=>`img/${n}.webp`;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const btn=(text,fn,cls='btn')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
const sign=n=>(n>0?'+':'−')+Math.abs(n);

/* ---------- 存檔 ---------- */
const KEY='leader-week-v1',META='leader-week-meta';
const store={get(k){try{return JSON.parse(localStorage.getItem('adults.' + k))}catch{return null}},set(k,v){try{localStorage.setItem('adults.' + k,JSON.stringify(v))}catch{}},del(k){try{localStorage.removeItem('adults.' + k)}catch{}}};
const meta=Object.assign({seen:{},mute:false,plays:0},store.get(META));
const saveMeta=()=>store.set(META,meta);
let s=null,snap=null;
const save=()=>store.set(KEY,s);

/* ---------- 音效：全部即時合成 ---------- */
let ac;
function audio(){if(meta.mute)return null;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();return ac}catch{return null}}
function tone(f,t=0,d=.22,v=.09,type='triangle'){const a=audio();if(!a)return;const o=a.createOscillator(),g=a.createGain(),at=a.currentTime+t;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(v,at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+d);o.connect(g).connect(a.destination);o.start(at);o.stop(at+d+.02)}
function paper(){const a=audio();if(!a)return;const n=a.sampleRate*.09,b=a.createBuffer(1,n,a.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**2;const q=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();f.type='bandpass';f.frequency.value=2600;g.gain.value=.16;q.buffer=b;q.connect(f).connect(g).connect(a.destination);q.start()}
const sfx={good(){tone(523);tone(659,.09);tone(784,.18,.35)},bad(){tone(220,0,.3,.1);tone(196,.13,.4,.1)},ok(){tone(392,0,.2)},clue(){[523,659,784,1047].forEach((f,i)=>tone(f,i*.08,.4))},day(){[262,330,392,523].forEach((f,i)=>tone(f,i*.12,.6,.07))}};

/* ---------- 舞台 ---------- */
const mood={};
function setBg(id){const u=img('bg-'+id);if($('bg').getAttribute('src')!==u)$('bg').src=u}
function setCast(ids,speaker,m){
 document.querySelectorAll('.stage>:not(.bg):not(.cast)').forEach(n=>n.remove());
 if(m&&speaker in people)mood[speaker]=m;
 for(const n of [...cast.children])if(!ids.includes(n.dataset.id))n.remove();
 const others=ids.filter(i=>i!==speaker),solo=ids.includes(speaker),n=others.length;
 ids.forEach(id=>{
  let p=cast.querySelector(`[data-id=${id}]`);if(!p){p=el('img');p.dataset.id=id;p.alt='';cast.append(p)}
  const src=img(`${id}-${mood[id]||'ok'}`);if(p.getAttribute('src')!==src)p.src=src;
  let x=0,sc=1,b=1,z=1;
  if(id===speaker){z=5;p.classList.remove('pop');void p.offsetWidth;p.classList.add('pop')}
  else{const i=others.indexOf(id);
   if(solo){sc=.68;b=.88;const side=n===1?[31]:n===2?[-33,33]:n===3?[-36,35,-15]:[-38,37,-17,18];x=side[i];z=i>1?1:2}
   else if(n>1){sc=n>3?.62:n>2?.7:.8;x=(i-(n-1)/2)*(n>3?19:n>2?27:40);z=1+(i%2)}}
  p.style.cssText=`--x:${x};--s:${sc};--b:${b};--z:${z}`});
}
function stageTag(t){const n=el('div','tag',t);$('stage').append(n)}

/* ---------- HUD ---------- */
const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
function hud(){
 const g=(k,name,c)=>{const d=el('div','gauge'+(s[k]<(k==='energy'?E.TIRED:25)&&k!=='progress'?' low':''));d.style.cssText=`--v:${s[k]};--c:${c}`;d.append(el('span','',name),el('b','',s[k]),el('i'));return d};
 const t=btn('',teamSheet,'icon');t.innerHTML=svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 5.200a3.500 3.500 0 0 1 0 5.800M18 14.500c2.200.8 3.500 2.700 3.500 5.500"/>');t.setAttribute('aria-label','看組員');
 const m=btn('',menuSheet,'icon');m.innerHTML=svg('<path d="M4 7h16M4 12h16M4 17h16"/>');m.setAttribute('aria-label','選單');
 $('hud').replaceChildren(g('morale','士氣','#e09a86'),g('progress','進度','#d9a441'),g('energy','體力','#8fc0a8'),t,m);
}
// 內容放進可捲動的 .in；最後一排按鈕固定在底部
function view(name,...nodes){
 app.dataset.view=name;const foot=nodes.at(-1).className==='row'?[nodes.pop()]:[],box=el('div','in');
 box.append(...nodes);panel.replaceChildren(box,...foot);
}
const who=id=>{const n=el('div','who',people[id].name);n.append(el('small','',people[id].role));n.style.setProperty('--c',color[id]);return n};

/* ---------- 封面 ---------- */
function title(){
 sheet.hidden=true;$('bg').src=img('bg-stage');['zhe','yun','wei','shan','an'].forEach(i=>mood[i]='happy');setCast(team,'','');
 const t=el('img','titleart');t.src=img('title');t.alt='新手組長的一週';const c=el('img','flying');c.src=img('crane-4');c.alt='';$('stage').append(t,c);
 const saved=store.get(KEY),list=el('div','opts');
 if(saved&&saved.v===1)list.append(btn(`繼續：${days[saved.day].name}`,()=>{audio();s=saved;resume()}));
 list.append(btn(saved?'重新開始':'開始第一天',()=>{audio();start()},saved?'btn alt':'btn'));
 const row=el('div','row');row.append(btn('結局收藏',gallerySheet,'btn alt'),btn('怎麼玩',helpSheet,'btn alt'));list.append(row);
 if(/\/leader(\/|$)/.test(location.pathname)){const a=el('a','menu-link','所有遊戲');a.href='../index.html';list.append(a)} // 單獨發布時沒有選單
 view('title',el('p','line','五天，五位組員，一隻要飛起來的紙鶴。你說的每句話，他們都會記得。'),list);
}
function start(){s=E.fresh();for(const k in mood)delete mood[k];meta.plays++;saveMeta();dayCard()}
function resume(){for(const k in mood)delete mood[k];({day:dayCard,scene:()=>goto(s.next),free:freeTime,night:night,end:ending}[s.phase]||dayCard)()}

/* ---------- 一天的流程 ---------- */
function dayCard(){
 s.phase='day';s.scene=0;s.next=null;s.slots=2;s.dayStart={morale:s.morale,progress:s.progress,trust:{...s.trust}};save();sfx.day();
 const d=days[s.day];setBg(d.scenes[0].place);setCast([]);
 const left=4-s.day;
 view('day',el('h2','',d.name),el('p','line',d.theme),el('p','line me',left?`離試飛還有 ${left} 天`:'試飛就是今天'),btn('開始今天',()=>{paper();goto()}));
}
function goto(name){
 s.phase='scene';s.next=name||null;save();
 const sc=E.scene(s),got=E.enter(s,name),node=sc.nodes[s.node];
 hud();setBg(node.place||sc.place);
 const ids=node.cast||(s.node==='start'?sc.cast:sc.nodes.start.cast||sc.cast);
 lines(E.say(s,node),0,ids,()=>ask(node.ask,ids,sc,E.say(s,node),sc.id),sc,got);
}
function lines(list,i,ids,done,sc,got){
 const [id,m,text]=list[i],me=id==='me';
 setCast(ids,me?'':id,m);if(sc)stageTag(`${sc.time}　${sc.title}`);
 const go=()=>{paper();i+1<list.length?lines(list,i+1,ids,done,sc):done()};
 const n=btn('點一下繼續',e=>{e.stopPropagation();go()},'next');
 const out=[];if(!me)out.push(who(id));out.push(el('p','line'+(me?' me':''),text));if(got&&Object.keys(got).length)out.push(chips(got));out.push(n);
 view('talk',...out);panel.onclick=go;n.focus({preventScroll:true});
}
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function ask(opts,ids,sc,said,where,after){
 panel.onclick=null;snap=JSON.stringify(s);hud();
 const last=[...said].reverse().find(l=>l[0]!=='me')||said[said.length-1],end=said[said.length-1];
 setCast(ids,end[0]==='me'?'':end[0],end[1]);if(sc)stageTag(`${sc.time}　${sc.title}`);
 const q=el('p','ask');if(end[0]==='me')q.textContent=end[2];else{const b=el('b','',people[last[0]].name+'：');b.style.setProperty('--c',color[last[0]]);q.append(b,last[2])}
 const list=el('div','opts');
 for(const o of shuffle(opts)){const lock=E.locked(s,o);if(lock==='hidden')continue;
  const b=btn(o.t,()=>answer(o,opts,ids,sc,said,where,after),'opt'+(o.need?' gold':''));
  if(lock==='tired'){b.disabled=true;b.append(el('small','','你太累了，這句話說不出口'))}
  else if(o.need)b.append(el('small','',`因為你聽懂了${people[o.need].name}`));
  list.append(b)}
 view('ask',q,list);
}
function chips(got){
 const box=el('div','chips'),name={morale:'士氣',progress:'進度',energy:'體力'};
 for(const k in got)box.append(el('span','chip '+(got[k]>0?'up':'down'),`${name[k]||people[k].name} ${sign(got[k])}`));
 return box}
function answer(o,opts,ids,sc,said,where,after){
 const r=E.choose(s,o,where),[id,m,text]=o.re,h=habits[o.k];
 hud();setCast(ids.includes(id)?ids:[...ids,id],id,m);if(sc)stageTag(`${sc.time}　${sc.title}`);
 if(r.newClue)sfx.clue();else h.good?sfx.good():sfx.bad();
 const say=el('p','line');say.append(el('b','',people[id].name+'：'),text);
 const hear=el('div','hear');hear.append(el('span','',`${people[id].name}心裡聽到的是`),o.hear);
 const c=chips(r.got);c.prepend(el('span','chip habit',h.name));
 const row=el('div','row'),back=btn(`倒帶（剩 ${s.rewinds}）`,()=>{const left=s.rewinds-1;s=JSON.parse(snap);s.rewinds=left;paper();delete mood[id];ask(opts,ids,sc,said,where,after)},'btn alt slim');
 back.disabled=s.rewinds<1;
 row.append(back,btn('繼續',()=>{paper();after?after():o.go?goto(o.go):nextScene()}));
 const out=[el('p','said',o.t),say,hear,c];
 if(r.newClue){const k=el('div','clue');k.append(el('b','',`你聽懂了${people[r.newClue].name}`),people[r.newClue].clue);out.push(k)}
 view('reply',...out,row);
}
function nextScene(){
 s.scene++;const n=days[s.day].scenes.length;
 if(s.day<4&&s.scene===2)return freeTime();
 if(s.scene<n)return goto();
 s.day<4?night():ending();
}

/* ---------- 午休 ---------- */
function freeTime(){
 panel.onclick=null;
 if(s.slots<1){return goto()}
 s.phase='free';save();hud();setBg('pantry');setCast([]);stageTag('中午 12:00　午休');
 const list=el('div','opts');
 const talk=E.free.talk,add=(k,fn)=>{const f=E.free[k],b=btn(f.name,fn,'opt'),ok=f.can(s);b.append(el('small','',ok?(typeof f.note==='function'?f.note(s):f.note):'體力不夠了'));b.disabled=!ok;list.append(b)};
 add('talk',()=>{paper();pickPerson()});
 const quick=k=>()=>{const got=E.free[k].run(s);s.slots--;sfx.ok();hud();save();
  const text={work:'你捲起袖子，默默摺了一整個中午。沒有人過來問你在做什麼。',drink:'「組長請客！」連佩珊都點了全糖。',rest:'頂樓的風很舒服。你什麼都沒想，五分鐘。'}[k];
  setBg(k==='work'?'office':k==='rest'?'stage':'pantry');if(k==='drink'){team.forEach(i=>mood[i]='happy');setCast(team,'')}
  view('reply',el('p','line me',text),chips(got),(()=>{const r=el('div','row');r.append(btn('繼續',()=>{paper();team.forEach(i=>delete mood[i]);freeTime()}));return r})())};
 add('drink',quick('drink'));add('rest',quick('rest'));add('work',quick('work'));
 view('free',el('p','ask',`午休可以做 ${s.slots} 件事。你想怎麼用？`),list);
}
function pickPerson(){
 const list=el('div','team');
 for(const id of team){const b=member(id);const w=btn('',()=>{paper();chat(id)},'member');w.append(...b.childNodes);list.append(w)}
 const row=el('div','row');row.append(btn('回上一步',freeTime,'btn alt'));
 view('free',el('p','ask','想找誰聊聊？'),list,row);
}
function chat(id){
 E.free.talk.run(s);s.slots--;hud();
 const c=E.chat(s,id),next=()=>{save();mood[id]='ok';freeTime()};
 if(c){s.talks[id]=1;lines([c.say],0,[id],()=>ask(c.ask,[id],null,[c.say],'chat',next));
 }else{const got=E.apply(s,{[id]:5});const [w,m,t]=Story.chats[id].again;setCast([id],id,m);sfx.good();
  const row=el('div','row');row.append(btn('繼續',()=>{paper();next()}));view('reply',who(id),el('p','line',t),chips(got),row)}
}

/* ---------- 晚上 ---------- */
const stageOf=p=>p<22?0:p<42?1:p<62?2:p<E.GOAL?3:4;
const meter=(name,v,c,d)=>{const m=el('div','meter');const i=el('i');i.style.cssText=`--v:${v};--c:${c}`;const b=el('b','',v);if(d!=null)b.append(el('small','',d?sign(d):'±0'));m.append(el('span','',name),i,b);return m};
function night(){
 s.phase='night';save();panel.onclick=null;
 const d=days[s.day],a=s.dayStart,before=s.progress;
 // 先預覽結果，按下「回家」才寫入，重新整理也不會重複計算
 const t=JSON.parse(JSON.stringify(s));E.night(t);
 setBg('night');setCast([]);const c=el('img','crane');c.src=img('crane-'+stageOf(t.progress));c.alt='';$('stage').append(c);sfx.day();
 const nums=el('div','team');nums.style.gap='6px';
 nums.append(meter('進度',t.progress,'#c08a2c',t.progress-a.progress),meter('士氣',s.morale,'#c9705a',s.morale-a.morale));
 for(const id of team)nums.append(meter(people[id].name,s.trust[id],color[id],s.trust[id]-a.trust[id]));
 const n=el('div','lesson');n.append(el('h3','','今晚的筆記：'+d.note.title),el('p','',d.note.body),el('q','',d.note.line));
 const row=el('div','row');row.append(btn('回家睡覺',()=>{paper();s=t;s.day++;dayCard()}));
 view('night',el('h2','',d.name+'結束了'),el('p','',`大家下班前又摺了一段，進度 ${sign(t.progress-before)}。信任和士氣越高，隔天走得越快。`),n,nums,row);
}

/* ---------- 結局 ---------- */
function ending(){
 s.phase='end';save();panel.onclick=null;
 const key=E.ending(s),e=endings[key],first=!meta.seen[key];meta.seen[key]=1;saveMeta();
 setBg(e.place);team.forEach(i=>mood[i]=s.trust[i]>=66?'happy':s.trust[i]>=42?'ok':'sad');
 setCast(key==='bye'?['wei']:key==='solo'||key==='reset'?[]:team,'');
 if(key==='solo'||key==='reset'){const c=el('img','crane');c.src=img(key==='solo'?'crane-4':'crane-3');c.alt='';$('stage').append(c)}
 if(key==='sky'||key==='warm'){const c=el('img','flying');c.src=img('crane-4');c.alt='';c.style.cssText='right:6%;top:4%;width:30%';$('stage').append(c)}
 e.mood==='sad'?sfx.ok():sfx.clue();
 const n=Object.keys(meta.seen).length;
 const story=el('div','team');for(const t of e.text)story.append(el('p','',t));
 const crew=el('div','team');for(const id of team){const c=el('div','member');c.append(face(id),el('p','known',E.epilogue(s,id)));crew.append(c)}
 const hab=el('div','team');hab.style.gap='6px';const goods=Object.keys(habits).filter(k=>habits[k].good),bads=Object.keys(habits).filter(k=>!habits[k].good);
 const cnt=k=>s.habits[k]||0,max=Math.max(1,...Object.keys(habits).map(cnt));
 for(const k of [...goods,...bads]){const m=meter(habits[k].name,cnt(k)/max*100,habits[k].good?'#2e6f73':'#b9552f');m.lastChild.textContent=cnt(k)+' 次';hab.append(m)}
 const top=[...goods].sort((a,b)=>cnt(b)-cnt(a))[0],least=[...goods].sort((a,b)=>cnt(a)-cnt(b))[0],trap=[...bads].sort((a,b)=>cnt(b)-cnt(a))[0];
 const sum=el('div','lesson');sum.append(el('h3','','你的溝通習慣'));
 sum.append(el('p','',cnt(top)?`最拿手的是「${habits[top].name}」。${habits[top].tip}`:'這一週，你還沒有試過傾聽或授權。下一輪可以從「先問一句」開始。'));
 if(cnt(trap))sum.append(el('p','',`最常踩到「${habits[trap].name}」。${habits[trap].tip}`));
 if(least!==top)sum.append(el('p','',`下一輪可以多試「${habits[least].name}」。${habits[least].tip}`));
 const nums=el('div','team');nums.style.gap='6px';nums.append(meter('進度',s.progress,'#c08a2c'),meter('士氣',s.morale,'#c9705a'),meter('平均信任',Math.round(E.teamTrust(s)),'#2e6f73'));
 const row=el('div','row');row.append(btn('結局收藏',gallerySheet,'btn alt'),btn('再玩一次',()=>{store.del(KEY);start()}));
 view('end',el('p','fine',`${first?'新結局！':'結局'}　已收集 ${n} / ${Object.keys(endings).length}`),el('h2','',e.title),story,nums,el('h3','','後來的他們'),crew,sum,hab,el('p','fine','劇情和人物都是虛構的。溝通重點取自常見的管理觀念，不是專業訓練。'),row);
}

/* ---------- 彈出頁 ---------- */
function open(...nodes){const d=el('div');d.append(...nodes,btn('關閉',close));d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');sheet.replaceChildren(d);sheet.hidden=false;d.querySelector('button').focus({preventScroll:true})}
function close(){paper();sheet.hidden=true}
sheet.onclick=e=>{if(e.target===sheet)close()};
const face=id=>{const f=el('div','face');f.style.cssText=`--c:${({zhe:'#c9b088',yun:'#7fb0a8',wei:'#8fa58a',shan:'#d79a8b',an:'#e2cfa9',lin:'#93607d'})[id]};background-image:url(${img(`${id}-${s.trust[id]>=66?'happy':s.trust[id]>=36?'ok':'sad'}`)})`;return f};
function member(id){
 const p=people[id],c=el('div','member'),info=el('div'),known=s.clues[id];
 const m=el('div','meter');const i=el('i');i.style.cssText=`--v:${s.trust[id]};--c:${color[id]}`;m.append(el('b','',`${p.name}　${p.role}`),i,el('b','',s.trust[id]));
 info.append(m,el('p',known?'known':'',known?p.clue:p.bio+'（還不知道最在意什麼）'));c.append(face(id),info);return c}
function teamSheet(){const l=el('div','team');for(const id of [...team,'lin'])l.append(member(id));open(el('h2','','組員與信任'),l)}
function gallerySheet(){const u=el('ul','gallery');for(const k in endings){const got=meta.seen[k],li=el('li',got?'':'no'),i=el('img');i.src=img('bg-'+endings[k].place);i.alt='';li.append(i,el('span','',got?endings[k].title:'還沒走到'));u.append(li)}
 open(el('h2','','結局收藏'),el('p','fine',`已收集 ${Object.keys(meta.seen).length} / ${Object.keys(endings).length}`),u)}
function helpSheet(){const u=el('ul','team');for(const [a,b] of [['選一句話','每句話都會影響信任、士氣和進度。選完會看到對方心裡真正聽到的是什麼。'],['聽懂對方','問對問題，就會知道他在意什麼。之後會出現金色的特別選項。'],['顧好體力',`耐心也要花力氣。體力低於 ${E.TIRED}，好好說話的選項會說不出口。午休記得休息。`],['倒帶','說錯話可以重來，一輪有 3 次。']]){const li=el('li');li.append(el('h3','',a),el('p','',b));u.append(li)}
 open(el('h2','','怎麼玩'),u,el('p','fine','一輪大約 15 分鐘，進度會自動存在這台裝置的瀏覽器裡。'))}
function menuSheet(){const m=btn(meta.mute?'打開聲音':'關掉聲音',()=>{meta.mute=!meta.mute;saveMeta();m.textContent=meta.mute?'打開聲音':'關掉聲音';paper()},'btn alt');
 open(el('h2','','選單'),m,btn('怎麼玩',helpSheet,'btn alt'),btn('回到封面（會自動存檔）',title,'btn alt'))}

addEventListener('keydown',e=>{if(e.key==='Escape'&&!sheet.hidden)return close();if(!sheet.hidden)return;const o=[...panel.querySelectorAll('.opt')][+e.key-1];if(o&&!o.disabled)o.click()});
// 先載入角色圖，換表情時不會閃
addEventListener('load',()=>{for(const id in people)for(const m of ['ok','happy','sad','mad'])new Image().src=img(`${id}-${m}`)});
title();
})();
