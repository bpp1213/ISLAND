// 代幣、獎品與紀錄，存在這台裝置的瀏覽器裡。
const Wallet = (() => {
  const KEY = 'arcade.v1', START = 1000, REFILL = 500;
  const fresh = { coins: START, pool: Slots.POOL_START, prizes: [], free: null, bet: 10, power: 30, price: 1 };
  let d = { ...fresh }, hidden = 0;
  try {
    const old = JSON.parse(localStorage.getItem('adults.' + KEY));
    if (old && Number.isFinite(old.coins)) d = { ...fresh, ...old };
  } catch {}
  let timer;
  const write = () => { clearTimeout(timer); timer = 0; try { localStorage.setItem('adults.' + KEY, JSON.stringify(d)); } catch {} };
  const save = () => { timer ||= setTimeout(write, 300); };
  addEventListener('pagehide', write);
  const el = document.getElementById('coins');
  const show = () => { el.textContent = (d.coins - hidden).toLocaleString('zh-TW'); };
  return {
    data: d, REFILL, save, show,
    // later：結果已經入帳，但畫面等動畫演完才顯示（reveal）。這樣中途關掉也不會少算。
    add(n, later = false) { d.coins += n; if (later) hidden += n; save(); show(); },
    reveal() { hidden = 0; show(); },
    can: n => d.coins - hidden >= n,
  };
})();
