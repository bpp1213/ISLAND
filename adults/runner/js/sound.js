// 音效和背景音樂都用 WebAudio 合成，沒有音檔。
const Sound = (() => {
  let ctx, on = true, music = false, beat = 0, next = 0, fast = 1;
  try { on = localStorage.getItem('adults.' + 'runner.mute') !== '1'; } catch {}
  const wake = () => { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch {} };
  addEventListener('pointerdown', wake, true); addEventListener('pointerup', wake, true); addEventListener('keydown', wake, true);
  const note = (fr, at = 0, len = .12, type = 'triangle', vol = .2, to = fr) => {
    if (!on || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), a = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(fr, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(a).connect(ctx.destination); o.start(t); o.stop(t + len);
  };
  const tune = (fs, gap, len, vol = .16) => fs.forEach((x, i) => x && note(x, i * gap, len, 'triangle', vol));
  let streak = 0, last = 0;
  const play = {
    tap: () => note(520, 0, .06), move: () => note(420, 0, .07, 'sine', .08, 560), jump: () => note(330, 0, .2, 'triangle', .15, 720), slide: () => note(480, 0, .2, 'triangle', .11, 190), land: () => note(150, 0, .06, 'sine', .14, 90),
    // 連續吃到，音會越來越高
    snack: () => { const n = performance.now(); streak = n - last < 700 ? Math.min(streak + 1, 9) : 0; last = n; const sc = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760]; note(sc[streak], 0, .11, 'sine', .14); note(sc[streak] * 2, .03, .09, 'sine', .05); },
    power: () => tune([523, 784, 1047, 1319], .06, .16), order: () => tune([659, 784, 1047, 784, 1047, 1319], .08, .2), hit: () => { note(200, 0, .25, 'square', .12, 70); note(90, .02, .2, 'triangle', .22, 50); },
    block: () => { note(900, 0, .2, 'square', .06, 1500); note(300, 0, .12, 'triangle', .15, 180); }, zone: () => tune([392, 523, 659], .1, .3), over: () => tune([523, 466, 392, 330], .17, .32), win: () => tune([523, 659, 784, 1047, 0, 784, 1047, 1319], .12, .3, .18),
  };
  // 五聲音階的小曲，兩小節一段
  const A = [659, 0, 784, 880, 784, 0, 659, 587, 523, 0, 587, 659, 587, 0, 440, 0], B = [523, 587, 659, 0, 784, 0, 880, 784, 1047, 0, 880, 784, 659, 587, 659, 0], BASS = [131, 131, 110, 110, 87, 87, 98, 98];
  const tick = () => {
    if (!music || !on || !ctx || ctx.state !== 'running') { next = 0; return; }
    if (next < ctx.currentTime) next = ctx.currentTime + .03;
    while (next < ctx.currentTime + .22) {
      const at = next - ctx.currentTime, i = beat % 16, sec = Math.floor(beat / 16) % 4, m = (sec % 2 ? B : A)[i], len = .19 / fast;
      if (m && sec !== 3) note(m, at, .17, 'triangle', .05); else if (sec === 3 && i % 2 === 0) note([392, 440, 523, 659, 587, 523, 440, 392][i / 2], at, .2, 'triangle', .05);
      if (i % 4 === 0) note(BASS[Math.floor(beat / 4) % 8], at, .28, 'sine', .11);
      if (i % 4 === 2) note(1500, at, .02, 'square', .014);
      beat++; next += len;
    }
  };
  setInterval(tick, 80);
  return { play: n => play[n](), music(v) { music = v; if (v) beat = 0; }, tempo(v) { fast = v; }, get on() { return on; }, toggle() { on = !on; try { localStorage.setItem('adults.' + 'runner.mute', on ? '0' : '1'); } catch {} return on; } };
})();
