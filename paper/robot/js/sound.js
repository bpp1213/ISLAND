// 音效即時合成，不需要音檔；說話用裝置內建的語音。
const Sound = (() => {
  let ctx, master, muted = false, talk = 0;
  const speech = window.speechSynthesis;
  const spoken = new Set(); // 留住正在唸的句子，有些瀏覽器會提早回收，結束事件就不來了

  // 瀏覽器規定要先有觸碰才能發出聲音
  function unlock() {
    if (!ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      ctx = new Context();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.55;
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function tone(freq, { delay = 0, length = 0.3, volume = 0.25, type = 'triangle', to = freq } = {}) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const at = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    o.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(volume, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(master);
    o.start(at);
    o.stop(at + length);
  }
  const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
  const effects = {
    card: () => tone(520, { length: 0.1, to: 760 }),
    back: () => tone(520, { length: 0.18, to: 300, volume: 0.18 }),
    sticker: () => { tone(880, { length: 0.12 }); tone(1175, { delay: 0.09, length: 0.2 }); },
    go: () => [392, 523, 784].forEach((f, i) => tone(f, { delay: i * 0.09, length: 0.18, type: 'square', volume: 0.1 })),
    pick: () => [1047, 1319, 1568].forEach((f, i) => tone(f, { delay: i * 0.07, length: 0.25, type: 'sine' })),
    bump: () => { tone(180, { length: 0.22, to: 70, type: 'square', volume: 0.16 }); tone(700, { delay: 0.2, length: 0.4, to: 320, volume: 0.14 }); },
    press: () => tone(300, { length: 0.12, to: 200, type: 'square', volume: 0.12 }),
    door: () => [330, 415, 494, 659].forEach((f, i) => tone(f, { delay: 0.12 + i * 0.08, length: 0.22 })),
    hole: () => tone(300, { length: 0.45, to: 1500, type: 'sine', volume: 0.2 }),
    round: () => tone(660, { length: 0.16, to: 990, type: 'sine', volume: 0.18 }),
    hmm: () => { tone(392, { length: 0.18, volume: 0.18 }); tone(330, { delay: 0.17, length: 0.25, volume: 0.18 }); },
    cheer: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, { delay: i * 0.12, length: 0.4 })),
  };

  function voiceFor(lang) {
    const voices = speech.getVoices().map(v => [v, v.lang.replace('_', '-')]);
    return (voices.find(([, l]) => l === lang) || voices.find(([, l]) => l.startsWith(lang.slice(0, 2))) || [])[0];
  }
  // 新的話會打斷舊的。回傳的 Promise 在唸完時完成；沒有語音也會依字數等一下，流程不會卡住
  function say(text, { pitch = 1.35, en } = {}) {
    const turn = ++talk;
    const longest = 900 + (text.length + (en ? en.length / 2 : 0)) * 330;
    if (muted || !speech) return new Promise(r => setTimeout(r, Math.min(2600, longest / 2)));
    speech.cancel();
    spoken.clear();
    return new Promise(resolve => {
      const parts = [[text, 'zh-TW'], [en, 'en-US']].filter(([words]) => words);
      const timer = setTimeout(resolve, longest);
      parts.forEach(([words, lang], i) => {
        const u = new SpeechSynthesisUtterance(words);
        u.lang = lang;
        u.rate = 0.9;
        u.pitch = pitch;
        const voice = voiceFor(lang);
        if (voice) u.voice = voice;
        const done = () => { spoken.delete(u); if (i === parts.length - 1 && turn === talk) { clearTimeout(timer); setTimeout(resolve, 150); } };
        u.onend = done;
        u.onerror = done;
        spoken.add(u);
        speech.speak(u);
      });
    });
  }
  const hush = () => { talk++; if (speech) speech.cancel(); };
  function setMuted(on) {
    muted = on;
    if (master) master.gain.value = on ? 0 : 0.55;
    if (on) hush();
  }

  if (speech) speech.getVoices(); // 先叫一次，語音清單才會開始載入
  addEventListener('pointerdown', unlock, true);
  addEventListener('pointerup', unlock, true);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    hush();
    if (ctx) ctx.suspend().catch(() => {});
  });
  return { say, hush, setMuted, play: name => effects[name](), note: i => tone(SCALE[i % SCALE.length], { length: 0.45 }) };
})();
