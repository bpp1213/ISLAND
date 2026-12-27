// 音效由程式即時產生；說話用裝置內建的中文語音
const Sound = (() => {
  let ac, out, buf, muted = false;
  const synth = window.speechSynthesis;
  function unlock() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : .5;
      out.connect(ac.createDynamicsCompressor()).connect(ac.destination);
      buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  const ready = () => ac && !muted && ac.state === 'running';
  function tone(f, dur = .2, { type = 'triangle', vol = .25, to = f, at = 0 } = {}) {
    if (!ready()) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + .05);
  }
  function noise(dur, f, { vol = .25, to = f, at = 0 } = {}) {
    if (!ready()) return;
    const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5, dur + .05);
  }
  const run = (notes, gap, dur, o) => notes.forEach((f, i) => tone(f, dur, { ...o, at: i * gap }));
  const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349];
  const fx = {
    tap: () => tone(620, .07, { to: 760 }),
    tick: () => noise(.04, 2200, { vol: .3 }),
    hop: (i = 0) => tone(SCALE[i % 12] / 2, .16, { to: SCALE[i % 12] / 2 * 1.06 }),
    coin: () => run([1319, 1760], .08, .22, { vol: .16 }),
    pay: () => run([880, 659], .09, .16, { vol: .16 }),
    buy: () => { noise(.08, 700, { vol: .5 }); noise(.08, 700, { vol: .5, at: .16 }); run([523, 659, 784], .09, .25, { vol: .2 }); },
    paper: () => noise(.25, 1800, { to: 4200, vol: .2 }),
    boat: () => { tone(196, .5, { type: 'square', vol: .06 }); tone(247, .5, { type: 'square', vol: .06 }); noise(1.2, 500, { to: 1400, vol: .2, at: .3 }); },
    wind: () => noise(1.3, 400, { to: 1700, vol: .35 }),
    toss: () => tone(420, .3, { to: 1100, vol: .16 }),
    good: () => run([659, 784, 1047], .1, .28, { vol: .2 }),
    soft: () => run([523, 440], .13, .22, { vol: .14 }),
    star: () => run([784, 988, 1175, 1568], .08, .35, { vol: .16 }),
    win: () => { run([523, 659, 784, 1047, 784, 1047, 1319], .13, .4, { vol: .2 }); run([262, 392, 523], .3, .6, { vol: .15 }); },
  };
  let voices = [];
  const load = () => { voices = synth?.getVoices() || []; };
  load(); synth?.addEventListener?.('voiceschanged', load);
  function say(text) {
    if (!synth || muted || !text) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text), find = re => voices.find(v => re.test(v.lang));
    u.lang = 'zh-TW'; u.rate = .95; u.pitch = 1.15; const v = find(/zh[-_]TW/i) || find(/^zh/i); if (v) u.voice = v;
    synth.speak(u);
  }
  for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, unlock, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { ac?.suspend().catch(() => {}); synth?.cancel(); } });
  return { play: (n, a) => fx[n](a), say, hush: () => synth?.cancel(), get muted() { return muted; }, set muted(v) { muted = v; if (out) out.gain.value = v ? 0 : .5; if (v) synth?.cancel(); } };
})();
