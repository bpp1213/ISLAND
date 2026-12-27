// 音效即時合成；說話先用錄好的聲音，少了錄音才用裝置內建的語音。
const Sound = (() => {
  let ctx, master, muted = false, turn = 0, playing = null;
  const packs = new Map();  // 名字 -> { index, bytes, buffer }，錄音檔是 audio/<名字>.js，直接點開網頁也讀得到
  const loading = new Map();

  window.VOICE = (name, index, base64) => { packs.set(name, { index, bytes: Uint8Array.from(atob(base64), c => c.charCodeAt(0)).buffer }); };
  function load(name) {
    if (!loading.has(name)) loading.set(name, new Promise(done => {
      const s = document.createElement('script');
      s.src = `audio/${name}.js`;
      s.onload = s.onerror = done;
      document.head.append(s);
    }));
    return loading.get(name);
  }
  async function clip(id) {
    const [, , name] = LINES[id];
    await load(name);
    const pack = packs.get(name);
    if (!pack || !ctx) return null;
    pack.buffer ||= ctx.decodeAudioData(pack.bytes).catch(() => null);
    const buffer = await pack.buffer;
    return buffer && [buffer, ...pack.index[id]];
  }

  // 瀏覽器規定要先有觸碰才能發出聲音
  function unlock() {
    if (!ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPad 關靜音鍵也聽得到
      ctx = new Context();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function tone(freq, { delay = 0, length = 0.3, volume = 0.13, type = 'triangle', to = freq } = {}) {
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
  const effects = {
    pick: () => tone(520, { length: 0.1, to: 760 }),
    back: () => tone(520, { length: 0.18, to: 300, volume: 0.09 }),
    plop: () => { tone(300, { length: 0.12, to: 900, type: 'sine', volume: 0.2 }); [620, 840, 700].forEach((f, i) => tone(f, { delay: 0.2 + i * 0.13, length: 0.1, to: f * 1.5, type: 'sine', volume: 0.06 })); },
    wash: () => [900, 700, 1000, 640, 860].forEach((f, i) => tone(f, { delay: i * 0.09, length: 0.12, to: f * 1.6, type: 'sine', volume: 0.07 })),
    magic: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, { delay: i * 0.08, length: 0.5, type: 'sine', volume: 0.1 })),
    door: () => { tone(1047, { length: 0.5, type: 'sine' }); tone(784, { delay: 0.2, length: 0.6, type: 'sine' }); },
    cheer: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, { delay: i * 0.12, length: 0.4 })),
  };

  const speech = window.speechSynthesis, spoken = new Set(); // 留住正在唸的句子，免得被提早回收
  function device(id) {
    const [lang, text] = LINES[id], longest = 900 + text.length * (lang === 'zh' ? 320 : 110);
    if (!speech) return wait(longest / 2);
    return new Promise(done => {
      const u = new SpeechSynthesisUtterance(text), code = lang === 'zh' ? 'zh-TW' : 'en-US';
      const voices = speech.getVoices().map(v => [v, v.lang.replace('_', '-')]);
      const voice = voices.find(([, l]) => l === code) || voices.find(([, l]) => l.startsWith(lang));
      Object.assign(u, { lang: code, rate: 0.85, pitch: 1.1 }, voice && { voice: voice[0] });
      spoken.add(u);
      const end = () => { clearTimeout(timer); spoken.delete(u); done(); }, timer = setTimeout(end, longest);
      u.onend = u.onerror = end;
      speech.speak(u);
    });
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function play([buffer, start, length]) {
    return new Promise(done => {
      const s = ctx.createBufferSource();
      s.buffer = buffer;
      s.connect(master);
      const end = () => { clearTimeout(timer); done(); }, timer = setTimeout(end, length * 1000 + 400); // 聲音被系統暫停時，流程也不會卡住
      s.onended = end;
      s.start(0, start, length);
      playing = s;
    });
  }
  function hush() {
    turn++;
    if (playing) { try { playing.stop(); } catch { /* 已經停了 */ } playing = null; }
    if (speech) speech.cancel();
  }
  // 依序說幾句話，新的話會打斷舊的。全部說完（或被打斷）時完成
  async function say(...ids) {
    hush();
    const mine = turn;
    for (const id of ids) {
      if (mine !== turn) return;
      if (muted) { await wait(700); continue; }
      const c = await clip(id);
      if (mine !== turn) return;
      await (c ? play(c) : device(id));
    }
  }
  function setMuted(on) {
    muted = on;
    if (master) master.gain.value = on ? 0 : 1;
    if (on) hush();
  }

  if (speech) speech.getVoices();
  addEventListener('pointerdown', unlock, true);
  addEventListener('pointerup', unlock, true);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    hush();
    if (ctx) ctx.suspend().catch(() => {});
  });
  return { say, hush, load, setMuted, play: name => effects[name](), note: i => tone([523, 587, 659, 784, 880, 1047][i % 6], { length: 0.2, volume: 0.05 }) };
})();
