// 舞台：擺動物、播動作、飛音符。所有座標以舞台世界為準，再整個縮放到螢幕。
const Stage = (() => {
  const $ = id => document.getElementById(id), world = $('world');
  const WIDE = { w: 1200, h: 800, bg: ['bg-wide', -300, -80, 1800, 960], spots: { elephant: [250, 455], bear: [600, 455], frog: [950, 455], rabbit: [250, 735], cat: [600, 735], fox: [950, 735] } };
  const TALL = { w: 800, h: 1200, bg: ['bg-tall', -80, -300, 960, 1800], spots: { elephant: [215, 430], bear: [585, 430], frog: [215, 765], rabbit: [585, 765], cat: [215, 1100], fox: [585, 1100] } };
  const FACES = ['sleep', 'awake', 'sing'];
  // 圖層順序，由後到前。head 代表三種表情
  const LAYERS = {
    elephant: ['ears', 'body', 'head', 'trunk'], bear: ['body', 'head', 'drum', 'armL', 'armR'], frog: ['body', 'bass', 'head', 'arm'],
    rabbit: ['body', 'head', 'armL', 'armR'], cat: ['tail', 'body', 'head', 'xylo', 'armL', 'armR'], fox: ['tail', 'body', 'uke', 'head', 'arm'],
  };
  // 每個零件的轉軸
  const PIVOT = {
    bear: { armL: [-72, -184], armR: [72, -184], drum: [0, 0], head: [0, -180] }, rabbit: { armL: [-52, -122], armR: [52, -122], head: [0, -140] },
    elephant: { trunk: [0, -205], ears: [0, -220], head: [0, -150] }, cat: { armL: [-50, -148], armR: [50, -148], tail: [50, -60], xylo: [0, 0], head: [0, -155] },
    frog: { arm: [-4, -132], bass: [78, -10], head: [-40, -155] }, fox: { arm: [56, -128], tail: [44, -60], uke: [0, -80], head: [0, -145] },
  };
  const animals = {};
  let scale = 1, layout = WIDE;
  const bg = new Image(); bg.alt = ''; world.append(bg);
  const image = (name, box) => { const i = new Image(); i.src = `img/${name}.webp`; i.alt = ''; Object.assign(i.style, { left: box[0] + 'px', top: box[1] + 'px', width: box[2] + 'px', height: box[3] + 'px' }); return i; };

  function build(onTap, names) {
    for (const who of ANIMALS) {
      const el = document.createElement('div'); el.className = 'animal';
      const a = animals[who] = { el, parts: {}, faces: {}, face: '', hit: -9, side: 0, power: 1, boost: -9 };
      el.append(Object.assign(document.createElement('div'), { className: 'glow' }));
      const body = document.createElement('div'); a.body = body; el.append(body);
      for (const part of LAYERS[who]) {
        for (const p of part === 'head' ? FACES : [part]) {
          const box = ART[who][p], i = image(`${who}-${p}`, box), [px, py] = PIVOT[who][part] || [0, 0];
          i.style.transformOrigin = `${px - box[0]}px ${py - box[1]}px`;
          body.append(i);
          if (part === 'head') a.faces[p] = i; else a.parts[part] = i;
        }
      }
      for (let k = 0; k < 2; k++) { const z = image('z', [who === 'frog' ? 0 : 50, -330, 38, 41]); z.className = 'z'; el.append(z); }
      const hit = document.createElement('button'); hit.type = 'button'; hit.setAttribute('aria-label', names[who]);
      hit.addEventListener('pointerdown', e => { e.preventDefault(); onTap(who); });
      hit.addEventListener('click', e => { if (e.detail === 0) onTap(who); }); // 鍵盤
      el.append(hit); world.append(el);
      setFace(who, 'awake');
    }
    resize(); addEventListener('resize', resize);
  }
  function resize() {
    const W = innerWidth, H = innerHeight;
    layout = W >= H ? WIDE : TALL;
    scale = Math.min(W / layout.w, H / layout.h);
    world.style.transform = `scale(${scale}) translate(${-layout.w / 2}px, ${-layout.h / 2}px)`;
    const [name, x, y, w, h] = layout.bg;
    if (!bg.src.includes(name)) bg.src = `img/${name}.webp`;
    // 特別寬或特別長的螢幕，把背景放大到蓋滿
    const cover = Math.max(1, W / scale / w, H / scale / h);
    Object.assign(bg.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', transform: `scale(${cover})` });
    for (const who of ANIMALS) { const [ax, ay] = layout.spots[who]; Object.assign(animals[who].el.style, { left: ax + 'px', top: ay + 'px', zIndex: ay }); }
    $('fans').style.transform = `scale(${scale})`;
    // 觀眾坐在兩隻動物中間，不擋樂器
    [...$('fans').children].forEach((f, i) => { const at = layout === WIDE ? [-525, -175, 175, 525] : [-325, 0, 325]; f.hidden = i >= at.length; f.style.left = (at[i] || 0) - 60 + 'px'; });
  }
  function setFace(who, face) {
    const a = animals[who];
    if (a.face === face) return;
    a.face = face;
    for (const f of FACES) a.faces[f].style.visibility = f === face ? 'visible' : 'hidden';
    a.el.classList.toggle('sleep', face === 'sleep');
  }
  const mark = (who, cls) => { for (const w of ANIMALS) animals[w].el.classList.toggle(cls, w === who); };
  // 演奏了一個音：t 是聽到的時間
  function hit(who, t, power = 1) { const a = animals[who]; a.hit = t; a.power = power; a.side ^= 1; }
  const boost = (who, t) => { animals[who].boost = t; };

  // t 目前時間、beat 目前拍子（可為小數）、awake 是否醒著
  function pose(t, beat, isAwake) {
    ANIMALS.forEach((who, n) => {
      const a = animals[who], P = a.parts, on = isAwake(who);
      const k = Math.max(0, 1 - (t - a.hit) / .32), h = t >= a.hit ? k * k * a.power : 0; // 剛敲下去是 1，慢慢回到 0
      const jump = Math.max(0, 1 - (t - a.boost) / .5), up = t >= a.boost ? Math.sin(Math.PI * (1 - jump)) * 34 * (jump > 0) : 0;
      const sway = on ? Math.sin(beat * Math.PI) : 0, bounce = on ? Math.abs(Math.cos(beat * Math.PI)) : 0;
      const breathe = on ? 0 : Math.sin(t * 1.6 + n) * .012;
      a.body.style.transform = `translateY(${-up}px) scale(${1 + bounce * .012}, ${1 - bounce * .02 + breathe})`;
      const L = a.side ? h : 0, R = a.side ? 0 : h, rest = on ? 1 : 0;
      const head = on ? sway * 3.5 : 7, drop = on ? 0 : 7;
      for (const f of FACES) a.faces[f].style.transform = `translateY(${drop - h * 4}px) rotate(${head}deg)`;
      const rot = (p, d, s = '') => { P[p].style.transform = `rotate(${d}deg) ${s}`; };
      if (who === 'bear') { rot('armL', 44 * rest * (1 - L)); rot('armR', -44 * rest * (1 - R)); P.drum.style.transform = `scale(${1 + h * .05})`; }
      if (who === 'rabbit') { rot('armL', on ? 8 - L * 34 : -24); rot('armR', on ? -8 + R * 34 : 24); }
      if (who === 'elephant') { rot('trunk', on ? -h * 13 + sway * 2 : 20, `scale(${1 + h * .07})`); P.ears.style.transform = `rotate(${head * .7}deg) translateY(${drop}px) scaleX(${1 + h * .1})`; }
      if (who === 'cat') { rot('armL', 26 * rest * (1 - L)); rot('armR', -26 * rest * (1 - R)); P.xylo.style.transform = `translateY(${h * 3}px)`; rot('tail', on ? sway * 9 : 12); }
      if (who === 'frog') { rot('arm', -h * 16); rot('bass', on ? sway * 1.6 : 0); }
      if (who === 'fox') { rot('arm', on ? 5 - h * 20 : 0); rot('uke', on ? h * 1.5 : 0); rot('tail', on ? sway * 8 : 0); }
    });
  }

  function fly(name, x, y, w, frames, ms) {
    const i = new Image(); i.src = `img/${name}.webp`; i.alt = ''; i.className = 'fly';
    Object.assign(i.style, { left: x - w / 2 + 'px', top: y - w / 2 + 'px', width: w + 'px', zIndex: 2000 });
    world.append(i); i.animate(frames, { duration: ms, easing: 'ease-out', fill: 'forwards' }).onfinish = () => i.remove();
  }
  const NOTES = ['note-red', 'note-blue', 'note-green', 'note-pink'];
  function notes(who, count) {
    if (world.querySelectorAll('.fly').length > 40) return; // 亂點一通也不會卡
    const [x, y] = layout.spots[who];
    for (let i = 0; i < count; i++) {
      const dx = (Math.random() - .5) * 240, r = (Math.random() - .5) * 70, s = .8 + Math.random() * .4;
      fly(NOTES[Math.floor(Math.random() * 4)], x + dx * .4, y - 210, 62, [{ transform: 'scale(.3)', opacity: 1 }, { transform: `translate(${dx * .5}px, -110px) rotate(${r}deg) scale(${s})`, opacity: 1, offset: .6 }, { transform: `translate(${dx}px, -190px) rotate(${-r}deg) scale(${s})`, opacity: 0 }], 1100 + Math.random() * 500);
    }
  }
  function burst(who) {
    const [x, y] = layout.spots[who];
    for (let i = 0; i < 7; i++) { const t = i / 7 * 6.283; fly('star', x, y - 200, 54, [{ transform: 'scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(t) * 170}px, ${Math.sin(t) * 150}px) rotate(120deg) scale(.7)`, opacity: 0 }], 750); }
  }
  function confetti() {
    for (let i = 0; i < 22; i++) fly(i % 3 ? NOTES[i % 4] : 'star', Math.random() * layout.w, -60, 60, [{ transform: 'none', opacity: 1 }, { transform: `translate(${(Math.random() - .5) * 200}px, ${layout.h * (.6 + Math.random() * .4)}px) rotate(${(Math.random() - .5) * 700}deg)`, opacity: 1, offset: .85 }, { transform: `translate(0, ${layout.h}px)`, opacity: 0 }], 2000 + Math.random() * 1400);
  }

  // 會跳的星星
  const star = image('star', [-52, -52, 104, 104]); star.style.zIndex = 1900; star.hidden = true; world.append(star);
  const top = who => { const [x, y] = layout.spots[who]; return [x + (who === 'frog' ? -40 : 0), y - 325]; };
  function hop(from, to, k) {
    star.hidden = !to;
    if (!to) return;
    const b = top(to), a = from ? top(from) : [b[0], b[1] - 420], q = Math.min(1, Math.max(0, k));
    const x = a[0] + (b[0] - a[0]) * q, y = a[1] + (b[1] - a[1]) * q - Math.sin(Math.PI * q) * (from ? 150 : 0), squash = q >= 1 ? .82 : 1;
    star.style.transform = `translate(${x}px, ${y}px) rotate(${(1 - q) * -200}deg) scale(${2 - squash}, ${squash})`;
  }
  return { build, resize, setFace, mark, hit, boost, pose, notes, burst, confetti, hop, animals };
})();
