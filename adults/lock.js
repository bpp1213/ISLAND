// 大人世界每一頁都最先載入這個檔案。沒有從小門輸入密碼進來，就回小島。
// 離開超過 30 秒，回來要再輸入密碼；超過 10 分鐘，直接回小島。
(() => {
  const here = new URL('./', document.currentScript.src), home = new URL('../', here).href;
  const OPEN = 'adults.open', AWAY = 'adults.away', ASK = 30e3, LEAVE = 600e3;
  const root = document.documentElement;
  const opened = () => { try { return !!(sessionStorage.getItem(OPEN) && localStorage.getItem('adults.uid')); } catch { return false; } };
  const leave = () => { root.style.visibility = 'hidden'; try { sessionStorage.removeItem(OPEN); } catch {} location.replace(home); };
  const pinReady = () => window.AdultPin ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = here + 'pin.js'; s.onload = ok; s.onerror = no; document.head.append(s);
  });
  const bodyReady = () => document.body && document.readyState !== 'loading' ? Promise.resolve() : new Promise(r => addEventListener('DOMContentLoaded', r, { once: true }));
  let asking = false;
  async function check() {
    if (asking) return;
    if (!opened()) return leave();
    const away = +sessionStorage.getItem(AWAY) || 0, gone = away ? Date.now() - away : 0;
    if (gone > LEAVE) return leave();
    if (gone <= ASK) return sessionStorage.removeItem(AWAY);
    asking = true;
    root.style.visibility = 'hidden';
    try {
      await Promise.all([pinReady(), bodyReady()]);
      if (!await AdultPin.ask({ cancel: '回小島' })) return leave();
    } catch { return leave(); }
    sessionStorage.removeItem(AWAY);
    root.style.visibility = '';
    asking = false;
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return check();
    // 密碼視窗還開著時又離開：保留原本的時間，不能重新起算
    if (!sessionStorage.getItem(AWAY)) sessionStorage.setItem(AWAY, Date.now());
  });
  addEventListener('pageshow', e => { if (e.persisted) check(); });
  check();
})();
