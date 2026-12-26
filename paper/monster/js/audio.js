// 所有聲音都由程式即時產生，不需要音檔
const Sound = {
  ac: null, out: null, muted: false, noiseBuffer: null, voices: [],

  // 瀏覽器規定要先有觸碰才能發出聲音
  unlock() {
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ac = new AC();
      const limiter = this.ac.createDynamicsCompressor();
      this.out = this.ac.createGain();
      this.out.gain.value = this.muted ? 0 : 0.55;
      this.out.connect(limiter).connect(this.ac.destination);
      const len = this.ac.sampleRate;
      this.noiseBuffer = this.ac.createBuffer(1, len, len);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ac.state !== 'running') this.ac.resume().catch(() => {});
  },
  setMuted(on) {
    this.muted = on;
    if (this.out) this.out.gain.value = on ? 0 : 0.55;
    if (on && window.speechSynthesis) speechSynthesis.cancel();
  },

  tone(freq, dur = 0.2, { type = 'sine', vol = 0.3, to = freq, delay = 0, attack = 0.008 } = {}) {
    if (!this.ac || this.muted || this.ac.state !== 'running') return;
    const t = this.ac.currentTime + delay, osc = this.ac.createOscillator(), gain = this.ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    osc.connect(gain).connect(this.out);
    osc.start(t);
    osc.stop(t + attack + dur + 0.03);
  },
  noise(dur = 0.2, { freq = 1200, vol = 0.25, to = freq, delay = 0, type = 'bandpass', q = 1 } = {}) {
    if (!this.ac || this.muted || this.ac.state !== 'running') return;
    const t = this.ac.currentTime + delay, src = this.ac.createBufferSource();
    const filter = this.ac.createBiquadFilter(), gain = this.ac.createGain();
    src.buffer = this.noiseBuffer;
    filter.type = type; filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t);
    if (to !== freq) filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(this.out);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  },

  pop() { this.tone(420, 0.09, { to: 900, vol: 0.3 }); },
  tap() { this.tone(620, 0.06, { type: 'triangle', to: 760, vol: 0.25 }); },
  boing() { this.tone(170, 0.42, { type: 'triangle', to: 620, vol: 0.4 }); this.tone(620, 0.3, { to: 240, vol: 0.2, delay: 0.3 }); },
  land() { this.tone(150, 0.14, { to: 60, vol: 0.4 }); },
  chomp() { for (let i = 0; i < 3; i++) this.noise(0.09, { freq: 900 + i * 250, vol: 0.5, delay: i * 0.26, q: 2 }); },
  splash() { this.noise(0.6, { freq: 2600, to: 400, vol: 0.45, q: 0.6 }); this.tone(500, 0.2, { to: 1100, vol: 0.12, delay: 0.25 }); },
  fire() { this.noise(1.1, { freq: 500, to: 1500, vol: 0.5, q: 0.5 }); },
  burp() { this.tone(125, 0.45, { type: 'sawtooth', to: 78, vol: 0.22 }); this.tone(92, 0.4, { type: 'square', to: 66, vol: 0.12, delay: 0.05 }); },
  freeze() { [1760, 2217, 2637, 3520].forEach((f, i) => this.tone(f, 0.4, { vol: 0.09, delay: i * 0.06 })); },
  crack() { this.noise(0.18, { freq: 3800, vol: 0.5, q: 0.7 }); this.freeze(); },
  grow() { this.tone(180, 0.6, { type: 'triangle', to: 720, vol: 0.3 }); },
  shrink() { this.tone(900, 0.5, { type: 'triangle', to: 220, vol: 0.3 }); },
  plop() { this.tone(330, 0.16, { to: 90, vol: 0.4 }); this.tone(200, 0.1, { to: 420, vol: 0.2, delay: 0.17 }); },
  heart() { this.tone(880, 0.16, { vol: 0.16 }); this.tone(1318, 0.24, { vol: 0.16, delay: 0.09 }); },
  firework() { this.tone(300, 0.5, { to: 1500, vol: 0.07 }); this.noise(0.8, { freq: 700, vol: 0.45, delay: 0.55, q: 0.4 }); },
  magic() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.15, delay: i * 0.13 })); },
  tada() { [523, 659, 784].forEach(f => this.tone(f, 0.16, { type: 'triangle', vol: 0.18 })); [587, 740, 880, 1175].forEach(f => this.tone(f, 0.7, { type: 'triangle', vol: 0.15, delay: 0.19 })); },
  yawn(v = 1) { this.tone(330 * v, 0.8, { to: 160 * v, vol: 0.16, attack: 0.2 }); },
  // 每隻怪獸的音調不同：大隻低沉，小隻尖細
  giggle(v = 1) { [0, 4, 2, 5].forEach((n, i) => this.tone(420 * v * 2 ** (n / 12), 0.09, { type: 'triangle', to: 520 * v * 2 ** (n / 12), vol: 0.28, delay: i * 0.1 })); },
  wheee(v = 1) { this.tone(480 * v, 0.5, { type: 'triangle', to: 980 * v, vol: 0.18 }); },

  // 畫畫時依高低位置發出不同音符
  brush(level) {
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    this.tone(262 * 2 ** (scale[clamp(Math.floor(level * 10), 0, 9)] / 12), 0.2, { type: 'triangle', vol: 0.08 });
  },

  say(zh, en) {
    const synth = window.speechSynthesis;
    if (!synth || this.muted) return;
    synth.cancel();
    if (!this.voices.length) this.voices = synth.getVoices();
    const speak = (text, lang) => {
      if (!text) return;
      const u = new SpeechSynthesisUtterance(text);
      const same = this.voices.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(lang.toLowerCase()));
      u.lang = lang; u.pitch = 1.3; u.rate = 0.92;
      if (same.length) u.voice = same[0];
      synth.speak(u);
    };
    speak(zh, 'zh-TW');
    speak(en, 'en-US');
  },
};

if (window.speechSynthesis) {
  speechSynthesis.addEventListener?.('voiceschanged', () => { Sound.voices = speechSynthesis.getVoices(); });
}
addEventListener('pointerdown', () => Sound.unlock(), true);
addEventListener('pointerup', () => Sound.unlock(), true);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  Sound.ac?.suspend().catch(() => {});
  window.speechSynthesis?.cancel();
});
