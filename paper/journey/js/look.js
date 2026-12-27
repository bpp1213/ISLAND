// 小人：把零件疊起來、染色。做好的圖會記住，不重複畫。
const Look = (() => {
  const W = 240, H = 300, parts = new Map(), done = new Map();
  const part = name => {
    if (!parts.has(name)) parts.set(name, new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `img/p-${name}.webp`; }));
    return parts.get(name);
  };
  const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const L = DATA.LOOK, pick = a => Math.floor(Math.random() * a.length);

  // [零件, 顏色]，由後往前；沒有顏色就是原色
  function layers(k, joy) {
    const hair = L.hair[k.hair], wear = L.wear[k.wear], extra = L.extra[k.extra], hc = L.hairColor[k.hairColor], wc = L.wearColor[k.wearColor], sc = L.skin[k.skin];
    const back = n => DATA.BACK.includes(n);
    return [
      back('hair-' + hair) && [`hair-${hair}-back`, hc], back('wear-' + wear) && [`wear-${wear}-back`, wc],
      ['limbs', sc], ['shoes'], ['overall', 'hero'].includes(wear) && [`wear-${wear}-under`], ['wear-' + wear, wc], [`wear-${wear}-top`],
      ['head', sc], [joy ? 'face-joy' : 'face-ok'], ['hair-' + hair, hc], extra !== 'none' && ['extra-' + extra],
    ].filter(Boolean);
  }
  async function build(k, joy) {
    const list = layers(k, joy), imgs = await Promise.all(list.map(l => part(l[0]))), D = 1.5, out = make(W * D, H * D), g = out.getContext('2d'), t = make(W * D, H * D), c = t.getContext('2d');
    list.forEach(([, color], i) => {
      if (!imgs[i]) return;
      c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, t.width, t.height); c.drawImage(imgs[i], 0, 0, t.width, t.height);
      if (color) {
        c.globalCompositeOperation = 'multiply'; c.fillStyle = color; c.fillRect(0, 0, t.width, t.height);
        c.globalCompositeOperation = 'destination-in'; c.drawImage(imgs[i], 0, 0, t.width, t.height);
      }
      g.drawImage(t, 0, 0);
    });
    return out;
  }
  const get = (k, joy) => {
    const id = JSON.stringify(k) + !!joy;
    if (!done.has(id)) { if (done.size > 240) done.clear(); done.set(id, build(k, joy)); }
    return done.get(id);
  };
  // 畫進一張 <canvas>。face 只畫頭
  async function paint(cv, k, { joy, face } = {}) {
    const mark = cv.look = {}, src = await get(k, joy);
    if (cv.look !== mark) return; // 等的時候又換了造型
    const [x, y, w, h] = face ? [15, 0, 210, 185] : [0, 0, W, H], D = 1.5;
    cv.width = w * D; cv.height = h * D;
    cv.getContext('2d').drawImage(src, x * D, y * D, w * D, h * D, 0, 0, w * D, h * D);
  }
  const canvas = (k, o) => { const c = make(1, 1); c.setAttribute('aria-hidden', 'true'); if (o?.face) c.className = 'face'; paint(c, k, o); return c; };
  const random = () => ({ skin: pick(L.skin), hair: pick(L.hair), hairColor: pick(L.hairColor), wear: pick(L.wear), wearColor: pick(L.wearColor), extra: pick(L.extra) });
  return { paint, canvas, random };
})();
