// 音效全部用 WebAudio 合成，沒有音檔。
const Sound = (() => {
  let ctx, on = true;
  try { on = localStorage.getItem('adults.' + 'cards.mute') !== '1'; } catch {}
  const wake = () => { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch {} };
  addEventListener('pointerdown', wake, true);
  addEventListener('pointerup', wake, true); // iOS 要放開手指才算解鎖

  const note = (f, at = 0, len = .12, vol = .16, type = 'triangle') => {
    if (!on || !ctx) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
  };
  const rustle = () => { // 紙牌滑過桌面
    if (!on || !ctx) return;
    const n = ctx.sampleRate * .07, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; f.type = 'bandpass'; f.frequency.value = 2600; g.gain.value = .35;
    s.connect(f).connect(g).connect(ctx.destination); s.start();
  };
  const play = {
    card: rustle,
    chip: () => { note(2300, 0, .06, .1, 'sine'); note(3100, .035, .07, .08, 'sine'); },
    turn: () => note(660, 0, .14, .1, 'sine'),
    win: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * .09, .22)),
    lose: () => [330, 262].forEach((f, i) => note(f, i * .14, .22, .12)),
  };
  return {
    play: name => play[name](),
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('adults.' + 'cards.mute', on ? '0' : '1'); } catch {} },
  };
})();
