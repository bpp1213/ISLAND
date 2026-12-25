// 雲端三方合併測試：node tests/merge.test.js
// 直接從 index.html 取出「cloud sync」那一段程式來跑，不用瀏覽器、不用套件。
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const a = html.indexOf('/* ---------- cloud sync'), b = html.indexOf('/* sync loop */');
if (a < 0 || b < 0) throw new Error('找不到 cloud sync 區塊');
const ctx = { window: {}, localStorage: { getItem: () => null, setItem() {} }, S: { minutes: 15 }, BETA: false, console };
vm.createContext(ctx);
vm.runInContext(html.slice(a, b) + '\nthis.merge3=merge3;this.mergeKid=mergeKid;', ctx);
const { merge3 } = ctx;

const clone = o => JSON.parse(JSON.stringify(o));
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) { pass++; console.log('  ✔ ' + name) } else { fail++; console.log('  ✘ ' + name + (info ? '\n      ' + info : '')) } }
const T0 = 1797000000000;
function base() {
  return {
    minutes: 15,
    kids: {
      alvin: {
        name: 'Alvin', pet: 'dog', stars: 50, earned: 200, date: '2026-12-13', left: 600,
        farm: {
          c: 100, p: [{ c: 'corn', t: T0, w: [], cl: [], s: 11 }, null, null, null, null, null, null, null, null],
          inv: { carrot: 5, egg: 2 }, sd: { tomato: 1 }, bk: [null, null, null], out: [], nt: [], lg: [{ t: T0, i: '🌱', z: '起始', a: 0, u: 'c' }]
        },
        ranch: { a: [{ t: 'hen', b: T0, s: 7, fd: [T0], pt: [], cl: [] }, null, null, null, null, null] },
        yard: []
      },
      lulu: { name: 'LuLu', pet: 'cat', stars: 10, earned: 40, date: '2026-12-13', left: 600, farm: { c: 30, p: Array(9).fill(null), inv: {}, sd: {}, bk: [null, null, null], out: [], nt: [], lg: [] } }
    }
  };
}
const run = (name, fn) => { console.log(name); fn() };

run('1. 兩台裝置同時種不同格農田', () => {
  const B = base(), L = clone(B), R = clone(B);
  L.kids.alvin.farm.p[1] = { c: 'carrot', t: T0 + 1000, w: [], cl: [], s: 21 }; L.kids.alvin.farm.c -= 4;
  R.kids.alvin.farm.p[3] = { c: 'tomato', t: T0 + 2000, w: [], cl: [], s: 31 }; R.kids.alvin.farm.c -= 6;
  const M = merge3(B, L, R).kids.alvin.farm;
  check('第 2 格紅蘿蔔還在', M.p[1] && M.p[1].c === 'carrot');
  check('第 4 格番茄還在', M.p[3] && M.p[3].c === 'tomato');
  check('原本的玉米還在', M.p[0] && M.p[0].c === 'corn');
  check('金幣兩邊都扣到（100-4-6=90）', M.c === 90, 'got ' + M.c);
});

run('2. 兩台裝置同時存定存小豬', () => {
  const B = base(), L = clone(B), R = clone(B);
  L.kids.alvin.farm.bk[0] = { a: 20, d: 3, t: T0 + 1 }; L.kids.alvin.farm.c -= 20;
  R.kids.alvin.farm.bk[1] = { a: 30, d: 7, t: T0 + 2 }; R.kids.alvin.farm.c -= 30;
  const M = merge3(B, L, R).kids.alvin.farm;
  check('第 1 隻小豬（20）在', M.bk[0] && M.bk[0].a === 20);
  check('第 2 隻小豬（30）在', M.bk[1] && M.bk[1].a === 30);
  check('金幣 100-20-30=50', M.c === 50, 'got ' + M.c);
});

run('3. 兩台裝置同時花星星與金幣、賣菜買種子', () => {
  const B = base(), L = clone(B), R = clone(B);
  L.kids.alvin.stars -= 10; L.kids.alvin.farm.inv.carrot -= 3; L.kids.alvin.farm.c += 12;
  R.kids.alvin.stars -= 5; R.kids.alvin.farm.sd.tomato += 2; R.kids.alvin.farm.c -= 8; R.kids.alvin.farm.inv.egg += 1;
  const K = merge3(B, L, R).kids.alvin, M = K.farm;
  check('星星 50-10-5=35', K.stars === 35, 'got ' + K.stars);
  check('金幣 100+12-8=104', M.c === 104, 'got ' + M.c);
  check('紅蘿蔔 5-3=2', M.inv.carrot === 2, 'got ' + M.inv.carrot);
  check('蛋 2+1=3', M.inv.egg === 3, 'got ' + M.inv.egg);
  check('番茄種子 1+2=3', M.sd.tomato === 3, 'got ' + M.sd.tomato);
});

