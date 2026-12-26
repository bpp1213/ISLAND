// 首頁左下角的小門。只有「邀請管理員」名單上的家庭帳號看得到，由伺服器的 is_invite_admin() 決定，網頁裡不寫任何帳號。
// index.html 用 window.islandHost 提供登入狀態；其他家庭的畫面上不會多出任何東西。
(() => {
  const H = window.islandHost, foot = document.querySelector('#home .hfoot'), cloud = document.getElementById('cloudS');
  if (!H || !foot || !cloud) return;
  const UID = 'adults.uid', here = new URL('./', document.currentScript.src).href;
  const lock = () => { try { sessionStorage.removeItem('adults.open'); sessionStorage.removeItem('adults.away'); } catch {} };
  lock(); addEventListener('pageshow', lock); // 回到小島就上鎖

  const css = document.createElement('style');
  css.textContent = `#adultDoor{flex:none;min-height:58px;margin-inline-end:auto;padding:0 18px 0 14px;display:flex;align-items:center;gap:10px;border-radius:20px;background:#fff;box-shadow:0 5px 0 rgba(0,0,0,.12);font-size:18px;font-weight:700}#adultDoor[hidden]{display:none}#adultDoor:active{transform:translateY(3px);box-shadow:0 2px 0 rgba(0,0,0,.12)}#adultDoor svg{width:28px;height:35px}@media(max-width:480px){#home .hfoot:has(#adultDoor:not([hidden])){flex-wrap:wrap}#home .hfoot:has(#adultDoor:not([hidden])) .cloudS{flex:0 0 100%;text-align:center}}`;
  document.head.append(css);
  const door = document.createElement('button');
  door.id = 'adultDoor'; door.type = 'button'; door.hidden = true;
  door.innerHTML = '<svg viewBox="0 0 26 32" aria-hidden="true"><path d="M2 31V11a11 10 0 0 1 22 0v20z" fill="#c98f5a" stroke="#7a5230" stroke-width="2"/><circle cx="18" cy="19" r="2" fill="#7a5230"/></svg><span>大人世界</span>';
  cloud.after(door);

  let asked = '';
  const draw = () => { const u = H.uid(); door.hidden = !u || localStorage.getItem(UID) !== u; };
  // 同步成功後才問伺服器：這時登入一定是新的，不會跟同步搶著換登入憑證。離線時沿用上次的答案
  async function update() {
    draw();
    const u = H.uid();
    if (!u || asked === u || !H.synced()) return;
    asked = u;
    try {
      const yes = await H.rpc('is_invite_admin') === true;
      if (H.uid() !== u) return;
      if (yes) localStorage.setItem(UID, u); else if (localStorage.getItem(UID) === u) localStorage.removeItem(UID);
    } catch { asked = ''; }
    draw();
  }
  new MutationObserver(update).observe(cloud, { attributes: true, childList: true });
  update();

  const pinReady = () => window.AdultPin ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = here + 'pin.js'; s.onload = ok; s.onerror = no; document.head.append(s);
  });
  async function open() {
    if (!await window.subReady()) return AdultPin.sheet('<h2>小島剛更新</h2><p>請把小島關掉，再打開一次。</p><button type="button" class="word">知道了</button>', (f, done) => { f.querySelector('button').onclick = () => done(); });
    sessionStorage.setItem('adults.open', '1');
    location.href = here + 'index.html';
  }
  const shake = () => door.animate({ transform: ['none', 'translateX(-4px)', 'translateX(4px)', 'none'] }, 250);
  const setPin = async title => { try { if (await AdultPin.ask({ mode: 'set', title })) await open(); } catch { shake(); } };
  // 忘記密碼：輸入家庭帳號的密碼，孩子不會知道這一組
  const forgot = () => AdultPin.sheet(`<h2>輸入家庭帳號的密碼</h2><p role="status">確認後就能重設 4 位數密碼</p>
    <input type="password" autocomplete="current-password" aria-label="家庭帳號的密碼"><button class="word">確認</button><button type="button" class="text">取消</button>`, (f, done) => {
    const say = f.querySelector('p'), input = f.querySelector('input'), go = f.querySelector('.word');
    f.querySelector('.text').onclick = () => done(false);
    f.addEventListener('submit', async () => {
      if (!input.value || go.disabled) return;
      go.disabled = true; say.textContent = '確認中…';
      try { await H.password(input.value); done(true); }
      catch (e) { go.disabled = false; say.textContent = e.status === 400 ? '密碼不對，再試一次' : '現在無法確認，請稍後再試'; }
    });
  });
  let busy = false;
  door.onclick = async () => {
    if (busy) return;
    busy = true;
    try {
      await pinReady();
      if (!AdultPin.has()) return H.gate(() => setPin('設定 4 位數密碼')); // 第一次：先過家長數學題
      const r = await AdultPin.ask({ forgot: true });
      if (r === true) await open(); else if (r === 'forgot' && await forgot()) await setPin('設定新的 4 位數密碼');
    } catch { shake(); }
    finally { busy = false; }
  };
})();
