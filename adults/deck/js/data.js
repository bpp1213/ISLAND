// 地城牌組師：所有卡牌、小物、錦囊、敵人和事件。改數值只要改這個檔案。
(function (root) {
  'use strict';

  const KINDS = { cut: '剪', fold: '摺', ink: '墨', lamp: '燈' };

  // 效果寫法是 [動作, 數字, 次數]，畫面上的說明由 rules.js 依效果自動產生，不會和實際效果不一致。
  // k 種類、c 點數、r 稀有度（0 起始 1 常見 2 少見 3 稀有）、t 要選目標、fx 效果、link [前一張的種類, 效果]
  // out 用完移除、pow 持續整場、u 升級後換掉的欄位
  const CARDS = {
    // ---- 剪：傷害
    cut: { n: '剪一刀', k: 'cut', c: 1, r: 0, t: 1, fx: [['dmg', 6]], u: { fx: [['dmg', 9]] } },
    gash: { n: '開口', k: 'cut', c: 2, r: 0, t: 1, fx: [['dmg', 10], ['vuln', 2]], u: { fx: [['dmg', 13], ['vuln', 3]] } },
    quick: { n: '快剪', k: 'cut', c: 1, r: 1, t: 1, fx: [['dmg', 5]], link: ['cut', [['dmg', 5]]], u: { fx: [['dmg', 7]], link: ['cut', [['dmg', 7]]] } },
    slant: { n: '斜切', k: 'cut', c: 1, r: 1, t: 1, fx: [['dmg', 7]], link: ['fold', [['blk', 5]]], u: { fx: [['dmg', 10]], link: ['fold', [['blk', 7]]] } },
    rip: { n: '撕開', k: 'cut', c: 1, r: 1, t: 1, fx: [['dmg', 5], ['vuln', 1]], u: { fx: [['dmg', 7], ['vuln', 2]] } },
    shred: { n: '碎紙花', k: 'cut', c: 1, r: 1, fx: [['all', 6]], link: ['ink', [['all', 3]]], u: { fx: [['all', 9]] } },
    twin: { n: '雙刃', k: 'cut', c: 1, r: 1, t: 1, fx: [['dmg', 4, 2]], u: { fx: [['dmg', 6, 2]] } },
    toss: { n: '丟剪刀', k: 'cut', c: 0, r: 1, t: 1, fx: [['dmg', 4]], link: ['lamp', [['draw', 1]]], u: { fx: [['dmg', 7]] } },
    saw: { n: '鋸齒剪', k: 'cut', c: 2, r: 2, t: 1, fx: [['dmg', 4, 4]], u: { fx: [['dmg', 5, 4]] } },
    line: { n: '沿線裁', k: 'cut', c: 1, r: 2, t: 1, fx: [['dmgCut', 4]], u: { fx: [['dmgCut', 6]] } },
    inkblade: { n: '沾墨刀', k: 'cut', c: 1, r: 2, t: 1, fx: [['dmg', 7]], link: ['ink', [['ink', 4]]], u: { fx: [['dmg', 9]], link: ['ink', [['ink', 6]]] } },
    guillotine: { n: '大裁刀', k: 'cut', c: 2, r: 2, t: 1, fx: [['dmg', 16]], link: ['fold', [['dmg', 8]]], u: { fx: [['dmg', 20]], link: ['fold', [['dmg', 11]]] } },
    whirl: { n: '旋風剪', k: 'cut', c: 2, r: 2, fx: [['all', 6, 2]], u: { fx: [['all', 8, 2]] } },
    torch: { n: '火剪', k: 'cut', c: 1, r: 2, t: 1, fx: [['dmg', 9]], link: ['lamp', [['en', 1]]], u: { fx: [['dmg', 13]] } },
    half: { n: '一刀兩斷', k: 'cut', c: 3, r: 3, t: 1, fx: [['dmg', 40]], u: { fx: [['dmg', 54]] } },
    storm: { n: '千刀紙雨', k: 'cut', c: 2, r: 3, fx: [['all', 3, 6]], out: 1, u: { fx: [['all', 4, 6]] } },
    portrait: { n: '一筆剪影', k: 'cut', c: 1, r: 3, t: 1, fx: [['dmg', 11]], link: ['cut', [['draw', 2]]], u: { fx: [['dmg', 15]] } },

    // ---- 摺：護紙
    fold: { n: '對摺', k: 'fold', c: 1, r: 0, fx: [['blk', 5]], u: { fx: [['blk', 8]] } },
    press: { n: '壓平', k: 'fold', c: 1, r: 0, t: 1, fx: [['blk', 3], ['dmgBlk', 1]], u: { fx: [['blk', 6], ['dmgBlk', 1]] } },
    corner: { n: '摺角', k: 'fold', c: 0, r: 1, fx: [['blk', 3]], link: ['fold', [['blk', 3]]], u: { fx: [['blk', 5]], link: ['fold', [['blk', 4]]] } },
    board: { n: '厚紙板', k: 'fold', c: 2, r: 1, fx: [['blk', 13]], u: { fx: [['blk', 18]] } },
    bounce: { n: '反彈摺', k: 'fold', c: 1, r: 1, fx: [['blk', 6]], link: ['cut', [['all', 5]]], u: { fx: [['blk', 8]], link: ['cut', [['all', 8]]] } },
    hem: { n: '收邊', k: 'fold', c: 1, r: 1, fx: [['blk', 7]], link: ['lamp', [['draw', 1]]], u: { fx: [['blk', 10]] } },
    ram: { n: '紙鎮', k: 'fold', c: 2, r: 1, t: 1, fx: [['blk', 9], ['dmg', 9]], u: { fx: [['blk', 12], ['dmg', 12]] } },
    screen: { n: '屏風', k: 'fold', c: 1, r: 2, fx: [['blk', 8], ['hold', 1]], u: { fx: [['blk', 11], ['hold', 1]] } },
    coat: { n: '防水塗層', k: 'fold', c: 1, r: 2, fx: [['blk', 8]], link: ['ink', [['weakAll', 1]]], u: { fx: [['blk', 11]], link: ['ink', [['weakAll', 2]]] } },
    accordion: { n: '風琴摺', k: 'fold', c: 1, r: 2, fx: [['blkFold', 5]], u: { fx: [['blkFold', 7]] } },
    armor: { n: '紙甲', k: 'fold', c: 1, r: 2, pow: 1, fx: [['armor', 4]], u: { fx: [['armor', 6]] } },
    popup: { n: '立體書', k: 'fold', c: 2, r: 3, out: 1, fx: [['blkX', 2]], u: { c: 1 } },
    wall: { n: '銅牆鐵紙', k: 'fold', c: 3, r: 3, pow: 1, fx: [['wall', 1]], u: { c: 2 } },
    layers: { n: '千層派', k: 'fold', c: 1, r: 3, pow: 1, fx: [['layers', 4]], u: { fx: [['layers', 6]] } },

    // ---- 墨：慢慢扣血和削弱
    drip: { n: '滴墨', k: 'ink', c: 1, r: 0, t: 1, fx: [['ink', 5]], u: { fx: [['ink', 7]] } },
    splash: { n: '潑墨', k: 'ink', c: 1, r: 1, fx: [['inkAll', 3]], u: { fx: [['inkAll', 5]] } },
    glue: { n: '漿糊', k: 'ink', c: 1, r: 1, t: 1, fx: [['weak', 2], ['blk', 5]], u: { fx: [['weak', 2], ['blk', 9]] } },
    dot: { n: '墨點', k: 'ink', c: 0, r: 1, t: 1, fx: [['ink', 2]], link: ['ink', [['ink', 2]]], u: { fx: [['ink', 3]], link: ['ink', [['ink', 3]]] } },
    dip: { n: '筆鋒', k: 'ink', c: 1, r: 1, t: 1, fx: [['dmg', 5], ['ink', 3]], u: { fx: [['dmg', 7], ['ink', 4]] } },
    bleed: { n: '暈開', k: 'ink', c: 1, r: 2, t: 1, out: 1, fx: [['inkX', 2]], u: { c: 0 } },
    thick: { n: '濃墨', k: 'ink', c: 2, r: 2, t: 1, fx: [['ink', 9]], link: ['cut', [['vuln', 2]]], u: { fx: [['ink', 12]] } },
    inkwall: { n: '墨牆', k: 'ink', c: 1, r: 2, fx: [['blk', 7]], link: ['ink', [['inkAll', 2]]], u: { fx: [['blk', 9]], link: ['ink', [['inkAll', 3]]] } },
    redact: { n: '塗黑', k: 'ink', c: 1, r: 2, fx: [['weakAll', 1], ['vulnAll', 1], ['draw', 1]], u: { fx: [['weakAll', 2], ['vulnAll', 2], ['draw', 1]] } },
    tide: { n: '墨潮', k: 'ink', c: 1, r: 2, pow: 1, fx: [['tide', 2]], u: { fx: [['tide', 3]] } },
    black: { n: '滿紙黑', k: 'ink', c: 1, r: 3, t: 1, fx: [['ink', 3], ['inkHit', 1]], u: { fx: [['ink', 5], ['inkHit', 1]] } },
    wet: { n: '永不乾', k: 'ink', c: 2, r: 3, pow: 1, fx: [['wet', 1]], u: { c: 1 } },

    // ---- 燈：抽牌、點數和持續效果
    light: { n: '點燈', k: 'lamp', c: 0, r: 0, fx: [['draw', 1]], u: { fx: [['draw', 2]] } },
    lantern: { n: '提燈', k: 'lamp', c: 1, r: 1, fx: [['draw', 2]], link: ['fold', [['blk', 4]]], u: { fx: [['draw', 3]] } },
    spark: { n: '火星', k: 'lamp', c: 0, r: 1, out: 1, fx: [['en', 1]], link: ['lamp', [['draw', 1]]], u: { fx: [['en', 2]] } },
    candle: { n: '燭光', k: 'lamp', c: 1, r: 1, fx: [['blk', 5], ['draw', 1]], u: { fx: [['blk', 8], ['draw', 1]] } },
    burn: { n: '燒掉', k: 'lamp', c: 0, r: 2, fx: [['draw', 1], ['burn', 1]], u: { fx: [['draw', 2], ['burn', 1]] } },
    whet: { n: '磨刀', k: 'lamp', c: 1, r: 2, pow: 1, fx: [['str', 2]], u: { fx: [['str', 3]] } },
    steady: { n: '穩手', k: 'lamp', c: 1, r: 2, pow: 1, fx: [['dex', 2]], u: { fx: [['dex', 3]] } },
    wild: { n: '彩色紙', k: 'lamp', c: 0, r: 2, wild: 1, fx: [['blk', 2], ['draw', 1]], u: { fx: [['blk', 5], ['draw', 1]] } },
    nimble: { n: '巧手', k: 'lamp', c: 1, r: 2, pow: 1, fx: [['nimble', 3]], u: { fx: [['nimble', 4]] } },
    long: { n: '長明燈', k: 'lamp', c: 1, r: 3, pow: 1, fx: [['long', 1]], u: { c: 0 } },
    echo: { n: '走馬燈', k: 'lamp', c: 1, r: 3, fx: [['echo', 1]], u: { c: 0 } },
    bright: { n: '滿室生輝', k: 'lamp', c: 0, r: 3, out: 1, fx: [['en', 2], ['draw', 2]], u: { fx: [['en', 2], ['draw', 3]] } },
    chain: { n: '紙圈長鏈', k: 'lamp', c: 1, r: 3, pow: 1, fx: [['chain', 5]], u: { fx: [['chain', 7]] } },

    // ---- 廢紙
    scrap: { n: '碎屑', k: 'junk', c: 1, r: 9, out: 1, fx: [] },
    crease: { n: '皺紙', k: 'junk', c: 9, r: 9, fx: [] },
  };

  const HEROES = {
    cutter: { n: '剪匠', d: '出手快，越剪越利', hp: 76, relic: 'stone', deck: ['cut', 'cut', 'cut', 'cut', 'cut', 'fold', 'fold', 'fold', 'fold', 'gash', 'light'] },
    folder: { n: '摺匠', d: '守得穩，用護紙反擊', hp: 78, relic: 'bamboo', deck: ['cut', 'cut', 'cut', 'cut', 'fold', 'fold', 'fold', 'fold', 'fold', 'press', 'light'] },
    inker: { n: '墨匠', d: '先下墨，再慢慢等', hp: 76, relic: 'inkstick', deck: ['cut', 'cut', 'cut', 'cut', 'fold', 'fold', 'fold', 'fold', 'drip', 'drip', 'light'] },
  };

  // r：0 起始 1 一般 2 頭目
  const RELICS = {
    stone: { n: '磨刀石', r: 0, d: '每場戰鬥開始時，獲得 2 鋒利' },
    bamboo: { n: '竹尺', r: 0, d: '每場戰鬥開始時，獲得 8 護紙' },
    inkstick: { n: '老墨條', r: 0, d: '每場戰鬥開始時，所有敵人沾上 4 暈墨' },
    teapot: { n: '小茶壺', r: 1, d: '每場戰鬥結束後，回復 5 體力' },
    piggy: { n: '紙撲滿', r: 1, d: '戰鬥得到的銅錢多三成' },
    goldclip: { n: '金迴紋針', r: 1, d: '每場戰鬥第一回合多抽 2 張' },
    bulb: { n: '小燈泡', r: 1, d: '每場戰鬥第一回合多 1 點' },
    thimble: { n: '頂針', r: 1, d: '回合結束時沒有護紙，就獲得 6 護紙' },
    stamps: { n: '集點卡', r: 1, d: '每出 8 張牌，獲得 1 點' },
    magnet: { n: '磁鐵', r: 1, d: '每回合第一次接續，抽 1 張' },
    tapeball: { n: '膠帶球', r: 1, d: '每場戰鬥開始時，所有敵人破口 1 回合' },
    blotter: { n: '吸墨紙', r: 1, d: '每次讓敵人沾上暈墨，多 1' },
    fan: { n: '紙扇', r: 1, d: '同一回合出第 3 張剪，對全體造成 8 傷害' },
    mask: { n: '紙面具', r: 1, d: '每場戰鬥開始時，所有敵人軟爛 1 回合' },
    brooch: { n: '紙花胸針', r: 1, d: '體力上限加 12' },
    ledger: { n: '舊帳本', r: 1, d: '紙舖全部打八折' },
    thermos: { n: '保溫瓶', r: 1, d: '在茶水間休息，多回復 12 體力' },
    pouch: { n: '大布包', r: 1, d: '錦囊多一格，並立刻得到 2 個錦囊' },
    charm: { n: '護身符', r: 1, d: '每場戰鬥第一次受傷，傷害減半' },
    whistle: { n: '竹哨', r: 1, d: '遇到精英或頭目，開場獲得 2 鋒利' },
    glasslamp: { n: '琉璃燈', r: 2, d: '每回合多 1 點，體力上限減 12' },
    bigshears: { n: '大師剪', r: 2, d: '獲得 2 鋒利和 1 厚實，每場都有' },
    bottomless: { n: '無底紙袋', r: 2, d: '每回合多抽 1 張' },
    seal: { n: '師傅印章', r: 2, d: '立刻升級牌組裡 5 張牌' },
    apron: { n: '老圍裙', r: 2, d: '每回合開始時，獲得 4 護紙' },
  };

  const POTS = {
    fire: { n: '爆竹囊', d: '對全體造成 14 傷害', fx: [['all', 14]] },
    guard: { n: '護紙囊', d: '獲得 15 護紙', fx: [['blk', 15]] },
    inky: { n: '墨汁囊', d: '所有敵人沾上 6 暈墨', fx: [['inkAll', 6]] },
    tea: { n: '熱茶囊', d: '回復 16 體力', fx: [['heal', 16]] },
    glow: { n: '燈油囊', d: '獲得 2 點', fx: [['en', 2]] },
    scroll: { n: '捲軸囊', d: '抽 3 張', fx: [['draw', 3]] },
    grind: { n: '磨刀囊', d: '獲得 2 鋒利', fx: [['str', 2]] },
    sticky: { n: '漿糊囊', d: '所有敵人破口和軟爛 2 回合', fx: [['vulnAll', 2], ['weakAll', 2]] },
  };

  // 敵人招式：d 傷害 x 次數 b 護紙 str 鋒利 weak/vuln 讓你軟爛、破口 junk 塞碎屑 heal 回復 wait 蓄力 die 攻擊後消失
  // loop：打完一輪後從第幾招重來
  const FOES = {
    rat: { n: '紙鼠', hp: [17, 21], size: .72, seq: [{ d: 6 }, { d: 3, x: 2 }, { d: 5, b: 4 }] },
    pin: { n: '圖釘兵', hp: [23, 27], size: .8, thorn: 2, seq: [{ d: 8 }, { b: 6, str: 1 }, { d: 7 }] },
    glueblob: { n: '膠水怪', hp: [35, 40], size: 1, seq: [{ d: 7, weak: 2 }, { d: 12 }, { b: 8, d: 6 }] },
    clip: { n: '迴紋針蟲', hp: [29, 34], size: .95, seq: [{ d: 5, x: 2 }, { b: 6, str: 2 }, { d: 10 }] },
    memo: { n: '便利貼', hp: [12, 15], size: .62, seq: [{ d: 4 }, { junk: 1, d: 2 }, { d: 6 }] },
    stapler: { n: '釘書機獸', hp: [72, 78], size: 1.2, elite: 1, seq: [{ d: 5, x: 3 }, { d: 16 }, { b: 8, str: 2 }] },
    tape: { n: '膠帶怪', hp: [78, 84], size: 1.2, elite: 1, seq: [{ d: 6, weak: 1, vuln: 2 }, { d: 10, b: 6 }, { d: 4, x: 3 }] },
    shredder: { n: '碎紙機大王', hp: [150, 150], size: 1.5, boss: 1, seq: [{ d: 8, junk: 1 }, { d: 4, x: 4 }, { b: 14, wait: 1 }, { d: 26 }, { junk: 2, str: 2 }] },

    pen: { n: '鋼筆劍客', hp: [46, 52], size: 1, seq: [{ d: 14 }, { d: 7, x: 2 }, { b: 8, d: 7, str: 2 }] },
    octo: { n: '墨水章魚', hp: [54, 60], size: 1.05, seq: [{ d: 5, x: 3 }, { d: 11, vuln: 2 }, { b: 10, d: 8, junk: 1 }] },
    crane: { n: '紙鶴', hp: [22, 26], size: .75, flutter: 1, seq: [{ d: 8 }, { d: 4, x: 2 }, { str: 2, d: 5 }] },
    eraser: { n: '橡皮擦', hp: [58, 64], size: 1, seq: [{ b: 12, d: 9 }, { d: 16 }, { d: 12, weak: 2 }] },
    stampy: { n: '印章小鬼', hp: [30, 34], size: .8, seq: [{ d: 6, str: 1 }, { d: 6, str: 1 }, { d: 6, str: 1 }] },
    punch: { n: '打孔鬼', hp: [118, 126], size: 1.25, elite: 1, seq: [{ d: 9, x: 2 }, { junk: 2, vuln: 2 }, { d: 22 }, { b: 14, str: 3 }] },
    general: { n: '印章將軍', hp: [128, 136], size: 1.25, elite: 1, thorn: 3, seq: [{ d: 15 }, { b: 14, str: 2 }, { d: 6, x: 3 }] },
    dragon: { n: '墨龍', hp: [195, 195], size: 1.6, boss: 1, half: 1, seq: [{ d: 12, weak: 2 }, { d: 5, x: 3 }, { b: 16, str: 1 }, { d: 20 }, { d: 7, x: 2, vuln: 2 }] },

    ghost: { n: '燈籠鬼', hp: [76, 84], size: 1.05, seq: [{ d: 20 }, { d: 10, x: 2, vuln: 1 }, { b: 12, d: 10, str: 2 }] },
    flame: { n: '燭火精', hp: [36, 40], size: .75, boom: 1, seq: [{ d: 9 }, { d: 9, wait: 1 }, { d: 26, die: 1 }] },
    shade: { n: '影子紙人', hp: [64, 72], size: 1.05, mirror: 1, seq: [{ d: 12 }, { d: 9, b: 10 }, { d: 6, x: 2 }] },
    kite: { n: '斷線風箏', hp: [52, 58], size: .95, flutter: 1, seq: [{ d: 6, x: 3 }, { d: 17 }, { b: 10, d: 8, weak: 2 }] },
    carousel: { n: '走馬燈怪', hp: [195, 205], size: 1.3, elite: 1, hate: 5, seq: [{ d: 22 }, { d: 8, x: 3 }, { b: 18, d: 10, str: 3 }, { d: 17, vuln: 2, weak: 2 }] },
    twoface: { n: '雙面紙偶', hp: [185, 195], size: 1.25, elite: 1, half: 1, seq: [{ d: 12, x: 2 }, { b: 18, heal: 10, d: 10 }, { d: 30 }] },
    book: { n: '無字天書', hp: [290, 290], size: 1.65, boss: 1, hate: 6, half: 1, seq: [{ d: 16, junk: 1 }, { d: 6, x: 4 }, { b: 20, str: 2 }, { d: 11, x: 2, vuln: 2 }, { b: 12, wait: 1 }, { d: 34 }] },
  };

  const TRAITS = {
    thorn: n => `尖刺：每用一張剪打中它，你受到 ${n} 傷害`,
    flutter: () => '輕飄飄：每回合第一下傷害只算 1',
    mirror: () => '學樣：你這回合每出一張牌，它這次攻擊每下多 1',
    hate: n => `挑剔：出它討厭的種類，它獲得 ${n} 護紙`,
    half: () => '翻頁：體力剩一半時，擦掉暈墨和負面狀態，並獲得 2 鋒利',
    boom: () => '第 3 回合會自爆，要先打倒它',
  };

  const ACTS = [
    { n: '紙箱地窖', easy: [['rat', 'rat'], ['clip'], ['glueblob'], ['memo', 'memo', 'memo']], fights: [['pin', 'rat'], ['clip', 'memo'], ['glueblob', 'rat'], ['pin', 'pin'], ['memo', 'clip', 'memo'], ['rat', 'rat', 'rat']], elites: [['stapler'], ['tape']], boss: ['shredder'] },
    { n: '墨水水道', easy: [['pen'], ['crane', 'crane'], ['eraser']], fights: [['octo'], ['pen', 'stampy'], ['crane', 'crane', 'crane'], ['eraser', 'stampy'], ['stampy', 'stampy', 'stampy'], ['octo', 'crane']], elites: [['punch'], ['general']], boss: ['dragon'] },
    { n: '燈籠神殿', easy: [['ghost'], ['shade'], ['kite']], fights: [['flame', 'flame', 'flame'], ['ghost', 'flame'], ['kite', 'shade'], ['ghost', 'kite'], ['shade', 'flame'], ['shade', 'shade']], elites: [['carousel'], ['twoface']], boss: ['book'] },
  ];

  const LEVELS = {
    easy: { n: '輕鬆', d: '先熟悉牌', hp: .82, dmg: .8 },
    normal: { n: '普通', d: '要想一下', hp: 1, dmg: 1 },
    hard: { n: '困難', d: '一步都不能錯', hp: 1.08, dmg: 1.1 },
  };

  // 事件：每個選項 s 是效果說明，ops 是效果。need 是需要的銅錢
  const EVENTS = {
    well: { n: '許願紙井', pic: 'glow', d: '井底鋪滿摺好的星星，水聲聽起來像在數錢。', o: [
      { t: '丟銅錢許願', s: '花 40 銅錢，得到一件小物', need: 40, ops: [['gold', -40], ['relic']], end: '井水亮了一下，浮上來一樣東西。' },
      { t: '伸手撈星星', s: '得到 45 銅錢，受 6 傷害', ops: [['gold', 45], ['hp', -6]], end: '紙邊很利，手被割了幾道。' },
      { t: '離開', s: '什麼都不發生', ops: [], end: '你把井蓋輕輕蓋回去。' }] },
    master: { n: '打瞌睡的老師傅', pic: 'whet', d: '老師傅靠著牆打呼，手邊的工具箱開著。', o: [
      { t: '請他指點', s: '升級一張牌', ops: [['pick', 'up']], end: '他閉著眼睛說：「手腕放鬆。」' },
      { t: '幫他蓋被子', s: '回復 15 體力', ops: [['hp', 15]], end: '他分你一杯熱茶。' },
      { t: '借走工具', s: '得到一件小物，牌組多一張皺紙', ops: [['relic'], ['add', 'crease']], end: '你走得很快，心裡有點皺。' }] },
    furnace: { n: '小火爐', pic: 'burn', d: '爐門開著，剛好放得下一張牌。', o: [
      { t: '燒掉一張', s: '移除一張牌', ops: [['pick', 'remove']], end: '火焰跳了一下，牌組輕了一點。' },
      { t: '烤烤手', s: '回復 10 體力', ops: [['hp', 10]], end: '手暖了，剪刀也握得更穩。' }] },
    copier: { n: '老影印機', pic: 'echo', d: '機器嗡嗡響，紙匣裡還有最後一張紙。', o: [
      { t: '印一張', s: '複製牌組裡的一張牌', ops: [['pick', 'dup']], end: '熱熱的一張，還有點墨味。' },
      { t: '踢它一腳', s: '一半機會得到 60 銅錢，一半機會受 8 傷害', ops: [['roll', .5, [['gold', 60]], [['hp', -8]]]], end: '機器抖了抖。' }] },
    gambler: { n: '猜拳的紙人', pic: 'mask', d: '「剪刀、石頭、布，敢不敢？」它的手只有剪刀的形狀。', o: [
      { t: '出石頭', s: '花 20 銅錢，七成機會贏 70', need: 20, ops: [['gold', -20], ['roll', .7, [['gold', 70]], []]], end: '它愣了一下，才想到自己只會出剪刀。' },
      { t: '不玩', s: '什麼都不發生', ops: [], end: '紙人對著牆壁繼續練習。' }] },
    library: { n: '漏水的書庫', pic: 'layers', d: '架上的書都濕了，只有幾頁還能用。', o: [
      { t: '搶救一本', s: '選一張牌加入牌組', ops: [['cards', 0]], end: '你把書頁夾好，慢慢吹乾。' },
      { t: '整理牌組', s: '隨機升級 2 張，受 5 傷害', ops: [['upRandom', 2], ['hp', -5]], end: '一整晚沒睡，但值得。' }] },
    shrine: { n: '紙燈小廟', pic: 'long', d: '供桌上空空的，燈還亮著。', o: [
      { t: '添香油', s: '花 60 銅錢，體力上限加 10', need: 60, ops: [['gold', -60], ['max', 10]], end: '燈火穩穩地亮著。' },
      { t: '拜一拜', s: '得到一個錦囊', ops: [['pot']], end: '起身時，口袋裡多了一個小布包。' },
      { t: '借一點供品', s: '得到 80 銅錢，牌組多一張皺紙', ops: [['gold', 80], ['add', 'crease']], end: '燈火晃了一下，好像在嘆氣。' }] },
    mirror: { n: '紙鏡子', pic: 'portrait', d: '鏡子裡的你，手上拿著一張沒見過的牌。', o: [
      { t: '伸手去拿', s: '得到一張稀有牌，受 12 傷害', ops: [['cards', 3], ['hp', -12]], end: '鏡面像水一樣合起來。' },
      { t: '對自己微笑', s: '回復 12 體力', ops: [['hp', 12]], end: '鏡子裡的你也鬆了一口氣。' }] },
    nap: { n: '紙箱小窩', pic: 'board', d: '有人用紙箱搭了一個很舒服的窩。', o: [
      { t: '睡一下', s: '回復 20 體力，掉 25 銅錢', ops: [['hp', 20], ['gold', -25]], end: '醒來時精神很好，錢包輕了一點。' },
      { t: '翻找箱底', s: '得到一個錦囊和 15 銅錢', ops: [['pot'], ['gold', 15]], end: '箱底總是藏著東西。' }] },
  };

  const api = { KINDS, CARDS, HEROES, RELICS, POTS, FOES, TRAITS, ACTS, LEVELS, EVENTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DeckData = api;
})(typeof self !== 'undefined' ? self : this);
