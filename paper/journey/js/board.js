// 地圖：格子、房子、小人。位置都用地圖的百分比，尺寸變了不用重算。
const Board = (() => {
  const $ = id => document.getElementById(id), view = $('board'), map = $('map'), N = DATA.TILES.length;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tiles = [], pawns = [], state, people;
  const pct = v => v / 10 + '%';

  function build(onTile) {
    DATA.TILES.forEach((t, i) => {
      const b = document.createElement('button'), [x, y] = DATA.SPOTS[i];
      b.type = 'button'; b.className = 'tile'; b.style.left = pct(x); b.style.top = pct(y); b.setAttribute('aria-label', t.name);
      b.innerHTML = `<img src="img/i-${t.icon}.webp" alt="">`;
      b.onclick = () => onTile(i);
      map.append(b); tiles.push(b);
    });
  }
  function start(s, looks) {
    state = s; people = looks;
    pawns.forEach(p => p.remove());
    pawns = s.players.map((p, i) => {
      const d = document.createElement('div'); d.className = 'pawn'; d.style.setProperty('--c', DATA.SEATS[p.seat].color);
      d.append(document.createElement('i'), Look.canvas(looks[i])); map.append(d); return d;
    });
    refresh(); s.players.forEach((_, i) => place(i)); view.dataset.mode = s.mode;
    zoom(null);
  }
  // 同一格有好幾個人就排開
  function place(i, at = state.players[i].pos) {
    const same = state.players.map((p, k) => k).filter(k => state.players[k].pos === at), n = same.length, k = same.indexOf(i), [x, y] = DATA.SPOTS[at];
    const dx = n > 1 && k >= 0 ? (k - (n - 1) / 2) * Math.min(46, 100 / n) : 0, dy = n > 2 && k % 2 ? 12 : 0;
    pawns[i].style.left = pct(x + dx); pawns[i].style.top = pct(y + 26 + dy); pawns[i].style.zIndex = Math.round(y + dy) + 10;
  }
  const settle = () => state.players.forEach((_, i) => place(i));
  function turn(i) { pawns.forEach((p, k) => p.classList.toggle('now', k === i)); }

  // 小螢幕走路時鏡頭跟著人
  function zoom(i) {
    const size = view.clientWidth, z = i === null || size > 640 || calm ? 1 : 1.7;
    const [x, y] = i === null ? [500, 500] : DATA.SPOTS[state.players[i].pos], lim = (z - 1) / 2 * 100, c = v => Math.max(-lim, Math.min(lim, (500 - v) / 10 * z));
    map.style.transform = z === 1 ? '' : `translate(${c(x)}%, ${c(y)}%) scale(${z})`;
  }
  async function hop(i, wait) {
    place(i); zoom(i);
    if (!calm) pawns[i].lastChild.animate([{ transform: 'translateY(0) scale(1.06,.94)' }, { transform: 'translateY(-26%) scale(.96,1.05)', offset: .45 }, { transform: 'translateY(0) scale(1.08,.92)', offset: .9 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
    await wait(320);
  }
  async function sail(i, wait) {
    pawns[i].classList.add('sail'); place(i); zoom(i); await wait(1150); pawns[i].classList.remove('sail'); settle();
  }
  async function joy(i, wait) {
    Look.paint(pawns[i].lastChild, people[i], { joy: true });
    if (!calm) pawns[i].lastChild.animate([{ transform: 'none' }, { transform: 'translateY(-22%) rotate(-7deg)' }, { transform: 'none' }, { transform: 'translateY(-22%) rotate(7deg)' }, { transform: 'none' }], { duration: 700 });
    await wait(750);
    Look.paint(pawns[i].lastChild, people[i]);
  }
  function refresh() {
    tiles.forEach((b, i) => {
      const o = state.shops[i], old = b.querySelector('.house');
      b.classList.toggle('got', state.stickers.includes(i));
      b.classList.toggle('owned', !!o);
      if (!o) { old?.remove(); return; }
      const seat = state.players[o.owner].seat, src = `img/house-${seat}-${o.level}.webp`;
      b.style.setProperty('--c', DATA.SEATS[seat].color);
      if (old?.getAttribute('src') === src) return;
      const h = old || b.appendChild(Object.assign(new Image(), { className: 'house', alt: '' }));
      h.src = src; if (!calm) h.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 420 });
    });
  }
  const glow = list => tiles.forEach((b, i) => b.classList.toggle('pick', !!list?.includes(i)));
  // 貼紙從地圖飛到收集本
  function fly(i, target) {
    if (calm || !target) return;
    const a = tiles[i].getBoundingClientRect(), b = target.getBoundingClientRect(), m = tiles[i].querySelector('img').cloneNode();
    m.className = 'fly'; m.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px`; document.body.append(m);
    m.animate([{ transform: 'scale(1)' }, { transform: 'translateY(-40px) scale(2)', offset: .35 }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(${b.width / a.width})` }], { duration: 1000, easing: 'ease-in-out' }).onfinish = () => m.remove();
  }
  return { build, start, place, settle, turn, zoom, hop, sail, joy, refresh, glow, fly, N };
})();
