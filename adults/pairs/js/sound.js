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
    pick: () => clack(0, 3200, .3),
    no: () => tone(190, 0, .1, .1, 'sine'),
    pair: n => { clack(0, 1500, .9); clack(.05, 2100, .6); tone([523, 587, 659, 784, 880][n % 5], .03, .2, .07); },
    deal: () => { for (let i = 0; i < 6; i++) clack(i * .06, 1700 + i * 130, .5); },
    tip: () => { tone(660, 0, .1, .07, 'sine'); tone(880, .09, .14, .07, 'sine'); },
    win: () => { clack(0, 1400, .8); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .05 + i * .1, .35, .09)); },
    stuck: () => [392, 330].forEach((f, i) => tone(f, i * .16, .26, .07)),
  };
  api.play = (id, n) => {
    if (!api.on || !S[id]) return;
    try {
      ctx = ctx || new (root.AudioContext || root.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      S[id](n);
    } catch (e) { /* 沒有音效也能玩 */ }
  };
  root.PairsSound = api;
})(self);
