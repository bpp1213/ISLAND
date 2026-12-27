// 音效和背景音樂都用 WebAudio 合成，沒有音檔。
const Sound = (() => {
  let ctx, on = true, music = false, beat = 0, next = 0, fast = 1;
  const last = {};
  try { on = localStorage.getItem('adults.' + 'tower.mute') !== '1'; } catch {}
  const wake = () => { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch {} };
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, wake, true);
  const note = (fr, at = 0, len = .12, type = 'triangle', vol = .2, to = fr) => {
    if (!on || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), a = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(fr, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(a).connect(ctx.destination); o.start(t); o.stop(t + len);
  };
  const tune = (list, gap, len, vol = .16) => list.forEach((x, i) => x && note(x, i * gap, len, 'triangle', vol));
  const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319]; let streak = 0;
  const play = {
    tap: () => note(520, 0, .06), no: () => note(180, 0, .12, 'triangle', .14, 140),
    build: () => { note(300, 0, .08, 'triangle', .2, 200); tune([523, 784], .07, .12); }, upgrade: () => tune([523, 659, 784, 1047], .06, .16), sell: () => tune([784, 587], .07, .12, .12),
    shrimp: () => note(640, 0, .07, 'triangle', .06, 300), beef: () => note(240, 0, .22, 'sine', .08, 480), fish: () => note(500, 0, .16, 'triangle', .1, 160), ice: () => { note(1568, 0, .16, 'sine', .05); note(2093, .05, .16, 'sine', .04); }, toast: () => note(200, 0, .3, 'triangle', .11, 560),
    splash: () => { note(150, 0, .18, 'triangle', .2, 60); note(420, .02, .1, 'sine', .07, 200); },
    // 連續餵飽，音會越來越高
    full: () => { const n = performance.now(); streak = n - (last.streak || 0) < 900 ? Math.min(streak + 1, 7) : 0; last.streak = n; note(scale[streak], 0, .12, 'sine', .13); note(scale[streak] * 1.5, .06, .12, 'sine', .07); },
    candy: () => note(880, 0, .07, 'sine', .12, 1320), bag: () => tune([988, 1319], .07, .18), bite: () => { note(190, 0, .28, 'square', .1, 70); note(95, .02, .25, 'triangle', .22, 50); },
    wave: () => tune([392, 392, 523], .13, .2, .18), boss: () => { tune([196, 185, 175, 131], .2, .4, .22); note(65, 0, .9, 'sine', .25, 45); }, clear: () => tune([523, 659, 784], .09, .22), trick: () => note(300, 0, .5, 'square', .05, 90),
    roar: () => { note(110, 0, .7, 'square', .1, 60); note(165, .02, .6, 'triangle', .2, 70); }, feast: () => tune([392, 523, 659, 784, 1047], .06, .2), mend: () => tune([262, 330, 392, 523], .12, .24),
    won: () => tune([523, 659, 784, 1047, 0, 784, 1047, 1319], .12, .3, .18), lost: () => tune([523, 466, 392, 330], .17, .32),
  };
  const gap = { shrimp: 90, beef: 160, fish: 150, ice: 200, toast: 120, splash: 90, full: 50, bite: 120 };
  // 五聲音階的小曲，兩小節一段
  const A = [523, 0, 659, 0, 784, 659, 587, 0, 440, 0, 523, 587, 659, 0, 587, 0], B = [784, 0, 880, 784, 659, 0, 587, 659, 523, 0, 440, 523, 587, 0, 523, 0], BASS = [131, 98, 110, 98, 87, 131, 98, 98];
  setInterval(() => {
    if (!music || !on || !ctx || ctx.state !== 'running') { next = 0; return; }
    if (next < ctx.currentTime) next = ctx.currentTime + .03;
    while (next < ctx.currentTime + .22) {
      const at = next - ctx.currentTime, i = beat % 16, part = Math.floor(beat / 16) % 4, m = (part % 2 ? B : A)[i];
      if (m && part !== 3) note(m, at, .18, 'triangle', .042);
      if (i % 4 === 0) note(BASS[Math.floor(beat / 4) % 8], at, .28, 'sine', .1);
      if (i % 4 === 2) note(1400, at, .02, 'square', .012);
      beat++; next += .21 / fast;
    }
  }, 80);
  return {
    play(name) { const n = performance.now(); if (n - (last[name] || 0) < (gap[name] || 0)) return; last[name] = n; play[name]?.(); },
    music(v) { if (v && !music) beat = 0; music = v; }, tempo(v) { fast = v; }, get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('adults.' + 'tower.mute', on ? '0' : '1'); } catch {} return on; },
  };
})();
