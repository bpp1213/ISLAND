const $ = id => document.getElementById(id);
const NAMES = { bear: '小熊打大鼓', rabbit: '兔子搖沙鈴', elephant: '大象吹小號', cat: '貓咪敲木琴', frog: '青蛙彈低音大提琴', fox: '狐狸彈吉他' };
const FANS = ['chick', 'monster', 'bunny', 'pig'];
const STAY = 32;      // 點一下，動物會合奏這麼多拍才又睡著
const REST_MS = 20000; // 結束後休息這麼久才能再開一場
const AHEAD = .16;

const scores = SONGS.map(compile);
let mode = 'free', screen = 'title', show = null, idle = 0, restTimer, promptTimer;

/* ---------- 一場音樂會 ---------- */
function begin(which) {
  if (!Sound.start()) return;
  mode = which; Isle.start();
  show = { until: {}, met: {}, pace: { level: 0, run: 0 }, lamps: 0, party: false };
  for (const w of ANIMALS) show.until[w] = mode === 'follow' ? Infinity : -1;
  go('play'); startSong(0);
  tell(mode === 'free' ? '點一點動物，叫牠們起來演奏！' : '星星跳到誰的頭上，就點誰！');
  idle = performance.now();
}
function startSong(n) {
  const song = SONGS[n], spb = 60 / song.bpm, t0 = Sound.now() + (show.started ? .5 : 1.6);
  show.started = true;
  Object.assign(show, { n, song, steps: scores[n], spb, t0: t0 + 4 * spb, next: 0, queue: [], clapped: false, prev: null, target: null });
  // 動物醒著的時間用拍子算，換歌時把剩下的拍數帶過去
  if (mode === 'free') for (const w of ANIMALS) show.until[w] = Math.max(-1, show.until[w] - (show.last || 0));
  for (let i = 0; i < 4; i++) { Sound.fx.stick(t0 + i * spb, i === 0); show.queue.push({ t: t0 + i * spb, count: true }); }
  show.last = 0;
  if (mode === 'follow') aim(4);
  [...$('songs').children].forEach((b, i) => b.classList.toggle('now', i === n));
}
const beatAt = t => (t - show.t0) / show.spb;
const timeAt = b => show.t0 + b * show.spb;
const total = () => show.steps.length / 2;
const awake = (who, beat) => screen !== 'play' || !show || beat < show.until[who];
const chordAt = beat => CHORDS[show.steps[Math.min(show.steps.length - 1, Math.max(0, Math.floor(beat * 2)))].chord];

// 提早一點點把聲音排好，畫面等真的聽到才動
function schedule() {
  if (screen !== 'play' || !show) return;
  const horizon = Sound.now() + AHEAD;
  while (show.next < show.steps.length && timeAt(show.next / 2) < horizon) {
    const i = show.next++, step = show.steps[i], t = timeAt(i / 2);
    if (t < Sound.now() - .05) continue;
    const up = ANIMALS.filter(w => i / 2 < show.until[w]);
    if (step.midi) Sound.box(t, step.midi, up.includes('cat') ? .4 : up.length ? 1 : 1.8);
    for (const who of up) {
      const n = part(who, step, i);
      if (!n) continue;
      Sound.play(who, t, n, show.spb);
      show.queue.push({ t, who, power: n.vol });
    }
  }
}
setInterval(schedule, 25);

function finishSong(beat) {
  show.clapped = true; show.target = null; show.last = beat;
  Sound.fx.clap(Sound.now());
  show.nextAt = Sound.now() + 3.6;
  const t = Sound.now();
  ANIMALS.forEach((w, i) => { if (awake(w, beat)) Stage.boost(w, t + i * .12); });
  cheer(6);
}

