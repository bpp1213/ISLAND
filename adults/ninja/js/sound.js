// 音效和配樂全部用 WebAudio 合成，沒有音檔；說明用裝置內建的中文語音。
const Sound = (() => {
  let ctx, master, noise, on = true, timer, step = 0, when = 0;
  try { on = localStorage.getItem('adults.' + 'ninja.mute') !== '1'; } catch {}
  const wake = () => {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume();
    } catch {}
  };
  addEventListener('pointerdown', wake, true);
  addEventListener('pointerup', wake, true); // iOS 要放開手指才算解鎖

  const at = (t, f, len, type, vol, to = f) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(master); o.start(t); o.stop(t + len);
  };
  const live = () => on && ctx && ctx.state === 'running';
  const note = (f, d = 0, len = .12, type = 'triangle', vol = .2, to = f) => { if (live()) at(ctx.currentTime + d, f, len, type, vol, to); };
  // 紙張和風聲：濾過的雜音
  const swish = (from, to, len, vol, d = 0) => {
    if (!live()) return;
    const t = ctx.currentTime + d, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; b.type = 'bandpass'; b.Q.value = 1.2; b.frequency.setValueAtTime(from, t); b.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    s.connect(b).connect(g).connect(master); s.start(t); s.stop(t + len);
  };
  const tune = (fs, gap, len, vol = .2) => fs.forEach((f, i) => f && note(f, i * gap, len, 'triangle', vol));
  const SEAL = [440, 523, 587, 698];
  const play = {
    tap: () => note(520, 0, .07),
    ready: ({ i = 0 } = {}) => { note([440, 587][i], 0, .1); note([660, 880][i], .08, .18); },
    beep: () => { note(196, 0, .18, 'triangle', .35, 150); }, go: () => { note(196, 0, .3, 'triangle', .4, 120); note(784, 0, .35, 'square', .08); },
    sign: () => { note(1319, 0, .3, 'square', .1); note(988, 0, .3, 'square', .08); }, feint: () => swish(600, 1200, .25, .25),
    swing: () => swish(2400, 700, .14, .3), cut: () => { swish(5000, 900, .22, .6); note(1760, .02, .25, 'sine', .12); }, nobody: () => note(300, 0, .3, 'sine', .15, 200),
    early: () => note(240, 0, .2, 'sawtooth', .07, 140), wrong: () => note(240, 0, .2, 'sawtooth', .07, 140), fumble: () => note(220, 0, .22, 'sawtooth', .08, 120),
    chop: e => { swish(5000, 1200, .13, .4); note(e.kind === 'gold' ? 1319 : 740, 0, .1, 'triangle', .14); if (e.combo) note(1109, .06, .12, 'triangle', .14); if (e.kind === 'gold') note(1760, .08, .25, 'sine', .14); },
    boom: () => { swish(500, 80, .45, .9); note(110, 0, .4, 'triangle', .4, 45); }, gold: () => tune([988, 1319], .07, .15, .1),
    throw: () => swish(1500, 3600, .13, .22), block: () => { swish(1800, 900, .1, .5); note(300, 0, .07, 'triangle', .2, 200); }, clash: () => { note(2093, 0, .2, 'square', .06); note(2637, 0, .25, 'sine', .1); },
    hit: () => { note(260, 0, .16, 'triangle', .35, 90); note(988, .05, .15, 'sine', .14); },
    serve: () => swish(900, 2200, .3, .25), return: e => { note(e.perfect ? 1568 : 1047, 0, .16, 'square', .07); note(e.perfect ? 2093 : 1319, .03, .22, 'sine', .14); }, whiff: () => swish(900, 400, .15, .3), miss: () => note(392, 0, .4, 'sine', .22, 110),
    seal: e => note(SEAL[e.b] * (e.n > 1 ? 1.5 : 1), 0, .14, 'triangle', .22), jutsu: e => { swish(400, 2600, .35, .5); note([523, 659][e.i], 0, .3, 'triangle', .2, 1047); },
    poof: () => swish(700, 250, .35, .4), shuffle: () => tune([523, 587, 698], .06, .1, .12), ask: () => note(1047, 0, .2, 'square', .08), found: () => tune([784, 1047, 1319], .06, .14), fooled: () => note(300, 0, .3, 'sawtooth', .07, 160), reveal: () => swish(700, 250, .3, .3),
    end: () => { note(147, 0, .8, 'triangle', .45, 98); note(294, 0, .6, 'sine', .2, 196); },
    stamp: () => { note(130, 0, .16, 'triangle', .5, 70); tune([0, 659, 784, 988], .1, .2); },
    big: () => { tune([440, 0, 440, 523, 587, 0, 659, 587, 659, 880], .12, .32, .22); tune([220, 0, 0, 262, 294, 0, 330, 294, 330, 220], .12, .32, .16); },
  };
  // 配樂：自己寫的和風小調五聲音階
  const TUNE = [0, null, 1, 5, 7, null, 5, 1, 0, null, null, -4, 0, null, null, null, 7, null, 8, 12, 8, 7, 5, null, 1, 5, 1, null, 0, null, null, null], BASS = [0, 7, 0, 7, -4, 3, 0, 7, 5, 0, 5, 0, 1, -4, 0, 7];
  const hz = s => 330 * 2 ** (s / 12);
  function music(tempo) {
    clearInterval(timer); if (!tempo) return;
    step = 0; when = 0;
    timer = setInterval(() => {
      if (!ctx || ctx.state !== 'running') return;
      if (when < ctx.currentTime) when = ctx.currentTime + .05;
      while (when < ctx.currentTime + .25) {
        if (on) { const m = TUNE[step % 32]; if (m !== null) at(when, hz(m), .22, 'triangle', .06); if (step % 2 === 0) at(when, hz(BASS[(step / 2) % 16]) / 4, .18, 'triangle', .12); if (step % 4 === 2) at(when, 160, .07, 'triangle', .1, 90); }
        when += tempo; step++;
      }
    }, 80);
  }
  function say(text) {
    try {
      speechSynthesis.cancel(); if (!on || !text) return;
      const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-TW'; u.rate = .95;
      const v = speechSynthesis.getVoices().find(v => /zh[-_]TW/i.test(v.lang)); if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch {}
  }
  return {
    play: (name, e) => play[name]?.(e), music, say,
    get on() { return on; },
    toggle() { on = !on; if (!on) say(''); try { localStorage.setItem('adults.' + 'ninja.mute', on ? '0' : '1'); } catch {} return on; },
  };
})();
