// 音效全部用 WebAudio 合成，沒有音檔。
const Sound = (() => {
  let ctx, on = true, last = 0;
  try { on = localStorage.getItem('adults.' + 'tycoon.mute') !== '1'; } catch {}
  const wake = () => { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch {} };
  addEventListener('pointerdown', wake, true);
  addEventListener('pointerup', wake, true); // iOS 要放開手指才算解鎖

  const note = (f, at = 0, len = .12, type = 'triangle', vol = .16, to = f) => {
    if (!on || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
  };
  const play = {
    tap: () => note(620, 0, .05, 'sine', .09),
    no: () => note(260, 0, .14, 'triangle', .12, 180),
    coin: () => { const t = performance.now(); if (t - last < 90) return; last = t; note(1320, 0, .06, 'sine', .07); note(1760, .05, .12, 'sine', .07); },
    open: () => [392, 523, 659, 784].forEach((f, i) => note(f, i * .09, .22)),
    build: () => { note(120, 0, .14, 'square', .1, 70); [523, 659, 784, 1047].forEach((f, i) => note(f, .14 + i * .09, .25)); },
    call: () => { note(440, 0, .12, 'sawtooth', .07, 660); note(660, .13, .2, 'sawtooth', .07, 520); },
    close: () => [784, 659, 523, 659].forEach((f, i) => note(f, i * .13, .28)),
    win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => note(f, i * .12, .32)),
  };
  return { play: name => play[name](), get on() { return on; }, toggle() { on = !on; try { localStorage.setItem('adults.' + 'tycoon.mute', on ? '0' : '1'); } catch {} return on; } };
})();
