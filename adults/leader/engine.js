// 規則：狀態、選項效果、每日進度與結局。不碰畫面，可以在 node 裡測試。
(function(root){
const Story=root.Story||require('./story.js');
const clamp=v=>Math.max(0,Math.min(100,Math.round(v)));
// 信任和士氣越高，越難再往上加
const gain=(k,was,d)=>d>0&&k!=='energy'&&k!=='progress'&&was>50?Math.max(1,d*(1-(was-50)/60)):d;
const TIRED=15;            // 體力低於此值，就說不出需要耐心的話
const GOAL=80;             // 進度到這裡，紙鶴才穩
const E={TIRED,GOAL,
 fresh(){return{v:1,day:0,scene:0,node:null,phase:'scene',slots:2,energy:60,morale:50,progress:0,
  trust:{zhe:35,yun:44,wei:46,shan:36,an:42,lin:45},clues:{},flags:{},habits:{},picks:0,drinks:0,talks:{},rewinds:3,log:[]}},
 apply(s,fx){const got={};for(const k in fx||{}){const box=k in s.trust?s.trust:s,was=box[k];box[k]=clamp(was+gain(k,was,fx[k]));if(box[k]!==was)got[k]=box[k]-was}return got},
 teamTrust(s){return Story.team.reduce((a,k)=>a+s.trust[k],0)/Story.team.length},
 scene(s){return Story.days[s.day].scenes[s.scene]},
 // 進入節點：決定起點分支，並套用一次性的影響
 enter(s,name){const nodes=E.scene(s).nodes;let n=name||'start';if(typeof nodes[n]==='function')n=nodes[n](s);s.node=n;return nodes[n].enter?E.apply(s,nodes[n].enter(s)):{}},
 say(s,node){return typeof node.say==='function'?node.say(s):node.say},
 patient(o){return!!Story.habits[o.k].good},
 // 選項是否可選：'' 可以、'tired' 太累、'hidden' 還沒聽懂對方
 locked(s,o){if(o.need&&!s.clues[o.need])return'hidden';return s.energy<TIRED&&E.patient(o)?'tired':''},
 choose(s,o,where){
  const got=E.apply(s,o.fx),newClue=o.clue&&!s.clues[o.clue]?o.clue:null;
  if(newClue)s.clues[newClue]=true;
  if(o.set){s.flags[o.set]=true;if(o.set==='weiStay')delete s.flags.weiLeaving}
  s.habits[o.k]=(s.habits[o.k]||0)+1;s.picks++;s.log.push([where,o.t]);
  return{got,newClue}},
 // 午休行動
 free:{
  work:{name:'自己下去摺',note:'進度 +7，體力 −18',can:s=>s.energy>=18,run(s){s.flags.solo=(s.flags.solo||0)+1;s.habits.solo=(s.habits.solo||0)+1;return E.apply(s,{progress:7,energy:-18,morale:-2})}},
  drink:{name:'請大家喝飲料',note:s=>s.drinks?'士氣 +3，大家有點習慣了':'士氣 +8，體力 −4',can:()=>true,run(s){return E.apply(s,s.drinks++?{morale:3,energy:-4}:{morale:8,energy:-4})}},
  rest:{name:'到頂樓吹風',note:'體力 +25',can:()=>true,run(s){return E.apply(s,{energy:25})}},
  talk:{name:'找一個人聊聊',note:'體力 −6，可能聽懂心事',can:s=>s.energy>=6,run(s){return E.apply(s,{energy:-6})}}
 },
 chat(s,id){if(id==='wei'&&s.flags.weiLeaving&&s.day>=2)return Story.rescue;return s.talks[id]?null:Story.chats[id]},
 // 一天結束：團隊靠信任和士氣自己往前走
 night(s){const step=Math.round(2+E.teamTrust(s)*.1+s.morale*.06);const got=E.apply(s,{progress:step,energy:14});return{step,got}},
 flies(s){return s.progress>=GOAL-12&&!(s.flags.risk&&!s.flags.wait&&s.progress<GOAL+5)&&!(s.flags.gamble&&s.progress<GOAL-6)},
 ending(s){const t=E.teamTrust(s),p=s.progress,f=E.flies(s);
  if(!f&&t<50)return'reset';
  if((s.habits.solo||0)>=5)return'solo';
  if(s.flags.weiLeaving)return'bye';
  if(f&&p>=GOAL&&t>=66&&s.morale>=60)return'sky';
  if(f&&(t<52||s.morale<35))return'cost';
  if(t>=58)return'warm';
  return'steady'},
 epilogue(s,id){const t=s.trust[id];return Story.epilogue[id][id==='wei'&&s.flags.weiLeaving?0:t>=66?2:t>=42?1:0]}
};
if(typeof module!=='undefined')module.exports=E;
root.Engine=E;
})(globalThis);
