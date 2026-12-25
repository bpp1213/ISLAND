// 良率保衛戰：所有卡牌、設備、排程與事件的內容。數值都在這裡調整。
// 全部是虛構內容，只借用公開常識，沒有任何真實工廠的資料。
(function (root) {
  'use strict';

  const STATIONS = [
    { id: 'film', name: '薄膜', likes: 'p' },
    { id: 'litho', name: '光照', likes: 'd' },
    { id: 'etch', name: '蝕刻', likes: 'k' },
    { id: 'wash', name: '清洗', likes: 'p' },
  ];

  const THREATS = {
    p: { name: '微粒', unit: '顆', tip: '每顆每班扣 1% 良率。同一站累積 5 顆會飄到隔壁。' },
    d: { name: '偏移', unit: '格', tip: '平常不扣良率，但每班自己多 1 格。滿 5 格整批報廢，扣 10%。' },
    k: { name: '當機', unit: '格', tip: '修好之前這一站不出貨，每班扣 2% 良率。' },
  };

  // kind: clean 清潔 / align 對位 / fix 維修 / guard 預防 / flow 調度 / junk 雜事
  // target: true 代表要選一站。n 是 [一般, 進修後] 的數值，說明文字用 {0} {1} 帶入。
  const CARDS = {
    wipe:    { name: '擦拭',     kind: 'clean', cost: 1, target: true, n: [[3], [5]], tag: '清 {0}', text: '清除 {0} 顆微粒' },
    align:   { name: '校正',     kind: 'align', cost: 1, target: true, n: [[2], [4]], tag: '偏移 −{0}', text: '偏移減 {0} 格' },
    repair:  { name: '維修',     kind: 'fix',   cost: 1, target: true, n: [[2], [4]], tag: '修 {0}', text: '修復 {0} 格當機' },
    shield:  { name: '防護罩',   kind: 'guard', cost: 1, target: true, n: [[3], [5]], tag: '防護 {0}', text: '防護 {0}，抵銷接下來的狀況' },

    deep:    { name: '強力清洗', kind: 'clean', cost: 1, target: true, n: [[1], [4]], tag: '清光', text: '清光一站的微粒，再加防護 {0}' },
    shower:  { name: '風淋',     kind: 'clean', cost: 1, n: [[1], [2]], tag: '全站清 {0}', text: '每一站清除 {0} 顆微粒' },
    ffu:     { name: '風扇全開', kind: 'clean', cost: 2, n: [[3], [5]], tag: '全站清 {0}', text: '每一站清除 {0} 顆微粒' },
    recycle: { name: '回收清洗', kind: 'clean', cost: 1, target: true, n: [[3], [5]], tag: '清 {0}', text: '清除 {0} 顆微粒，每清 2 顆良率加 1%' },
    chain:   { name: '連續清潔', kind: 'clean', cost: 1, target: true, n: [[2], [3]], tag: '清 {0} 起', text: '清除 {0} 顆，這班每打過一張牌再多清 1 顆' },

    fine:    { name: '精密對位', kind: 'align', cost: 1, target: true, n: [[1], [2]], tag: '歸零', text: '一站的偏移歸零，抽 {0} 張牌' },
    line:    { name: '全線校正', kind: 'align', cost: 1, n: [[2], [3]], tag: '全站 −{0}', text: '每一站偏移減 {0} 格' },
    feed:    { name: '前饋補償', kind: 'align', cost: 0, target: true, n: [[2], [3]], tag: '偏移 −{0}', text: '偏移減 {0} 格' },

    crew:    { name: '快修小組', kind: 'fix', cost: 1, target: true, n: [[3], [5]], tag: '修 {0}', text: '修復 {0} 格，修好就抽 1 張牌' },
    spare:   { name: '備用機台', kind: 'fix', cost: 1, target: true, burn: true, n: [[3], [6]], tag: '修好', text: '立刻修好一站，再加防護 {0}。用完移除到下週' },
    pm:      { name: '定期保養', kind: 'fix', cost: 1, target: true, n: [[1, 2], [2, 4]], tag: '各減 {0}', text: '三種狀況各減 {0}，再加防護 {1}' },
    reboot:  { name: '停機檢查', kind: 'fix', cost: 0, target: true, n: [[2], [1]], tag: '停機 {0}', text: '清光微粒和偏移，但這一站當機加 {0}' },

    sop:     { name: '標準流程', kind: 'guard', cost: 1, n: [[1], [2]], tag: '全站 {0}', text: '每一站防護 {0}' },
    snack:   { name: '綠色小點心', kind: 'guard', cost: 0, target: true, burn: true, n: [[0], [3]], tag: '免當機', text: '放在機台上，擋掉下一次當機，再加防護 {0}。用完移除到下週' },
    predict: { name: '趨勢預測', kind: 'guard', cost: 1, n: [[2], [3]], tag: '預報 −{0}', text: '下一班每一站的預報減 {0}' },

    coffee:  { name: '黑咖啡',   kind: 'flow', cost: 0, n: [[2], [3]], tag: '抽 {0}', text: '抽 {0} 張牌' },
    brief:   { name: '交接會議', kind: 'flow', cost: 1, n: [[3], [4]], tag: '抽 {0}', text: '抽 {0} 張牌' },
    ot:      { name: '加班',     kind: 'flow', cost: 0, n: [[2, 2], [2, 1]], tag: '行動 +{0}', text: '行動點加 {0}，良率扣 {1}%' },
    rework:  { name: '批次重工', kind: 'flow', cost: 2, burn: true, n: [[6], [9]], tag: '良率 +{0}', text: '良率加 {0}%。用完移除到下週' },
    express: { name: '急件加速', kind: 'flow', cost: 1, n: [[2], [3]], tag: '出貨 ×{0}', text: '這一班的出貨變成 {0} 倍' },

    meeting: { name: '臨時會議', kind: 'junk', cost: 1, burn: true, n: [[0], [0]], tag: '開完就好', text: '沒有效果。花 1 點開完，它才會消失' },
  };

  const STARTER = ['wipe', 'wipe', 'wipe', 'align', 'align', 'align', 'repair', 'repair', 'shield', 'shield'];
  const POOL = Object.keys(CARDS).filter(id => !['wipe', 'align', 'repair', 'shield', 'meeting'].includes(id));

  const GEAR = {
    hepa:    { name: '高效濾網',   text: '每班開始，微粒最多的一站清除 2 顆' },
    air:     { name: '氣浮平台',   text: '每班開始，偏移最高的一站減 1 格' },
    auto:    { name: '自動診斷',   text: '每班開始，每台當機的機台自動修 1 格' },
    machine: { name: '咖啡機',     text: '每班多抽 1 張牌' },
    shift:   { name: '晨會白板',   text: '每週第一班多 2 個行動點' },
    buffer:  { name: '緩衝倉',     text: '當機不再扣良率' },
    ion:     { name: '靜電消除器', text: '微粒不會飄到隔壁，每週開始每站防護 2' },
    volt:    { name: '穩壓器',     text: '每次新的當機少 1 格' },
    damp:    { name: '隔振地基',   text: '偏移滿 7 格才會報廢' },
    board:   { name: '良率看板',   text: '一班結束時沒扣良率，就加 1%' },
    report:  { name: '出貨報表',   text: '出貨多 20%' },
    suit:    { name: '新無塵衣',   text: '每一站的微粒少扣 1% 良率' },
    robot:   { name: '掃地機器人', text: '每打出一張清潔牌，每一站再清 1 顆微粒' },
    drawer:  { name: '點心抽屜',   text: '每週開始，隨機兩站放上綠色小點心' },
  };

  // 下週排程：每週二選一
  const MODS = {
    normal:  { name: '一般週', text: '照表操課，沒有變化', load: 1, ship: 1 },
    calm:    { name: '順風週', text: '狀況少 15%，出貨也少 25%', load: .85, ship: .75 },
    rush:    { name: '急件週', text: '出貨多 50%，狀況多 12%', load: 1.12, ship: 1.5 },
    meeting: { name: '會議週', text: '牌庫混入 2 張臨時會議，週末良率加 4%', load: 1, ship: 1, junk: 2, heal: 4 },
    holiday: { name: '連假週', text: '只上 3 班，但狀況多 20%', load: 1.2, ship: 1.1, turns: 3 },
    dry:     { name: '乾燥週', text: '幾乎都是微粒，出貨多 15%', load: 1.05, ship: 1.15, only: 'p' },
  };

  // 每逢第 3、6、9 週……最後一班會發生的大事件
  const EVENTS = {
    quake: { name: '地震',     text: '最後一班：每一站偏移加 {0}，其中一站當機 {1}', p: 0, d: 1, k: 0, one: 'k' },
    power: { name: '電壓驟降', text: '最後一班：每一站當機加 {0}', p: 0, d: 0, k: 1 },
    dust:  { name: '沙塵來襲', text: '最後一班：每一站微粒加 {0}', p: 1.7, d: 0, k: 0 },
    audit: { name: '客戶稽核', text: '最後一班：扣掉的良率變成 2 倍', p: 0, d: 0, k: 0, audit: true },
  };

  const LEVELS = {
    easy:   { name: '輕鬆', text: '先熟悉規則', load: .8, score: .8 },
    normal: { name: '標準', text: '要想一下', load: 1, score: 1 },
    hard:   { name: '硬派', text: '每點都要算', load: 1.15, score: 1.3 },
  };

  const RULES = {
    start: 100, floor: 50, energy: 3, draw: 5, handMax: 9, turns: 4, eventTurns: 5, goal: 12,
    driftLimit: 5, scrap: 10, spill: 5, downLoss: 2, wafers: 25, skipHeal: 4, serviceHeal: 12,
    baseLoad: 4.2, loadPerWeek: .76, endlessLoad: 1.1,
  };

  const RANKS = [[0, '見習作業員'], [1500, '值班工程師'], [3000, '資深工程師'], [4500, '製程組長'], [6500, '廠長'], [9000, '傳奇廠長']];

  const api = { STATIONS, THREATS, CARDS, STARTER, POOL, GEAR, MODS, EVENTS, LEVELS, RULES, RANKS };
  if (typeof module !== 'undefined') module.exports = api; else root.FabData = api;
})(typeof self !== 'undefined' ? self : this);
