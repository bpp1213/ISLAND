// 音效全部用 WebAudio 合成，沒有音檔。
const Sound = (() => {
  let ctx, on = true;
  try { on = localStorage.getItem('adults.' + 'merge.mute') !== '1'; } catch {}
  const wake = () => { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch {} };
  addEventListener('pointerdown', wake, true);
  addEventListener('pointerup', wake, true); // iOS 要放開手指才算解鎖

  const note = (f, at = 0, len = .12, type = 'triangle', vol = .18, to = f) => {
    if (!on || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
  };
  const scale = [392, 440, 523, 587, 659, 784, 880, 1047];
  const play = {
    pop: () => note(300, 0, .09, 'sine', .2, 520),
    pick: () => note(620, 0, .05, 'sine', .1),
    merge: (t = 2) => { note(scale[t - 1], 0, .14); note(scale[t], .07, .22); if (t > 4) note(scale[t] * 1.5, .15, .3, 'sine', .12); },
    box: () => { note(160, 0, .1, 'square', .08, 90); note(700, .08, .12, 'sine', .12, 950); },
    coin: () => { note(1320, 0, .07, 'sine', .13); note(1760, .06, .16, 'sine', .13); },
    serve: () => [523, 659, 784].forEach((f, i) => note(f, i * .08, .2)),
    build: () => { note(120, 0, .14, 'square', .12, 70); [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, .16 + i * .1, .28)); },
    no: () => note(260, 0, .14, 'triangle', .12, 180),
  };
  return {
    play: (name, v) => play[name](v),
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('adults.' + 'merge.mute', on ? '0' : '1'); } catch {} return on; },
  };
})();
