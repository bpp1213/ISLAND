// 遊戲跟小島傳話用。網址 # 後面帶孩子的代號：每個孩子的進度分開存
const Isle = (() => {
  const kid = new URLSearchParams(location.hash.slice(1)).get('k') || 'guest';
  const send = what => { if (parent !== window) parent.postMessage({ paper: what }, '*'); };
  addEventListener('load', () => send('ready'));
  return {
    key: name => `paper.${name}.${kid}`,
    start: () => send('start'), // 一局開始：時間到了也等玩完
    done: () => send('done'),   // 完成一局：給一張貼紙
    rest: () => send('rest'),   // 一局之間：可以關門
  };
})();
