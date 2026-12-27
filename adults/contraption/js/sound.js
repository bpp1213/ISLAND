// 音效用合成的，語音用裝置內建的朗讀聲音。兩者都沒有時遊戲照常進行
const Sound = {
  ac: null, muted: false, last: {},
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
  // 物理事件。同一種聲音至少隔一小段時間
  event(name, power = 1) {
    const now = performance.now();
    if (now - (this.last[name] || 0) < (name === 'star' ? 0 : 55)) return;
    this.last[name] = now;
    ({
      knock: () => { this.noise(.07, { from: 420, to: 180, vol: .1 + power * .2 }); this.tone(170, .06, { to: 90, vol: .08 * power }); },
      tick: () => this.tone(900 + Math.random() * 300, .05, { to: 600, vol: .1 }),
      thud: () => { this.noise(.16, { from: 300, to: 90, vol: .3 }); this.tone(130, .18, { to: 60, vol: .2 }); },
      boing: () => this.tone(210, .32, { to: 640, type: 'sine', vol: .2 }),
      click: () => { this.tone(700, .06, { vol: .14 }); this.tone(1050, .1, { at: .07, vol: .14 }); },
      star: () => { this.tone(1047, .16, { vol: .13 }); this.tone(1568, .3, { at: .08, vol: .12 }); },
      win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, .4, { at: i * .1 })),
      pick: () => this.tone(520, .08, { to: 700, vol: .09 }),
      drop: () => this.tone(360, .09, { to: 280, vol: .12 }),
      turn: () => this.tone(600, .05, { vol: .08 }),
      back: () => this.tone(330, .2, { to: 240, type: 'sine', vol: .12 }),
      go: () => { this.tone(392, .12, { vol: .12 }); this.tone(587, .2, { at: .1, vol: .12 }); },
    })[name]?.();
  },
  say(text) {
    const synth = window.speechSynthesis;
    if (!synth || this.muted || !text) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text), voice = synth.getVoices().find(v => /^zh[-_]TW/i.test(v.lang));
    u.lang = 'zh-TW'; u.rate = .95; u.pitch = 1.15; if (voice) u.voice = voice;
    synth.speak(u);
  },
  hush() { window.speechSynthesis?.cancel(); },
};
for (const type of ['pointerdown', 'pointerup']) addEventListener(type, () => Sound.wake(), true);
document.addEventListener('visibilitychange', () => { if (document.hidden) { Sound.hush(); Sound.ac?.suspend().catch(() => {}); } else if (Sound.ac) Sound.wake(); });
