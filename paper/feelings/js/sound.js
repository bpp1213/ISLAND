// 音效由程式即時產生；說話用裝置內建的中文語音
const Sound = {
  ac: null, out: null, muted: false, noiseBuffer: null, voices: [], stopTalk: null,

  // 瀏覽器規定要先有觸碰才能發出聲音
  unlock() {
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ac = new AC();
      this.out = this.ac.createGain();
      this.out.gain.value = this.muted ? 0 : 0.5;
      this.out.connect(this.ac.createDynamicsCompressor()).connect(this.ac.destination);
      const len = this.ac.sampleRate;
      this.noiseBuffer = this.ac.createBuffer(1, len, len);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ac.state !== 'running') this.ac.resume().catch(() => {});
  },
  setMuted(on) {
    this.muted = on;
    if (this.out) this.out.gain.value = on ? 0 : 0.5;
    if (on) this.hush();
  },
  get ready() { return this.ac && !this.muted && this.ac.state === 'running'; },

  tone(freq, dur = 0.2, { type = 'sine', vol = 0.3, to = freq, delay = 0, attack = 0.01 } = {}) {
    if (!this.ready) return;
    const t = this.ac.currentTime + delay, osc = this.ac.createOscillator(), gain = this.ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    osc.connect(gain).connect(this.out);
    osc.start(t);
    osc.stop(t + attack + dur + 0.03);
  },
  noise(dur, { freq = 900, to = freq, vol = 0.2, attack = 0.01, q = 0.7 } = {}) {
    if (!this.ready) return;
    const t = this.ac.currentTime, src = this.ac.createBufferSource(), filter = this.ac.createBiquadFilter(), gain = this.ac.createGain();
    src.buffer = this.noiseBuffer; src.loop = true;
    filter.type = 'bandpass'; filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(this.out);
    src.start(t);
    src.stop(t + dur + 0.05);
  },
  notes(list, gap = 0.13, o = {}) { list.forEach((f, i) => this.tone(f, o.dur || 0.35, { type: 'triangle', vol: 0.16, ...o, delay: i * gap })); },

  tap() { this.tone(520, 0.08, { type: 'triangle', to: 680, vol: 0.22 }); },
  hmm() { this.tone(330, 0.22, { type: 'triangle', to: 294, vol: 0.14 }); },     // 選到別的臉：溫和的「嗯？」，不是答錯音效
  yes() { this.notes([523, 659, 784]); },
  calm() { this.notes([392, 523, 659, 784, 1047], 0.16, { dur: 0.6 }); },
  heart() { this.tone(784, 0.16, { vol: 0.14 }); this.tone(1175, 0.24, { vol: 0.14, delay: 0.09 }); },
  step(i) { this.tone([392, 440, 494, 587, 659, 784, 880, 1047][i % 8], 0.35, { type: 'triangle', vol: 0.24 }); },
  jump() { this.tone(240, 0.22, { type: 'triangle', to: 520, vol: 0.14 }); },
  clap() { this.noise(0.13, { freq: 1500, vol: 0.55 }); this.heart(); },
  soft() { this.tone(330, 0.5, { vol: 0.12, attack: 0.1 }); this.tone(494, 0.6, { vol: 0.08, attack: 0.15 }); },
  breathIn() { this.noise(2.4, { freq: 500, to: 1300, vol: 0.09, attack: 1.6 }); },
  breathOut() { this.noise(2.2, { freq: 1200, to: 350, vol: 0.13, attack: 0.3 }); },
  lullaby() { this.notes([659, 784, 659, 784, 659, 523, 587, 523], 0.32, { dur: 0.5, vol: 0.12 }); },

  hush() { const f = this.stopTalk; this.stopTalk = null; window.speechSynthesis?.cancel(); f?.(); },

  // 說完、被打斷，或沒有語音可用時依字數等一下，都會 resolve
  say(text, { pitch = 1.15 } = {}) {
    this.hush();
    return new Promise(resolve => {
      let timer;
      const end = () => { clearTimeout(timer); if (this.stopTalk === end) this.stopTalk = null; resolve(); };
      this.stopTalk = end;
      const synth = window.speechSynthesis;
      if (synth && !this.voices.length) this.voices = synth.getVoices();
      const tag = v => v.lang.replace('_', '-').toLowerCase();
      const voice = this.voices.find(v => tag(v) === 'zh-tw') || this.voices.find(v => /^(zh|cmn)/.test(tag(v)) && !/hk|yue/.test(tag(v)));
      if (this.muted || !synth || !voice) { timer = setTimeout(end, 500 + text.length * 170); return; }
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-TW'; u.voice = voice; u.pitch = pitch; u.rate = 0.88;
      u.onend = u.onerror = () => { if (this.stopTalk === end) end(); };
      synth.speak(u);
      timer = setTimeout(end, 2500 + text.length * 420); // 有些裝置不會回報說完了
    });
  },
};
window.speechSynthesis?.addEventListener?.('voiceschanged', () => { Sound.voices = speechSynthesis.getVoices(); });
for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, () => Sound.unlock(), true);
document.addEventListener('visibilitychange', () => { if (document.hidden) { Sound.ac?.suspend().catch(() => {}); Sound.hush(); } });
