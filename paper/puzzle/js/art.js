// 載入圖集，並為每個零件準備三張圖：有陰影的零件、影子、影子的亮邊
const Art = (() => {
  const images = {}, MARGIN = 16;
  const load = name => images[name] ??= new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => { delete images[name]; no(new Error('圖片載入失敗：' + name)); };
    img.src = `art/${name}.webp`;
  });
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return [c, c.getContext('2d')]; };

  // res 是每單位的像素數。畫面上越小的角色用越小的 res，省記憶體
  async function prepare(name, res) {
    const img = await load(name), S = SPRITE_SCALE;
    const parts = SPRITES[name].map(p => {
      const w = (p.w + MARGIN * 2) * res, h = (p.h + MARGIN * 2) * res, m = MARGIN * res;
      const stamp = (g, dx = 0, dy = 0) => g.drawImage(img, Math.round(p.u * S), Math.round(p.v * S), p.w * S, p.h * S, m + dx * res, m + dy * res, p.w * res, p.h * res);
      const tint = (g, color) => { g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, w, h); };
      const [paper, a] = sheet(w, h);
      a.shadowColor = 'rgba(29,20,48,.5)'; a.shadowBlur = 8 * res; a.shadowOffsetX = 3 * res; a.shadowOffsetY = 6 * res;
      stamp(a);
      const [dark, b] = sheet(w, h);
      stamp(b); tint(b, '#3b355c');
      const [rim, c] = sheet(w, h);
      for (let i = 0; i < 12; i++) stamp(c, Math.cos(i * Math.PI / 6) * 3.5, Math.sin(i * Math.PI / 6) * 3.5);
      tint(c, '#fff3cc');
      return { ...p, paper, dark, rim, cx: p.x + p.w / 2, cy: p.y + p.h / 2 };
    });
    const x0 = Math.min(...parts.map(p => p.x)), y0 = Math.min(...parts.map(p => p.y));
    const x1 = Math.max(...parts.map(p => p.x + p.w)), y1 = Math.max(...parts.map(p => p.y + p.h));
    return { name, parts, x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }

  const blit = (g, p, layer) => g.drawImage(p[layer], p.x - MARGIN, p.y - MARGIN, p.w + MARGIN * 2, p.h + MARGIN * 2);

  // 畫一個零件，t 是動作時間，power 0 到 1 是動作幅度
  function part(g, obj, p, t, power) {
    const act = power > 0 && OBJECTS[obj.name].act[p.id];
    if (!act) return blit(g, p, 'paper');
    const { r = 0, x = 0, y = 0, sx = 1, sy = 1 } = act[2](t), px = act[0] ?? p.cx, py = act[1] ?? p.cy;
    g.save();
    g.translate(px + x * power, py + y * power); g.rotate(r * power); g.scale(1 + (sx - 1) * power, 1 + (sy - 1) * power); g.translate(-px, -py);
    blit(g, p, 'paper');
    g.restore();
  }
  const whole = (g, obj, t = 0, power = 0) => { for (const p of obj.parts) part(g, obj, p, t, power); };
  const shadow = (g, obj) => { for (const layer of ['rim', 'dark']) for (const p of obj.parts) blit(g, p, layer); };
  const slot = (g, p) => { blit(g, p, 'rim'); blit(g, p, 'dark'); };

  // 在 (x, y) 以 scale 倍畫，(cx, cy) 是角色框裡對準該點的位置
  function at(g, x, y, scale, cx, cy, draw, r = 0) { g.save(); g.translate(x, y); g.rotate(r); g.scale(scale, scale); g.translate(-cx, -cy); draw(); g.restore(); }
  return { load, prepare, part, whole, shadow, slot, at };
})();
