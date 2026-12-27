// 把 Game repo 裡的小朋友遊戲搬進 paper/：node tools/import-paper.mjs <Game 資料夾> [遊戲…]
// 遊戲本身在 Game repo 修改，改完再執行一次。這裡只接上跟剪紙島說話的訊號（paper/bridge.js）、把進度改成每個孩子分開存、拿掉通往其他選單的連結。
// 每一條替換都要剛好找到一處，Game 那邊改了寫法就會停下來，不會默默漏接。
// 早餐店、小火車、畫畫怪獸是最早手動接的，不從這裡搬。
import fs from 'node:fs';
import path from 'node:path';

const from = process.argv[2], only = process.argv.slice(3);
if (!from || !fs.existsSync(path.join(from, 'breakfast/index.html'))) { console.error('用法：node tools/import-paper.mjs <Game 資料夾> [遊戲…]'); process.exit(1); }
const to = path.join(import.meta.dirname, '../paper');

const mute = name => [[`localStorage.getItem('${name}.mute')`, `localStorage.getItem(Isle.key('${name}.mute'))`], [`localStorage.setItem('${name}.mute'`, `localStorage.setItem(Isle.key('${name}.mute')`]];
const back = "  if (/\\/adults\\//.test(document.referrer)) $('allGames').href = '../adults/index.html'; // 從大人選單來的，就回大人選單\n";
const HOOKS = {
  runner: {
    'js/sound.js': mute('runner'),
    // 快跑沒有終點：鑰匙時間到了，就在 200 公尺外的下一座牌樓設終點，街景照樣輪流
    'js/logic.js': [["return m.goal ? Math.min(i, ZONES - 1)", "return m.goal && !m.loop ? Math.min(i, ZONES - 1)"]],
    'js/main.js': [
      ["KEY = 'runner.v1'", "KEY = Isle.key('runner')"],
      ['    attract(); show(\'home\');', '    Isle.rest(); attract(); show(\'home\');'],
      ['const start = mode => { s =', 'const start = mode => { Isle.start(); s ='],
      ["  const finish = won => {\n", "  Isle.onLast(() => { if (!s || s.attract || s.over || s.m.goal) return; s.m = { ...s.m, loop: true, goal: Math.ceil((s.z + 200) / s.m.zone) * s.m.zone }; say('最後一段路', '跑到下一座牌樓就到家'); });\n  const finish = won => {\n"],
      ["    save(); Sound.music(false); Sound.play(won", "    if (won || far >= 400) Isle.done(); // 快跑要跑一段才有貼紙，不會一直撞一直拿\n    save(); Sound.music(false); Sound.play(won"],
      ["if (state === 'ending') { show('end');", "if (state === 'ending') { Isle.rest(); show('end');"],
      ["  $('allGames').hidden = !/\\/runner(\\/|$)/.test(location.pathname); // 單獨發布時沒有選單，連結就不顯示\n" + back, ''],
    ],
  },
  blocks: {
    'js/sound.js': mute('blocks'),
    'js/main.js': [
      ["KEY = 'blocks.v1'", "KEY = Isle.key('blocks')"],
      // 挑戰最高分沒有終點，隨時有存：手上三塊放完就算一段。小小孩開完派對、關卡過關才算一關
      ["    g = !again && data.games[mode] || fresh(mode);\n", "    g = !again && data.games[mode] || fresh(mode);\n    mode === 'classic' ? Isle.rest() : Isle.start();\n"],
      ["  const drop = (i, x, y) => {\n", "  const drop = (i, x, y) => {\n    Isle.start();\n"],
      ["    $('say').textContent = say;\n    hud(); save();\n", "    $('say').textContent = say;\n    hud(); save();\n    if (g.mode === 'classic' && g.tray.every(q => q)) Isle.rest();\n"],
      ["['重新開始', () => {\n    if (!g.pieces)", "...(Isle.last ? [] : [['重新開始', () => {\n    if (!g.pieces)"],
      ["['重新開始', () => start(g.mode, true)]]);\n  }]]);", "['重新開始', () => start(g.mode, true)]]);\n  }]])]);"],
      ["Sound.play('win'); Board.party();\n", "Sound.play('win'); Board.party(); Isle.done(); Isle.rest();\n"],
      ["    hud(); save();\n    const game = g;\n", "    if ((win || !g.level && g.pieces >= 12) && !g.paid) { g.paid = true; Isle.done(); } // 復原後再結束，不會重複拿貼紙\n    hud(); save(); Isle.rest();\n    const game = g;\n"],
      ["    if (playing) start(at", "    if (!playing) Isle.rest();\n    if (playing) start(at"],
      ["  if (/\\/blocks(\\/|$)/.test(location.pathname)) { // 單獨發布時沒有選單，連結就不顯示\n    $('allGames').hidden = false;\n    if (/\\/adults\\//.test(document.referrer)) $('allGames').href = '../adults/index.html';\n  }\n", ''],
    ],
  },
  fruit: {
    'js/sound.js': mute('fruit'),
    'js/main.js': [
      ["KEY = 'fruit.save'", "KEY = Isle.key('fruit')"],
      ['easy: false, seen', 'easy: true, seen'], // 孩子預設不限步數，要挑戰可以自己切換
      ["  const hasMenu = /\\/fruit(\\/|$)/.test(location.pathname); // 單獨發布時沒有大人選單，連結就不顯示\n" + back, ''],
      [" $('allGames').hidden = !(hasMenu && p === 'home');", ''],
      ["    if (p !== 'game') { live++;", "    if (p !== 'game') { Isle.rest(); live++;"],
      ["level = n; show('game');", "level = n; Isle.start(); show('game');"],
      ['    store(); setArm(null); // 先存檔', '    Isle.done(); store(); setArm(null); // 先存檔'],
      ["'回冰果室'; $('win').showModal();", "'回冰果室'; Isle.rest(); $('win').showModal();"],
      ["    $('lose').showModal();", "    Isle.rest(); $('lose').showModal();"],
      ["$('lose').close(); gave = true;", "$('lose').close(); Isle.start(); gave = true;"],
    ],
  },
  party: {
    'js/sound.js': mute('party'),
    'js/main.js': [
      ["localStorage.setItem('party.' + k,", "localStorage.setItem(Isle.key('party') + '.' + k,"],
      ["localStorage.getItem('party.' + k)", "localStorage.getItem(Isle.key('party') + '.' + k)"],
      ["['kid', 'baby', 'adult', 'adult']);", "['kid', 'baby', 'bot', 'bot']);"], // 孩子的平板上，沒人坐的位子先給電腦
      ["function goHome() { phase", "function goHome() { Isle.rest(); phase"],
      ["function goSeats() { phase", "function goSeats() { Isle.rest(); phase"],
      ["  function prepare() {\n", "  function prepare() {\n    Isle.start();\n"],
      ["    show('result'); Sound.play('big');", "    if (single) { Isle.done(); Isle.rest(); }\n    show('result'); Sound.play('big');"],
      ["    show('final'); Sound.play('big');", "    Isle.done(); Isle.rest();\n    show('final'); Sound.play('big');"],
      ["  $('allGames').hidden = !/\\/party(\\/|$)/.test(location.pathname); // 單獨發布時沒有選單\n" + back + "  $('turnBack').hidden = $('allGames').hidden; $('turnBack').href = $('allGames').href;\n", ''],
    ],
    'index.html': [['<a id="turnBack" href="../index.html" hidden>所有遊戲</a>', '']],
  },
  band: {
    'js/main.js': [
      ["  mode = which;\n", "  mode = which; Isle.start();\n"],
      ["  show = null; go('rest');\n", "  show = null; go('rest'); Isle.done(); Isle.rest();\n"],
      ["if (!show || i === show.n && !show.clapped) return;", "if (!show || i === show.n && !show.clapped || Isle.last && i <= show.n) return;"], // 最後一場只能往下一首，不能繞回去
      ["Sound.fade(); show = null; go('title');", "Isle.rest(); Sound.fade(); show = null; go('title');"],
      ["$('allGames').hidden = !location.pathname.includes('/band/');\n", ''],
    ],
  },
  teeth: {
    'js/main.js': [
      ["KEY = 'teeth-v1'", "KEY = Isle.key('teeth')"],
      ["function cover() {\n", "function cover() {\n  Isle.rest();\n"],
      ["function begin(who) {\n", "function begin(who) {\n  Isle.start();\n"],
      ["function finishGame() {\n", "function finishGame() {\n  Isle.done(); Isle.rest();\n"],
      ["function finishTogether() {\n", "function finishTogether() {\n  Isle.done(); Isle.rest();\n"],
      ["if (/\\/teeth(\\/|$)/.test(location.pathname)) $('allGames').hidden = false; // 單獨發布時沒有選單\n", ''],
    ],
  },
  puzzle: {
    'js/game.js': [
      ["localStorage.getItem('puzzle-' + k)", "localStorage.getItem(Isle.key('puzzle') + '.' + k)"],
      ["localStorage.setItem('puzzle-' + k,", "localStorage.setItem(Isle.key('puzzle') + '.' + k,"],
      ["async function start(which) {\n", "async function start(which) {\n  Isle.start();\n"],
      ["async function rest() {\n", "async function rest() {\n  Isle.done(); Isle.rest();\n"],
      ["function home() {\n", "function home() {\n  Isle.rest();\n"],
      ["$('allGames').hidden = !/\\/puzzle(\\/|$)/.test(location.pathname);   // 單獨發布時沒有選單\n", ''],
    ],
  },
  feelings: {
    'js/main.js': [
      ["    reset(); level = lv;", "    reset(); Isle.start(); level = lv;"],
      ["    reset(); show('game'); $('dots')", "    reset(); Isle.start(); show('game'); $('dots')"],
      ["      await comfort(m, tools, f, null);\n", "      await comfort(m, tools, f, null);\n      if (Isle.last) break;\n"], // 「還要陪」可以一直按，最後一次陪完就結束
      ["    reset(); show('end');", "    reset(); Isle.done(); Isle.rest(); show('end');"],
      ["function home() { reset();", "function home() { Isle.rest(); reset();"],
      ["  $('allGames').hidden = !/\\/feelings(\\/|$)/.test(location.pathname); // 單獨發布時沒有選單\n", ''],
    ],
  },
  shadow: {
    'index.html': [
      [/  <a id="menu".*\n/, ''],
      ["localStorage.getItem('shadow.' + k)", "localStorage.getItem(Isle.key('shadow') + '.' + k)"],
      ["localStorage.setItem('shadow.' + k,", "localStorage.setItem(Isle.key('shadow') + '.' + k,"],
      ["function showNext(label, fn) { ", "function showNext(label, fn) { Isle.rest(); "],
      ["function go(name, level = 0) {\n", "function go(name, level = 0) {\n  name === 'home' ? Isle.rest() : Isle.start();\n"],
      [" $('menu').hidden = name !== 'home' || !/\\/shadow(\\/|$)/.test(location.pathname);", ''],
      ["if (/\\/adults\\//.test(document.referrer)) $('menu').href = '../adults/index.html'; // 從大人選單來的，就回大人選單\n", ''],
      ["if (scene === this) { fanfare(); say('全部找到了", "if (scene === this) { Isle.done(); fanfare(); say('全部找到了"],
      // 一扇門很快就開了，開兩扇給一張貼紙；水裡的光三關給一張；工坊每次進去第一張給
      ["if (scene === at0) { fanfare(); level <", "if (scene === at0) { if (level % 2) Isle.done(); fanfare(); level <"],
      ["if (scene !== this) return; fanfare();", "if (scene !== this) return; if (level === 2) Isle.done(); fanfare();"],
      ["demo = true, finished = false; const strokes", "demo = true, finished = false, paid = false; const strokes"],
      ["finished = true; fanfare(); burst(wx,", "finished = true; if (!paid) { paid = true; Isle.done(); } Isle.rest(); fanfare(); burst(wx,"],
      ["if (finished) { finished = false; $('next').hidden = true } demo", "if (finished) { finished = false; Isle.start(); $('next').hidden = true } demo"],
    ],
  },
  contraption: {
    'js/main.js': [
      ["KEY = 'contraption.v1'", "KEY = Isle.key('contraption')"],
      ["  document.body.dataset.view = view;\n", "  document.body.dataset.view = view; if (view !== 'play') Isle.rest();\n"],
      ["  go('play'); document.body.classList.toggle('editing'", "  G.mode === 'play' ? Isle.start() : Isle.rest(); // 出關卡時每一步都有存，隨時可以關門\n  go('play'); document.body.classList.toggle('editing'"],
      ["  const lv = G.lv, d = $('win'); stop();\n", "  const lv = G.lv, d = $('win'); stop(); if (!own) Isle.done(); Isle.rest();\n"],
      ["$('again').onclick = () => { $('win').close(); refresh(); };", "$('again').onclick = () => { $('win').close(); Isle.start(); refresh(); };"],
      ["if (/\\/contraption\\//.test(location.pathname)) $('allGames').hidden = false;\n", ''],
    ],
  },
  robot: {
    'js/main.js': [
      ["localStorage.getItem('robot.v1')", "localStorage.getItem(Isle.key('robot'))"],
      ["localStorage.setItem('robot.v1',", "localStorage.setItem(Isle.key('robot'),"],
      ["  document.body.dataset.screen = name;\n", "  document.body.dataset.screen = name;\n  name === 'play' ? Isle.start() : Isle.rest();\n"],
      ["if (i !== S.index || S.over) openLevel", "if (S.over || i !== S.index && !Isle.last) openLevel"], // 最後一關不能換到別關
      ["  S.over = true;\n  markDone();\n", "  S.over = true;\n  S.wins = (S.wins || 0) + 1;\n  if (S.wins % 2) Isle.done(); // 一關很快，第 1、3、5 關給貼紙\n  Isle.rest();\n  markDone();\n"],
      ["$('allGames').hidden = !location.pathname.includes('/robot/');\n", ''],
    ],
  },
  dino: {
    'js/main.js': [
      ["KEY = 'dino-v1'", "KEY = Isle.key('dino')"],
      ["function coverScreen() {\n", "function coverScreen() {\n  Isle.rest();\n"],
      ["function choose() {\n", "function choose() {\n  Isle.rest();\n"],
      ["function startDig(name) {\n", "function startDig(name) {\n  Isle.start();\n"],
      ["  if (mode !== 'walk') return;\n  const { name } = hero", "  if (mode !== 'walk') return;\n  Isle.done(); Isle.rest();\n  const { name } = hero"],
      ["function openPark() {\n", "function openPark() {\n  Isle.rest();\n"],
      ["if (/\\/dino(\\/|$)/.test(location.pathname)) $('allGames').hidden = false; // 單獨發布時沒有選單\n", ''],
    ],
  },
  aquarium: {
    'index.html': [[/  <a id="menuLink".*\n/, '']],
    'js/pad.js': [["localStorage.getItem('aquarium-draft')", "localStorage.getItem(Isle.key('aquarium') + '.draft')"], ["localStorage.setItem('aquarium-draft',", "localStorage.setItem(Isle.key('aquarium') + '.draft',"]],
    // 一個孩子一缸。照顧小魚做到一半，就等打開貝殼；都照顧好了或還沒開始，隨時可以關門。畫好一條魚（一天第一條）、照顧完打開貝殼，各給一張貼紙
    'js/main.js': [
      ["key: 'aquarium-v1'", "key: Isle.key('aquarium')"],
      ["    this.screen = name;\n", "    this.screen = name;\n    name === 'draw' || name === 'birth' ? Isle.start() : Isle.rest();\n"],
      ["    this.done = now;\n", "    this.done = now;\n    if (this.screen === 'tank') !Store.data.gift && ['feed', 'wipe', 'pet'].some(k => t[k][0]) ? Isle.start() : Isle.rest();\n"],
      ["    if (!this.popped) return;\n    UI.go('tank');\n", "    if (!this.popped) return;\n    if (Store.data.drew !== Store.today()) { Store.data.drew = Store.today(); Store.save(); Isle.done(); }\n    UI.go('tank');\n"],
      ["  // 從遊戲選單進來時才顯示回選單的按鈕\n  if (/\\/aquarium\\/(index\\.html)?$/.test(location.pathname)) $('menuLink').hidden = false;\n", ''],
    ],
    'js/tank.js': [["    this.clamOpen = 1; this.giftT = 0;", "    Isle.done(); this.clamOpen = 1; this.giftT = 0;"]],
  },
  colors: {
    'js/main.js': [
      ["KEY = 'magic-colors'", "KEY = Isle.key('colors')"],
      ["  if (mode === 'free') { openFree(); return; }\n", "  if (mode === 'free') { openFree(); return; }\n  Isle.start();\n"],
      ["function finale() {\n", "function finale() {\n  Isle.done(); Isle.rest();\n"],
      ["function openFree() {\n", "function openFree() {\n  Isle.rest();\n"],
      // 自由彩繪沒有終點：調了顏色，就等塗上去
      ["  if (S.phase === 'free') { setBrush(drops);", "  if (S.phase === 'free') { Isle.start(); setBrush(drops);"],
      ["touchIdle(); emptyPot(); hideBrush(); });", "touchIdle(); emptyPot(); hideBrush(); if (S.phase === 'free') Isle.rest(); });"],
      ["  save.village[id] = S.drops;\n  store();\n", "  save.village[id] = S.drops;\n  store();\n  Isle.rest();\n"],
      ["function openBook() {\n", "function openBook() {\n  Isle.rest();\n"],
      ["function showTitle() {\n", "function showTitle() {\n  Isle.rest();\n"],
      ["$('allGames').hidden = !location.pathname.includes('/colors/');\n", ''],
    ],
  },
  ninja: {
    'js/sound.js': mute('ninja'),
    'js/main.js': [
      ["localStorage.setItem('ninja.' + k,", "localStorage.setItem(Isle.key('ninja') + '.' + k,"],
      ["localStorage.getItem('ninja.' + k)", "localStorage.getItem(Isle.key('ninja') + '.' + k)"],
      ["function goHome() { g = null;", "function goHome() { Isle.rest(); g = null;"],
      ["function goSetup() { g = null;", "function goSetup() { Isle.rest(); g = null;"],
      ["  function prepare() {\n", "  function prepare() {\n    Isle.start();\n"],
      ["    if (single) { go('result'); }", "    if (single) { Isle.done(); Isle.rest(); go('result'); }"],
      ["  function final(s) {\n", "  function final(s) {\n    Isle.done(); Isle.rest();\n"],
      ["  $('allGames').hidden = !/\\/ninja(\\/|$)/.test(location.pathname); // 單獨發布時沒有選單\n" + back, ''],
    ],
  },
  tower: {
    'js/sound.js': mute('tower'),
    // 時間到了可以守完整關；中途離開的話，下次從下一波接著守。過關後的加碼沒有終點，守完當下那一波就關門。守住一關給一張貼紙
    'js/main.js': [
      ["KEY = 'tower.save'", "KEY = Isle.key('tower')"],
      ["function goHome() { game = null;", "function goHome() { Isle.rest(); game = null;"],
      ["  shown = {}; closeInfo(); fit(); refresh(); Sound.play('build');", "  Isle.start(); shown = {}; closeInfo(); fit(); refresh(); Sound.play('build');"],
      ["    else if (e.type === 'wave') {\n", "    else if (e.type === 'wave') {\n      Isle.start();\n"],
      ["else if (e.type === 'clear') { ", "else if (e.type === 'clear') { if (game.endless) Isle.rest(); "],
      ["  const g = game, won = g.state === 'won',", "  if (game.state === 'won') Isle.done();\n  Isle.rest();\n  const g = game, won = g.state === 'won',"],
      ["// 單獨發布時沒有選單可以回，就不放連結\nif (location.pathname.includes('/tower/')) { const a = $('allGames'); a.hidden = false; if (/\\/adults\\//.test(document.referrer)) a.href = '../adults/index.html'; }\n", ''],
    ],
  },
  journey: {
    'index.html': [['<a class="link" id="allGames" href="../index.html" hidden>所有遊戲</a>', '']],
    // 小小孩版整局玩完才算一關。大富翁版比一把鑰匙長：每回合都有存，時間到就玩完這一輪，下次接著玩；每四輪和玩完各給一張貼紙
    'js/main.js': [
      ["KEY = 'journey.v1'", "KEY = Isle.key('journey')"],
      ["    show('home'); Sound.hush();\n", "    Isle.rest(); show('home'); Sound.hush();\n"],
      ["      while (!s.over) {\n", "      while (!s.over) {\n        Isle.start();\n"],
      ["await wait(250); R.next(s);\n", "await wait(250); R.next(s);\n        if (s.mode === 'big' && !s.cur && !s.over) {\n          if (s.round % 4 === 1) Isle.done();\n          if (Isle.last) { store.game = structuredClone(s); save(); home(); return; }\n        }\n"],
      ["show('end'); Sound.play('win');", "show('end'); Isle.done(); Isle.rest(); Sound.play('win');"],
      ["  $('allGames').hidden = !/\\/journey(\\/|$)/.test(location.pathname); // 單獨發布時沒有選單\n", ''],
    ],
  },
};

