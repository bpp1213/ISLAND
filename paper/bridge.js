// 遊戲跟小島傳話用。網址 # 後面帶孩子的代號：每個孩子的進度分開存
const Isle = (() => {
  const kid = new URLSearchParams(location.hash.slice(1)).get('k') || 'guest';
  const send = what => { if (parent !== window) parent.postMessage({ paper: what }, '*'); };
  addEventListener('load', () => send('ready'));
  // 還有人在玩嗎：最後一關太久沒人碰，小島才關門
  let told = 0;
  for (const type of ['pointerdown', 'pointermove', 'keydown']) addEventListener(type, () => { if (Date.now() - told > 3000) { told = Date.now(); send('touch'); } }, { capture: true, passive: true });
  // 鑰匙時間到了，小島說「這是最後一關」：重新開始的按鈕收起來，沒有終點的遊戲自己安排終點
  const jobs = [];
  addEventListener('message', e => {
    if (parent === window || e.source !== parent || e.data?.isle !== 'last' || isle.last) return;
    isle.last = true;
    document.head.insertAdjacentHTML('beforeend', '<style>#restart{display:none!important}</style>');
    jobs.forEach(f => f());
  });
  const isle = {
    last: false,
    onLast: f => jobs.push(f),
    key: name => `paper.${name}.${kid}`,
    start: () => send('start'), // 一關開始：時間到了也等玩完
    done: () => send('done'),   // 完成一關：給一張貼紙
    rest: () => send('rest'),   // 一關結束、關卡之間：可以關門。每一條離開關卡的路都要說，不然門不會關
  };
  return isle;
})();
