// 把 Game repo 裡的大人遊戲搬進 adults/：node tools/import-adults.mjs <Game 資料夾>
// 遊戲本身在 Game repo 修改，改完再執行一次。adults/ 最外層的檔案（選單、密碼、上鎖）屬於這個 repo，不會被蓋掉。
import fs from 'node:fs';
import path from 'node:path';

const from = process.argv[2];
if (!from || !fs.existsSync(path.join(from, 'adults/index.html'))) { console.error('用法：node tools/import-adults.mjs <Game 資料夾>'); process.exit(1); }
const to = path.join(import.meta.dirname, '../adults');
const GAMES = ['merge', 'pairs', 'fruit', 'blocks', 'cards', 'mahjong', 'xiangqi', 'gomoku', 'dishes', 'leader', 'fab', 'arcade', 'party', 'runner', 'train', 'shadow', 'detective', 'deck', 'tycoon', 'contraption', 'ninja', 'tower'];
const FROM_KIDS = ['party', 'runner', 'train', 'shadow', 'contraption', 'ninja', 'tower']; // 選單圖放在 Game 的 images/

function text(s, file) {
  s = s.replaceAll('../adults/index.html', '../index.html')
    // 所有進度的鍵名加上 adults.，不會和小朋友世界的同一款遊戲混在一起
    .replace(/localStorage\.(get|set|remove)Item\(/g, "localStorage.$1Item('adults.' + ");
  if (!file.endsWith('.html')) return s;
  s = s.replace(/<meta name="claude:search"[^>]*>\n?/, '')
    .replace(/<link rel="preconnect"[^>]*>\n?/g, '')
    .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?family=Huninn([^"]*)">/, (_, rest) =>
      '<link rel="stylesheet" href="../../fonts/huninn.css">' + (rest.includes('Noto') ? '\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@900&display=swap">' : ''))
    .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<script src="../lock.js"></script>\n<meta name="robots" content="noindex">');
  if (!s.includes('../lock.js')) throw new Error(file + ' 沒有加上鎖');
  return s;
}
// 測試、說明，還有畫圖用的原始檔（有 build.mjs 的資料夾）都不用上線
const skip = f => /(\.test\.js|README\.md)$/.test(f) || /(^|\/)tools$/.test(f) || fs.existsSync(path.join(f, 'build.mjs'));
function copy(a, b) {
  if (skip(a)) return;
  if (fs.statSync(a).isDirectory()) { fs.mkdirSync(b, { recursive: true }); for (const f of fs.readdirSync(a)) copy(path.join(a, f), path.join(b, f)); return; }
  if (/\.(html|js|css)$/.test(a)) fs.writeFileSync(b, text(fs.readFileSync(a, 'utf8'), a)); else fs.copyFileSync(a, b);
}
for (const g of [...GAMES, 'boardkit']) { fs.rmSync(path.join(to, g), { recursive: true, force: true }); copy(path.join(from, g), path.join(to, g)); }
fs.mkdirSync(path.join(to, 'images'), { recursive: true });
for (const g of GAMES) if (g !== 'blocks') fs.copyFileSync(path.join(from, FROM_KIDS.includes(g) ? 'images' : 'adults/images', `menu-${g}.jpg`), path.join(to, 'images', `menu-${g}.jpg`));
console.log(`搬好 ${GAMES.length} 款`);
