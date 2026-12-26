// 合成音效，不需要音檔
(function (root) {
  'use strict';
  let ctx = null;
  const api = { on: true };
  function tone(f, at, len, vol, type = 'triangle') {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02);
  }
  function clack(at, freq, vol) { // 牌碰到桌面
    const n = Math.floor(ctx.sampleRate * .05), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.4; g.gain.value = vol;
    s.connect(f).connect(g).connect(ctx.destination); s.start(ctx.currentTime + at);
  }
  const S = {
    pick: () => clack(0, 3400, .25),
    discard: () => { clack(0, 1900, .8); tone(240, 0, .05, .06); },
    deal: () => { for (let i = 0; i < 6; i++) clack(i * .06, 1700 + i * 130, .5); },
    call: () => { clack(0, 1500, .9); clack(.07, 1800, .7); tone(520, .02, .14, .09); },
    flower: () => { tone(880, 0, .12, .06, 'sine'); tone(1175, .08, .18, .06, 'sine'); },
    ask: () => { tone(660, 0, .1, .08, 'sine'); tone(880, .09, .14, .08, 'sine'); },
    win: () => { clack(0, 1400, 1); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .05 + i * .1, .35, .1)); },
    lose: () => [392, 330, 262].forEach((f, i) => tone(f, i * .16, .3, .08)),
  };
  api.play = id => {
    if (!api.on || !S[id]) return;
    try {
      ctx = ctx || new (root.AudioContext || root.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      S[id]();
    } catch (e) { /* 沒有音效也能玩 */ }
  };
  root.MJSound = api;
})(self);
