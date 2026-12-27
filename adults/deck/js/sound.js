// 小小的合成音效，不需要音檔
(function (root) {
  'use strict';
  let ctx = null;
  const api = { on: true };
  function tone(f, at, len, type, vol, to) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02);
  }
  function rustle(at, len, freq, vol) {
    const n = Math.floor(ctx.sampleRate * len), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(ctx.destination); s.start(ctx.currentTime + at);
  }
  const S = {
    pick: () => rustle(0, .06, 3200, .25),
    draw: () => { rustle(0, .07, 2600, .18); rustle(.07, .07, 3000, .18); },
    cut: () => { rustle(0, .05, 5600, .4); rustle(.06, .08, 4200, .35); tone(2100, .05, .07, 'triangle', .04, 1200); },
    fold: () => { rustle(0, .14, 1500, .4); tone(300, .04, .16, 'sine', .1, 420); },
    ink: () => { tone(520, 0, .16, 'sine', .12, 190); tone(360, .1, .14, 'sine', .08, 150); },
    lamp: () => { tone(880, 0, .2, 'sine', .07); tone(1320, .07, .28, 'sine', .06); },
    junk: () => rustle(0, .12, 1100, .25),
    link: () => { tone(988, .08, .12, 'triangle', .08); tone(1319, .16, .2, 'triangle', .08); },
    foe: () => { rustle(0, .12, 520, .5); tone(150, 0, .14, 'triangle', .14, 90); },
    guard: () => tone(260, 0, .12, 'triangle', .1, 200),
    die: () => { rustle(0, .35, 1800, .45); tone(300, 0, .3, 'triangle', .08, 80); },
    flip: () => { rustle(0, .3, 900, .5); tone(196, 0, .5, 'sawtooth', .05, 392); },
    gold: () => [1319, 1760].forEach((f, i) => tone(f, i * .06, .14, 'triangle', .06)),
    heal: () => [523, 659, 784].forEach((f, i) => tone(f, i * .07, .2, 'sine', .09)),
    step: () => { rustle(0, .06, 900, .3); rustle(.12, .06, 800, .3); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .3, 'triangle', .1)),
    over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * .18, .35, 'triangle', .1)),
  };
  api.play = id => {
    if (!api.on || !S[id]) return;
    try {
      ctx = ctx || new (root.AudioContext || root.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      S[id]();
    } catch (e) { /* 沒有音效也能玩 */ }
  };
  root.DeckSound = api;
})(self);
