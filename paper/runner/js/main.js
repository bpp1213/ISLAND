// 選單、操作和每一格的更新。
{
  const $ = id => document.getElementById(id), KEY = Isle.key('runner');
  const NAMES = { beef: '牛肉湯', shrimp: '蝦捲', toast: '棺材板', mango: '芒果冰', tofu: '豆花', ricecake: '碗粿', noodle: '鱔魚意麵', tea: '冬瓜茶' };
  const STAMP = 30; // 吃滿幾份，護照蓋一個章
  const data = { who: 'girl', best: 0, bestScore: 0, eaten: {}, learnt: {} };
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && typeof d === 'object') Object.assign(data, d); } catch {}
  data.eaten ||= {}; data.learnt ||= {}; if (!['girl', 'boy', 'cat'].includes(data.who)) data.who = 'girl';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} };
  const num = n => Math.floor(n).toLocaleString('zh-TW'), stamps = () => Run.SNACKS.filter(k => (data.eaten[k] || 0) >= STAMP).length;

  let s, state = 'load', shownZone = -1, last = 0, slow = 0, frames = 0, sayTimer;
  const show = name => { state = name; for (const k of ['load', 'home', 'end', 'pause']) $(k).hidden = k !== name; $('hud').hidden = !(name === 'play' || name === 'pause'); $('hint').hidden = true; Sound.music(name === 'play'); };
  const attract = () => { s = Run.create('stroll'); s.items = s.items.filter(o => o.snack); s.attract = true; View.reset(); };

  const home = () => {
    Isle.rest(); attract(); show('home');
    document.querySelectorAll('#who button').forEach(b => b.setAttribute('aria-pressed', b.value === data.who));
    $('best').textContent = data.best ? `最遠 ${num(data.best)} 公尺` : '跑越遠越快'; $('stampCount').textContent = `${stamps()} / 8`;
  };
  const start = mode => { Isle.start(); s = Run.create(mode); View.reset(); shownZone = -1; $('run').hidden = !s.m.hearts; $('way').hidden = !s.m.goal; $('say').className = ''; show('play'); hud(true); };

  // ── 畫面上的數字 ──
  const seen = {};
  const set = (id, v, f) => { if (seen[id] !== v) { seen[id] = v; f($(id)); } };
  const hud = force => {
    if (force) for (const k in seen) delete seen[k];
    set('hearts', s.hearts, e => { e.innerHTML = [0, 1, 2].map(i => `<img src="img/heart.webp" alt="" class="${i < s.hearts ? '' : 'off'}">`).join(''); e.setAttribute('aria-label', `剩 ${s.hearts} 顆愛心`); });
    set('dist', Math.floor(s.z / 5) * 5, e => { e.textContent = `${num(Math.min(s.z, s.m.goal || Infinity))} 公尺`; });
    set('count', s.snacks, e => { e.textContent = num(s.snacks); });
    set('orderImg', s.order.kind, e => { e.src = `img/${s.order.kind}.webp`; e.alt = NAMES[s.order.kind]; });
    set('orderNum', s.order.got + '/' + s.order.need, e => { e.textContent = `${s.order.got} / ${s.order.need}`; });
    if (s.m.goal) set('walker', Math.round(s.z / s.m.goal * 200) / 2, e => { e.style.left = `${Math.min(100, s.z / s.m.goal * 100)}%`; });
    for (const k of ['magnet', 'double']) set(k, Math.ceil(s[k] * 10), e => { e.hidden = !s[k]; e.style.setProperty('--left', s[k] / Run.POWER_T[k]); });
    set('shield', s.shield, e => { e.hidden = !s.shield; });
  };
  const say = (big, small = '', cls = '') => { const e = $('say'); e.className = ''; void e.offsetWidth; e.innerHTML = ''; const b = document.createElement('b'); b.textContent = big; e.append(b); if (small) { const t = document.createElement('span'); t.textContent = small; e.append(t); } e.className = 'on ' + cls; clearTimeout(sayTimer); sayTimer = setTimeout(() => { e.className = ''; }, 1700); };
  const pop = id => { const e = $(id); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };

  const HOW = { left: ['往左滑', 180], right: ['往右滑', 0], jump: ['往上滑，跳過去', -90], slide: ['往下滑，蹲下來', 90] };
  const hint = () => {
    const a = Run.advise(s, s.mode === 'stroll' ? 1.5 : 1.2), way = a && (a.how === 'left' || a.how === 'right' ? 'side' : a.how), need = a && !s.air && !(a.how === 'slide' && s.slide > 0) && (s.mode === 'stroll' || !(data.learnt[way] >= 3));
    $('hint').hidden = !need; if (!need) return;
    const [t, r] = HOW[a.how]; if (seen.hint !== a.how) { seen.hint = a.how; $('hintText').textContent = t; $('arrow').style.transform = `rotate(${r}deg)`; }
  };
  const learn = k => { if (s.mode === 'sprint' && !$('hint').hidden) data.learnt[k] = (data.learnt[k] || 0) + 1; };

  const react = e => {
    if (e.t === 'move' || e.t === 'jump' || e.t === 'slide' || e.t === 'land') Sound.play(e.t);
    else if (e.t === 'snack') { Sound.play('snack'); View.burst(s, 5); pop('purse'); if (e.o.snack === s.order.kind) pop('order'); }
    else if (e.t === 'order') { Sound.play('order'); View.burst(s, 26); say(`${NAMES[e.kind]}集滿了`, e.heal ? '補一顆愛心，加 200 分' : '加 200 分', 'good'); }
    else if (e.t === 'power') { Sound.play('power'); View.burst(s, 14); say(...{ shield: ['劍獅護身', '可以擋一次'], magnet: ['香味蒸籠', '小吃自己飛過來'], double: ['福氣加倍', '吃一份算兩份'] }[e.o.power], 'good'); }
    else if (e.t === 'hit') { Sound.play('hit'); View.knock(s, e.o); View.burst(s, 12); pop('hearts'); if (s.mode === 'stroll') say('哎呀，沒關係', '繼續跑'); }
    else if (e.t === 'block') { Sound.play('block'); View.knock(s, e.o); View.burst(s, 20); say('劍獅幫你擋住了'); }
    else if (e.t === 'over' || e.t === 'win') finish(e.t === 'win');
  };
  Isle.onLast(() => { if (!s || s.attract || s.over || s.m.goal) return; s.m = { ...s.m, loop: true, goal: Math.ceil((s.z + 200) / s.m.zone) * s.m.zone }; say('最後一段路', '跑到下一座牌樓就到家'); });
  const finish = won => {
    const before = stamps(), far = Math.floor(s.z), record = s.mode === 'sprint' && far > data.best;
    for (const [k, n] of Object.entries(s.eaten)) data.eaten[k] = (data.eaten[k] || 0) + n;
    if (s.mode === 'sprint') { data.best = Math.max(data.best, far); data.bestScore = Math.max(data.bestScore, Math.floor(s.score)); }
    if (won || far >= 400) Isle.done(); // 快跑要跑一段才有貼紙，不會一直撞一直拿
    save(); Sound.music(false); Sound.play(won ? 'win' : 'over'); if (won) View.burst(s, 60); state = 'ending'; $('hint').hidden = true;
    const kinds = Object.keys(s.eaten).length, fresh = stamps() - before;
    $('endTitle').textContent = won ? '到家了！' : record ? '新紀錄！' : '跑累了，休息一下';
    $('endHero').src = `img/${data.who}-front.webp`;
    $('endFacts').innerHTML = [[num(s.snacks), '份小吃'], [`${kinds} / 8`, '種口味'], won ? [s.orders, '次集滿'] : [num(far), '公尺']].map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('');
    $('endNote').textContent = fresh ? `美食護照多了 ${fresh} 個章` : won ? '小吃都記進美食護照了' : record ? `這次得到 ${num(s.score)} 分` : `最遠跑過 ${num(data.best)} 公尺，這次 ${num(s.score)} 分`;
    setTimeout(() => { if (state === 'ending') { Isle.rest(); show('end'); $('again').focus({ preventScroll: true }); } }, won ? 1300 : 900);
  };

  // ── 操作 ──
  const act = k => { if (state !== 'play') return; if (k === 'left' || k === 'right') { learn('side'); Run.move(s, k === 'left' ? -1 : 1); } else if (k === 'jump') { learn('jump'); Run.jump(s); } else { learn('slide'); Run.duck(s); } };
  const pad = $('scene'); let touch = null;
  pad.addEventListener('pointerdown', e => { if (touch) return; touch = { id: e.pointerId, x: e.clientX, y: e.clientY, used: false }; try { pad.setPointerCapture(e.pointerId); } catch {} });
  pad.addEventListener('pointermove', e => {
    if (!touch || e.pointerId !== touch.id || touch.used) return;
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
    touch.used = true; act(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'jump' : 'slide'));
  });
  // 不會滑也能玩：點左邊、右邊換道，點中間跳
  pad.addEventListener('pointerup', e => { if (!touch || e.pointerId !== touch.id) return; const u = e.clientX / innerWidth; if (!touch.used) act(u < .34 ? 'left' : u > .66 ? 'right' : 'jump'); touch = null; });
  pad.addEventListener('pointercancel', () => { touch = null; });
  addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]')) return;
    const k = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ' ': 'jump', ArrowDown: 'slide', s: 'slide' }[e.key];
    if (state === 'play' && k) { e.preventDefault(); if (!e.repeat) act(k); } else if (e.key === 'Escape' || e.key === 'p') { if (state === 'play') pause(); else if (state === 'pause') resume(); }
  });
  const pause = () => { if (state !== 'play') return; show('pause'); $('resume').focus({ preventScroll: true }); };
  const resume = () => { show('play'); s.pace = Math.min(s.pace, .3); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('blur', pause);
  $('pauseBtn').onclick = pause; $('resume').onclick = resume; $('quit').onclick = $('toHome').onclick = home; $('again').onclick = () => start(s.mode); $('restart').onclick = () => start(s.mode);
  $('stroll').onclick = () => { Sound.play('tap'); start('stroll'); }; $('sprint').onclick = () => { Sound.play('tap'); start('sprint'); };
  document.querySelectorAll('#who button').forEach(b => { b.onclick = () => { data.who = b.value; save(); Sound.play('tap'); document.querySelectorAll('#who button').forEach(x => x.setAttribute('aria-pressed', x === b)); }; });
  const mute = () => document.querySelectorAll('.mute').forEach(b => { b.textContent = Sound.on ? '聲音開' : '聲音關'; b.setAttribute('aria-pressed', Sound.on); });
  document.querySelectorAll('.mute').forEach(b => { b.onclick = () => { Sound.toggle(); mute(); }; }); mute();
  $('book').onclick = () => { $('stamps').innerHTML = Run.SNACKS.map(k => { const n = data.eaten[k] || 0; return `<li class="${n >= STAMP ? 'got' : ''}"><img src="img/${k}.webp" alt=""><b>${NAMES[k]}</b><span>${n >= STAMP ? `吃過 ${num(n)} 份` : `${n} / ${STAMP}`}</span></li>`; }).join(''); $('passport').showModal(); };
  $('help').onclick = () => $('rules').showModal();
  document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });

  const frame = now => {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (document.hidden || state === 'load' || state === 'pause') return;
    if (state === 'play') {
      for (let t = dt; t > 0; t -= 1 / 90) { Run.step(s, Math.min(t, 1 / 90)); if (s.over) break; }
      const z = Math.floor(s.z / s.m.zone); if (s.z > 7 && z !== shownZone && !s.over) { shownZone = z; say(View.ZONES[Run.zoneAt(s.m, s.z)].name); Sound.play('zone'); }
      while (s.events.length) react(s.events.shift());
      if (state === 'play') { hud(); hint(); Sound.tempo(.92 + (s.speed - 8) / 50); }
      // 手機跟不上就降低解析度
      frames++; if (dt > .026) slow++; if (frames >= 90) { if (slow > 45) View.slower(); frames = slow = 0; }
    } else if (s.attract) { s.z += dt * 4.5; if (s.z > 740) attract(); s.items = s.items.filter(o => o.z > s.z - 3); }
    View.draw(s, s.attract ? null : data.who, dt, state !== 'play');
  };
  addEventListener('resize', View.resize); new ResizeObserver(View.resize).observe(pad);
  View.load(p => { $('bar').style.width = `${Math.round(p * 100)}%`; }).then(() => { home(); requestAnimationFrame(frame); document.fonts?.load('900 112px "Noto Sans TC"', '神農街國華街安平孔廟回到家了').then(View.plates, () => {}); }, e => { $('loadText').textContent = `${e.message}，請重新整理`; });
}