/* ---------- 點動物 ---------- */
function tapAnimal(who) {
  if (screen !== 'play' || !show) return;
  Sound.start(); idle = performance.now(); Stage.mark(null, 'hint');
  const now = Sound.now(), beat = Math.max(0, beatAt(Sound.heard())), c = chordAt(beat), a = Stage.animals[who];
  const waking = !awake(who, beatAt(Sound.heard()));
  a.count = (a.count || 0) + 1;
  // 點的當下立刻出聲，音一定在目前的和弦裡，所以怎麼點都和諧
  const up = c.notes[a.count % 4];
  if (who === 'rabbit') { Sound.play(who, now, { vol: 1.3 }); Sound.play(who, now + .09, { vol: 1 }); }
  else Sound.play(who, now, { midi: who === 'frog' ? (a.count % 2 ? c.bass : c.fifth) : who === 'cat' ? up + 12 : up, chord: c.notes, dur: 1, vol: 1.2 }, show.spb);
  Stage.hit(who, now, 1.25); Stage.boost(who, now); Stage.notes(who, waking ? 5 : 2);
  if (mode === 'free') {
    show.until[who] = Math.max(beatAt(now), 0) + STAY;
    if (waking && !show.met[who]) { show.met[who] = true; tell(NAMES[who]); }
    const all = ANIMALS.every(w => awake(w, beat));
    if (all && !show.party) { show.party = true; party('大合奏！'); }
    if (!all) show.party = false;
  } else if (show.target && show.target.who === who && !show.target.hit && onBeat(Sound.heard() - timeAt(show.target.beat))) {
    show.target.hit = true;
    show.pace = pace(show.pace, true);
    Sound.fx.sparkle(now); Stage.burst(who); show.lamps++;
    if (show.lamps === 10) { party('好棒的節拍！'); show.lamps = 0; show.flash = performance.now() + 2500; }
  }
}
function party(text) { Sound.fx.party(Sound.now()); Stage.confetti(); cheer(8); const t = Sound.now(); ANIMALS.forEach((w, i) => Stage.boost(w, t + i * .07)); tell(text); }

// 星星的下一站：不重複同一隻，歌快結束就不再跳
function aim(beat) {
  const from = show.target ? show.target.who : null;
  if (beat > total() - 2) { show.target = null; return; }
  const pool = ANIMALS.filter(w => w !== from);
  show.prev = from;
  show.target = { who: pool[Math.floor(Math.random() * pool.length)], beat, start: from ? show.target.beat : beat - 4, hit: false };
}

/* ---------- 每一格畫面 ---------- */
const bulbs = $('bulbs');
for (let i = 0; i < 10; i++) bulbs.append(document.createElement('i'));
function lamps(beat) {
  let lit;
  if (mode === 'follow') lit = i => performance.now() < (show.flash || 0) ? (i + Math.floor(beat * 2)) % 2 : i < show.lamps;
  else { const n = ANIMALS.filter(w => awake(w, beat)).length; lit = i => n === 6 ? (i + Math.floor(beat)) % 2 : i < Math.ceil(n * 10 / 6); }
  [...bulbs.children].forEach((b, i) => b.classList.toggle('on', !!lit(i)));
}
function frame() {
  requestAnimationFrame(frame);
  if (screen === 'rest') return;
  if (screen !== 'play' || !show) { const t = performance.now() / 1000; Stage.pose(t, t * 1.3, () => true); return; }
  const t = Sound.heard(), beat = beatAt(t);
  while (show.queue.length && show.queue[0].t <= t) {
    const e = show.queue.shift();
    if (e.who) Stage.hit(e.who, e.t, e.power); else cheer(1);
  }
  for (const w of ANIMALS) {
    const on = awake(w, beat), a = Stage.animals[w];
    Stage.setFace(w, !on ? 'sleep' : t - a.boost < .9 && t >= a.boost ? 'sing' : 'awake');
  }
  Stage.pose(t, beat, w => awake(w, beat));
  lamps(Math.max(0, beat));

  const g = show.target;
  if (g) {
    Stage.mark(g.who, 'target');
    Stage.hop(show.prev, g.who, (beat - g.start) / (g.beat - g.start));
    if (g.hit ? beat > g.beat + .25 : t > timeAt(g.beat) + WINDOW) {
      if (!g.hit) show.pace = pace(show.pace, false);
      // 沒點到的那一站會多停一下，下一站仍然落在拍子上
      aim(g.beat + PACE[show.pace.level]);
    }
  } else { Stage.mark(null, 'target'); Stage.hop(null, null, 0); }

  if (mode === 'free' && !show.clapped && performance.now() - idle > 7000) {
    const nap = ANIMALS.find(w => !awake(w, beat));
    Stage.mark(nap || null, 'hint'); idle = performance.now() - 3000;
  }
  if (!show.clapped && beat >= total()) finishSong(beat);
  if (show.clapped && Sound.now() >= show.nextAt) { if (show.n + 1 < SONGS.length) startSong(show.n + 1); else endShow(); }
}

