// 樂譜與純邏輯，不碰畫面和聲音，方便測試。三首都是公有領域的傳統旋律。
// 旋律寫成「音高:拍數」，沒寫拍數就是一拍；和弦每兩拍一個。
const NOTE = { G4: 67, A4: 69, B4: 71, C5: 72, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81 };
const CHORDS = {
  C: { bass: 48, fifth: 55, notes: [60, 64, 67, 72] },
  F: { bass: 53, fifth: 48, notes: [60, 65, 69, 72] },
  G: { bass: 55, fifth: 50, notes: [59, 62, 67, 71] },
};
const SONGS = [
  {
    id: 'star', name: '小星星', bpm: 100, repeat: 2,
    melody: `C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2
      G5 G5 F5 F5 E5 E5 D5:2 G5 G5 F5 F5 E5 E5 D5:2
      C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2`,
    chords: 'C C F C F C G C  C F C G C F C G  C C F C F C G C',
  },
  {
    id: 'tiger', name: '兩隻老虎', bpm: 112, repeat: 3,
    melody: `C5 D5 E5 C5 C5 D5 E5 C5 E5 F5 G5:2 E5 F5 G5:2
      G5:.5 A5:.5 G5:.5 F5:.5 E5 C5 G5:.5 A5:.5 G5:.5 F5:.5 E5 C5 C5 G4 C5:2 C5 G4 C5:2`,
    chords: 'C C C C C C C C  C C C C C C C C',
  },
  {
    id: 'bee', name: '小蜜蜂', bpm: 120, repeat: 2,
    melody: `G5 E5 E5:2 F5 D5 D5:2 C5 D5 E5 F5 G5 G5 G5:2
      G5 E5 E5:2 F5 D5 D5:2 C5 E5 G5 G5 E5:4
      D5 D5 D5 D5 D5 E5 F5:2 E5 E5 E5 E5 E5 F5 G5:2
      G5 E5 E5:2 F5 D5 D5:2 C5 E5 G5 G5 C5:4`,
    chords: 'C C G G C G C C  C C G G C G C C  G G G G C C C C  C C G G C G C C',
  },
];
const ANIMALS = ['elephant', 'bear', 'frog', 'rabbit', 'cat', 'fox'];

// 展開成半拍一格：{ midi, dur, chord }
function compile(song) {
  const once = [], chords = song.chords.trim().split(/\s+/);
  for (const word of song.melody.trim().split(/\s+/)) {
    const [name, len] = word.split(':'), dur = len ? Number(len) : 1;
    once.push({ midi: NOTE[name], dur });
    for (let i = 1; i < dur * 2; i++) once.push({});
  }
  once.forEach((s, i) => { s.chord = chords[Math.floor(i / 4)]; });
  return Array.from({ length: song.repeat }, () => once).flat();
}
// 象吹的和聲：旋律下面最近的和弦音
const harmony = (midi, chord) => Math.max(...CHORDS[chord].notes.filter(n => n < midi));

// 某隻動物在某一格要不要出聲，回傳要彈的音（音高, 長度拍數, 強弱）
function part(who, step, i) {
  const p = i % 8, c = CHORDS[step.chord];
  switch (who) {
    case 'cat': return step.midi ? { midi: step.midi, dur: step.dur, vol: 1 } : null;
    case 'elephant': return step.midi && (p === 0 || p === 4) ? { midi: harmony(step.midi, step.chord), dur: Math.max(1.5, step.dur), vol: .8 } : null;
    case 'bear': return p === 0 ? { vol: 1 } : p === 4 ? { vol: .85 } : p === 6 ? { vol: .45 } : null;
    case 'rabbit': return { vol: p === 2 || p === 6 ? 1 : .45 };
    case 'frog': return p === 0 ? { midi: c.bass, dur: 1.6, vol: 1 } : p === 4 ? { midi: c.fifth, dur: 1.6, vol: .85 } : null;
    case 'fox': return p === 2 || p === 6 ? { chord: c.notes, dur: 1, vol: 1 } : p === 7 ? { chord: c.notes, dur: .5, vol: .55 } : null;
  }
  return null;
}

// 跟著星星：連續點中會跳快一點，連續沒點到就放慢。沒有失敗，只有快慢
const WINDOW = .3;
const PACE = [4, 2];
const onBeat = offset => Math.abs(offset) <= WINDOW;
function pace(state, hit) {
  const run = hit ? Math.max(0, state.run) + 1 : Math.min(0, state.run) - 1;
  if (run >= 4) return { level: Math.min(PACE.length - 1, state.level + 1), run: 0 };
  if (run <= -3) return { level: Math.max(0, state.level - 1), run: 0 };
  return { level: state.level, run };
}

if (typeof module !== 'undefined') module.exports = { SONGS, ANIMALS, CHORDS, compile, part, harmony, onBeat, pace, PACE, WINDOW };
