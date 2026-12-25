// 音效全部用 WebAudio 合成，沒有音檔。
const Sound = (() => {
  let ctx, on = true, lastTick = 0;
  try { on = localStorage.getItem('adults.' + 'arcade.mute') !== '1'; } catch {}
  const wake = () => { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch {} };
  addEventListener('pointerdown', wake, true);
  addEventListener('pointerup', wake, true); // iOS 要放開手指才算解鎖

  const note = (f, at = 0, len = .12, type = 'triangle', vol = .2, to = f) => {
    if (!on || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
  };
  const tune = (fs, gap, len, vol = .18) => fs.forEach((f, i) => f && note(f, i * gap, len, 'triangle', vol));
  const play = {
    tap: () => note(520, 0, .06),
    lever: () => { note(180, 0, .16, 'square', .1, 90); note(900, .12, .05, 'square', .06); },
    reel: () => note(760, 0, .025, 'square', .025),
    stop: () => { note(140, 0, .1, 'square', .16, 80); note(1200, 0, .03, 'square', .05); },
    tense: () => [0, .12, .24, .36].forEach((t, i) => note(440 + i * 60, t, .1, 'triangle', .12)),
    coin: () => { note(1320, 0, .07, 'sine', .14); note(1760, .06, .16, 'sine', .14); },
    win: () => tune([523, 659, 784, 1047], .09, .2),
    big: () => { tune([523, 523, 523, 659, 784, 0, 659, 784, 1047, 1047], .13, .3); tune([262, 0, 262, 330, 392, 0, 330, 392, 523], .13, .3, .12); },
    pin: v => { const n = performance.now(); if (n - lastTick < 28) return; lastTick = n; note(2300 + Math.random() * 900, 0, .03, 'sine', Math.min(.07, v / 4000)); },
    shoot: () => note(240, 0, .05, 'square', .05, 420),
    hole: () => { note(880, 0, .08, 'sine', .16); note(1175, .07, .14, 'sine', .16); },
    side: () => note(700, 0, .09, 'sine', .12, 950),
    miss: () => note(330, 0, .16, 'triangle', .1, 220),
  };
  return {
    play: (name, v) => play[name](v),
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('adults.' + 'arcade.mute', on ? '0' : '1'); } catch {} return on; },
  };
})();