run('4. 家長按重設（resetAt）時，重設的那一邊勝出', () => {
  const B = base(), L = clone(B), R = clone(B);
  L.resetAt = T0 + 5000; L.kids.alvin = { name: 'Alvin', pet: null, stars: 0, earned: 0, date: '', left: 0 };
  R.kids.alvin.stars += 20; R.kids.alvin.farm.c += 50;
  const M = merge3(B, L, R);
  check('Alvin 星星回到 0', M.kids.alvin.stars === 0, 'got ' + M.kids.alvin.stars);
  check('Alvin 農場清空', !M.kids.alvin.farm);
  check('resetAt 帶上', M.resetAt === T0 + 5000);
});

run('5. 同一格：一台澆水、一台拔草', () => {
  const B = base(), L = clone(B), R = clone(B);
  L.kids.alvin.farm.p[0].w.push('2026-12-13');
  R.kids.alvin.farm.p[0].cl.push(T0 + 9000); R.kids.alvin.farm.c += 1;
  const M = merge3(B, L, R).kids.alvin.farm;
  check('澆水紀錄還在', M.p[0].w.includes('2026-12-13'));
  check('拔草紀錄還在', M.p[0].cl.includes(T0 + 9000));
  check('拔草的 1 金幣有算到', M.c === 101, 'got ' + M.c);
});

run('6. 牧場：同一隻雞一台餵、一台摸；另一台買新動物', () => {
  const B = base(), L = clone(B), R = clone(B);
  L.kids.alvin.ranch.a[0].fd.push(T0 + 100);
  R.kids.alvin.ranch.a[0].pt.push(T0 + 200);
  R.kids.alvin.ranch.a[2] = { t: 'cow', b: T0 + 300, s: 9, fd: [], pt: [], cl: [] };
  const M = merge3(B, L, R).kids.alvin.ranch.a;
  check('餵食紀錄還在', M[0].fd.includes(T0 + 100));
  check('摸摸紀錄還在', M[0].pt.includes(T0 + 200));
  check('新買的牛在', M[2] && M[2].t === 'cow');
});

run('7. 交換信箱：一台取消交換、另一台收到通知（取消的不能復活）', () => {
  const B = base(); B.kids.alvin.farm.out = [{ id: 'x1', to: 'lulu', give: { coin: 5 }, want: {}, t: T0 }];
  const L = clone(B), R = clone(B);
  L.kids.alvin.farm.out = []; L.kids.alvin.farm.c += 5;
  R.kids.alvin.farm.nt.push({ t: T0 + 50, zh: '通知', en: 'note' });
  const M = merge3(B, L, R).kids.alvin.farm;
  check('取消的交換沒有復活', M.out.length === 0, JSON.stringify(M.out));
  check('通知還在', M.nt.length === 1);
  check('退回的 5 金幣有算到', M.c === 105, 'got ' + M.c);
});

run('8. 兩台裝置各自新增交換與收支紀錄', () => {
  const B = base(), L = clone(B), R = clone(B);
  L.kids.alvin.farm.out.push({ id: 'a', to: 'lulu', give: {}, want: {}, t: T0 + 1 });
  R.kids.alvin.farm.out.push({ id: 'b', to: 'lulu', give: {}, want: {}, t: T0 + 2 });
  L.kids.alvin.farm.lg.push({ t: T0 + 10, i: '🌱', z: 'L', a: -4, u: 'c' });
  R.kids.alvin.farm.lg.push({ t: T0 + 20, i: '🐷', z: 'R', a: -20, u: 'c' });
  const M = merge3(B, L, R).kids.alvin.farm;
  check('兩筆交換都在', M.out.map(x => x.id).sort().join() === 'a,b', JSON.stringify(M.out.map(x => x.id)));
  check('收支紀錄 3 筆、照時間排序', M.lg.length === 3 && M.lg[1].z === 'L' && M.lg[2].z === 'R', JSON.stringify(M.lg.map(x => x.z)));
});

