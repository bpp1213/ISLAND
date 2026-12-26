// 樂器全部即時合成，不需要音檔；說話用裝置內建的語音。
const Sound = (() => {
  let ctx, master, music, noise, muted = false;
  const LOUD = .48; // 六隻一起演奏也不會破音
  const plucks = new Map();
  const hz = midi => 440 * 2 ** ((midi - 69) / 12);

  function start() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return true; }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    ctx = new Context();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14; limiter.ratio.value = 5;
    master = ctx.createGain(); music = ctx.createGain();
    master.gain.value = muted ? 0 : LOUD;
    music.connect(master).connect(limiter).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 先把撥弦的音做好，演奏時才不會卡
    for (const c of Object.values(CHORDS)) { c.notes.forEach(n => pluckBuffer(n)); pluckBuffer(c.bass); pluckBuffer(c.fifth); }
    ctx.resume();
    return true;
  }
  const now = () => ctx.currentTime;
  // 使用者此刻「聽到」的時間，比排程時間晚一點
  const heard = () => ctx.currentTime - Math.min(.25, ctx.outputLatency || ctx.baseLatency || 0);

  function env(at, vol, len, attack = .005, out = music) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(.0002, vol), at + attack);
    g.gain.exponentialRampToValueAtTime(.0001, at + len);
    g.connect(out);
    return g;
  }
  function osc(at, freq, vol, len, type = 'sine', to, attack) {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + len * .6);
    o.connect(env(at, vol, len, attack)); o.start(at); o.stop(at + len + .02);
  }
  function hiss(at, vol, len, freq, type = 'bandpass', attack) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq;
    s.connect(f).connect(env(at, vol, len, attack)); s.start(at, Math.random() * .8); s.stop(at + len + .02);
  }
  // Karplus-Strong 撥弦
  function pluckBuffer(midi) {
    if (plucks.has(midi)) return plucks.get(midi);
    const rate = ctx.sampleRate, n = Math.floor(rate * 1.4), period = Math.round(rate / hz(midi));
    const b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < period; i++) { last = last * .5 + (Math.random() * 2 - 1) * .5; d[i] = last; }
    for (let i = period; i < n; i++) d[i] = .4975 * (d[i - period] + d[Math.max(0, i - period - 1)]);
    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
    for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / (rate * .1)) / peak;
    plucks.set(midi, b);
    return b;
  }
  function pluck(at, midi, vol) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = pluckBuffer(midi); g.gain.value = vol;
    s.playbackRate.value = hz(midi) * (Math.round(ctx.sampleRate / hz(midi)) + .5) / ctx.sampleRate; // 補回取整數造成的走音
    s.connect(g).connect(music); s.start(at);
  }

  const instruments = {
    bear(at, { vol }) {
      osc(at, 170, .85 * vol, .38, 'sine', 58);
      osc(at, 210, .25 * vol, .16, 'triangle', 90);
      hiss(at, .3 * vol, .05, 900);
    },
    rabbit(at, { vol }) { hiss(at, .2 * vol, .09, 6200, 'highpass', .02); hiss(at + .03, .1 * vol, .06, 4200, 'bandpass', .01); },
    cat(at, { midi, vol }) {
      osc(at, hz(midi), .34 * vol, .75);
      osc(at, hz(midi) * 3.93, .11 * vol, .22);
      osc(at, hz(midi) * 9.2, .035 * vol, .07);
    },
    elephant(at, { midi, dur, vol }, beat) {
      const len = Math.max(.28, dur * beat * .92), o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), wob = ctx.createOscillator(), depth = ctx.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; o.frequency.setValueAtTime(hz(midi) * .97, at); o.frequency.linearRampToValueAtTime(hz(midi), at + .05); o2.frequency.value = hz(midi);
      wob.frequency.value = 5.5; depth.gain.setValueAtTime(0, at); depth.gain.linearRampToValueAtTime(hz(midi) * .008, at + .35); wob.connect(depth); depth.connect(o.frequency);
      f.type = 'lowpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(400, at); f.frequency.linearRampToValueAtTime(2300, at + .06); f.frequency.linearRampToValueAtTime(1300, at + len);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.12 * vol, at + .04); g.gain.setValueAtTime(.1 * vol, at + len - .07); g.gain.linearRampToValueAtTime(0, at + len);
      const thin = ctx.createGain(); thin.gain.value = .25;
      o.connect(f); o2.connect(thin).connect(f); f.connect(g).connect(music);
      for (const x of [o, o2, wob]) { x.start(at); x.stop(at + len + .02); }
    },
    frog(at, { midi, vol }) { pluck(at, midi, .62 * vol); osc(at, hz(midi), .3 * vol, .6, 'triangle'); },
    fox(at, { chord, vol }) { chord.forEach((n, i) => pluck(at + i * .014, n, .2 * vol)); },
  };
  // 沒有動物醒著時，仍有小小的音樂盒帶著旋律
  function box(at, midi, vol) { osc(at, hz(midi + 12), .07 * vol, .7); osc(at, hz(midi + 24), .022 * vol, .35); }
  const fx = {
    stick(at, hi) { osc(at, hi ? 1900 : 1500, .2, .06, 'triangle'); hiss(at, .16, .03, 2600); },
    sparkle(at) { [84, 88, 91].forEach((n, i) => osc(at + i * .05, hz(n), .1, .35)); },
    party(at) { [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => osc(at + i * .09, hz(n), .16, .45, 'triangle')); },
    peep(at, n) { const f = [1500, 340, 1100, 420, 560][n % 5]; osc(at, f, .16, .1, 'triangle', f * 1.5); osc(at + .12, f * 1.1, .16, .14, 'triangle', f * 1.6); },
    clap(at) { for (let i = 0; i < 70; i++) { const t = Math.random() ** .8 * 3; hiss(at + t, .11 * (1 - t / 3.6), .035, 1100 + Math.random() * 1400); } },
  };

  const speech = window.speechSynthesis;
  let back;
  function say(text, done) {
    clearTimeout(back);
    if (muted || !speech) return;
    speech.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = speech.getVoices(), tag = v => v.lang.replace('_', '-');
    u.lang = 'zh-TW'; u.rate = .92; u.pitch = 1.2;
    u.voice = voices.find(v => tag(v) === 'zh-TW') || voices.find(v => tag(v).startsWith('zh')) || null;
    // 說話時音樂小聲一點
    const level = v => { if (ctx) music.gain.setTargetAtTime(v, ctx.currentTime, .08); };
    const restore = () => { clearTimeout(back); level(1); };
    level(.35); back = setTimeout(restore, 1200 + text.length * 260);
    u.onend = restore;
    speech.speak(u);
  }
  function setMuted(v) { muted = v; if (master) master.gain.setTargetAtTime(v ? 0 : LOUD, ctx.currentTime, .02); if (v && speech) speech.cancel(); }
  function pause(v) { if (v && speech) speech.cancel(); if (ctx) { if (v) ctx.suspend(); else ctx.resume(); } }
  // 結束一場時把還排在後面的聲音收掉
  function fade() { if (!ctx) return; const old = music; music = ctx.createGain(); music.connect(master); old.gain.setTargetAtTime(0, ctx.currentTime, .05); setTimeout(() => old.disconnect(), 600); }

  return { start, now, heard, play: (who, at, n, beat) => instruments[who](at, n, beat), box, fx, say, setMuted, pause, fade, get ready() { return !!ctx; } };
})();
