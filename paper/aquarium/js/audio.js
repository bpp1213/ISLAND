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
  bubble() { this.tone(rand(380, 620), 0.1, { to: rand(900, 1400), vol: 0.13 }); },
  chomp() { this.noise(0.08, { freq: 1100, vol: 0.4, q: 2 }); this.tone(300, 0.07, { to: 520, vol: 0.16, delay: 0.05 }); },
  splash() { this.noise(0.6, { freq: 2600, to: 400, vol: 0.45, q: 0.6 }); this.tone(500, 0.2, { to: 1100, vol: 0.12, delay: 0.25 }); },
  wipe() { this.noise(0.12, { freq: rand(1500, 2300), vol: 0.14, q: 1.5 }); },
  shine() { [1319, 1760, 2217].forEach((f, i) => this.tone(f, 0.3, { vol: 0.1, delay: i * 0.07 })); },
  puff() { this.tone(160, 0.45, { type: 'triangle', to: 420, vol: 0.32 }); },
  whoosh() { this.noise(0.5, { freq: 500, to: 1900, vol: 0.3, q: 0.7 }); },
  heart() { this.tone(880, 0.16, { vol: 0.14 }); this.tone(1318, 0.24, { vol: 0.14, delay: 0.09 }); },
  whale() { this.tone(150, 1.3, { to: 260, vol: 0.16, attack: 0.3 }); this.tone(260, 1.1, { to: 130, vol: 0.14, delay: 1.2, attack: 0.2 }); },
  magic() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.15, delay: i * 0.13 })); },
  tada() { [523, 659, 784].forEach(f => this.tone(f, 0.16, { type: 'triangle', vol: 0.18 })); [587, 740, 880, 1175].forEach(f => this.tone(f, 0.7, { type: 'triangle', vol: 0.15, delay: 0.19 })); },
  yawn() { this.tone(330, 0.8, { to: 160, vol: 0.16, attack: 0.2 }); },
  // 每條魚的音調不同：大隻低沉，小隻尖細
  giggle(v = 1) { [0, 4, 2, 5].forEach((n, i) => this.tone(420 * v * 2 ** (n / 12), 0.09, { type: 'triangle', to: 520 * v * 2 ** (n / 12), vol: 0.25, delay: i * 0.1 })); },
  // 輕輕的背景音：五聲音階，像水裡的音樂盒
  chime(night) { this.tone((night ? 262 : 392) * 2 ** (pick([0, 2, 4, 7, 9, 12]) / 12), 1.4, { vol: 0.045, attack: 0.03 }); },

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
