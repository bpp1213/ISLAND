// 音效全部用 WebAudio 合成，沒有音檔。
const Sound = (() => {
  let ctx, on = true, last = 0;
  try { on = localStorage.getItem('adults.' + 'fruit.mute') !== '1'; } catch {}
  const wake = () => { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch {} };
  addEventListener('pointerdown', wake, true);
  addEventListener('pointerup', wake, true); // iOS 要放開手指才算解鎖
  addEventListener('keydown', wake, true);

  const note = (f, at = 0, len = .12, type = 'triangle', vol = .18, to = f) => {
    if (!on || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
  };
  const tune = (fs, gap, len, vol = .16) => fs.forEach((f, i) => f && note(f, i * gap, len, 'triangle', vol));
  const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
  const play = {
    tap: () => note(520, 0, .06), swap: () => note(420, 0, .08, 'sine', .14, 620), no: () => note(260, 0, .14, 'triangle', .14, 190),
    match: n => { const f = SCALE[Math.min(n, 8)]; note(f, 0, .16, 'triangle', .16); note(f * 1.5, .05, .18, 'sine', .09); },
    pop: () => { const n = performance.now(); if (n - last < 35) return; last = n; note(700 + Math.random() * 500, 0, .06, 'sine', .08, 1400); },
    make: () => tune([784, 1047, 1319], .05, .16, .12), line: () => note(300, 0, .28, 'sawtooth', .06, 1500),
    boom: () => { note(150, 0, .35, 'square', .16, 40); note(90, 0, .4, 'triangle', .22, 35); }, bee: () => { note(210, 0, .55, 'sawtooth', .05, 260); note(216, 0, .55, 'sawtooth', .04, 268); },
    ice: () => tune([1047, 1319, 1568, 2093, 1568, 2093], .07, .22, .09), crack: () => { note(190, 0, .09, 'square', .1, 90); note(900, 0, .03, 'square', .04); },
    land: () => note(180, 0, .05, 'sine', .08, 120), chick: () => tune([1568, 2093, 1865, 2349], .07, .08, .13),
    win: () => tune([523, 659, 784, 1047, 0, 784, 1047, 1319], .11, .28), lose: () => tune([392, 349, 311, 262], .16, .26, .13),
  };
  return {
    play: (name, v) => play[name](v),
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('adults.' + 'fruit.mute', on ? '0' : '1'); } catch {} return on; },
  };
})();
