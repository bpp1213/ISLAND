// 音效全部用 WebAudio 合成，沒有音檔。
const Sound = (() => {
  let ctx, on = true;
  try { on = localStorage.getItem('adults.' + 'dishes.mute') !== '1'; } catch {}
  const wake = () => {
    try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch {}
  };
  addEventListener('pointerdown', wake, true);
  addEventListener('pointerup', wake, true); // iOS 要放開手指才算解鎖

  const note = (f, at = 0, len = .12, type = 'triangle', vol = .2, to = f) => {
    if (!on || !ctx) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
  };
  const play = {
    tap: () => note(520, 0, .06), tick: () => note(440, 0, .09), go: () => note(880, 0, .28),
    pop: () => note(300, 0, .09, 'sine', .25, 620), clink: () => { note(1500, 0, .1, 'sine', .12); note(2100, .02, .12, 'sine', .08); },
    bad: () => note(170, 0, .28, 'sawtooth', .13, 90), ding: () => note(1320, 0, .5, 'sine', .22),
    point: () => [660, 880].forEach((f, i) => note(f, i * .08, .14)),
    win: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * .1, .22)),
    gavel: () => [0, .34, .68].forEach(t => { note(150, t, .14, 'square', .22, 60); note(700, t, .04, 'square', .1, 300); }),
  };
  return {
    play: name => play[name](),
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('adults.' + 'dishes.mute', on ? '0' : '1'); } catch {} return on; },
  };
})();
