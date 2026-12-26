// 聲音都由程式即時產生，不需要音檔；說話用裝置內建的中文語音
const Sound = {
  ac: null, out: null, noise: null, muted: false, voices: [], tune: null,

  unlock() {
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ac = new AC();
      this.out = this.ac.createGain();
      this.out.gain.value = this.muted ? 0 : .5;
      this.out.connect(this.ac.createDynamicsCompressor()).connect(this.ac.destination);
      this.noise = this.ac.createBuffer(1, this.ac.sampleRate, this.ac.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ac.state !== 'running') this.ac.resume().catch(() => {});
  },
  setMuted(on) {
    this.muted = on;
    if (this.out) this.out.gain.value = on ? 0 : .5;
    if (on) window.speechSynthesis?.cancel();
  },
  get ready() { return this.ac && !this.muted && this.ac.state === 'running'; },

  tone(freq, dur = .2, { to = freq, vol = .25, type = 'sine', delay = 0 } = {}) {
    if (!this.ready) return;
    const t = this.ac.currentTime + delay, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + .01);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur + .02);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + .05);
  },
  hiss(dur, freq, vol = .2, { to = freq, delay = 0, q = 1 } = {}) {
    if (!this.ready) return;
    const t = this.ac.currentTime + delay, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noise;
    f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random() * .5, dur + .05);
  },

  tap() { this.tone(620, .07, { to: 780, type: 'triangle' }); },
  brush() { this.hiss(.09, 3000 + Math.random() * 900, .16, { q: .8 }); },
  squeeze() { this.tone(180, .5, { to: 420, type: 'triangle', vol: .2 }); this.hiss(.4, 700, .1); },
  aah() { this.tone(240, .8, { to: 330, type: 'triangle', vol: .3 }); },
  giggle() { [0, 4, 2, 6].forEach((n, i) => this.tone(620 * 2 ** (n / 12), .08, { to: 740 * 2 ** (n / 12), type: 'triangle', vol: .2, delay: i * .09 })); },
  pop() { this.tone(400, .1, { to: 1000, vol: .3 }); },
  hop() { this.tone(300, .22, { to: 720, type: 'triangle', vol: .22 }); },
  ting() { this.tone(1568, .3, { vol: .1 }); this.tone(2093, .4, { vol: .08, delay: .06 }); },
  zone() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .25, { type: 'triangle', vol: .17, delay: i * .09 })); },
  gargle() { for (let i = 0; i < 14; i++) this.tone(210 + Math.random() * 130, .09, { to: 330 + Math.random() * 140, vol: .22, delay: i * .11 }); },
  splash() { this.hiss(.7, 2600, .35, { to: 500, q: .6 }); },
  tada() { [523, 659, 784].forEach(f => this.tone(f, .15, { type: 'triangle', vol: .16 })); [587, 740, 880, 1175].forEach(f => this.tone(f, .8, { type: 'triangle', vol: .13, delay: .2 })); },

  // 陪刷時的背景音樂：小星星
  music(on) {
    clearInterval(this.tune);
    this.tune = null;
    if (!on) return;
    const song = '115566554433221055443322554433221155665544332210', pitch = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9 };
    let beat = this.beat || 0;
    this.tune = setInterval(() => {
      const n = song[beat % song.length], held = song[(beat + 1) % song.length] === '0' || beat % 8 === 6;
      if (n !== '0' && beat % 8 !== 7) this.tone(523 * 2 ** (pitch[n] / 12), held ? .8 : .4, { type: 'triangle', vol: .09 });
      if (beat % 2 === 0) this.tone(beat % 4 ? 196 : 131, .35, { vol: .1 });
      this.beat = ++beat;
    }, 480);
  },

  say(text) {
    const synth = window.speechSynthesis;
    if (!synth || this.muted) return;
    synth.cancel();
    if (!this.voices.length) this.voices = synth.getVoices();
    const u = new SpeechSynthesisUtterance(text), lang = v => v.lang.replace('_', '-').toLowerCase();
    u.lang = 'zh-TW'; u.pitch = 1.25; u.rate = .9;
    const voice = this.voices.find(v => lang(v) === 'zh-tw') || this.voices.find(v => lang(v).startsWith('zh'));
    if (voice) u.voice = voice;
    synth.speak(u);
  },
};
window.speechSynthesis?.addEventListener?.('voiceschanged', () => { Sound.voices = speechSynthesis.getVoices(); });
for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, () => Sound.unlock(), true);
