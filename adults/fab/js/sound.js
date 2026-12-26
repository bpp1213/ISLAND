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
    draw: () => { rustle(0, .07, 2600, .2); rustle(.07, .07, 3000, .2); },
    clean: () => { rustle(0, .22, 5200, .35); tone(880, .05, .18, 'sine', .07, 1320); },
    align: () => { tone(660, 0, .08, 'triangle', .1); tone(990, .08, .14, 'triangle', .1); },
    fix: () => { tone(320, 0, .05, 'square', .05); tone(480, .09, .05, 'square', .05); tone(720, .18, .1, 'triangle', .1); },
    guard: () => tone(420, 0, .25, 'sine', .12, 630),
    heal: () => [523, 659, 784].forEach((f, i) => tone(f, i * .07, .2, 'sine', .09)),
    hit: () => { rustle(0, .1, 700, .4); tone(180, 0, .12, 'triangle', .12, 120); },
    loss: () => tone(240, 0, .3, 'sawtooth', .06, 110),
    scrap: () => { rustle(0, .35, 900, .6); tone(140, 0, .4, 'sawtooth', .09, 60); },
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * .11, .35, 'triangle', .1)),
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
  root.FabSound = api;
})(self);
