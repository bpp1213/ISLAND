// 自己出的關卡：檢查、變成代碼、從代碼變回來
if (typeof require !== 'undefined') Object.assign(globalThis, require('./pieces.js'));
const Mine = {
  LIMIT: { pieces: 24, balls: 3, stars: 3 },
  // 資料不對就回傳 null
  clean(d) {
    try {
      const num = (v, a, b) => { if (typeof v !== 'number' || !(v >= a && v <= b)) throw 0; return Math.round(v * 100) / 100; };
      const spot = ([x, y]) => [num(x, 0, W), num(y, 0, H)];
      const piece = ([t, x, y, a = 0, len]) => {
        if (!Object.hasOwn(PIECES, t)) throw 0;
        const p = [t, ...spot([x, y]), PIECES[t].turn ? num(a, -180, 180) : 0];
        if (t === 'plank' && len) { if (![1, 1.5, 3].includes(len)) throw 0; p.push(len); }
        return p;
      };
      const lv = { name: String(d.name || '').slice(0, 12), tip: '', balls: d.balls.map(spot), goal: spot(d.goal), stars: d.stars.map(spot), fixed: d.fixed.map(piece), sol: d.sol.map(piece) };
      const { pieces, balls, stars } = this.LIMIT;
      return lv.balls.length && lv.balls.length <= balls && lv.stars.length <= stars && lv.fixed.length + lv.sol.length <= pieces ? lv : null;
    } catch { return null; }
  },
  encode(lv) {
    const bytes = new TextEncoder().encode(JSON.stringify({ n: lv.name, b: lv.balls, g: lv.goal, s: lv.stars, f: lv.fixed, p: lv.sol }));
    return 'BOX1.' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  decode(text) {
    try {
      const m = String(text).replace(/\s/g, '').match(/BOX1\.([\w-]+)/), raw = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
      const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
      return this.clean({ name: d.n, balls: d.b, goal: d.g, stars: d.s || [], fixed: d.f, sol: d.p });
    } catch { return null; }
  },
};
if (typeof module !== 'undefined') module.exports = Mine;
