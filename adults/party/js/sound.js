// 音效和配樂全部用 WebAudio 合成，沒有音檔；說明用裝置內建的中文語音。
const Sound = (() => {
  let ctx, master, on = true, timer, step = 0, when = 0;
  try { on = localStorage.getItem('adults.' + 'party.mute') !== '1'; } catch {}
  const wake = () => {
    try {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination); }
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
  const note = (f, d = 0, len = .12, type = 'triangle', vol = .2, to = f) => { if (on && ctx && ctx.state === 'running') at(ctx.currentTime + d, f, len, type, vol, to); };
  const tune = (fs, gap, len, vol = .2) => fs.forEach((f, i) => f && note(f, i * gap, len, 'triangle', vol));
  const VOICE = [392, 494, 587, 698]; // 每個人的音高不同，聽得出是誰
  const play = {
    tap: () => note(520, 0, .07),
    ready: i => { note(VOICE[i], 0, .1); note(VOICE[i] * 1.5, .08, .18); },
    beep: () => note(523, 0, .16, 'square', .1),
    go: () => note(1047, 0, .4, 'square', .1),
    row: i => note(VOICE[i] / 2, 0, .08, 'sine', .2, VOICE[i] / 3),
    turn: i => note(VOICE[i], 0, .05, 'sine', .1),
    jump: i => note(VOICE[i], 0, .16, 'sine', .16, VOICE[i] * 1.9),
    throw: i => note(VOICE[i], 0, .13, 'sawtooth', .05, VOICE[i] / 2),
    bump: () => { note(150, 0, .14, 'square', .14, 70); note(620, 0, .05, 'triangle', .14); },
    hit: () => note(230, 0, .14, 'triangle', .3, 90),
    fall: () => note(700, 0, .5, 'sine', .16, 110),
    score: () => { note(988, 0, .07, 'sine', .14); note(1319, .06, .15, 'sine', .14); },
    ouch: () => note(330, 0, .25, 'sawtooth', .08, 150),
    trip: () => note(300, 0, .22, 'triangle', .22, 120),
    caught: () => note(280, 0, .4, 'sawtooth', .08, 90),
    whoosh: () => note(170, 0, .09, 'triangle', .16, 120),
    count: s => note([0, 440, 523, 587][s], 0, .22, 'triangle', .26),
    look: () => { note(196, 0, .5, 'square', .1); note(185, 0, .5, 'square', .1); },
    turnback: () => note(660, 0, .12, 'sine', .12),
    power: () => tune([523, 659, 784, 1047], .05, .12),
    finish: () => tune([659, 784, 1047], .08, .2),
    splat: () => {}, puff: () => {},
    end: () => tune([784, 784, 0, 1047], .13, .3),
    star: () => note(1319, 0, .16, 'sine', .15),
    big: () => { tune([523, 523, 523, 659, 784, 0, 659, 784, 1047], .13, .35, .22); tune([262, 0, 262, 330, 392, 0, 330, 392, 523], .13, .35, .14); },
  };
  // 配樂：自己寫的五聲音階小調子
  const TUNE = [0, 4, 7, 9, 7, 4, 2, null, 0, 2, 4, 7, 4, 2, 0, null, 9, 7, 9, 12, 9, 7, 4, null, 7, 4, 2, 4, 2, 0, -3, null], BASS = [0, 7, 0, 7, -3, 4, -3, 4, 5, 0, 5, 0, 7, 2, 7, 2];
  const hz = s => 392 * 2 ** (s / 12);
  function music(tempo) {
    clearInterval(timer); if (!tempo) return;
    step = 0; when = 0;
    timer = setInterval(() => {
      if (!ctx || ctx.state !== 'running') return;
      if (when < ctx.currentTime) when = ctx.currentTime + .05;
      while (when < ctx.currentTime + .25) {
        if (on) { const m = TUNE[step % 32]; if (m !== null) at(when, hz(m), .16, 'triangle', .055); if (step % 2 === 0) at(when, hz(BASS[(step / 2) % 16]) / 4, .2, 'triangle', .11); }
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
    play: (name, v) => play[name]?.(v), music, say,
    get on() { return on; },
    toggle() { on = !on; if (!on) say(''); try { localStorage.setItem('adults.' + 'party.mute', on ? '0' : '1'); } catch {} return on; },
  };
})();
