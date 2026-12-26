// 八種安撫方法。每個函式收到同一組工具，做完才 resolve；沒有時間限制，也不會失敗
//   box 遊玩區  m 怪獸  goal(k) 設定愛心進度 0～1  say 說話  event 剛才發生的事  live 還在這個畫面嗎
const Acts = (() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const middle = (el, box) => { const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); return { x: a.left + a.width / 2 - b.left, y: a.top + a.height / 2 - b.top, w: a.width, h: a.height }; };

  // 往上飄的小圖案
  function float(box, name, x, y) {
    const i = make('img', 'float'); i.src = pic(name); i.alt = '';
    i.style.left = x + 'px'; i.style.top = y + 'px'; i.style.setProperty('--dx', (Math.random() * 90 - 45) + 'px');
    box.append(i); setTimeout(() => i.remove(), 1300);
  }
  // 觸碰、滑鼠和空白鍵都算按住
  function press(box, { down, move, up }) {
    const at = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let id = null;
    box.onpointerdown = e => { if (id !== null) return; id = e.pointerId; try { box.setPointerCapture(id); } catch {} down?.(...at(e)); };
    box.onpointermove = e => { if (e.pointerId === id) move?.(...at(e)); };
    box.onpointerup = box.onpointercancel = e => { if (e.pointerId === id) { id = null; up?.(); } };
    box.onkeydown = e => { if (e.key === ' ' && !e.repeat && e.target === box) { e.preventDefault(); down?.(box.clientWidth / 2, box.clientHeight / 2); } };
    box.onkeyup = e => { if (e.key === ' ' && e.target === box) up?.(); };
    box.focus({ preventScroll: true });
  }
  function release(box) { box.onpointerdown = box.onpointermove = box.onpointerup = box.onpointercancel = box.onkeydown = box.onkeyup = null; }
  // 每一格畫面呼叫 step(毫秒)，直到它回傳 true
  const loop = (step, live) => new Promise(done => {
    let last = performance.now();
    const f = now => { if (!live()) return; const dt = Math.min(50, now - last); last = now; if (step(dt)) done(); else requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });

  return {
    async hug({ box, m, goal, live }) {
      const arms = ['l', 'r'].map(s => { const i = make('img', 'hugarm ' + s); i.src = pic('hug'); i.alt = ''; box.append(i); return i; });
      let holding = false, t = 0, beat = 0;
      const set = on => { holding = on; box.classList.toggle('hugging', on); m.el.classList.toggle('squeezed', on); if (on) Sound.soft(); };
      press(box, { down: () => set(true), up: () => set(false) });
      await loop(dt => {
        if (holding) { t += dt; beat += dt; if (beat > 650) { beat = 0; const c = middle(m.el, box); float(box, 'heart', c.x + (Math.random() - .5) * c.w * .6, c.y - c.h * .2); Sound.heart(); } }
        goal(t / 3600);
        return t >= 3600;
      }, live);
      release(box); set(false); arms.forEach(a => a.remove());
    },

    async breathe({ box, m, goal, caption, live }) {
      box.classList.add('withballoon');
      const b = make('img', 'balloon'); b.src = pic('balloon'); b.alt = ''; box.append(b);
      let size = 0, state = 'rest', n = 0, short = 0, auto = false;
      const inhale = () => { if (state !== 'rest' || n >= 3) return; Sound.hush(); state = 'in'; auto = short >= 2; caption('吸氣……'); Sound.breathIn(); };
      const exhale = () => { if (state !== 'in') return; if (size > .55) n++; else short++; state = 'out'; caption('呼……'); Sound.breathOut(); };
      // 小小孩可能只會點一下：點太短兩次之後，氣球會自己吸飽再吐氣
      press(box, { down: inhale, up: () => { if (!auto) exhale(); } });
      await loop(dt => {
        if (state === 'in') { size = Math.min(1, size + dt / 2600); if (size === 1 && auto) exhale(); }
        if (state === 'out') { size = Math.max(0, size - dt / 2400); if (!size) { state = 'rest'; caption(n < 3 ? '再一次，按住氣球。' : '好舒服。'); } }
        const s = 1 - (1 - size) ** 2;
        b.style.setProperty('--s', .42 + .58 * s);
        m.el.style.setProperty('--breath', s);
        goal((n + (state === 'in' ? Math.min(.9, size) : 0)) / 3);
        return n >= 3 && state === 'rest';
      }, live);
      release(box); b.remove(); box.classList.remove('withballoon'); m.el.style.removeProperty('--breath');
    },

    async pat({ box, m, goal }) {
      const h = make('img', 'pathand'); h.src = pic('hand'); h.alt = ''; box.append(h);
      let t = 0, px, py, beat = 0;
      await new Promise(done => {
        const put = (x, y) => { px = x; py = y; h.style.left = x + 'px'; h.style.top = y + 'px'; };
        const add = (d, x, y) => {
          t += d; beat += d; goal(t);
          if (beat > .1) { beat = 0; float(box, 'heart', x, y - 40); Sound.heart(); }
          if (t >= 1) done();
        };
        const c = middle(m.el, box); put(c.x + c.w * .15, c.y - c.h * .2);
        press(box, {
          down: (x, y) => { h.classList.add('on'); put(x, y); m.move('lean'); add(.11, x, y); },
          move: (x, y) => { const d = Math.hypot(x - px, y - py); put(x, y); const k = middle(m.el, box); if (Math.abs(x - k.x) < k.w * .6 && Math.abs(y - k.y) < k.h * .6) add(Math.min(.03, d / (k.w * 5)), x, y); },
          up: () => h.classList.remove('on'),
        });
      });
      release(box); h.remove();
    },

    async listen({ box, m, goal, say, event, word }) {
      const lines = [[`ev-${event.pic}`, event.talk], ['do-listen', `所以我很${word}。`], ['heart', '謝謝你聽我說。']];
      for (let i = 0; i < 3; i++) {
        const b = make('button', `talk t${i}`, `<img src="${pic('bubble')}" alt=""><img src="${pic(lines[i][0])}" alt="">`);
        b.type = 'button'; b.setAttribute('aria-label', '聽怪獸說話'); box.append(b);
        await new Promise(r => { b.onclick = r; });
        b.disabled = true; b.classList.add('open'); Sound.tap(); m.move('nod', 1200);
        goal((i + 1) / 3);
        await say(lines[i][1], { pitch: 1.6 });
        b.classList.add('gone');
      }
    },

    async count({ box, m, goal, say }) {
      const row = make('div', 'stones'); box.append(row);
      let n = 0, last;
      await new Promise(done => {
        for (let i = 1; i <= 5; i++) {
          const b = make('button', '', `<img src="${pic('stone' + i)}" alt=""><b></b>`);
          b.type = 'button'; b.setAttribute('aria-label', '石頭');
          b.onclick = () => {
            if (b.disabled) return;
            b.disabled = true; n++;
            b.classList.add('lit'); b.lastChild.textContent = n;
            Sound.step(n); m.move('nod', 700); goal(n / 5);
            last = say('一二三四五'[n - 1]);
            if (n === 5) done();
          };
          row.append(b);
        }
      });
      await last; await wait(300); row.remove();
    },

    async blanket({ box, m, goal }) {
      const b = make('img', 'blanket'); b.src = pic('blanket'); b.alt = ''; box.append(b);
      await new Promise(done => {
        let sx, sy, ox = 0, oy = 0, moved = 0;
        const cover = () => {
          release(box); b.classList.add('on'); b.style.translate = ''; goal(1); Sound.lullaby(); done();
        };
        press(box, {
          down: (x, y) => { sx = x; sy = y; moved = 0; b.classList.add('drag'); Sound.tap(); },
          move: (x, y) => {
            ox = x - sx; oy = y - sy; moved = Math.max(moved, Math.hypot(ox, oy)); b.style.translate = `${ox}px ${oy}px`;
            const a = middle(b, box), c = middle(m.el, box);
            if (Math.abs(a.x - c.x) < c.w * .4 && a.y < c.y + c.h * .3) cover();
          },
          up: () => { if (moved < 12) cover(); else { b.classList.remove('drag'); b.style.translate = ''; } },  // 點一下也可以
        });
      });
      await wait(2400);
    },

    async dance({ box, m, goal }) {
      let n = 0;
      await new Promise(done => press(box, {
        down: () => {
          if (n >= 8) return;
          const c = middle(m.el, box);
          m.move(n % 2 ? 'hopr' : 'hopl', 500); Sound.jump(); Sound.step(n); goal(++n / 8);
          float(box, n % 3 ? 'note' : 'star', c.x + (n % 2 ? .4 : -.4) * c.w, c.y - c.h * .3);
          if (n === 8) done();
        },
      }));
      release(box); await wait(500);
    },

    async highfive({ box, m, goal }) {
      m.el.classList.add('hands');
      for (let n = 0; n < 4; n++) {
        const b = make('button', 'palm ' + (n % 2 ? 'right' : 'left'), `<img src="${pic('hand')}" alt="">`);
        b.type = 'button'; b.setAttribute('aria-label', '擊掌'); m.el.append(b);
        await new Promise(r => { b.onclick = r; });
        b.disabled = true; b.classList.add('hit'); Sound.clap(); m.move('hop', 500); goal((n + 1) / 4);
        const c = middle(b, box); float(box, 'star', c.x, c.y); float(box, 'star', c.x, c.y - 20);
        await wait(420); b.remove();
      }
      m.el.classList.remove('hands');
    },
  };
})();
