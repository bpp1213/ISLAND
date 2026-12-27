// 地圖、店家、驚喜信、小人的零件。數字都在這裡調。瀏覽器和 node 共用。
const DATA = (() => {
  const AREAS = {
    shennong: { name: '神農街', color: '#c9626f', price: 3, up: 2, toll: [1, 2, 4] },
    chihkan: { name: '赤崁樓', color: '#c96a2b', price: 4, up: 2, toll: [2, 3, 5] },
    anping: { name: '安平', color: '#345f86', price: 5, up: 3, toll: [2, 4, 6] },
    night: { name: '花園夜市', color: '#5b4a6b', price: 6, up: 3, toll: [3, 5, 7] },
  };
  const shop = (area, icon, name, hi) => ({ kind: 'shop', area, icon, name, hi });
  const LETTER = { kind: 'letter', icon: 'letter', name: '驚喜信' }, FERRY = { kind: 'ferry', icon: 'ferry', name: '渡船頭' }, RING = { kind: 'ring', icon: 'ring', name: '套圈圈' };
  const TILES = [
    { kind: 'start', icon: 'start', name: '小島碼頭' },
    shop('shennong', 'lantern', '燈籠店', '紅紅的燈籠亮起來了'), shop('shennong', 'teddy', '布偶店', '小熊布偶想要抱抱'), LETTER,
    shop('shennong', 'top', '陀螺店', '木頭陀螺轉呀轉'), FERRY,
    shop('chihkan', 'tea', '冬瓜茶店', '冬瓜茶涼涼甜甜'), shop('chihkan', 'kite', '風箏店', '風箏飛得好高'), RING,
    shop('chihkan', 'book', '故事書店', '翻開書就有故事'), LETTER,
    { kind: 'rest', icon: 'rest', name: '榕樹下' },
    shop('anping', 'shrimp', '蝦餅店', '蝦餅咔滋咔滋'), shop('anping', 'tofu', '豆花店', '豆花軟綿綿'),
    { kind: 'wheel', icon: 'wheel', name: '幸運轉盤' },
    shop('anping', 'lion', '劍獅店', '劍獅保護大家平安'), FERRY, LETTER,
    shop('night', 'candy', '糖葫蘆攤', '糖葫蘆一顆一顆'), shop('night', 'marble', '彈珠攤', '彈珠叮叮咚咚'), RING,
    shop('night', 'corn', '烤玉米攤', '烤玉米好香喔'),
    { kind: 'storm', icon: 'storm', name: '颱風來了' }, LETTER,
  ];

  // 路線：手繪控制點連成一圈，再平均分成 24 格（地圖是 1000×1000）
  const CTRL = [[500, 838], [335, 912], [165, 890], [82, 760], [168, 612], [84, 468], [92, 290], [180, 135], [350, 92], [505, 172], [655, 92], [825, 118], [912, 262], [836, 410], [916, 552], [912, 730], [838, 885], [668, 912]];
  const curve = (() => {
    const out = [], n = CTRL.length;
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map(k => CTRL[(i + k + n) % n]);
      for (let j = 0; j < 40; j++) {
        const t = j / 40;
        out.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
      }
    }
    return out;
  })();
  const SPOTS = (() => {
    const len = [0];
    curve.forEach((p, i) => { const q = curve[(i + 1) % curve.length]; len.push(len[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); });
    return TILES.map((_, i) => curve[len.findIndex(l => l >= len.at(-1) * i / TILES.length - 1e-9) % curve.length].map(Math.round));
  })();

  // 大富翁版的驚喜信。coins 金幣、move 走幾格、each 每位對手給你、all 每個人都拿到
  const LETTERS = [
    { text: '幫忙收玩具', move: 2 }, { text: '下雨前先收衣服', move: 1 }, { text: '忘記帶水壺，回去拿', move: -1 },
    { text: '自己把牙齒刷乾淨', coins: 3 }, { text: '青菜全部吃光光', coins: 2 }, { text: '撿到錢包，送還給人家', coins: 4 },
    { text: '阿嬤包了一個紅包', coins: 5 }, { text: '玩具車要換電池', coins: -2 }, { text: '買一把新雨傘', coins: -1 },
    { text: '今天是你的生日', each: 1 }, { text: '跟大家分享餅乾', all: 2 }, { text: '騎上腳踏車，再走一次', again: true },
    { text: '木工叔叔免費幫你升級一間店', build: true }, { text: '搭公車回小島碼頭', home: true },
    { text: '撿到一顆遙控骰子', item: 'remote' }, { text: '老闆送你一張免費券', item: 'ticket' }, { text: '朋友借你一台滑板車', item: 'scooter' },
  ];
  const LITTLE_LETTERS = [{ text: '幫忙收玩具', move: 2 }, { text: '跟小鳥說早安', move: 1 }, { text: '騎上腳踏車', move: 3 }, { text: '下雨前先收衣服', move: 1 }, { text: '排隊上公車', move: 2 }];
  const ITEMS = {
    remote: { name: '遙控骰子', text: '想走幾格，自己選' },
    ticket: { name: '免費券', text: '到別人的店不用付錢' },
    scooter: { name: '滑板車', text: '這次擲兩顆骰子' },
  };
  const PLAY = ['跳三下', '學劍獅大吼一聲', '抱抱旁邊的人', '轉一圈', '拍手五下', '學小船搖一搖', '單腳站，數到三', '學小鳥飛一飛', '跟大家擊掌', '扭扭屁股'];
  const WHEEL = [{ text: '金幣 1 枚', coins: 1 }, { text: '拿到遙控骰子', item: 'remote' }, { text: '金幣 3 枚', coins: 3 }, { text: '每個人都有 2 枚', all: 2 }, { text: '金幣 5 枚', coins: 5 }, { text: '再走一次', again: true }];

  const SEATS = [{ name: '小橘', color: '#d9653a' }, { name: '小藍', color: '#3f78a8' }, { name: '小綠', color: '#4f8a52' }, { name: '小紫', color: '#7a5a9c' }];
  const LOOK = {
    skin: ['#fbdcc0', '#f2c39c', '#d99d70', '#a86f4c'],
    hair: ['short', 'bowl', 'twin', 'pony', 'bun', 'curly', 'long', 'spiky'],
    hairColor: ['#3b3346', '#6b4636', '#a8643a', '#e0a648', '#d9503f', '#e98a8f', '#4a7fa8', '#7d64a8'],
    wear: ['tee', 'dress', 'overall', 'rain', 'hero', 'dino'],
    wearColor: ['#d9503f', '#ee8a45', '#f3bf4f', '#6b9e63', '#2f8f95', '#4a7fa8', '#7d64a8', '#e98a8f'],
    extra: ['none', 'bow', 'cap', 'crown', 'glasses', 'straw', 'cat', 'flower'],
  };
  const NAMES = {
    hair: ['短髮', '蘑菇頭', '雙馬尾', '馬尾', '丸子頭', '捲捲頭', '長髮', '刺刺頭'],
    wear: ['上衣短褲', '洋裝', '吊帶褲', '雨衣', '披風', '恐龍裝'],
    extra: ['不戴', '蝴蝶結', '帽子', '皇冠', '眼鏡', '草帽', '貓耳朵', '小花'],
  };
  const BACK = ['hair-twin', 'hair-pony', 'hair-bun', 'hair-curly', 'hair-long', 'wear-hero', 'wear-dino'];
  return { AREAS, TILES, SPOTS, CTRL, curve, LETTERS, LITTLE_LETTERS, ITEMS, PLAY, WHEEL, SEATS, LOOK, NAMES, BACK, START: 12, LAP: 5, GOAL: 10 };
})();
if (typeof module !== 'undefined') module.exports = DATA;
