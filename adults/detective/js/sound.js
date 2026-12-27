// 所有聲音都在瀏覽器裡合成，沒有音檔。
const Sound = (() => {
  let ac, rain, on = true;
  const boot = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac } catch { return null } };
  const tone = (f, t, d, v, type = 'sine') => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .05) };
  const noise = (t, d, v, f) => { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length); n.buffer = b; const q = ac.createBiquadFilter(), g = ac.createGain(); q.type = 'bandpass'; q.frequency.value = f; g.gain.value = v; n.connect(q).connect(g).connect(ac.destination); n.start(t) };
  const play = {
    tap: t => noise(t, .05, .12, 2400), paper: t => noise(t, .16, .22, 1500),
    clue: t => { tone(660, t, .3, .07, 'triangle'); tone(990, t + .11, .5, .07, 'triangle') },
    hit: t => { noise(t, .3, .5, 260); tone(98, t, .7, .22, 'sawtooth'); tone(147, t + .02, .7, .12, 'sawtooth') },
    miss: t => { tone(196, t, .25, .1, 'triangle'); tone(155, t + .16, .4, .1, 'triangle') },
    win: t => [392, 494, 587, 784].forEach((f, i) => tone(f, t + i * .16, 1, .08, 'triangle')),
    dong: t => { tone(294, t, 1.6, .17); tone(588 * 1.19, t, 1, .06); tone(1180, t, .4, .03) } };
  function startRain() {
    if (rain || !ac) return; const len = ac.sampleRate * 3, b = ac.createBuffer(1, len, ac.sampleRate), a = b.getChannelData(0); let p = 0;
    for (let i = 0; i < len; i++) { p = p * .93 + (Math.random() * 2 - 1) * .07; a[i] = p * 2.4 }
    for (let i = 0; i < 4000; i++) a[i] = a[i] * i / 4000 + a[len - 4000 + i] * (1 - i / 4000);
    const n = ac.createBufferSource(); n.buffer = b; n.loop = true; n.loopEnd = 3 - 4000 / ac.sampleRate; rain = ac.createGain(); rain.gain.value = 0; rain.gain.linearRampToValueAtTime(.09, ac.currentTime + 2); n.connect(rain).connect(ac.destination); n.start() }
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : on && ac.resume() });
  return { fx(k) { if (on && boot()) { startRain(); play[k](ac.currentTime + .01) } },
    set(v) { on = v; if (!v && ac) { ac.suspend() } else if (v) boot() }, get on() { return on } };
})();
