// 音效全部用 WebAudio 合成，沒有音檔。
const Sound = (() => {
  let ctx, on = true;
  try { on = localStorage.getItem('adults.' + 'blocks.mute') !== '1'; } catch {}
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
  const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760]; // 五聲音階，連得越久音越高
  const play = {
    pick: () => note(420, 0, .07, 'sine', .16, 620),
    back: () => note(330, 0, .12, 'sine', .12, 220),
    drop: () => { note(210, 0, .09, 'triangle', .26, 120); note(900, 0, .025, 'square', .03); },
    clear: (lines, combo) => { for (let i = 0; i < 3 + lines; i++) note(SCALE[Math.min(SCALE.length - 1, Math.min(combo - 1, 5) + i)], i * .065, .22, 'triangle', .17); },
    crack: () => [0, .04, .09].forEach((t, i) => note(1900 - i * 350, t, .05, 'square', .04)),
    chick: () => [0, .1].forEach(t => note(1700, .18 + t, .08, 'sine', .15, 2500)),
    sweep: () => [0, .16, .32].forEach(t => note(500, t, .14, 'sawtooth', .05, 160)),
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, i * .12, .28)),
    lose: () => [440, 392, 330].forEach((f, i) => note(f, i * .18, .3, 'triangle', .13)),
  };
  return {
    play: (name, ...a) => play[name](...a),
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('adults.' + 'blocks.mute', on ? '0' : '1'); } catch {} return on; },
  };
})();
