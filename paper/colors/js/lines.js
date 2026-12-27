// 遊戲裡會說的每一句話。[語言, 字, 音檔]，錄音由 tools/build_voice.py 產生；少了錄音才改用裝置的語音。
const LINES = (() => {
  const { COLORS, ITEMS, RECIPES } = typeof module !== 'undefined' ? require('./logic.js') : Paint;
  const an = s => (/^[aeiou]/.test(s) ? 'an ' : 'a ') + s;
  const zh = {
    hello: '哎呀，村子的顏色，被風吹走了！我們一起幫忙上色吧！', paint: '調好了！用手指塗塗看！', more: '這裡還沒有塗到喔！',
    wash: '洗一洗，再試一次！', full: '鍋子滿了，洗一洗吧！', tip: '看看圖，加這個顏色！', think: '想一想，要加哪些顏色呢？', show: '偷偷告訴你，看這裡！',
    listen: '聽聽看，我想要什麼顏色？', found: '發現新顏色！', thanks1: '好漂亮！謝謝你！', thanks2: '哇！我好喜歡！', thanks3: '你好會調顏色！',
    finale: '哇！村子又有顏色了！', all: '太厲害了！整個村子，都上好顏色了！', rest: '眼睛休息一下！在家裡找找看，', back: '找到了嗎？要不要再玩一次？',
    free: '調一個顏色，再點點看，你想塗的東西！', empty: '先加一點顏料吧！', book: '這些，都是你發現的顏色！', secret: '這個顏色，還沒有發現喔！',
  };
  const out = {};
  for (const [id, text] of Object.entries(zh)) out[id] = ['zh', text, 'lines'];
  for (const [id, c] of Object.entries(COLORS)) { out[`zh-${id}`] = ['zh', `${c.zh}！`, 'lines']; out[`en-${id}`] = ['en', `It's ${c.en}!`, 'lines']; }
  for (const [id, item] of Object.entries(ITEMS)) out[`my-${id}`] = ['zh', `我的${item.zh}，`, 'lines'];
  for (const id of Object.keys(RECIPES)) out[`want-${id}`] = ['zh', `想要變成${COLORS[id].zh}！`, 'lines'];
  for (const id of ['red', 'yellow', 'blue', 'orange', 'green', 'purple']) {
    out[`iwant-${id}`] = ['en', `I want ${id}!`, 'lines'];
    out[`seek-${id}`] = ['zh', `有沒有${COLORS[id].zh}的東西？去摸一摸！`, 'lines'];
  }
  for (const item of Object.keys(ITEMS)) for (const id of Object.keys(RECIPES)) out[`${item}-${id}`] = ['en', `It's ${an(COLORS[id].en)} ${ITEMS[item].en}!`, item];
  return out;
})();
if (typeof module !== 'undefined') module.exports = LINES;
