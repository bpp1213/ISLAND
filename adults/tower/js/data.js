// 府城守護隊的資料：小吃、妖怪、關卡。數值都在這裡調。
// 座標以「格」為單位：u 是長邊 0 到 12，v 是短邊 0 到 7。直的螢幕會把 u、v 對調來畫，規則不變。
const DATA = (() => {
  const LONG = 13, SHORT = 8;

  // 每種小吃五個階段：一、二、三級，再從兩種絕招選一種（tiers[3]、tiers[4]）。
  // range 是幾格，gap 是幾秒出一次餐，feed 是一次餵多少。
  const SNACKS = {
    shrimp: { name: '蝦捲', job: '一次餵一隻，天上飛的也餵得到', air: true, aim: true, tiers: [
      { cost: 60, range: 2.6, gap: .7, feed: 10 },
      { cost: 50, range: 2.8, gap: .64, feed: 17 },
      { cost: 95, range: 3, gap: .6, feed: 23 },
      { cost: 210, range: 3.1, gap: .62, feed: 20, shots: 3, name: '蝦捲連發', note: '一次餵三隻' },
      { cost: 210, range: 3.3, gap: 1.1, feed: 90, pierce: true, name: '巨無霸蝦捲', note: '一口超大份，挑食怪也擋不住' }] },
    beef: { name: '牛肉湯', job: '噴熱氣，旁邊的全部一起餵', air: true, tiers: [
      { cost: 90, range: 1.5, gap: 1.2, feed: 11 },
      { cost: 75, range: 1.6, gap: 1.15, feed: 18 },
      { cost: 120, range: 1.7, gap: 1.1, feed: 34 },
      { cost: 230, range: 2.3, gap: 1, feed: 52, name: '滾滾大鍋', note: '熱氣噴得更遠' },
      { cost: 230, range: 1.7, gap: 1.1, feed: 40, warm: 32, name: '暖胃薑絲', note: '離開以後還會繼續飽 4 秒' }] },
    fish: { name: '虱目魚', job: '甩尾巴，把妖怪往回推', tiers: [
      { cost: 100, range: 1.55, gap: 1.9, feed: 21, push: .4 },
      { cost: 80, range: 1.6, gap: 1.8, feed: 35, push: .5 },
      { cost: 130, range: 1.7, gap: 1.7, feed: 64, push: .6 },
      { cost: 230, range: 1.9, gap: 1.6, feed: 80, push: 1.15, round: true, name: '大尾巴', note: '甩一整圈，推得超遠' },
      { cost: 230, range: 1.7, gap: 1.35, feed: 145, push: .5, name: '無刺魚肚', note: '份量加倍，甩得更快' }] },
    ice: { name: '芒果冰', job: '吃了冰冰的，走路變慢', air: true, tiers: [
      { cost: 80, range: 1.9, gap: 1.6, feed: 4, slow: .35, chill: 2 },
      { cost: 65, range: 2, gap: 1.5, feed: 7, slow: .42, chill: 2.2 },
      { cost: 100, range: 2.1, gap: 1.4, feed: 11, slow: .5, chill: 2.4 },
      { cost: 210, range: 2.2, gap: 1.4, feed: 14, slow: .5, chill: 2.4, freeze: 1.1, name: '急凍雪花', note: '每三次就讓大家停住一下' },
      { cost: 210, range: 2.2, gap: 1.4, feed: 14, slow: .5, chill: 2.4, yum: .35, name: '愛文加倍', note: '吃過冰的，吃什麼都多飽三成五' }] },
    toast: { name: '棺材板', job: '遠遠丟過去，一次餵一群', aim: true, tiers: [
      { cost: 130, range: 4.2, near: 1.3, gap: 2.6, feed: 40, splash: 1 },
      { cost: 105, range: 4.4, near: 1.3, gap: 2.5, feed: 66, splash: 1.05 },
      { cost: 160, range: 4.7, near: 1.3, gap: 2.4, feed: 108, splash: 1.1 },
      { cost: 260, range: 4.8, near: 1.3, gap: 2.4, feed: 118, splash: 1.15, pool: 34, name: '海鮮濃湯', note: '灑出一灘濃湯，踩到又慢又飽' },
      { cost: 260, range: 5.2, near: 1.3, gap: 2.6, feed: 205, splash: 1.55, name: '特大棺材板', note: '又大又遠，一整群都吃到' }] },
    tea: { name: '冬瓜茶', job: '讓旁邊的小吃出餐更快', tiers: [
      { cost: 110, range: 1.6, boost: .2 },
      { cost: 90, range: 1.6, boost: .3 },
      { cost: 130, range: 1.7, boost: .4 },
      { cost: 220, range: 2.5, boost: .5, name: '古早味大桶', note: '更多小吃都喝得到' },
      { cost: 220, range: 1.7, boost: .4, income: 45, name: '招財茶攤', note: '每守住一波多賺 45 元' }] },
  };

  // need 是要餵多少才會飽，speed 是一秒走幾格，bite 是走到底會扣幾顆心。
  const MONSTERS = {
    h: { name: '小餓怪', need: 40, speed: .75, coin: 6, bite: 1, size: 1, say: '肚子咕嚕叫，看到什麼都想吃。' },
    r: { name: '快腿鼠', need: 28, speed: 1.35, coin: 6, bite: 1, size: .9, say: '跑得很快，用芒果冰讓牠慢下來。' },
    b: { name: '大胃王', need: 200, speed: .48, coin: 17, bite: 3, size: 1.4, say: '胃口很大，要餵很久才會飽。' },
    m: { name: '貪吃蚊', need: 44, speed: .85, coin: 8, bite: 1, size: .9, fly: true, say: '用飛的走直線，虱目魚和棺材板搆不到。' },
    p: { name: '挑食怪', need: 85, speed: .62, coin: 11, bite: 1, size: 1.05, picky: 12, say: '用餐蓋擋小份的食物，大份的才有用。' },
    d: { name: '湯圓怪', need: 90, speed: .6, coin: 8, bite: 2, size: 1.15, split: 3, say: '吃飽會變成三顆小湯圓，還要再餵。' },
    s: { name: '小湯圓', need: 24, speed: .95, coin: 2, bite: 1, size: .65, say: '從湯圓怪分出來的，圓滾滾。' },
    o: { name: '酸梅婆婆', need: 130, speed: .55, coin: 15, bite: 2, size: 1.1, sour: .1, say: '酸溜溜的，讓旁邊的妖怪又餓了，要先餵牠。' },
    N: { name: '年獸', need: 1500, speed: .36, coin: 90, bite: 10, size: 2, boss: true, roar: 9, say: '大吼一聲，附近的小吃會嚇到停 2 秒。' },
    T: { name: '颱風妖', need: 1700, speed: .4, coin: 100, bite: 10, size: 2, boss: true, gust: 9, say: '颳起大風，所有妖怪都跑得更快。' },
    K: { name: '餓餓大王', need: 1700, speed: .32, coin: 150, bite: 20, size: 2.2, boss: true, call: 8, picky: 6, say: '妖怪的老大，一直叫小弟來。嘴很刁，大份的才有用。' },
  };

  // 波次寫法：種類 數量 @間隔秒數 +第幾秒開始。例如 r5@.5+4 是第 4 秒起每半秒來一隻快腿鼠。
  const MAPS = [
    { id: 'shennong', name: '神農街', guard: '老街屋', bag: ['shrimp', 'beef'], fresh: ['shrimp', 'beef'], coins: 190, k: 1,
      paths: [[[-1, 2], [4, 2], [4, 5], [8, 5], [8, 2], [10, 2]]], goal: [11, 2],
      decor: [['house1', 1, 0], ['house2', 7, 0], ['pots', 2, 5], ['tree', 10, 6], ['lamp', 6, 3], ['tree', 0, 6]],
      waves: ['h6@1.3', 'h9@1', 'r6@.9', 'h8@.9 r5@.7+5', 'b1 h8@.8+2', 'r12@.55', 'b2@4 h10@.7+2', 'h12@.6 b2@4+3 r8@.5+8'] },
    { id: 'guohua', name: '國華街', guard: '小吃街牌樓', bag: ['shrimp', 'beef', 'fish'], fresh: ['fish'], coins: 210, k: 1.05,
      paths: [[[-1, 6], [2, 6], [2, 1], [6, 1], [6, 6], [10, 6], [10, 4]]], goal: [10.5, 3],
      decor: [['stall1', 4, 3], ['stall2', 8, 2], ['scooter', 0, 4], ['house2', 8, 0], ['pots', 4, 6], ['lamp', 12, 6]],
      waves: ['h8@1.1', 'r8@.8', 'm5@1.2', 'h10@.8 m4@1+4', 'b2@4 r8@.6+3', 'm10@.7', 'd3@2', 'h10@.6 b2@3+4', 'd4@1.6 r10@.5+4', 'b3@3 m8@.7+3 h12@.5+7'] },
    { id: 'confucius', name: '孔廟', guard: '大成殿', bag: ['shrimp', 'beef', 'fish', 'ice'], fresh: ['ice'], coins: 220, k: 1.15,
      paths: [[[-1, 1], [10, 1], [10, 6], [2, 6], [2, 3], [6, 3]]], goal: [7.5, 3.5],
      decor: [['tree', 4, 4], ['tree', 12, 2], ['stone', 5, 0], ['pots', 8, 2], ['tree', 0, 4], ['lamp', 12, 7]],
      waves: ['h10@.9', 'r10@.6', 'p4@1.6', 'h10@.6 p4@1.4+3', 'm10@.7', 'b3@3 r10@.5+4', 'p8@1', 'd5@1.4 m8@.7+4', 'b3@2.5 p6@1+3 r8@.5+8', 'N1 h12@.8+3 r8@.6+12'] },
    { id: 'anping', name: '安平', guard: '安平古堡', bag: ['shrimp', 'beef', 'fish', 'ice', 'toast'], fresh: ['toast'], coins: 260, k: 1.25,
      paths: [[[-1, 1], [4, 1], [4, 4], [8, 4], [8, 1], [10, 1]], [[-1, 6], [4, 6], [4, 4], [8, 4], [8, 1], [10, 1]]], goal: [11, 1.5],
      decor: [['house3', 1, 3], ['lion', 6, 2], ['boat', 11, 6], ['boat', 8, 7], ['tree', 6, 0], ['pots', 2, 4]],
      waves: ['h12@.8', 'r12@.5', 'h12@.6 m6@.9+3', 'p6@1.2 r8@.5+4', 'd6@1.2', 'b4@2.4 h10@.5+3', 'm14@.5', 'o2@5 h14@.5+1', 'p8@.9 d4@1.4+3', 'b5@2 r14@.4+4', 'o3@4 p8@.8+2 m10@.6+6', 'T1 h14@.6+3 r12@.5+10'] },
    { id: 'chihkan', name: '赤崁樓', guard: '赤崁樓', bag: ['shrimp', 'beef', 'fish', 'ice', 'toast', 'tea'], fresh: ['tea'], coins: 360, k: 1.24,
      paths: [[[-1, 1], [4, 1], [4, 3], [7, 3], [7, 1], [11, 1], [11, 2]], [[-1, 6], [9, 6], [9, 4], [10, 4]]], goal: [11.5, 3.5],
      decor: [['stone', 2, 3], ['tree', 9, 2], ['tree', 6, 5], ['lamp', 0, 4], ['pots', 11, 6], ['tree', 2, 0]],
      waves: ['h14@.7', 'r14@.45', 'p8@1', 'm14@.5', 'b4@2 h12@.5+3', 'd8@1', 'o3@4 r16@.4+2', 'p12@.7 m8@.7+5', 'b6@1.7 o2@5+3', 'd8@.9 m14@.45+4', 'b6@1.6 p10@.7+3 r14@.4+8', 'N1 o2@4+3 h20@.45+5 N1+16'] },
    { id: 'southgate', name: '大南門', guard: '府城城門', bag: ['shrimp', 'beef', 'fish', 'ice', 'toast', 'tea'], fresh: [], coins: 390, k: 1.36,
      paths: [[[-1, 1], [2, 1], [2, 6], [5, 6], [5, 3], [8, 3], [8, 6], [11, 6], [11, 5]], [[5, -1], [5, 3], [8, 3], [8, 6], [11, 6], [11, 5]]], goal: [11.5, 4],
      decor: [['tree', 0, 4], ['tree', 7, 1], ['lamp', 3, 0], ['house1', 10, 0], ['stone', 0, 7], ['pots', 9, 4]],
      waves: ['h16@.6', 'r16@.4', 'p8@.9 h10@.5+3', 'm16@.45', 'b6@1.6', 'd8@.9 r12@.4+4', 'o3@4 p10@.7+2', 'N1 m12@.6+4', 'b6@1.5 r18@.35+4', 'd10@.8 o3@4+3', 'p16@.55 m12@.5+5', 'T1 b5@2+3 h16@.4+8', 'o4@3 d10@.8+3 r20@.3+8', 'b10@1.2 p12@.6+4 m14@.5+8', 'K1 N1+14 o3@5+6 h24@.5+4'] },
  ];
  return { LONG, SHORT, SNACKS, MONSTERS, MAPS };
})();
if (typeof module !== 'undefined') module.exports = DATA;
