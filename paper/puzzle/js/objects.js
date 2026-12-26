// 每個角色的名字、場景、離場方式和拼好後的動作
// act: 零件代號 -> [旋轉中心 x, y, 動作(t)]。中心寫 null 時用零件自己的中心。動作可回傳 r 旋轉、x y 位移、sx sy 縮放
const wave = (t, speed = 3) => (1 - Math.cos(t * speed)) / 2;   // 0 到 1 來回
const swing = (t, speed, amount) => Math.sin(t * speed) * amount;
const roll = [null, null, t => ({ r: t * 5 })];

const OBJECTS = {
  firetruck: { zh: '消防車', en: 'Fire truck', scene: 'road', exit: 'drive', call: 'siren',
    parts: { ladder: '梯子', body: '車身', siren: '警示燈', cab: '車頭', wheel: '輪子' },
    act: { wheel: roll, ladder: [410, 146, t => ({ r: wave(t, 2.2) * .3 })], siren: [474, 134, t => ({ sx: 1 + wave(t, 12) * .12, sy: 1 + wave(t, 12) * .16 })] } },
  bus: { zh: '公車', en: 'Bus', scene: 'road', exit: 'drive', call: 'honk',
    parts: { bags: '行李', back: '車廂', front: '車頭', wheel: '輪子' },
    act: { wheel: roll, bags: [null, null, t => ({ y: -Math.abs(Math.sin(t * 5)) * 16 })] } },
  digger: { zh: '挖土機', en: 'Excavator', scene: 'road', exit: 'drive', call: 'engine',
    parts: { arm: '手臂', bucket: '挖斗', body: '車身', cab: '駕駛座', track: '履帶' },
    act: { arm: [252, 256, t => ({ r: -wave(t) * .2 })], bucket: [252, 256, t => ({ r: -wave(t) * .2 })], cab: [null, null, t => ({ y: swing(t, 14, 2) })] } },
  elephant: { zh: '大象', en: 'Elephant', scene: 'meadow', exit: 'hop', call: 'trumpet',
    parts: { tail: '尾巴', body: '身體', trunk: '長鼻子', head: '頭', ear: '大耳朵' },
    act: { tail: [90, 230, t => ({ r: swing(t, 5, .25) })], trunk: [486, 240, t => ({ r: -wave(t) * .5 })], ear: [392, 180, t => ({ sx: 1 - wave(t, 5) * .28 })] } },
  rabbit: { zh: '兔子', en: 'Rabbit', scene: 'meadow', exit: 'hop', call: 'boing',
    parts: { feet: '腳', ears: '長耳朵', body: '身體', head: '頭', carrot: '紅蘿蔔' },
    act: { ears: [300, 180, t => ({ sy: 1 - wave(t, 6) * .16 })], head: [300, 290, t => ({ r: swing(t, 3, .06) })], carrot: [362, 366, t => ({ r: swing(t, 6, .14) })] } },
  giraffe: { zh: '長頸鹿', en: 'Giraffe', scene: 'meadow', exit: 'hop', call: 'munch',
    parts: { tail: '尾巴', leg: '腳', neck: '長脖子', body: '身體', head: '頭' },
    act: { tail: [120, 252, t => ({ r: swing(t, 5, .25) })], neck: [312, 276, t => ({ r: swing(t, 2.6, .09) })], head: [312, 276, t => ({ r: swing(t, 2.6, .09) })] } },
  whale: { zh: '鯨魚', en: 'Whale', scene: 'sea', exit: 'swim', call: 'splash',
    parts: { spout: '噴水', tail: '尾巴', body: '身體', fin: '魚鰭' },
    act: { spout: [355, 182, t => ({ sy: .7 + wave(t, 6) * .5 })], tail: [200, 270, t => ({ r: swing(t, 4, .16) })], fin: [310, 336, t => ({ r: swing(t, 4, .22) })] } },
  boat: { zh: '帆船', en: 'Sailboat', scene: 'sea', exit: 'swim', call: 'bell',
    parts: { mast: '桅杆', flag: '旗子', bigsail: '大帆', smallsail: '小帆', chick: '小雞船長', hull: '船身' },
    act: { flag: [308, 52, t => ({ sx: 1 - wave(t, 8) * .25 })], chick: [null, null, t => ({ y: -Math.abs(Math.sin(t * 5)) * 16 })] } },
  turtle: { zh: '烏龜', en: 'Turtle', scene: 'sea', exit: 'swim', call: 'bubbles',
    parts: { tail: '尾巴', backfin: '後腳', head: '頭', shell: '龜殼', frontfin: '前腳' },
    act: { frontfin: [350, 346, t => ({ r: swing(t, 4, .3) })], backfin: [172, 350, t => ({ r: swing(t, 4, -.25) })], head: [420, 320, t => ({ r: swing(t, 2.5, .08) })], tail: [120, 336, t => ({ r: swing(t, 6, .2) })] } },
  plane: { zh: '飛機', en: 'Airplane', scene: 'sky', exit: 'fly', call: 'engine',
    parts: { tail: '尾翼', body: '機身', wing: '翅膀', prop: '螺旋槳' },
    act: { prop: [570, 274, t => ({ sy: Math.cos(t * 22) })], wing: [280, 288, t => ({ sy: 1 - wave(t, 4) * .12 })] } },
  rocket: { zh: '火箭', en: 'Rocket', scene: 'sky', exit: 'rise', call: 'whoosh',
    parts: { flame: '火焰', leftfin: '左翅膀', rightfin: '右翅膀', body: '火箭身體', nose: '火箭頭' },
    act: { flame: [300, 372, t => ({ sy: 1 + wave(t, 16) * .35, sx: 1 - wave(t, 16) * .1 })] } },
  balloon: { zh: '熱氣球', en: 'Hot air balloon', scene: 'sky', exit: 'rise', call: 'whoosh',
    parts: { top: '上半球', bottom: '下半球', bear: '小熊', basket: '籃子' },
    act: { bear: [null, null, t => ({ y: -Math.abs(Math.sin(t * 4)) * 12 })] } },
};
const NAMES = Object.keys(OBJECTS);

// 整個角色一起的晃動
const BODY = {
  drive: t => ({ y: -Math.abs(Math.sin(t * 7)) * 5 }),
  hop: t => ({ y: -Math.abs(Math.sin(t * 4.5)) * 34 }),
  swim: t => ({ y: swing(t, 2.4, 10), r: swing(t, 2.4, .05) }),
  fly: t => ({ y: swing(t, 2.6, 14), r: swing(t, 2.6, -.05) }),
  rise: t => ({ y: swing(t, 2.2, 10), r: swing(t, 1.7, .05) }),
};
