// 街景：只負責畫，不改規則的資料。
const Scene = (() => {
  const { W, H, ROAD, ROW, keys, slotPos } = Core, D = Data, cv = document.getElementById('scene'), cx = cv.getContext('2d'), pics = {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let k = 1, floats = [], ready = false;
  const names = ['street', 'plot', 'bulbs', 'crown', 'icon-hand', 'icon-horn', 'icon-tag', ...Object.keys(D.BUILDS).filter(b => b !== 'freezer').map(b => 'b-' + b), ...Object.keys(D.STALLS).flatMap(s => [`stall-${s}-back`, `stall-${s}-front`]), ...['bear', ...Object.keys(D.WHO)].map(w => 'crew-' + w), ...keys.flatMap(t => [`cust-${t}-0`, `cust-${t}-1`])];
  const load = Promise.all(names.map(n => new Promise(r => { const i = pics[n] = new Image(); i.onload = i.onerror = r; i.src = `img/${n}.webp`; }))).then(() => document.fonts?.ready).then(() => { ready = true; });

  function size() {
    const r = cv.parentElement.getBoundingClientRect(), s = Math.min(r.width / W, r.height / H); if (s <= 0) return;
    cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px'; const d = Math.min(devicePixelRatio || 1, 2.5);
    cv.width = Math.round(W * s * d); cv.height = Math.round(H * s * d); k = cv.width / W;
  }
  const img = (n, x, y, w, h) => { const p = pics[n]; if (p?.naturalWidth) cx.drawImage(p, x, y, w, h); };
  const box = s => ({ x: s % 2 ? 472 : 8, y: ROW[s >> 1] - 266 });
  function label(t, x, y, size, bg, fg, pad = 9) {
    cx.font = `900 ${size}px "Noto Sans TC", "PingFang TC", sans-serif`; const w = cx.measureText(t).width + pad * 2, h = size * 1.45;
    cx.fillStyle = '#1d143055'; cx.beginPath(); cx.roundRect(x - w / 2 + 2, y - h / 2 + 3, w, h, 6); cx.fill();
    cx.fillStyle = bg; cx.beginPath(); cx.roundRect(x - w / 2, y - h / 2, w, h, 6); cx.fill();
    cx.fillStyle = fg; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(t, x, y + size * .06);
  }
  function stall(g, n, s, sel, t) {
    const b = box(s.slot), a = n?.st[s.id], w = a ? a.w : Core.worker(g, s), dark = !w;
    if (dark) cx.globalAlpha = .5;
    img(`stall-${s.id}-back`, b.x, b.y, 300, 235);
    if (w) { const busy = a && a.q[0]?.there && !calm.matches ? Math.abs(Math.sin(t * 9)) * 5 : 0; img('crew-' + w.who, b.x + 164, b.y + 44 - busy, 90, 112.5); }
    img(`stall-${s.id}-front`, b.x, b.y, 300, 235);
    if (s.lv > 1) img('bulbs', b.x, b.y + 44, 300, 44); if (s.lv > 2) img('crown', b.x + 124, b.y - 34, 52, 43);
    cx.globalAlpha = 1;
    if (dark) label('沒人顧', b.x + 150, b.y + 105, 28, '#33304a', '#fffaf0');
    const p = a ? Core.priceNow(a) : s.price; label('$' + p, b.x + 232, b.y + 178, 25, a?.cut ? '#f3bf4f' : '#fffaf0', '#33304a', 7);
    if (a) {
      const left = s.stock; label(left ? '剩 ' + left : '賣完', b.x + 222, b.y + 26, 23, left ? left < 6 ? '#f3bf4f' : '#33304a' : '#d9503f', left && left < 6 ? '#33304a' : '#fffaf0', 7);
      if (a.prep > 0) { cx.fillStyle = '#33304a99'; cx.fillRect(b.x + 164, b.y + 146, 90, 7); cx.fillStyle = '#6fc07f'; cx.fillRect(b.x + 164, b.y + 146, 90 * Math.min(1, a.prep), 7); }
      let ix = b.x + 14; for (const [on, ic] of [[a.call > 0, 'horn'], [a.help > 0, 'hand']]) if (on) { img('icon-' + ic, ix, b.y - 14 + (calm.matches ? 0 : Math.sin(t * 8) * 4), 52, 52); ix += 54; }
    }
    if (sel === s.id) { cx.strokeStyle = '#f3bf4f'; cx.lineWidth = 6; cx.beginPath(); cx.roundRect(b.x - 1, b.y - 2, 302, 238, 12); cx.stroke(); }
  }
  const BUB = { price: ['太貴', '#d9503f', '#fffaf0'], queue: ['太久', '#f3bf4f', '#33304a'], out: ['賣完', '#33304a', '#fffaf0'] };
  function guest(c, t) {
    const type = keys[c.ty], still = c.state === 'queue' && c.there, bob = calm.matches ? 0 : still ? Math.sin(t * 3 + c.id) * 1.5 : Math.abs(Math.sin(t * 9 + c.id)) * 7;
    cx.save(); cx.translate(c.x, c.y + 22 - bob); if (c.face < 0) cx.scale(-1, 1); if (!still && !calm.matches) cx.rotate(Math.sin(t * 9 + c.id) * .05);
    img(`cust-${type}-${c.look}`, -33, -92, 66, 92.4); cx.restore();
  }
  function draw(g, n, sel, t, dt) {
    if (!ready || !g) return; cx.setTransform(k, 0, 0, k, 0, 0); img('street', 0, 0, W, H);
    if (Core.has(g, 'seats')) img('b-seats', 6, 34, 176, 111);
    if (Core.has(g, 'stage')) img('b-stage', 598, 14, 176, 123);
    for (let i = 0; i < 8; i++) if (!g.stalls.some(s => s.slot === i)) { const b = box(i); cx.globalAlpha = i === g.stalls.length ? 1 : .45; img('plot', b.x, b.y, 300, 235); cx.globalAlpha = 1; }
    const list = [...g.stalls.map(s => ({ y: ROW[s.slot >> 1] - 42, s })), ...(n ? n.agents.map(c => ({ y: c.y, c })) : [])].sort((a, b) => a.y - b.y);
    for (const o of list) o.s ? stall(g, n, o.s, sel, t) : guest(o.c, t);
    if (Core.has(g, 'cat')) img('b-cat', 196, 54, 84, 88);
    if (Core.has(g, 'gate')) img('b-gate', 268, 26, 244, 113);
    ROW.forEach((y, i) => { if (Core.has(g, 'lamps') && i % 2 === 0) img('b-lamps', 262, y - 268, 256, 118); if (Core.has(g, 'roof') && i % 2) img('b-roof', 262, y - 268, 256, 108); });
    if (!n) return;
    if (n.wet) { cx.fillStyle = '#1f3f6a38'; cx.fillRect(0, 0, W, H); cx.strokeStyle = '#a9d8dc90'; cx.lineWidth = 3; cx.beginPath(); for (let i = 0; i < 70; i++) { const x = (i * 137) % (W + 80), y = ((i * 211) % H + (calm.matches ? 0 : t * 900)) % H; cx.moveTo(x, y); cx.lineTo(x - 9, y + 34); } cx.stroke(); }
    for (const c of n.agents) if (c.sayT > 0 && BUB[c.say]) label(BUB[c.say][0], c.x, c.y - 84, 21, BUB[c.say][1], BUB[c.say][2], 7);
    for (const l of n.log.splice(0)) { const s = n.st[l.id].s, b = box(s.slot); floats.push({ x: b.x + 84, y: b.y + 44, t: 0, s: '+' + l.p }); }
    floats = floats.filter(f => (f.t += dt) < .9); cx.textAlign = 'center'; cx.font = '900 32px "Noto Sans TC", "PingFang TC", sans-serif'; cx.lineJoin = 'round';
    for (const f of floats) { cx.globalAlpha = Math.min(1, (.9 - f.t) * 4); cx.lineWidth = 7; cx.strokeStyle = '#1f2747'; const y = f.y - f.t * 50; cx.strokeText(f.s, f.x, y); cx.fillStyle = '#f6d27a'; cx.fillText(f.s, f.x, y); } cx.globalAlpha = 1;
  }
  function hit(e) { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H; for (let i = 0; i < 8; i++) { const b = box(i); if (x > b.x && x < b.x + 300 && y > b.y && y < b.y + 262) return i; } return -1; }
  return { size, draw, hit, load, cv, clear: () => { floats = []; } };
})();
