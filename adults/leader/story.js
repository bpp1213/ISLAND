// 劇本。只放文字與數值，規則在 engine.js。
//
// 節點 node：{ say:[[誰, 表情, 台詞]], ask:[選項] }，say 和 ask 可以是 (s)=>... 依狀態改變
// 選項 opt：{ t:你說的話, k:溝通習慣, fx:{ 組員信任, morale, progress, energy }, re:[誰, 表情, 回應],
//            hear:對方心裡聽到的, clue:聽懂誰的心事, set:旗標, need:需要先聽懂誰, go:下一個節點 }
// 誰為 'me' 是旁白。
(function(root){
const people={
 zhe:{name:'阿哲',role:'資深摺紙師',bio:'技術最強，話最少。',clue:'他在意的不是頭銜，而是專業沒被當一回事。'},
 yun:{name:'小芸',role:'專案企劃',bio:'衝勁十足，喜歡站到前面。',clue:'她搶著報告，是怕自己的努力沒有人看見。'},
 wei:{name:'大偉',role:'膠合組',bio:'有求必應的好人。',clue:'他想走，是因為每天到家時，孩子都睡了。'},
 shan:{name:'佩珊',role:'品質把關',bio:'說話很直，標準很高。',clue:'她這麼嚴，是因為上次出包時，只有她一個人被罵。'},
 an:{name:'小安',role:'新人',bio:'做事細心，遇到問題不敢說。',clue:'小安不是沒問題，是怕問了會被覺得很笨。'},
 lin:{name:'林經理',role:'你的老闆',bio:'急性子，只聽結論。',clue:'他一直催，是因為他也得對上面交代。'}
};
const habits={
 listen:{name:'傾聽',good:1,tip:'先問、先聽，再給答案。'},
 clear:{name:'說清楚',good:1,tip:'講事實、講影響、講條件。'},
 credit:{name:'肯定',good:1,tip:'具體說出誰做了什麼。'},
 delegate:{name:'授權',good:1,tip:'把舞台和決定權交出去。'},
 protect:{name:'擔當',good:1,tip:'站在前面，扛住壓力。'},
 rush:{name:'急著解決',tip:'對方還沒說完，你已經給答案了。'},
 avoid:{name:'避開',tip:'當下很和氣，問題留到後面。'},
 blame:{name:'指責',tip:'話是真的，但對方只記得被罵。'},
 solo:{name:'自己扛',tip:'今天比較快，明天大家更依賴你。'}
};

const days=[
{name:'星期一',theme:'上任',scenes:[
 {id:'m1',time:'早上 9:00',title:'第一次站會',place:'meeting',cast:['zhe','yun','shan','wei','an'],nodes:{
  start:{say:[
    ['me','','你今天升上組長。這週五下午 3 點，客戶要來看「紙鶴一號」試飛。'],
    ['zhe','ok','恭喜。所以以後要叫你組長了？'],
    ['yun','happy','組長組長，要不要先講幾句話？'],
    ['me','','五個人都看著你。你的第一句話是？']],
   ask:[
    {t:'大家照舊就好，我不會管太多，有事再來找我。',k:'avoid',fx:{shan:-4,an:-3,morale:1},re:['shan','ok','……好。那今天要先做什麼？'],hear:'所以到底誰決定順序？',go:'an'},
    {t:'週五試飛。我想先聽聽，大家卡在哪？',k:'listen',fx:{zhe:5,shan:5,wei:4,yun:3,an:4,energy:-4},re:['zhe','ok','喔？先聽我們的。可以啊。'],hear:'他沒有一上來就下指令，再觀察看看。',go:'an'},
    {t:'我先宣布三個新規定，從今天開始，請大家配合。',k:'rush',fx:{zhe:-6,yun:-3,shan:1,morale:-4},re:['zhe','mad','才第一天就三個？'],hear:'他還沒看過我們怎麼做，就想改。',go:'an'}]},
  an:{say:[
    ['me','','輪到新人小安。小安把一張摺壞的紙藏到背後。'],
    ['an','sad','我……我沒什麼問題。']],
   ask:[
    {t:'沒問題就好，那我們節省時間，下一位！',k:'rush',fx:{an:-5,progress:1},re:['an','sad','……嗯。'],hear:'還好沒被發現。可是第三摺到底要怎麼摺？'},
    {t:'你手上那張，等一下一起看？',k:'listen',fx:{an:8,energy:-4},clue:'an',re:['an','ok','可以嗎？其實我第三摺一直摺不好。'],hear:'他看到了，可是沒有在大家面前講我。'},
    {t:'有問題要說啊，你不說我怎麼幫你？',k:'blame',fx:{an:-8,wei:-2},re:['an','sad','對不起……'],hear:'完了，第一天就被唸。以後更不能講。'}]}}},
 {id:'m2',time:'上午 10:30',title:'資深同事的刺',place:'office',cast:['zhe'],nodes:{
  start:{say:[
    ['zhe','mad','翅膀的摺法我早就說要改。不過現在你是組長，你決定啊。']],
   ask:[
    {t:'對，現在我是組長。那就照原本的做。',k:'rush',fx:{zhe:-10,progress:2},re:['zhe','mad','收到，組長。'],hear:'好，那出事別來問我。',go:'report'},
    {t:'你說要改，是看到什麼？',k:'listen',fx:{zhe:7,energy:-4},re:['zhe','ok','第三摺。風一大，那裡會裂。'],hear:'總算有人問原因了。',go:'report'},
    {t:'好好好，你最懂，都聽你的。',k:'avoid',fx:{zhe:-3},re:['zhe','ok','我不是要你聽我的……算了。'],hear:'他只是想趕快結束這段話。',go:'report'}]},
  report:{say:[
    ['zhe','ok','這件事，我去年寫過一份報告。沒有人看。']],
   ask:[
    {t:'去年的事先放一邊，這週先趕進度。',k:'rush',fx:{zhe:-7,progress:2},re:['zhe','mad','嗯。每年都這麼說。'],hear:'跟去年一模一樣。'},
    {t:'那你直接改，不用跟我說，我相信你。',k:'avoid',fx:{zhe:1,shan:-4,progress:1},re:['zhe','ok','……不用測試嗎？'],hear:'這是相信我，還是不想管？'},
    {t:'報告給我。下午你帶我排一次翅膀測試。',k:'delegate',fx:{zhe:9,progress:2,energy:-5},clue:'zhe',set:'tested',re:['zhe','happy','……好。兩點，工作台見。'],hear:'他是真的要看，不是說說而已。'}]}}},
 {id:'m3',time:'下午 4:30',title:'老闆的急件',place:'boss',cast:['lin'],nodes:{
  start:{say:[
    ['lin','ok','結論先講。客戶想多看一隻小的，明天要。可以嗎？']],
   ask:[
    {t:'可以！沒問題，明天早上一定給您，交給我們。',k:'avoid',fx:{lin:5,wei:-7,shan:-5,morale:-7,progress:-3},set:'overload',re:['lin','happy','很好，爽快。'],hear:'他說可以，那就是可以。下次再多給一點。'},
    {t:'小的明天給，大的塗裝延到週四，好嗎？',k:'clear',fx:{lin:4,energy:-4},re:['lin','ok','嗯？為什麼不能兩個都要？'],hear:'有條件、有選項。至少他想過。',go:'why'},
    {t:'明天？這不可能，大家手上都滿了。',k:'rush',fx:{lin:-7,wei:2},re:['lin','mad','我問的是怎麼做，不是能不能。'],hear:'他在跟我訴苦，沒有給我辦法。',go:'why'}]},
  why:{say:[['lin','ok','給我一個理由。']],
   ask:[
    {t:'都趕的話，翅膀沒時間測，會摔。',k:'protect',fx:{lin:8,zhe:4,wei:4,energy:-4},clue:'lin',re:['lin','ok','摔了更難看。好，小的先，塗裝延。'],hear:'他講的是風險，這個我可以往上報。'},
    {t:'因為大家真的很累，已經撐很久了。',k:'avoid',fx:{lin:-3,morale:1,progress:-1},re:['lin','ok','累我知道。給我數字，我才能幫你擋。'],hear:'我聽得懂，可是這句話我沒辦法往上報。'},
    {t:'……那我們拚拚看，兩個都做。',k:'avoid',fx:{lin:3,wei:-6,shan:-5,morale:-6,progress:-2},set:'overload',re:['lin','happy','我就知道你可以。'],hear:'原來多問一句，他就會答應。'}]}}}
],note:{title:'先問，再答',body:'對方丟出一句帶刺的話時，後面通常藏著一個具體的擔心。先問原因，你才知道要解決哪一題。',line:'「你會這樣說，是看到了什麼？」'}},

{name:'星期二',theme:'搶功',scenes:[
 {id:'t1',time:'早上 9:30',title:'誰做的？',place:'meeting',cast:['yun','lin','shan','an'],nodes:{
  start:{say:[
    ['lin','happy','小隻的紙鶴做得很漂亮！誰做的？'],
    ['yun','happy','是我！我昨天趕出來的！'],
    ['me','','圖是佩珊畫的，紙是小安裁到晚上的。兩個人都沒說話。']],
   ask:[
    {t:'（先不說話，會後再處理）',k:'avoid',fx:{shan:-7,an:-6,yun:1},re:['shan','mad','……'],hear:'組長明明知道，卻不說。',go:'talk'},
    {t:'其實不是她一個人做的，這一點要在這裡講清楚。',k:'blame',fx:{yun:-10,shan:2,morale:-3},re:['yun','sad','我、我又沒有說是我一個人……'],hear:'他讓我在經理面前好丟臉。',go:'talk'},
    {t:'小芸趕出來的，圖是佩珊畫的，紙是小安裁到晚上的。',k:'credit',fx:{shan:7,an:8,yun:2,morale:4,energy:-3},re:['an','happy','（抬起頭，耳朵紅了）'],hear:'他記得我昨天留到幾點。',go:'talk'}]},
  talk:{place:'pantry',cast:['yun'],say:[
    ['me','','會後，你在茶水間遇到小芸。'],
    ['yun','mad','我哪有搶功？我只是在報告啊。']],
   ask:[
    {t:'你每次都這樣，大家都看在眼裡。',k:'blame',fx:{yun:-9},re:['yun','mad','「每次」？「大家」？是誰說的？'],hear:'原來大家都在背後講我。'},
    {t:'剛才你說「是我」，佩珊和小安很洩氣。',k:'clear',fx:{yun:5,shan:2,energy:-4},re:['yun','sad','……我沒想到這個。'],hear:'他講的是那一句話，不是我這個人。',go:'fear'},
    {t:'沒事沒事，別放在心上，下次稍微注意一下就好。',k:'avoid',fx:{yun:-1,shan:-3},re:['yun','ok','喔，好。'],hear:'所以到底有沒有事？'}]},
  fear:{say:[['yun','sad','我只是怕……經理不知道我有在做事。']],
   ask:[
    {t:'下次你主講，把大家做的都講出來。',k:'delegate',fx:{yun:9,shan:3,morale:2,energy:-3},clue:'yun',set:'yunHost',re:['yun','happy','真的嗎？我今天就去問大家！'],hear:'他看到我了，還給我舞台。'},
    {t:'把事情做好，經理自然會看到的。',k:'rush',fx:{yun:-3},clue:'yun',re:['yun','ok','……希望啦。'],hear:'我就是做好了，也沒人看到啊。'},
    {t:'我懂，我以前也這樣，而且我比你更慘……',k:'rush',fx:{yun:-1,energy:-2},clue:'yun',re:['yun','ok','喔……這樣喔。'],hear:'怎麼變成在聽他的故事了？'}]}}},
 {id:'t2',time:'上午 11:00',title:'這種摺線也敢交',place:'office',cast:['shan','an'],nodes:{
  start:{say:[
    ['shan','mad','這種摺線也敢交？重做。'],
    ['an','sad','……（低頭看著地板）'],
    ['me','','旁邊的人都停下來了。']],
   ask:[
    {t:'佩珊，你太兇了，人家是新人耶，給他一點時間。',k:'blame',fx:{shan:-9,an:1},re:['shan','mad','那標準要不要顧？你說啊。'],hear:'每次顧品質的人，都變成壞人。',go:'after'},
    {t:'標準是什麼？我們一起畫下來，貼在牆上，讓大家照著做。',k:'clear',fx:{shan:8,an:4,progress:4,energy:-4},re:['shan','ok','……誤差兩公釐以內。我現在畫。'],hear:'總算有人把標準當一回事。',go:'after'},
    {t:'小安，那你就照她說的重做吧。',k:'avoid',fx:{an:-6,shan:1,progress:1},re:['an','sad','好……'],hear:'重做是可以，但我還是不知道哪裡錯。',go:'after'}]},
  after:{cast:['an'],say:[['an','sad','組長，對不起。我又搞砸了。']],
   ask:[
    {t:'沒關係啦，不用想太多。',k:'avoid',fx:{an:1},re:['an','ok','……好。'],hear:'可是我還是不會摺。'},
    {t:'哪一步你最沒把握？我們先看那一步。',k:'listen',fx:{an:8,progress:2,energy:-4},clue:'an',re:['an','ok','第三摺！我怕問了，大家會覺得我很笨。'],hear:'他問的是哪一步，不是問我怎麼這樣。'},
    {t:'拿來，我幫你做完比較快。',k:'solo',fx:{an:-3,progress:5,energy:-9},re:['an','sad','謝謝組長……'],hear:'我果然不行，連組長都看不下去。'}]}}},
 {id:'t3',time:'下午 5:40',title:'沒關係，我可以',place:'office',cast:['wei'],nodes:{
  start:{say:s=>[
    ['me','',s.flags.overload?'急件加上原本的工作，大偉桌上的箱子疊得比他還高。':'大偉桌上的箱子越疊越高，好幾箱貼著別人的名字。'],
    ['wei','happy','組長，沒關係，我可以！']],
   ask:[
    {t:'太好了！那這箱也順便麻煩你。',k:'rush',fx:{wei:-11,progress:6},re:['wei','happy','好……好啊。'],hear:'我就知道。說可以的人，永遠拿最多。'},
    {t:'你手上有幾件？一件一件講給我聽。',k:'listen',fx:{wei:7,energy:-4},re:['wei','sad','我算算……七件。有四件，是幫別人的。'],hear:'第一次有人問我「幾件」。',go:'seven'},
    {t:'你要學會拒絕別人啊，不然最後累死的是自己。',k:'blame',fx:{wei:-5},re:['wei','ok','哈哈，對啦，是我自己的問題。'],hear:'所以累也是我的錯。'}]},
  seven:{say:[['wei','sad','可是大家都來拜託了，我不好意思講。']],
   ask:[
    {t:'辛苦了，再撐一下，週五就好了。',k:'avoid',fx:{wei:-4},re:['wei','ok','嗯，撐一下。'],hear:'上個月也是這麼說的。'},
    {t:'那四件我去跟他們說，你專心顧膠合。',k:'protect',fx:{wei:10,yun:-1,progress:2,morale:2,energy:-5},set:'weiHelped',re:['wei','happy','真的？……謝謝組長。'],hear:'有人站在我前面了。'},
    {t:'你把那四件退回去，自己跟他們講清楚。',k:'rush',fx:{wei:-2,progress:1},re:['wei','sad','我……我試試看。'],hear:'要是我講得出口，就不會有七件了。'}]}}}
],note:{title:'說那件事，不說那個人',body:'給回饋時講三件事：什麼情況、對方做了什麼、造成什麼影響。避開「每次」和「大家都說」。',line:'「剛才開會時你說了＿＿，我看到＿＿因此有點洩氣。」'}},

{name:'星期三',theme:'裂痕',scenes:[
 {id:'w1',time:'早上 8:50',title:'組長，有空嗎',place:'pantry',cast:['wei'],nodes:{
  start:{say:s=>[
    ['me','','大偉提早到了。他手上拿著一個信封。'],
    ['wei','sad',s.trust.wei>=58?'組長，有空嗎？這件事，我想先跟你說。':'組長……有空嗎？'],
    ['wei','sad','我在想……做到這個月底。']],
   ask:[
    {t:'現在？週五就要試飛了耶！',k:'rush',fx:{wei:-12,morale:-3},set:'weiLeaving',re:['wei','sad','……對不起。你先忙。'],hear:'他只擔心週五。'},
    {t:'是薪水嗎？我去幫你爭取！',k:'rush',fx:{wei:-3,energy:-2},set:'weiLeaving',re:['wei','ok','不是薪水啦……沒關係，再說。'],hear:'他很熱心，可是他沒有問我。'},
    {t:'（把手機蓋起來，等他說完）',k:'listen',fx:{wei:8,energy:-6},clue:'wei',re:['wei','sad','其實我不討厭這裡。只是每天到家，孩子都睡了。'],hear:'他在聽。我終於說出來了。',go:'home'}]},
  home:{say:[['wei','sad','上禮拜我兒子畫全家福，把我畫在公司裡。']],
   ask:[
    {t:'這週起你六點就走，手上的我來重排。月底我們再談一次。',k:'protect',fx:{wei:13,morale:4,progress:-1,energy:-4},set:'weiStay',re:['wei','happy','……好。那信封，我先收起來。'],hear:'他沒有留我，他是在幫我。'},
    {t:'我懂。先撐過這週五，之後應該會比較好。',k:'avoid',fx:{wei:-5},set:'weiLeaving',re:['wei','ok','嗯。謝謝組長聽我說。'],hear:'「之後」是什麼時候呢？'},
    {t:'每個人都有家庭，大家也都很辛苦啊。',k:'blame',fx:{wei:-12,morale:-3},set:'weiLeaving',re:['wei','sad','你說得對。是我太計較了。'],hear:'那我不用再說了。'}]}}},
 {id:'w2',time:'下午 1:30',title:'翅膀裂了',place:'office',cast:['shan','zhe','an'],nodes:{
  start:{say:s=>s.flags.tested?[
    ['me','','「嘶——」翅膀的第三摺裂了一小段。因為週一先測過，還來得及補。'],
    ['zhe','ok','就是這裡。還好我們提早測。'],
    ['me','','大家的眼光慢慢移到小安身上。']]:[
    ['me','','「嘶——啪！」翅膀從第三摺整片裂開。'],
    ['zhe','mad','我週一就說過了。'],
    ['me','','大家的眼光慢慢移到小安身上。']],
   enter:s=>s.flags.tested?{progress:-2}:{progress:-9,morale:-4},
   ask:[
    {t:'這一片是誰摺的？',k:'blame',fx:{an:-10,morale:-5},re:['an','sad','……是、是我。'],hear:'大家都在看我。我想消失。',go:'an'},
    {t:'先不找人。我們一起看，是哪一步開始裂的？',k:'clear',fx:{an:8,zhe:5,shan:3,progress:3,energy:-4},re:['zhe','ok','第三摺，壓太多次，紙疲勞了。'],hear:'他要找的是原因，不是犯人。',go:'an'},
    {t:'今晚全部重摺，大家留下來，一起拚過去。',k:'rush',fx:{wei:-6,yun:-4,shan:-3,morale:-10,progress:9,energy:-6},re:['wei','sad','今晚……好。'],hear:'又要打電話回家了。',go:'an'}]},
  an:{cast:['an'],say:[['an','sad','第三摺我一直不確定，可是我……沒敢問。']],
   ask:[
    {t:'下次早點講嘛，現在就不會這樣了。',k:'blame',fx:{an:-6},re:['an','sad','是……'],hear:'果然，講了還是會被唸。'},
    {t:'好，知道了。阿哲，這片換你重做。',k:'rush',fx:{an:-7,zhe:-3,progress:4},re:['an','sad','……'],hear:'我連重做的機會都沒有。'},
    {t:'謝謝你說出來。以後不確定，舉手就停。',k:'protect',fx:{an:11,shan:3,morale:4,energy:-3},clue:'an',set:'safe',re:['an','ok','舉手就停……我記住了。'],hear:'原來可以說「我不確定」。'}]}}},
 {id:'w3',time:'下午 4:00',title:'兩個都有道理',place:'meeting',cast:['zhe','yun'],nodes:{
  start:{say:[
    ['zhe','mad','加補強條。重一點，但是穩。'],
    ['yun','mad','太重就飛不高了！換輕的紙，今天就能好。'],
    ['zhe','mad','你摺過幾隻？'],
    ['yun','mad','你又多久沒試新的了？']],
   ask:[
    {t:'阿哲資深，這次就聽他的。',k:'rush',fx:{zhe:2,yun:-9,progress:3},re:['yun','sad','喔。那下次不用問我了。'],hear:'在這裡，年資比想法重要。',go:'end'},
    {t:'先講好條件：能飛、不會裂。兩種各測一小時，看結果。',k:'clear',fx:{zhe:6,yun:6,progress:4,energy:-5},re:['yun','ok','用測的？好，測就測。'],hear:'他不是在選邊，是在選方法。',go:'end'},
    {t:'各退一步，左邊用補強，右邊用輕紙。',k:'avoid',fx:{zhe:-4,yun:-4,progress:-4},re:['zhe','mad','……那它會一直繞圈。'],hear:'他只想讓我們閉嘴。',go:'end'}]},
  end:{say:[
    ['me','','一小時後。輕紙飛得高，邊緣卻起毛；補強很穩，但有點重。']],
   ask:[
    {t:'好，剩下的我來決定，你們先去忙。',k:'solo',fx:{zhe:-5,yun:-5,progress:4,energy:-8},re:['zhe','ok','喔。'],hear:'測了半天，最後還是他說了算。'},
    {t:'輕紙加局部補強，兩位一起帶。',k:'delegate',fx:{zhe:7,yun:7,progress:6,morale:4,energy:-4},set:'duo',re:['zhe','happy','她那個紙……是還不錯啦。'],hear:'我的經驗有用，她的想法也有用。'},
    {t:'補強比較保險，不用再討論了，就用阿哲那一種。',k:'rush',fx:{zhe:3,yun:-5,progress:4},re:['yun','ok','……好吧，安全第一。'],hear:'那我剛剛那一小時算什麼？'}]}}}
],note:{title:'找原因，不找犯人',body:'出錯的當下，你問的第一個問題會決定以後有沒有人敢說實話。先問「哪一步」，再談怎麼避免。',line:'「先不管是誰，我們看是哪一步出的問題。」'}},

{name:'星期四',theme:'壓力',scenes:[
 {id:'h1',time:'早上 9:10',title:'提前到十點',place:'boss',cast:['lin'],nodes:{
  start:{say:[
    ['lin','mad','客戶改時間，明天早上十點。少五個小時。能不能？']],
   ask:[
    {t:'蛤？怎麼可以這樣改來改去！',k:'blame',fx:{lin:-8},re:['lin','mad','我也不想。所以，能不能？'],hear:'我需要答案，他給我情緒。',go:'team'},
    {t:'能飛，但塗裝只做正面。',k:'clear',fx:{lin:8,shan:2,energy:-3},re:['lin','ok','好。我去跟客戶說。'],hear:'一句結論，一個條件。乾脆。',go:'team'},
    {t:'沒問題，我們什麼都做得到！',k:'avoid',fx:{lin:4,shan:-6,wei:-5,morale:-5,progress:-3},re:['lin','happy','好！就等你這句。'],hear:'太好了，不用跟客戶解釋了。',go:'team'}]},
  team:{place:'meeting',cast:['shan','yun','wei','an','zhe'],say:[
    ['me','','你走回會議室。你要怎麼跟大家說？']],
   ask:[
    {t:'提前到十點，因為客戶要趕飛機。背面的塗裝就不做了。',k:'clear',fx:{zhe:3,yun:3,wei:4,shan:4,an:3,progress:3,energy:-4},re:['shan','ok','有砍東西就好。那正面我先看。'],hear:'他告訴我們為什麼，也幫我們少做一件。'},
    {t:'老闆說的，我也沒辦法，大家配合一下。',k:'avoid',fx:{zhe:-4,shan:-4,wei:-2,lin:-3,morale:-5},re:['zhe','ok','那要組長做什麼？'],hear:'他也只是傳話的。'},
    {t:'時間提前，但我相信你們，加油加油加油！',k:'rush',fx:{morale:-2,shan:-4,yun:1},re:['wei','ok','加油……所以是幾點？'],hear:'聽起來很熱血，但是我要做什麼？'}]}}},
 {id:'h2',time:'下午 2:00',title:'我不簽',place:'office',cast:['shan'],nodes:{
  start:{say:[
    ['shan','mad','邊緣還有兩處沒壓平。這張檢查表，我不簽。']],
   ask:[
    {t:'上次只有你被罵。這次我簽第一個。',need:'shan',k:'protect',fx:{shan:15,morale:3,energy:-3},set:'signed',re:['shan','sad','……你怎麼知道那件事？'],hear:'這次，我不是一個人了。',go:'two'},
    {t:'沒時間了，先簽，有事我們再說。',k:'rush',fx:{shan:-11,progress:5},set:'risk',re:['shan','mad','「再說」。上次也是這句話。'],hear:'出事的時候，他不會記得這句話。'},
    {t:'哪一處會影響飛行？',k:'listen',fx:{shan:7,energy:-4},re:['shan','ok','左邊會。右邊……只是醜。'],hear:'他沒有叫我放水，他在問風險。',go:'two'},
    {t:'那你決定就好，我尊重你。',k:'avoid',fx:{shan:-4,progress:-4},re:['shan','ok','我決定？那就全部停下來。'],hear:'又把責任丟給我了。'}]},
  two:{say:[['shan','ok','左邊那處會影響飛行，右邊只是不好看。怎麼辦？']],
   ask:[
    {t:'左邊現在修。右邊記下來，算我的。',k:'protect',fx:{shan:9,progress:4,energy:-4},clue:'shan',set:'fixed',re:['shan','happy','好。左邊二十分鐘。'],hear:'他分得出輕重，也敢負責。'},
    {t:'兩邊都修到完美，今天大家辛苦一點，晚點走。',k:'rush',fx:{shan:3,wei:-6,morale:-7,progress:1,energy:-5},set:'fixed',re:['shan','ok','好是好……但大家的臉色不太好。'],hear:'品質顧到了，人沒有顧到。'},
    {t:'先都不要動，免得越修越糟。',k:'avoid',fx:{shan:-6,progress:2},set:'risk',re:['shan','mad','左邊「會影響飛行」。我說過了。'],hear:'我講的話，他只聽一半。'}]}}},
 {id:'h3',time:'晚上 7:00',title:'貼錯的那張表',place:'night',cast:['an','shan','zhe'],nodes:{
  start:s=>s.trust.an>=48||s.flags.safe?'told':'found',
  told:{say:[
    ['an','ok','組長……（舉起手）'],
    ['an','sad','牆上的尺寸表，好像是昨天的版本。是你貼的那張。'],
    ['me','','你走近一看。小安說得對，是你貼錯了。']],
   ask:[
    {t:'你怎麼現在才講？都幾點了！',k:'blame',fx:{an:-14,shan:-4,morale:-5},re:['an','sad','我剛剛才發現的……'],hear:'舉手的下場就是這樣。',go:'own'},
    {t:'是我貼錯了。謝謝你告訴我。',k:'protect',fx:{an:9,shan:5,zhe:4,progress:2,energy:-3},re:['an','happy','（鬆了一口氣）'],hear:'原來組長也會錯，而且會承認。',go:'own'},
    {t:'喔，那個等一下再說，先忙手上的。',k:'avoid',fx:{an:-5,progress:-5},re:['an','ok','可是……好。'],hear:'是我多嘴了嗎？',go:'own'}]},
  found:{enter:()=>({progress:-7}),say:[
    ['shan','mad','等一下。牆上的尺寸表是舊的！已經裁錯六片了。'],
    ['an','sad','我……中午就覺得怪怪的，可是我不敢說。'],
    ['me','','你走近一看。是你早上貼錯的。']],
   ask:[
    {t:'小安，你中午就發現了，怎麼不早點說？',k:'blame',fx:{an:-10,shan:-3,morale:-4},re:['an','sad','……'],hear:'說了會被唸，不說也會。',go:'own'},
    {t:'是我貼錯的。你不敢說，也怪我。',k:'protect',fx:{an:12,shan:6,zhe:4,energy:-4},set:'safe',re:['an','ok','組長……'],hear:'他沒有推給我。下次我會說的。',go:'own'},
    {t:'算了算了，趕快重裁就好。',k:'avoid',fx:{an:-2,shan:-3,progress:1},re:['shan','mad','……六片，重裁。'],hear:'誰貼錯的，沒有人要講一下嗎？',go:'own'}]},
  own:{cast:['shan','zhe','an'],say:[['me','','剩下的人都看著你。有三處要重裁。']],
   ask:[
    {t:'我來搬紙。誰有空，幫我核對尺寸？',k:'clear',fx:{zhe:5,shan:4,an:3,morale:5,progress:4,energy:-6},re:['zhe','ok','我來核對。你搬。'],hear:'他開口請人幫忙，我就願意留。'},
    {t:'你們都回去吧，我一個人弄完。',k:'solo',fx:{zhe:-2,wei:2,progress:6,energy:-16},re:['zhe','ok','……你一個人？'],hear:'他不相信我們，還是不好意思說？'},
    {t:'佩珊，版本控管這塊你也該檢討一下。',k:'blame',fx:{shan:-13,morale:-6},re:['shan','mad','我？'],hear:'又來了。又是我。'}]}}}
],note:{title:'壞消息要附原因和取捨',body:'時程有變時，大家想知道三件事：為什麼、少做什麼、我現在先做哪一件。犯錯時也一樣，先承認，再說怎麼補。',line:'「時間提前了，原因是＿＿，所以＿＿先不做。」'}},

{name:'星期五',theme:'試飛',scenes:[
 {id:'f1',time:'早上 9:40',title:'誰上台',place:'stage',cast:['yun','lin'],nodes:{
  start:{say:s=>[
    ['lin','ok','客戶二十分鐘後到。誰來介紹？'],
    ['yun',s.flags.yunHost?'happy':'ok',s.flags.yunHost?'組長，我把每個人做的都寫好了！':'（看了你一眼，又低下頭）']],
   ask:[
    {t:'我來就好，這一週全部的狀況我最清楚。',k:'solo',fx:{yun:-9,zhe:-3,lin:2,energy:-8},re:['yun','sad','……喔，好。'],hear:'說好的舞台呢？'},
    {t:'經理，還是您來講比較有份量。',k:'avoid',fx:{lin:-4,yun:-4},re:['lin','ok','我？這是你們做的啊。'],hear:'關鍵時刻，他退了一步。'},
    {t:'小芸開場，阿哲講結構，我在旁邊，需要時再補充。',k:'delegate',fx:{yun:9,zhe:6,lin:3,morale:4,energy:-2},set:'stage',re:['yun','happy','好！第一頁就放大家的名字！'],hear:'他把麥克風交給我們了。'}]}}},
 {id:'f2',time:'早上 10:00',title:'起風了',place:'stage',cast:['zhe','shan','wei'],nodes:{
  start:{say:[
    ['me','','紙鶴一號放上坡頂。旗子忽然全部飄了起來。'],
    ['zhe','ok','風比預報大。要不要飛？']],
   ask:[
    {t:'都到這一步了，飛！',k:'rush',fx:{zhe:-4,morale:2},set:'gamble',re:['zhe','ok','……好。你說的。'],hear:'他沒有問我怎麼看。'},
    {t:'阿哲，你看過最多次。你的判斷呢？',k:'delegate',fx:{zhe:9,energy:-2},set:'wait',re:['zhe','ok','等三分鐘。陣風過了就放。'],hear:'最重要的一刻，他問了我。'},
    {t:'太危險了，今天先取消，改天再約客戶吧。',k:'avoid',fx:{lin:-9,yun:-6,morale:-9,progress:-8},re:['wei','sad','取消……？'],hear:'一整個禮拜，就這樣？'}]}}},
 {id:'f3',time:'早上 10:20',title:'怎麼做到的',place:'stage',cast:['lin'],nodes:{
  start:{enter:null,say:s=>root.Engine.flies(s)?[
    ['me','','紙鶴頓了一下，往上一抬。它真的飛起來了。'],
    ['lin','happy','不錯嘛！你怎麼做到的？']]:[
    ['me','','紙鶴飛出十公尺，左翅一歪，栽進草叢裡。'],
    ['lin','ok','……客戶說想法很好。這一週，你怎麼看？']],
   ask:[
    {t:'阿哲抓到裂點，佩珊把關，小安提醒，大偉膠合，小芸開場。',k:'credit',fx:{zhe:6,yun:6,wei:6,shan:6,an:6,lin:5,morale:6},re:['lin','happy','五個名字都講得出來。好，我記住了。'],hear:'他看得到每一個人。這個組可以交給他。'},
    {t:'主要是我盯得很緊，每天都追進度。',k:'blame',fx:{zhe:-9,yun:-8,wei:-6,shan:-8,an:-5,lin:-3},re:['shan','mad','（在後面都聽到了）'],hear:'原來這一週，是他一個人的。'},
    {t:'是大家一起努力的結果啦！',k:'avoid',fx:{lin:1,morale:1},re:['lin','ok','「大家」是誰？'],hear:'很客氣。但是我還是不知道誰做了什麼。'}]}}}
]}
];

/* 午休：找人聊聊 */
const chats={
 zhe:{say:['zhe','ok','有事？……沒事也可以坐啦。'],ask:[
  {t:'你最得意的是哪一隻？',k:'listen',fx:{zhe:8},clue:'zhe',re:['zhe','happy','七年前那隻。沒有人看好，結果飛最遠。'],hear:'很久沒有人問我這個了。'},
  {t:'你是不是不太服氣我當組長？',k:'rush',fx:{zhe:-3},re:['zhe','ok','……沒有啊。'],hear:'這要我怎麼回答？'},
  {t:'進度沒問題吧？',k:'rush',fx:{zhe:-1,progress:1},re:['zhe','ok','有問題我會說。'],hear:'午休還是在問進度。'}],
  again:['zhe','happy','那個，第三摺我想到一個新做法。你要看嗎？']},
 yun:{say:['yun','happy','組長！你要一起吃嗎？'],ask:[
  {t:'這週做的事，你最希望誰看到？',k:'listen',fx:{yun:8},clue:'yun',re:['yun','ok','……老實說，經理吧。我怕他以為我只會講話。'],hear:'他怎麼知道我在想這個？'},
  {t:'你最近有點太衝了，要收一點。',k:'blame',fx:{yun:-5},re:['yun','sad','喔……是喔。'],hear:'我連吃飯都要被檢討。'},
  {t:'簡報做得很漂亮，繼續加油！',k:'avoid',fx:{yun:2},re:['yun','happy','謝謝組長！'],hear:'漂亮？是哪一頁漂亮？'}],
  again:['yun','happy','我把大家的進度畫成一張圖了，你看你看！']},
 wei:{say:['wei','happy','組長坐坐坐，這個便當分你。'],ask:[
  {t:'你最近都幾點到家？',k:'listen',fx:{wei:8},clue:'wei',re:['wei','sad','九點多吧。到家的時候，孩子都睡了。'],hear:'他問的是我，不是我的進度。'},
  {t:'還好有你在，什麼事都能找你。',k:'avoid',fx:{wei:-2},re:['wei','happy','哈哈，不會啦。'],hear:'所以又有什麼事要給我了嗎？'},
  {t:'你看起來好累，是不是太晚睡？',k:'rush',fx:{wei:1},re:['wei','ok','對啊，要早點睡。'],hear:'要是能早點睡就好了。'}],
  again:['wei','happy','昨天我趕上講睡前故事了。講到我自己先睡著。']},
 shan:{say:['shan','ok','如果是要叫我放寬標準，免談。'],ask:[
  {t:'抓得這麼細，以前發生過什麼嗎？',k:'listen',fx:{shan:8},clue:'shan',re:['shan','sad','……去年出包，五個人做的，只有我被叫去罵。'],hear:'他不是來勸我的，他是來問我的。'},
  {t:'大家都有點怕你，你講話可以溫和一點嗎？',k:'blame',fx:{shan:-6},re:['shan','mad','「大家」是誰？'],hear:'好，又是我的問題。'},
  {t:'沒有啦，只是來看看你。',k:'avoid',fx:{shan:1},re:['shan','ok','看完了嗎？'],hear:'到底有什麼事？'}],
  again:['shan','ok','標準我寫成一頁了。白話版的，小安看得懂。']},
 an:{say:['an','ok','組、組長好！'],ask:[
  {t:'我以前也摺壞很多。你卡在哪裡？',k:'listen',fx:{an:8},clue:'an',re:['an','happy','真的嗎！我……我卡第三摺，不敢問。'],hear:'原來不是只有我這樣。'},
  {t:'還習慣嗎？有問題都可以問喔，不要客氣。',k:'avoid',fx:{an:2},re:['an','ok','習慣！沒有問題！'],hear:'每個人都這麼說，可是我不知道能問誰。'},
  {t:'來，我考你，第三摺怎麼摺？',k:'rush',fx:{an:-5},re:['an','sad','呃……先、先往左……'],hear:'吃飯也要考試嗎？'}],
  again:['an','happy','組長，我今天問了三個問題！三個！']}
};
// 週三之後，大偉已經說要走，還有一次機會好好談
const rescue={say:['wei','sad','組長，早上的事……你不用放在心上。'],ask:[
  {t:'早上我太急了。再跟我說一次？',k:'listen',fx:{wei:14,morale:3},clue:'wei',set:'weiStay',re:['wei','ok','……每天到家孩子都睡了。如果能六點走，我其實想留下來。'],hear:'他回來找我了。原來還可以再談。'},
  {t:'那你走之前，交接記得寫清楚。',k:'rush',fx:{wei:-8,progress:2},re:['wei','sad','好，我會寫。'],hear:'他已經在想沒有我的時候了。'},
  {t:'你再考慮一下嘛，大家都需要你。',k:'avoid',fx:{wei:1},re:['wei','ok','嗯，我再想想。'],hear:'需要的是我，還是我做的事？'}]};

const endings={
 sky:{title:'一起飛',place:'stage',mood:'happy',text:['紙鶴一號繞了一圈，落在客戶腳邊。','阿哲說：「下一隻，換組長來摺第三摺。」大家都笑了。','你發現，這一週你摺的不是紙鶴，是這個團隊。']},
 warm:{title:'歪歪地飛，大聲地笑',place:'stage',mood:'happy',text:['這隻紙鶴離完美還有一段路。','可是五個人圍著它，已經在吵下一版要怎麼改。','東西可以再修。願意一起修的人，你已經有了。']},
 cost:{title:'準時起飛，沒人慶功',place:'night',mood:'ok',text:['試飛成功，客戶很滿意。','你訂了慶功的位子，回覆的只有一個人：「我先回家休息。」','成果是真的，疲累也是真的。下週一，先從一句謝謝開始吧。']},
 solo:{title:'一個人的紙鶴',place:'night',mood:'sad',text:['大部分的摺線，都是你自己壓的。','阿哲說：「你手藝很好。只是，那我們要做什麼？」','組長的作品不是紙鶴。下次，試著把其中一摺交出去。']},
 bye:{title:'大偉的最後一天',place:'pantry',mood:'sad',text:['月底，大偉把桌子擦得很乾淨，留下一整盒貼好標籤的膠帶。','「組長，不是你的問題啦。」他還是笑著說。','你想起那天早上的信封。有些話，只會說一次。']},
 steady:{title:'及格的第一週',place:'office',mood:'ok',text:['沒有大獲全勝，也沒有誰摔門離開。','佩珊丟下一句：「比我想的好一點。」你決定當成稱讚。','下週一早上九點，還有一次站會。你已經想好第一句話了。']},
 reset:{title:'還沒飛起來的那一隻',place:'night',mood:'sad',text:['紙鶴沒有飛起來，辦公室也很安靜。','小安留了一張紙條：「組長，第三摺我會了。下次一起。」','第一次當組長，本來就會摺壞幾張。攤平，再來一次。']}
};
const epilogue={
 zhe:['阿哲把那份舊報告又收回抽屜了。','阿哲開始在站會上多說兩句話。','阿哲開了一堂摺紙課，第一排留給你。'],
 yun:['小芸最近開會都坐在最後一排。','小芸還是很衝，但是會先問：「還有誰要補充？」','小芸的簡報第一頁，永遠是大家的名字。'],
 wei:['大偉還是說「沒關係」，只是笑得比較少。','大偉開始會說：「這件，明天可以嗎？」','大偉六點準時下班。他兒子重畫了一張全家福。'],
 shan:['佩珊的檢查表更厚了，每一格都要你簽名。','佩珊還是很嚴，但會先說「這裡做得不錯」。','佩珊的檢查表多了一欄：「組長一起負責」。'],
 an:['小安說「沒問題」的次數，又變多了。','小安偶爾會舉手，聲音很小，但有舉。','小安一天問五個問題，還教會了下一個新人。']
};
const data={people,habits,days,chats,rescue,endings,epilogue,team:['zhe','yun','wei','shan','an']};
if(typeof module!=='undefined')module.exports=data;else root.Story=data;
})(globalThis);
