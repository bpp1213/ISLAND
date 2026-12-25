// 聲音全部即時合成，不需要音檔；說話用裝置內建的語音。
const Sound = (() => {
  let ctx, master, noise;
  let muted = false;

  function start() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    ctx.resume();
  }

  function envelope(at, volume, length) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(volume, at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(master);
    return g;
  }
  function tone(freq, { delay = 0, length = 0.3, volume = 0.3, type = 'triangle', slide = 1 } = {}) {
    if (!ctx) return;
    const at = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    o.frequency.exponentialRampToValueAtTime(freq * slide, at + length);
    o.connect(envelope(at, volume, length));
    o.start(at);
    o.stop(at + length);
  }
  function hiss(length, volume, frequency) {
    if (!ctx) return;
    const at = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    source.connect(filter).connect(envelope(at, volume, length));
    source.start(at, Math.random() * 0.5, length);
  }

  // 小星星（公有領域）：鋪一格軌、開過一格，都會往下彈一個音
  const TUNE = [0, 0, 7, 7, 9, 9, 7, 5, 5, 4, 4, 2, 2, 0, 7, 7, 5, 5, 4, 4, 2, 7, 7, 5, 5, 4, 4, 2];
  const pitch = semitone => 392 * 2 ** (semitone / 12);
  const note = i => tone(pitch(TUNE[i % TUNE.length]), { length: 0.5, volume: 0.28 });

  const effects = {
    whistle() {
      [622, 740, 932].forEach(f => {
        tone(f, { length: 0.25, volume: 0.13, type: 'square' });
        tone(f, { delay: 0.3, length: 0.65, volume: 0.13, type: 'square', slide: 0.97 });
      });
      hiss(0.8, 0.12, 2400);
    },
    light() { tone(880, { length: 0.15 }); tone(1319, { delay: 0.09, length: 0.5 }); },
    hop() { tone(330, { length: 0.25, slide: 2.4, volume: 0.35 }); },
    pop() { tone(700, { length: 0.12, slide: 2, volume: 0.35 }); },
    nope() { tone(247, { length: 0.16, volume: 0.22 }); tone(208, { delay: 0.13, length: 0.22, volume: 0.22 }); },
    fix() { hiss(0.08, 0.5, 1200); tone(523, { delay: 0.05, length: 0.2 }); tone(784, { delay: 0.16, length: 0.4 }); },
    undo() { tone(500, { length: 0.12, slide: 0.7, volume: 0.2 }); },
    chug() { hiss(0.09, 0.14, 700); },
    cheer() {
      [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => tone(pitch(n), { delay: i * 0.13, length: 0.45, volume: 0.3 }));
    },
  };
  const play = name => { if (ctx) effects[name](); };

  const speech = window.speechSynthesis;
  function voiceFor(lang) {
    const voices = speech.getVoices().map(v => [v, v.lang.replace('_', '-')]);
    return (voices.find(([, l]) => l === lang) || voices.find(([, l]) => l.startsWith(lang.slice(0, 2))) || [])[0];
  }
  // 新的話會打斷舊的，才不會越積越多。english 會接在中文後面唸
  function say(text, english) {
    if (muted || !speech) return;
    speech.cancel();
    [[text, 'zh-TW'], [english, 'en-US']].forEach(([words, lang]) => {
      if (!words) return;
      const u = new SpeechSynthesisUtterance(words);
      u.lang = lang;
      const voice = voiceFor(lang);
      if (voice) u.voice = voice;
      u.rate = 0.9;
      u.pitch = 1.15;
      speech.speak(u);
    });
  }

  function setMuted(value) {
    muted = value;
    if (master) master.gain.value = muted ? 0 : 0.6;
    if (muted && speech) speech.cancel();
  }
  const hush = () => { if (speech) speech.cancel(); };

  return { start, play, note, say, setMuted, hush };
})();