/* ---------- 觀眾、提示、畫面切換 ---------- */
FANS.forEach((f, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1;
  const img = new Image(); img.src = `img/fan-${f}.webp`; img.alt = ''; img.width = 120; b.append(img);
  b.addEventListener('pointerdown', e => { e.preventDefault(); if (screen !== 'play') return; Sound.start(); Sound.fx.peep(Sound.now(), i); leap(b, 60); });
  $('fans').append(b);
});
const leap = (el, h) => el.animate([{ transform: 'none' }, { transform: `translateY(${-h}px)` }, { transform: 'none' }], { duration: 380, easing: 'ease-in-out' });
function cheer(times) { [...$('fans').children].forEach((b, i) => { for (let k = 0; k < times; k++) setTimeout(() => leap(b, times > 1 ? 34 : 12), k * 400 + i * 45); }); }
function tell(text) {
  $('prompt').textContent = text; $('prompt').classList.add('show'); Sound.say(text);
  clearTimeout(promptTimer); promptTimer = setTimeout(() => $('prompt').classList.remove('show'), 2600);
}
function go(to) {
  screen = to; document.body.dataset.screen = to;
  $('prompt').classList.remove('show');
  if (to !== 'play') { Stage.mark(null, 'target'); Stage.mark(null, 'hint'); Stage.hop(null, null, 0); }
  if (to === 'title') for (const w of ANIMALS) Stage.setFace(w, 'awake');
}
function endShow() {
  show = null; go('rest'); Isle.done(); Isle.rest();
  Sound.say('音樂會結束了，謝謝你！站起來伸伸懶腰，讓眼睛休息一下。');
  $('again').disabled = true; clearTimeout(restTimer);
  restTimer = setTimeout(() => { $('again').disabled = false; }, REST_MS);
}
$('again').addEventListener('click', () => go('title'));
$('free').addEventListener('click', () => begin('free'));
$('follow').addEventListener('click', () => begin('follow'));

SONGS.forEach((s, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', s.name);
  const img = new Image(); img.src = `img/song-${s.id}.webp`; img.alt = ''; b.append(img);
  b.addEventListener('click', () => { if (!show || i === show.n && !show.clapped || Isle.last && i <= show.n) return; show.last = Math.max(0, beatAt(Sound.now())); Sound.fade(); startSong(i); tell(s.name); });
  $('songs').append(b);
});

// 回到開頭要按住，小朋友不會誤觸。鍵盤可以直接按
let holdTimer;
const home = $('home'), leave = () => { Isle.rest(); Sound.fade(); show = null; go('title'); };
const release = () => { clearTimeout(holdTimer); home.classList.remove('hold'); };
home.addEventListener('pointerdown', () => { release(); home.classList.add('hold'); holdTimer = setTimeout(() => { release(); leave(); }, 900); });
for (const e of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) home.addEventListener(e, release);
home.addEventListener('click', e => { if (e.detail === 0) leave(); });

let muted = false;
$('mute').addEventListener('click', () => { muted = !muted; $('mute').setAttribute('aria-pressed', muted); Sound.setMuted(muted); });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('pointerup', () => { if (Sound.ready && !document.hidden) Sound.start(); });
document.addEventListener('visibilitychange', () => Sound.pause(document.hidden)); // 音樂時鐘停住，回來時接著演奏
addEventListener('pagehide', () => Sound.pause(true));
addEventListener('pageshow', e => { if (e.persisted) Sound.pause(false); });

Stage.build(tapAnimal, NAMES);
requestAnimationFrame(frame);
