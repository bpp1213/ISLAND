/*
 * 每天的養成規則。這個檔案不碰畫面，可以單獨測試。
 * 設計原則：忘記來也沒關係，魚不會生病、不會死，只會長得慢一點。
 */
const Daily = {
  FULL: 3,        // 一條魚一天吃幾口會飽
  MAX_OUT: 10,    // 水族箱裡最多幾條
  GIFTS: ['starfish', 'coral', 'castle', 'chest', 'train', 'amphora', 'ship', 'helmet', 'arch', 'anchor'],

  key(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; },

  fresh() { return { fish: [], day: '', visits: 0, fed: {}, pet: {}, dirt: [], dirtTotal: 0, gift: false, decor: [], pearls: 0, guests: [], muted: false }; },

  // 換一天：肚子又餓了，玻璃長了水草，貝殼關起來。同一天再進來就什麼都不變
  start(data, key, random = Math.random) {
    if (data.day === key) return false;
    data.day = key;
    data.visits += 1;
    data.fed = {}; data.pet = {}; data.gift = false;
    const n = data.visits === 1 ? 3 : 6;
    data.dirt = Array.from({ length: n }, (_, i) => ({ x: 0.14 + 0.72 * (i + 0.2 + random() * 0.6) / n, y: 0.24 + random() * 0.4, r: 0.8 + random() * 0.4, life: 1, turn: random() * 6 }));
    data.dirtTotal = n;
    return true;
  },

  out(data) { return data.fish.filter(f => f.out); },

  // 吃一口。傳回 'full' 表示這一口剛好吃飽，也就是今天長大了
  feed(data, fish) {
    const n = (data.fed[fish.id] || 0) + 1;
    data.fed[fish.id] = n;
    if (n !== this.FULL) return n < this.FULL ? 'yum' : 'snack';
    fish.days = (fish.days || 0) + 1;
    return 'full';
  },
  hungry(data, fish) { return (data.fed[fish.id] || 0) < this.FULL; },

  // 今天的三件事
  tasks(data) {
    const out = this.out(data), petGoal = Math.min(3, out.length);
    const feed = [out.filter(f => !this.hungry(data, f)).length, out.length];
    const wipe = [data.dirtTotal - data.dirt.length, data.dirtTotal];
    const pet = [Math.min(petGoal, out.filter(f => data.pet[f.id]).length), petGoal];
    const all = { feed, wipe, pet };
    return { ...all, done: Object.values(all).every(([n, m]) => n >= m) };
  },

  // 打開貝殼：先送完十種裝飾，之後每天一顆珍珠
  open(data) {
    if (data.gift || !this.tasks(data).done) return null;
    data.gift = true;
    const next = this.GIFTS.find(id => !data.decor.some(d => d.id === id));
    if (next) data.decor.push({ id: next, on: true });
    else data.pearls += 1;
    return next || 'pearl';
  },

  // 餵飽幾天就長多大：六天長成大魚
  size(fish) { return 0.74 + 0.07 * Math.min(6, fish.days || 0); },
  stage(fish) { const d = fish.days || 0; return d >= 6 ? '大魚' : d >= 3 ? '小朋友' : '寶寶'; },
};
if (typeof module !== 'undefined') module.exports = Daily;
