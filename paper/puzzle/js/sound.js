// 音效用合成的，語音用裝置內建的朗讀聲音。兩者都沒有時遊戲照常進行
const Sound = {
  ac: null, muted: false,
  wake() {
    try { this.ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (this.ac.state !== 'running') this.ac.resume().catch(() => {}); } catch { /* 沒有音效也能玩 */ }
  },
  tone(freq, len = .2, { to = freq, at = 0, type = 'triangle', vol = .16 } = {}) {
    if (this.muted || this.ac?.state !== 'running') return;
    const t = this.ac.currentTime + at, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(this.ac.destination); o.start(t); o.stop(t + len + .02);
  },
  noise(len, { from = 800, to = from, at = 0, vol = .14 } = {}) {
    if (this.muted || this.ac?.state !== 'running') return;
    const ac = this.ac, t = ac.currentTime + at, b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + len * .2); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    s.connect(f).connect(g).connect(ac.destination); s.start(t);
  },
  pick() { this.tone(520, .09, { to: 700, vol: .1 }); },
  back() { this.tone(330, .22, { to: 250, type: 'sine', vol: .12 }); },
  // 每放對一片，音就高一階
  snap(step) { const f = 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14][step % 7] / 12); this.tone(f, .3); this.tone(f * 1.5, .35, { at: .07, vol: .1 }); },
  cheer() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .4, { at: i * .1 })); },
  calls: {
    siren: s => { for (let i = 0; i < 4; i++) s.tone(i % 2 ? 600 : 800, .34, { at: i * .34, vol: .1 }); },
    honk: s => { for (const at of [0, .28]) { s.tone(392, .2, { at, type: 'square', vol: .05 }); s.tone(494, .2, { at, type: 'square', vol: .05 }); } },
    engine: s => { s.tone(80, 1.4, { to: 190, type: 'sawtooth', vol: .07 }); s.noise(1.4, { from: 300, to: 700, vol: .05 }); },
    trumpet: s => { s.tone(330, .25, { to: 620, type: 'sawtooth', vol: .06 }); s.tone(620, .7, { at: .22, to: 480, type: 'sawtooth', vol: .06 }); },
    boing: s => { for (let i = 0; i < 3; i++) s.tone(260, .25, { at: i * .35, to: 620, type: 'sine' }); },
    munch: s => { for (let i = 0; i < 4; i++) s.noise(.1, { at: i * .2, from: 1500, vol: .16 }); },
    splash: s => { s.noise(1, { from: 700, to: 3000, vol: .16 }); s.tone(300, .7, { to: 520, type: 'sine', vol: .1 }); },
    bell: s => { for (const at of [0, .45]) { s.tone(1047, .7, { at, type: 'sine' }); s.tone(2093, .4, { at, type: 'sine', vol: .05 }); } },
    bubbles: s => { for (let i = 0; i < 6; i++) s.tone(300 + i * 70, .12, { at: i * .13, to: 600 + i * 90, type: 'sine' }); },
    whoosh: s => { s.noise(1.5, { from: 250, to: 2400, vol: .2 }); },
  },
  call(name) { this.calls[name]?.(this); },

  say(zh, en) {
    const synth = window.speechSynthesis;
    if (!synth || this.muted) return;
    synth.cancel();
    const voices = synth.getVoices();
    for (const [text, lang] of [[zh, 'zh-TW'], [en, 'en-US']]) {
      if (!text) continue;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang; u.rate = .9; u.pitch = 1.2;
      const voice = voices.find(v => v.lang.replace('_', '-').toLowerCase().startsWith(lang.toLowerCase()));
      if (voice) u.voice = voice;
      synth.speak(u);
    }
  },
  hush() { window.speechSynthesis?.cancel(); },
};
for (const type of ['pointerdown', 'pointerup']) addEventListener(type, () => Sound.wake(), true);
document.addEventListener('visibilitychange', () => { if (document.hidden) { Sound.hush(); Sound.ac?.suspend().catch(() => {}); } else if (Sound.ac) Sound.wake(); });