function text(s, game, file) {
  for (const [a, b] of HOOKS[game][file] || []) {
    const n = a instanceof RegExp ? (s.match(new RegExp(a, 'g')) || []).length : s.split(a).length - 1;
    if (n !== 1) throw new Error(`${game}/${file} 找到 ${n} 處：${a}`);
    s = s.replace(a, () => b);
  }
  if (!file.endsWith('.html')) return s;
  s = s.replace(/<meta name="claude:search"[^>]*>\n?/, '').replace(/<link rel="preconnect"[^>]*>\n?/g, '').replace(/ *<a id="allGames"[^>]*>[^<]*<\/a>(?=\n)\n|<a id="allGames"[^>]*>[^<]*<\/a>/, '')
    .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?family=Huninn([^"]*)">/, (_, rest) => '<link rel="stylesheet" href="../../fonts/huninn.css">' + (rest.includes('Noto') ? '\n<link rel="stylesheet" href="../fonts/noto.css">' : ''))
    .replace(/<script/, '<script src="../bridge.js"></script>\n<script');
  if (/href="\.\.\/(adults\/)?index|googleapis/.test(s)) throw new Error(`${game}/${file} 還有對外的連結`);
  return s;
}
// 只搬上線要用的：測試、說明、畫圖的原始檔都留在 Game repo
const skip = f => /(\.test\.js|\.md|\.mjs|\.jpg)$/.test(f) || /(^|\/)tools$/.test(f);
function copy(game, rel = '') {
  const a = path.join(from, game, rel), b = path.join(to, game, rel);
  if (skip(a)) return;
  if (fs.statSync(a).isDirectory()) { for (const f of fs.readdirSync(a)) copy(game, path.join(rel, f)); return; }
  fs.mkdirSync(path.dirname(b), { recursive: true });
  if (!/\.(html|js|css)$/.test(a)) return fs.copyFileSync(a, b);
  const s = text(fs.readFileSync(a, 'utf8'), game, rel);
  if (rel.endsWith('.js') && /document\.referrer|allGames/.test(s)) throw new Error(`${game}/${rel} 還有選單的程式`);
  fs.writeFileSync(b, s);
}
const list = Object.keys(HOOKS).filter(g => !only.length || only.includes(g));
for (const g of list) { fs.rmSync(path.join(to, g), { recursive: true, force: true }); copy(g); }
console.log(`搬好 ${list.length} 款：${list.join('、')}`);
