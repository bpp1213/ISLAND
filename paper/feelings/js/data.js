// 所有文字內容都在這裡。{n} 會換成怪獸的名字
const Data = {
  monsters: { maomao: '毛毛', bobo: '波波', doudou: '豆豆', huhu: '呼呼' },

  // level：small 只出現前四種，big 六種都會出現
  // clue 看臉的線索；ok 說明這種心情沒關係；tools 每一種都有用，沒有錯的選項；me 是「我的心情」用的方法
  feelings: {
    happy: { word: '開心', small: true, clue: '嘴巴笑得開開的，眼睛彎彎的。', ok: '開心的時候，可以跟別人分享。', tools: ['dance', 'highfive', 'hug'], me: ['dance', 'highfive', 'hug'], sky: '#f7d9b4' },
    sad: { word: '難過', small: true, clue: '眼睛裡有眼淚，嘴巴彎下去了。', ok: '難過的時候，哭一哭沒關係。', tools: ['hug', 'pat', 'listen'], me: ['hug', 'breathe', 'pat'], sky: '#7f9fb8' },
    angry: { word: '生氣', small: true, clue: '眉毛皺皺的，頭上在冒煙。', ok: '生氣沒關係，可是不能打人。我們先冷靜下來。', tools: ['breathe', 'count', 'listen'], me: ['breathe', 'count', 'hug'], sky: '#dd8f76' },
    scared: { word: '害怕', small: true, clue: '眼睛睜得好大，身體一直發抖。', ok: '害怕的時候，可以找人陪。', tools: ['hug', 'blanket', 'breathe'], me: ['hug', 'breathe', 'blanket'], sky: '#5a5f8e' },
    shy: { word: '害羞', small: false, clue: '臉紅紅的，眼睛不敢看我們。', ok: '害羞沒關係，慢慢來就好。', tools: ['breathe', 'pat', 'hug'], me: ['breathe', 'count', 'hug'], sky: '#e3b1b4' },
    tired: { word: '累累', small: false, clue: '眼睛快要閉起來，還在打哈欠。', ok: '累了就要休息，休息完就有力氣了。', tools: ['blanket', 'pat', 'hug'], me: ['blanket', 'breathe', 'hug'], sky: '#77749f' },
  },

  // what 發生的事；talk 用「聽牠說」時，怪獸自己講的話
  events: {
    happy: [{ pic: 'cake', what: '今天是{n}的生日，有大蛋糕。' }, { pic: 'gift', what: '{n}收到一個禮物。' }, { pic: 'slide', what: '{n}去公園溜滑梯。' }],
    sad: [
      { pic: 'icecream', what: '{n}的冰淇淋掉到地上了。', talk: '我才吃一口，就掉下去了。' },
      { pic: 'balloonaway', what: '{n}的氣球飛走了。', talk: '我好喜歡那顆紅氣球。' },
      { pic: 'toybroken', what: '{n}最喜歡的小車壞掉了。', talk: '小車的輪子掉下來了。' }],
    angry: [
      { pic: 'blocks', what: '{n}疊好的積木，被推倒了。', talk: '我疊了好久好久。' },
      { pic: 'grab', what: '{n}正在玩小熊，有人把小熊搶走。', talk: '我還沒有玩完。' },
      { pic: 'scribble', what: '{n}畫的圖，被別人亂塗。', talk: '那是我很認真畫的。' }],
    scared: [{ pic: 'thunder', what: '外面打雷了，轟隆隆。' }, { pic: 'dark', what: '房間變得黑黑的。' }, { pic: 'dog', what: '有一隻大狗，對{n}汪汪叫。' }],
    shy: [{ pic: 'newfriend', what: '有新朋友，跟{n}打招呼。' }, { pic: 'stage', what: '{n}要上台唱歌，好多人在看。' }],
    tired: [{ pic: 'playday', what: '{n}玩了一整天，天都黑了。' }, { pic: 'nonap', what: '{n}今天沒有睡午覺。' }],
  },

  tools: {
    hug: { word: '抱抱', how: '手指按住{n}，給牠一個大大的抱抱。' },
    breathe: { word: '深呼吸', how: '按住氣球，慢慢吸氣。放開手，慢慢吐氣。' },
    pat: { word: '秀秀', how: '用手指輕輕摸摸{n}。' },
    listen: { word: '聽牠說', how: '點一點泡泡，聽{n}說話。' },
    count: { word: '數到五', how: '點一點石頭，陪{n}慢慢數到五。' },
    blanket: { word: '蓋毯子', how: '把毯子拉到{n}身上。' },
    dance: { word: '跳舞', how: '點一點{n}，一起跳舞。' },
    highfive: { word: '擊掌', how: '拍拍{n}的手，跟牠擊掌。' },
  },

  // 結束時給大人的聊天題目
  chat: { happy: '今天什麼事讓你很開心？', sad: '你難過的時候，想要誰抱抱你？', angry: '生氣的時候，你會怎麼讓自己冷靜？', scared: '你會怕什麼？那時候可以找誰？', shy: '你什麼時候會害羞？', tired: '你累累的時候，最想做什麼？' },
};
if (typeof module !== 'undefined') module.exports = Data;
