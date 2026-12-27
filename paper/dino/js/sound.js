// 聲音都由程式即時產生，不需要音檔；說話用裝置內建的語音
const Sound = {
  ac: null, out: null, noise: null, muted: false, voices: [], tune: null, beat: 0,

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

  tone(freq, dur = .2, { to = freq, vol = .25, type = 'sine', delay = 0, low = 0 } = {}) {
    if (!this.ready) return;
    const t = this.ac.currentTime + delay, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.08, dur * .15));
    g.gain.exponentialRampToValueAtTime(.0001, t + dur + .02);
    let end = o;
    if (low) { const f = this.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low; end = o.connect(f); }
    end.connect(g).connect(this.out);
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
  sweep() { this.hiss(.13, 2100 + Math.random() * 900, .17, { q: .7 }); },
  knock() { this.tone(210, .09, { to: 120, type: 'triangle', vol: .4 }); this.hiss(.06, 1800, .3); },
  crumble() { for (let i = 0; i < 5; i++) { this.hiss(.14, 900 + Math.random() * 900, .3, { delay: i * .05 }); this.tone(170 - i * 14, .1, { to: 80, vol: .2, delay: i * .05 }); } },
  found() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .25, { type: 'triangle', vol: .18, delay: i * .08 })); },
  treasure() { [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f, .3, { vol: .1, delay: i * .06 })); },
  lift() { this.tone(330, .12, { to: 520, type: 'triangle', vol: .18 }); },
  snap() { this.tone(300, .06, { to: 180, type: 'square', vol: .12, low: 1200 }); this.tone(880, .22, { type: 'triangle', vol: .16, delay: .05 }); },
  rattle() { for (let i = 0; i < 9; i++) this.tone(900 + Math.random() * 700, .05, { type: 'triangle', vol: .14, delay: i * .08 }); },
  skin(i) { this.tone(392 * 2 ** ([0, 2, 4, 7, 9, 12, 14][i % 7] / 12), .22, { to: 400 * 2 ** ([0, 2, 4, 7, 9, 12, 14][i % 7] / 12) * 1.5, type: 'triangle', vol: .18 }); },
  step(size = 1) { this.tone(95 * (2 - size), .13, { to: 48, vol: .28 * size }); },
  chomp() { this.hiss(.08, 1300, .35); this.hiss(.08, 1000, .3, { delay: .16 }); this.tone(240, .1, { to: 150, type: 'triangle', delay: .16 }); },
  shell() { this.hiss(.05, 3600, .35, { q: 3 }); this.tone(1300, .05, { to: 700, type: 'triangle', vol: .15 }); },
  jump() { this.tone(260, .28, { to: 620, type: 'triangle', vol: .18 }); },
  roar(pitch = 1) { // 低低的吼聲，不嚇人
    this.tone(120 * pitch, .3, { to: 210 * pitch, type: 'sawtooth', vol: .28, low: 900 });
    this.tone(210 * pitch, .75, { to: 88 * pitch, type: 'sawtooth', vol: .32, low: 800, delay: .26 });
    this.hiss(.9, 500 * pitch, .16, { to: 260 * pitch, q: .8 });
  },
  peep() { [0, .16].forEach(d => this.tone(980, .13, { to: 1420, type: 'triangle', vol: .16, delay: d })); },
  tada() { [523, 659, 784].forEach(f => this.tone(f, .15, { type: 'triangle', vol: .15 })); [587, 740, 880, 1175].forEach(f => this.tone(f, .8, { type: 'triangle', vol: .12, delay: .2 })); },

  // 散步時的音樂：木琴五聲音階
  music(on) {
    clearInterval(this.tune);
    this.tune = null;
    if (!on) return;
    const song = '1035 5301 6065 3000 2035 6502 1023 1000'.replace(/ /g, ''), pitch = { 1: 0, 2: 2, 3: 4, 5: 7, 6: 9 };
    this.tune = setInterval(() => {
      const n = song[this.beat % song.length];
      if (n !== '0') this.tone(392 * 2 ** (pitch[n] / 12), .32, { type: 'triangle', vol: .085 });
      if (this.beat % 4 === 0) this.tone(this.beat % 8 ? 147 : 98, .3, { vol: .13 });
      this.beat++;
    }, 250);
  },

  // lines：文字，或 [文字, 語言] 的清單
  say(...lines) {
    const synth = window.speechSynthesis;
    if (!synth || this.muted) return;
    synth.cancel();
    if (!this.voices.length) this.voices = synth.getVoices();
    const lang = v => v.lang.replace('_', '-').toLowerCase();
    for (const line of lines) {
      const [text, want] = Array.isArray(line) ? line : [line, 'zh-TW'], w = want.toLowerCase();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = want; u.pitch = 1.2; u.rate = w === 'zh-tw' ? .92 : .8;
      const voice = this.voices.find(v => lang(v) === w) || this.voices.find(v => lang(v).startsWith(w.slice(0, 2)));
      if (voice) u.voice = voice;
      synth.speak(u);
    }
  },
};
window.speechSynthesis?.addEventListener?.('voiceschanged', () => { Sound.voices = speechSynthesis.getVoices(); });
for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, () => Sound.unlock(), true);