run('9. 收支紀錄最多 30 筆', () => {
  const B = base(), L = clone(B), R = clone(B);
  for (let i = 0; i < 20; i++) { L.kids.alvin.farm.lg.push({ t: T0 + 100 + i, z: 'L' + i, a: 1, u: 'c' }); R.kids.alvin.farm.lg.push({ t: T0 + 200 + i, z: 'R' + i, a: 1, u: 'c' }) }
  const M = merge3(B, L, R).kids.alvin.farm;
  check('留 30 筆', M.lg.length === 30, 'got ' + M.lg.length);
  check('留下的是最新的', (M.lg[29] || {}).z === 'R19');
});

run('10. 寵物農場：一台領養新夥伴、另一台在別處玩', () => {
  const B = base(), L = clone(B), R = clone(B);
  L.kids.alvin.yard = [{ p: 'dog', wear: {}, love: 3 }]; L.kids.alvin.pet = 'rabbit';
  R.kids.alvin.stars += 2;
  const K = merge3(B, L, R).kids.alvin;
  check('領養的夥伴在', (K.yard || []).some(y => y.p === 'dog'));
  check('星星 +2 有算到', K.stars === 52);
});

run('11. 兩個孩子之間送禮物（同一台改到兩個孩子），另一台 LuLu 自己賺金幣', () => {
  const B = base(), L = clone(B), R = clone(B);
  L.kids.alvin.farm.inv.carrot -= 2; L.kids.lulu.farm.inv.carrot = 2;
  R.kids.lulu.farm.c += 10;
  const M = merge3(B, L, R).kids;
  check('Alvin 紅蘿蔔 5-2=3', M.alvin.farm.inv.carrot === 3);
  check('LuLu 收到 2 根紅蘿蔔', M.lulu.farm.inv.carrot === 2);
  check('LuLu 金幣 30+10=40', M.lulu.farm.c === 40, 'got ' + M.lulu.farm.c);
});

run('12. 沒有衝突時結果跟單邊一樣（只有一台有改）', () => {
  const B = base(), L = clone(B), R = clone(B);
  L.kids.alvin.farm.p[5] = { c: 'corn', t: T0 + 1, w: [], cl: [], s: 5 }; L.kids.alvin.farm.c -= 3;
  const M = merge3(B, L, R);
  check('合併結果等於本機', JSON.stringify(M.kids.alvin.farm) === JSON.stringify(L.kids.alvin.farm), JSON.stringify(M.kids.alvin.farm).slice(0, 200));
});

/* ---------- 多孩子（Stage 3） ---------- */
const kid = (name, mode, avatar, extra) => ({ name, mode, avatar, pet: 'cat', stars: 5, earned: 5, date: '2026-12-13', left: 600, farm: { c: 30, p: Array(9).fill(null), inv: {}, sd: {}, bk: [null, null, null], out: [], nt: [], lg: [] }, ...(extra || {}) });

run('13. 一台新增第 3 位孩子，另一台照常玩', () => {
  const B = base(), L = clone(B), R = clone(B);
  L.kids.kid_ab12 = kid('小寶', 'preschool', 'pet');
  R.kids.alvin.stars += 3;
  const M = merge3(B, L, R).kids;
  check('新孩子在', !!M.kid_ab12 && M.kid_ab12.name === '小寶');
  check('新孩子的模式、頭像保留', M.kid_ab12.mode === 'preschool' && M.kid_ab12.avatar === 'pet');
  check('另一台 Alvin 的星星 +3 有算到', M.alvin.stars === 53);
});

run('14. 兩台各自新增不同的孩子（共 4 位）', () => {
  const B = base(), L = clone(B), R = clone(B);
  L.kids.kid_aaaa = kid('三寶', 'school', 'boy');
  R.kids.kid_bbbb = kid('四寶', 'preschool', 'girl');
  const M = merge3(B, L, R).kids;
  check('4 位孩子都在', ['alvin', 'lulu', 'kid_aaaa', 'kid_bbbb'].every(id => M[id]), Object.keys(M).join(','));
});

run('15. 一台刪除孩子，另一台那位孩子還在玩：不會被加回來', () => {
  const B = base(); B.kids.kid_cccc = kid('三寶', 'school', 'boy');
  const L = clone(B), R = clone(B);
  delete L.kids.kid_cccc; L.gone = { kid_cccc: T0 + 5000 };
  R.kids.kid_cccc.stars += 4; R.kids.kid_cccc.date = '2026-12-14';
  const M = merge3(B, L, R);
  check('刪掉的孩子沒有復活', !M.kids.kid_cccc);
  check('刪除紀錄保留（之後同步也不會加回來）', M.gone && M.gone.kid_cccc === T0 + 5000);
  const B2 = clone(M), R2 = clone(R); R2.kids.alvin.stars += 1;
  const M2 = merge3(B2, clone(M), R2);
  check('下一輪同步：舊裝置還留著那位孩子也不會加回來', !M2.kids.kid_cccc);
});

