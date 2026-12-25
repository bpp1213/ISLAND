// 大人世界的 4 位數密碼。只存在這台裝置，存的是打亂過的結果，不是密碼本身。
window.AdultPin = (() => {
  const KEY = 'adults.pin', TRIES = 5, WAIT = 60e3;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const store = v => localStorage.setItem(KEY, JSON.stringify(v));
  const hash = async (salt, pin) => {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pin));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  };
  const set = async pin => { const salt = crypto.randomUUID(); store({ salt, h: await hash(salt, pin), bad: 0, until: 0 }); };
  const check = async pin => {
    const d = load(), ok = await hash(d.salt, pin) === d.h;
    d.bad = ok ? 0 : d.bad + 1;
    if (d.bad >= TRIES) { d.bad = 0; d.until = Date.now() + WAIT; }
    store(d);
    return ok;
  };
  const waiting = () => Math.max(0, Math.ceil(((load()?.until || 0) - Date.now()) / 1000));

  const css = document.createElement('style');
  css.textContent = `
.apin { visibility: visible; position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; border: 0; padding: max(16px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom)); box-sizing: border-box; background: #17454d; color: #fffaf0; font: 18px/1.5 Huninn, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif; text-align: center; overflow-y: auto; }
.apin[open] { display: grid; place-items: center; }
.apin * { box-sizing: border-box; }
.apin form { display: grid; gap: 14px; width: min(320px, 100%); }
.apin h2 { margin: 0; font-size: 26px; font-weight: 400; line-height: 1.3; }
.apin p { margin: 0; min-height: 27px; }
.apin .dots { display: flex; justify-content: center; gap: 18px; }
.apin .dots i { width: 18px; margin: 0; background: none; animation: none; height: 18px; border: 2px solid #f3bf4f; border-radius: 50%; }
.apin .dots i.on { background: #f3bf4f; }
.apin .keys { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.apin button { min-height: 60px; margin: 0; padding: 0 8px; border: 0; border-radius: 16px; background: #f6ecd9; color: #2b2a3d; font: inherit; font-size: 26px; box-shadow: 0 4px 0 rgba(10, 28, 32, .5); cursor: pointer; touch-action: manipulation; }
.apin button:active { transform: translateY(3px); box-shadow: 0 1px 0 rgba(10, 28, 32, .5); }
.apin button:disabled { opacity: .4; }
.apin button.word { font-size: 18px; }
.apin button.text { min-height: 44px; background: none; color: inherit; font-size: 17px; text-decoration: underline; text-underline-offset: 5px; box-shadow: none; }
.apin input { width: 100%; height: 56px; padding: 0 16px; border: 0; border-radius: 16px; background: #fffaf0; color: #2b2a3d; font: inherit; font-size: 20px; }
.apin button:focus-visible, .apin input:focus-visible { outline: 3px solid #f3bf4f; outline-offset: 3px; }
@media (max-height: 520px) { .apin form { gap: 8px; } .apin button { min-height: 44px; } .apin button.text { min-height: 36px; } }`;
  document.head.append(css);

  // 蓋住整個畫面的視窗。run(form, done) 自己畫內容，done(結果) 關閉
  function sheet(html, run) {
    return new Promise(res => {
      const d = document.createElement('dialog');
      d.className = 'apin';
      d.innerHTML = `<form method="dialog">${html}</form>`;
      const stop = [];
      const done = v => { stop.forEach(f => f()); d.close(); d.remove(); res(v); };
      d.addEventListener('cancel', e => e.preventDefault());
      d.firstChild.addEventListener('submit', e => e.preventDefault());
      ['keydown', 'keyup', 'pointerdown', 'touchstart'].forEach(n => d.addEventListener(n, e => e.stopPropagation()));
      document.body.append(d);
      run(d.firstChild, done, f => stop.push(f));
      d.showModal();
    });
  }

  // 輸入 4 個數字。回傳 true（對了、或設好了）、false（取消）、'forgot'
  function ask({ mode = 'check', title, cancel = '取消', forgot = false } = {}) {
    const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, '取消', 0, '刪除'];
    return sheet(`<h2></h2><div class="dots" role="img" aria-label="已輸入 0 個數字"><i></i><i></i><i></i><i></i></div><p role="status"></p>
      <div class="keys">${keys.map(k => `<button type="button" data-k="${k}"${typeof k === 'string' ? ' class="word"' : ''}>${k === '取消' ? cancel : k}</button>`).join('')}</div>
      ${forgot ? '<button type="button" class="text" data-k="forgot">忘記密碼</button>' : ''}`, (f, done, onStop) => {
      const h = f.querySelector('h2'), say = f.querySelector('p'), dots = f.querySelector('.dots'), nums = [...f.querySelectorAll('.keys button:not(.word)')];
      const first = title || (mode === 'set' ? '設定 4 位數密碼' : '輸入密碼');
      let pin = '', before = '', busy = false;
      h.textContent = first;
      const draw = () => { [...dots.children].forEach((x, i) => x.classList.toggle('on', i < pin.length)); dots.setAttribute('aria-label', `已輸入 ${pin.length} 個數字`); };
      const tick = () => {
        const s = mode === 'check' ? waiting() : 0, was = nums[0].disabled;
        nums.forEach(b => { b.disabled = s > 0; });
        if (s) say.textContent = `錯太多次，請等 ${s} 秒`; else if (was) say.textContent = '';
      };
      const key = async k => {
        if (busy) return;
        if (k === '取消') return done(false);
        if (k === 'forgot') return done('forgot');
        if (k === '刪除') { pin = pin.slice(0, -1); return draw(); }
        if (mode === 'check' && waiting()) return;
        pin += k; say.textContent = ''; draw();
        if (pin.length < 4) return;
        busy = true;
        await new Promise(r => setTimeout(r, 120)); // 讓第四個點亮一下
        const p = pin; pin = '';
        if (mode === 'check') { if (await check(p)) return done(true); say.textContent = '密碼不對，再試一次'; }
        else if (!before) { before = p; h.textContent = '再輸入一次'; }
        else if (before === p) { await set(p); return done(true); }
        else { before = ''; h.textContent = first; say.textContent = '兩次不一樣，請重新設定'; }
        busy = false; draw(); tick();
      };
      f.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) key(b.dataset.k); });
      f.parentNode.addEventListener('keydown', e => { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('刪除'); });
      const t = setInterval(tick, 500); onStop(() => clearInterval(t)); tick();
    });
  }
  return { has: () => !!load(), ask, sheet };
})();