run('16. 兩台都刪了同一位孩子（時間不同）', () => {
  const B = base(); B.kids.kid_dddd = kid('三寶', 'school', 'boy');
  const L = clone(B), R = clone(B);
  delete L.kids.kid_dddd; L.gone = { kid_dddd: T0 + 1 };
  delete R.kids.kid_dddd; R.gone = { kid_dddd: T0 + 9 };
  const M = merge3(B, L, R);
  check('孩子不在', !M.kids.kid_dddd);
  check('刪除時間取較晚的', M.gone.kid_dddd === T0 + 9);
});

run('17. 一台改模式／頭像，另一台改名字', () => {
  const B = base(); B.kids.lulu.mode = 'preschool'; B.kids.lulu.avatar = 'girl';
  const L = clone(B), R = clone(B);
  L.kids.lulu.mode = 'school'; L.kids.lulu.avatar = 'pet';
  R.kids.lulu.name = '露露';
  const K = merge3(B, L, R).kids.lulu;
  check('模式改成學齡', K.mode === 'school');
  check('頭像改成寵物', K.avatar === 'pet');
  check('名字改成露露', K.name === '露露');
});

run('18. 交換單寄給第 3 位孩子', () => {
  const B = base(); B.kids.kid_eeee = kid('三寶', 'school', 'boy');
  const L = clone(B), R = clone(B);
  L.kids.alvin.farm.out.push({ id: 't1', to: 'kid_eeee', give: { carrot: 1 }, want: {}, t: T0 });
  R.kids.alvin.farm.out.push({ id: 't2', to: 'lulu', give: { egg: 1 }, want: {}, t: T0 + 1 });
  const out = merge3(B, L, R).kids.alvin.farm.out;
  check('兩張交換單都在、對象正確', out.length === 2 && out.some(x => x.to === 'kid_eeee') && out.some(x => x.to === 'lulu'));
});

run('19. 睡前故事日期：兩台都讀過，留較新的日期', () => {
  const B = base(); B.kids.lulu.bedD = '2026-12-10';
  const L = clone(B), R = clone(B);
  L.kids.lulu.bedD = '2026-12-12'; R.kids.lulu.bedD = '2026-12-9';
  check('留 12-12（數字比較，不被字串排序騙）', merge3(B, L, R).kids.lulu.bedD === '2026-12-12');
  const L2 = clone(B), R2 = clone(B); R2.kids.lulu.bedD = '2026-12-13';
  check('只有一台讀過也保留', merge3(B, L2, R2).kids.lulu.bedD === '2026-12-13');
});

run('剪紙世界：鑰匙和貼紙', () => {
  const D = '2026-12-13', B = base(); B.kids.alvin.pw = { d: D, n: 1, s: 600, st: { 'train-dog': 1 } };
  const L = clone(B), R = clone(B);
  L.kids.alvin.pw.s = 500; L.kids.alvin.pw.st['train-dog'] = 2; R.kids.alvin.pw.s = 540; R.kids.alvin.pw.st['monster-1'] = 1;
  let P = merge3(B, L, R).kids.alvin.pw;
  check('兩台都在玩：剩下時間一起扣', P.s === 440 && P.n === 1, JSON.stringify(P));
  check('兩台的貼紙都留', P.st['train-dog'] === 2 && P.st['monster-1'] === 1, JSON.stringify(P));
  const N = clone(B); N.kids.alvin.pw = { d: '2026-12-14', n: 1, s: 600, st: { 'train-dog': 1 } };
  P = merge3(B, L, N).kids.alvin.pw;
  check('隔天換的鑰匙不會被昨天蓋掉，貼紙還在', P.d === '2026-12-14' && P.s === 600 && P.st['train-dog'] === 2, JSON.stringify(P));
  const O = clone(B); delete O.kids.alvin.pw;
  P = merge3(O, O, L).kids.alvin.pw;
  check('另一台還沒有剪紙世界也不會弄丟', P && P.s === 500, JSON.stringify(P));
});

console.log(`\n${pass} 通過，${fail} 失敗`);
process.exit(fail ? 1 : 0);
