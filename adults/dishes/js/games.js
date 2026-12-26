// 八個小遊戲。每個遊戲拿到 g（見 main.js 的 playGame），結束時呼叫 g.done(贏家, 輸家的理由)。
// 玩家 0 在下方，玩家 1 在上方（畫面轉 180 度）。

// h('div.card', '文字', 子元素…)
function h(spec, ...kids) {
  const [tag, ...cls] = spec.split('.'), el = document.createElement(tag);
  el.className = cls.join(' ');
  if (tag === 'button') el.type = 'button';
  el.append(...kids.flat().filter(k => k != null));
  return el;
}
const img = (name, cls = '') => { const el = h('img' + (cls && '.' + cls)); el.src = `img/${name}.webp`; el.alt = ''; el.draggable = false; return el; };
const both = fn => [0, 1].map(fn);
const FOODS = { drum: '雞腿', broccoli: '花椰菜', gourd: '苦瓜', chili: '辣椒', egg: '荷包蛋', milk: '牛奶', carrot: '紅蘿蔔', fish: '魚', tomato: '番茄', pudding: '布丁', eggplant: '茄子', cheese: '起司' };

// 搶答題共用流程：先答對的得分，答錯的這題不能再答。
function quiz(g, { target, max, ask }) {
  const score = [0, 0], wrong = [0, 0];
  let round = 0;
  const finish = () => {
    const w = score[0] === score[1] ? null : score[0] > score[1] ? 0 : 1;
    g.done(w, w === null ? '' : wrong[1 - w] ? `答錯 ${wrong[1 - w]} 題，以 ${score[1 - w]} 比 ${score[w]} 落敗` : `每次都慢一步，以 ${score[1 - w]} 比 ${score[w]} 落敗`);
  };
  const next = () => {
    if (Math.max(...score) >= target || round >= max) return finish();
    g.score(score);
    ask(round++, open);
  };
  // options: [{ value, node() }]
  const open = (title, options, answer) => {
    const locked = [false, false];
    let over = false;
    const close = () => { over = true; rows.forEach(r => r.forEach(b => b.classList.toggle('right', b.value === String(answer)))); g.score(score); g.after(1300, next); };
    const rows = both(i => options.map(o => {
      const b = h('button.opt', o.node());
      b.value = o.value;
      g.on(b, 'pointerdown', () => {
        if (over || locked[i]) return;
        if (o.value === answer) { score[i]++; b.classList.add('mine'); Sound.play('point'); g.say(i, '答對了！'); g.say(1 - i, '慢了一步'); return close(); }
        locked[i] = true; wrong[i]++; b.classList.add('wrong'); Sound.play('bad'); g.say(i, '答錯了，等下一題');
        rows[i].forEach(x => x.disabled = true);
        if (locked[1 - i]) { g.say(1 - i, '兩個都答錯！'); close(); }
      });
      return b;
    }));
    both(i => { g.say(i, title); g.half[i].append(h('div.opts', rows[i])); });
  };
  next();
}

const GAMES = [
  {
    id: 'meat', name: '搶最後一塊肉', kind: '手速', icon: 'drum', rule: '看到雞腿才能點自己這邊。點到別的，分數送對方。先拿 2 分贏。',
    play(g) {
      const target = g.sudden ? 1 : 2, score = [0, 0], slot = h('div.serve'), plate = h('div.plate', img('plate'), slot);
      let now = null, since = 0, open = false, last = '';
      g.full.append(plate);
      const point = (i, why) => {
        open = false; score[i]++; last = why; g.score(score);
        if (score[i] >= target) return g.after(1100, () => g.done(i, last));
        g.after(1300, serve);
      };
      const show = name => { now = name; since = performance.now(); slot.replaceChildren(...(name ? [img(name, 'drop')] : [])); if (name) Sound.play('clink'); };
      const serve = () => {
        both(i => g.say(i, '等雞腿…')); show(null); open = true;
        const fakes = Logic.shuffle(['gourd', 'chili', 'eggplant', 'carrot', 'broccoli', 'tomato', 'cheese']).slice(0, Logic.rand(5));
        const step = () => {
          if (!open) return;
          show(null);
          g.after(300 + Logic.rand(700), () => {
            if (!open) return;
            const f = fakes.pop();
            show(f || 'drum');
            g.after(f ? 480 + Logic.rand(420) : 3000, () => { if (open) f ? step() : serve(); });
          });
        };
        step();
      };
      both(i => g.on(g.side[i], 'pointerdown', () => {
        if (!open) return;
        const sticks = h('div.sticks.p' + i, img('chopsticks')); plate.append(sticks); g.after(700, () => sticks.remove());
        if (now === 'drum') {
          const ms = ((performance.now() - since) / 1000).toFixed(2);
          slot.firstChild?.classList.add('to' + i);
          Sound.play('point'); g.say(i, `搶到了！${ms} 秒`); g.say(1 - i, '被搶走了…');
          point(i, `慢了一步，對方只花 ${ms} 秒就把雞腿夾走`);
        } else {
          Sound.play('bad'); g.say(i, now ? `那是${FOODS[now]}！` : '盤子還是空的！'); g.say(1 - i, '對方搶錯，你得分');
          point(1 - i, now ? `把${FOODS[now]}當成了雞腿` : '盤子還空著就急著下筷');
        }
      }));
      serve();
    },
  },
  {
    id: 'scrub', name: '猛刷盤子', kind: '手速', icon: 'plate', rule: '用一根手指來回刷，先把盤子刷乾淨的人贏。',
    play(g) {
      const N = 20, clean = [0, 0];
      let over = false;
      const end = () => {
        if (over) return; over = true;
        const w = clean[0] === clean[1] ? null : clean[0] > clean[1] ? 0 : 1;
        if (w !== null) { g.half[w].querySelector('canvas').classList.add('gone'); g.half[w].querySelector('.dish').append(img('sparkle', 'shine a'), img('sparkle', 'shine b')); g.say(w, '亮晶晶！'); g.say(1 - w, '還有菜渣…'); Sound.play('ding'); }
        g.after(1300, () => g.done(w, `只把盤子刷乾淨 ${Math.floor(clean[1 - w] * 100)}%`));
      };
      both(i => {
        const cv = h('canvas'), tool = img('scrubber', 'tool'), bar = h('i'), dish = h('div.dish', img('plate'), cv, tool);
        g.half[i].append(dish, h('div.bar', bar)); g.say(i, '刷！刷！刷！');
        const S = cv.width = cv.height = 400, c = cv.getContext('2d'), grime = img('grime');
        const paint = () => c.drawImage(grime, 0, 0, S, S);
        grime.complete && grime.naturalWidth ? paint() : grime.onload = paint;
        const cells = [];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const px = (x + .5) * S / N, py = (y + .5) * S / N; if (Math.hypot(px - S / 2, py - S / 2) < S * .31) cells.push({ x: px, y: py, dirt: 1 }); }
        const r = S * .15;
        let id = null, at = null;
        const pos = e => { const b = cv.getBoundingClientRect(), d = i ? -1 : 1; return [S / 2 + d * (e.clientX - b.left - b.width / 2) * S / b.width, S / 2 + d * (e.clientY - b.top - b.height / 2) * S / b.height]; };
        const move = ([x, y]) => { tool.style.left = x / S * 100 + '%'; tool.style.top = y / S * 100 + '%'; };
        g.on(g.side[i], 'pointerdown', e => { if (id === null) { id = e.pointerId; at = pos(e); move(at); } });
        g.on(window, 'pointerup', e => { if (e.pointerId === id) id = null; });
        g.on(window, 'pointercancel', e => { if (e.pointerId === id) id = null; });
        g.on(window, 'pointermove', e => {
          if (e.pointerId !== id || over) return;
          const to = pos(e), d = Math.hypot(to[0] - at[0], to[1] - at[1]), n = Math.floor(d / (r / 2));
          move(to);
          if (!n) return;
          c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.05)';
          for (let k = 1; k <= n; k++) {
            const x = at[0] + (to[0] - at[0]) * k / n, y = at[1] + (to[1] - at[1]) * k / n;
            c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
            for (const q of cells) if (Math.hypot(q.x - x, q.y - y) < r) q.dirt *= .95;
          }
          at = to;
          clean[i] = Math.min(1, cells.filter(q => q.dirt < .25).length / cells.length / .95);
          bar.style.width = clean[i] * 100 + '%';
          if (clean[i] >= 1) end();
        });
      });
      g.after(20000, end);
    },
  },
  {
    id: 'stack', name: '疊碗不要倒', kind: '手速', icon: 'bowl-blue', rule: '碗滑到正上方時點一下。15 秒內疊得多的人贏。',
    play(g) {
      const COLORS = ['bowl-blue', 'bowl-red', 'bowl-yellow'], st = both(() => ({ count: 0, tilt: 0 }));
      let left = 15, over = false;
      const falls = both(i => {
        const area = h('div.stack'), tower = h('div.tower'), hand = img(COLORS[0], 'bowl'), num = h('b.big', '0');
        area.append(num, tower, hand); g.half[i].append(area);
        const W = area.clientWidth, H = area.clientHeight, bw = Math.min(110, H * .42), step = bw * .19, s = st[i];
        [tower, hand].forEach(e => e.style.setProperty('--bw', bw + 'px'));
        let x = 0, top = 0, t = Logic.rand(6), wait = 0;
        const put = (name, dx, n) => { const b = img(name, 'bowl'); b.style.transform = `translate(${dx - bw / 2}px, ${-n * step}px)`; tower.append(b); return b; };
        put('bowl-yellow', 0, 0);
        g.on(g.side[i], 'pointerdown', () => {
          if (wait > 0 || over) return;
          const dx = x, off = dx - top, name = COLORS[s.count % 3], ok = Math.abs(off) < bw * .4;
          hand.style.opacity = 0;
          if (ok) {
            s.count++; s.tilt += Math.abs(off); top = dx; wait = .28;
            put(name, dx, s.count).classList.add('land'); num.textContent = s.count; Sound.play('clink');
            g.say(i, Math.abs(off) < bw * .07 ? '完美！' : '穩住…');
            tower.style.transform = `translate(${-top}px, ${Math.max(0, s.count * step - H * .22)}px)`;
          } else {
            wait = .9; Sound.play('bad'); g.say(i, '哎呀，滑掉了');
            const b = put(name, dx, s.count + 1); b.style.setProperty('--dir', Math.sign(off)); b.classList.add('slip'); g.after(700, () => b.remove());
          }
        });
        return dt => {
          if (wait > 0) { wait -= dt; if (wait > 0) return; hand.src = `img/${COLORS[s.count % 3]}.webp`; hand.style.opacity = 1; }
          t += dt * (2.1 + s.count * .13);
          const swing = Math.sin(t) * (W / 2 - bw * .5);
          x = top + swing; // 塔會移回畫面中央，所以位置都相對於塔頂
          hand.style.transform = `translate(${W / 2 + swing - bw / 2}px, 0)`;
        };
      });
      both(i => g.say(i, '點一下放碗'));
      g.loop(dt => {
        if (over) return;
        left -= dt; g.clock(left);
        falls.forEach(f => f(dt));
        if (left > 0) return;
        over = true; Sound.play('ding'); both(i => g.say(i, '時間到！'));
        const w = Logic.stackWinner(...st);
        g.after(1100, () => g.done(w, w === null ? '' : st[0].count === st[1].count ? `和對方一樣疊了 ${st[0].count} 個，但是疊得比較歪` : `只疊了 ${st[1 - w].count} 個碗，對方疊了 ${st[w].count} 個`));
      });
    },
  },
  {
    id: 'fridge', name: '冰箱少了誰', kind: '腦力', icon: 'milk', rule: '記住冰箱裡的東西，開門後少了哪一樣？先答對 2 題贏。',
    play(g) {
      const grid = (i, items) => g.half[i].replaceChildren(h('div.fridge', items.map(n => img(n))));
      quiz(g, {
        target: 2, max: 5, ask(round, open) {
          const q = Logic.fridge(Object.keys(FOODS), Math.min(8, 6 + round));
          both(i => { grid(i, q.items); g.say(i, '快記住！'); });
          g.after(3600, () => {
            both(i => { g.half[i].firstChild.classList.add('shut'); g.say(i, '關門…'); }); Sound.play('pop');
            g.after(1100, () => { both(i => grid(i, q.left)); Sound.play('pop'); open('少了誰？', q.options.map(n => ({ value: n, node: () => img(n) })), q.missing); });
          });
        },
      });
    },
  },
  {
    id: 'count', name: '數碗公', kind: '腦力', icon: 'bowl-red', rule: '碗公會一直掉下來，看完才問你哪一色有幾個。先答對 2 題贏。',
    play(g) {
      const COLORS = ['blue', 'red', 'yellow'];
      quiz(g, {
        target: 2, max: 5, ask(round, open) {
          const n = COLORS.map(() => 2 + Logic.rand(4 + Math.min(round, 2)));
          const drops = Logic.shuffle(n.flatMap((k, c) => Array(k).fill(COLORS[c]))), gap = 3400 / drops.length;
          const xs = drops.map(() => 6 + Logic.rand(70));
          both(i => {
            g.say(i, '三種顏色都要數');
            g.half[i].replaceChildren(h('div.rain', drops.map((c, k) => { const b = img('bowl-' + c, 'fall'); b.style.left = xs[k] + '%'; b.style.animationDelay = k * gap + 'ms'; return b; })));
          });
          g.after(3400 + 1700, () => {
            const c = Logic.rand(3);
            both(i => g.half[i].replaceChildren(h('div.asked', img('bowl-' + COLORS[c]), h('b.big', '× ?'))));
            Sound.play('pop');
            open(`${'藍紅黃'[c]}色的碗有幾個？`, Logic.countOptions(n[c]).map(v => ({ value: v, node: () => String(v) })), n[c]);
          });
        },
      });
    },
  },
  {
    id: 'rps', name: '反著猜拳', kind: '腦力', icon: 'scissors', rule: '看清楚是要贏、要輸還是要平手，再出拳。先答對 3 題贏。',
    play(g) {
      const HANDS = [['scissors', '剪刀'], ['stone', '石頭'], ['rag', '抹布']], ORDER = { win: '要贏它', lose: '要輸它', tie: '要平手' };
      let before = '';
      quiz(g, {
        target: 3, max: 8, ask(_, open) {
          both(i => { g.half[i].replaceChildren(h('div.asked', h('b.big', '…'))); g.say(i, '準備出拳'); });
          g.after(700 + Logic.rand(900), () => {
            let shown, order;
            do { shown = Logic.rand(3); order = ['win', 'lose', 'lose', 'tie'][Logic.rand(4)]; } while (shown + order === before);
            before = shown + order; Sound.play('pop');
            both(i => g.half[i].replaceChildren(h('div.asked', img(HANDS[shown][0]), h('b.order.' + order, ORDER[order]))));
            open(`它出${HANDS[shown][1]}`, HANDS.map((x, v) => ({ value: v, node: () => img(x[0]) })), Logic.rpsAnswer(shown, order));
          });
        },
      });
    },
  },
  {
    id: 'micro', name: '微波爐讀秒', kind: '默契', icon: 'microwave', rule: '倒數到一半數字會消失。心裡默數，在歸零那一刻按下去。',
    play(g) {
      const total = 6 + Logic.rand(7) / 2, hits = [null, null], start = performance.now();
      let hidden = false, over = false;
      const ui = both(i => {
        const num = h('span', total.toFixed(1)), btn = h('button.go', '叮！');
        g.half[i].append(h('div.micro', img('microwave'), img('drum', 'food'), num), btn); g.say(i, `${total} 秒後歸零`);
        g.on(btn, 'pointerdown', () => {
          if (hits[i] !== null || over || !hidden) return;
          hits[i] = (performance.now() - start) / 1000 - total; btn.disabled = true; btn.textContent = '按好了'; Sound.play('tap');
          if (hits.every(x => x !== null)) end();
        });
        btn.disabled = true;
        return { num, btn };
      });
      const end = () => {
        over = true;
        g.after(700, () => {
          Sound.play('ding');
          const off = hits.map(x => x === null ? null : Math.abs(x)), w = Logic.closer(...off);
          const text = x => x === null ? '沒有按' : `${x < 0 ? '早' : '晚'}了 ${Math.abs(x).toFixed(2)} 秒`;
          both(i => { ui[i].num.textContent = '0.0'; g.say(i, text(hits[i])); });
          g.after(1900, () => g.done(w, w === null ? '' : hits[1 - w] === null ? '忘記按微波爐' : `${text(hits[1 - w])}，對方只差 ${off[w].toFixed(2)} 秒`));
        });
      };
      g.loop(() => {
        if (over) return;
        const t = (performance.now() - start) / 1000;
        if (!hidden) both(i => ui[i].num.textContent = (total - t).toFixed(1));
        if (!hidden && t > 2.5) { hidden = true; both(i => { ui[i].num.textContent = '？'; ui[i].btn.disabled = false; g.say(i, '繼續默數…'); }); Sound.play('pop'); }
        if (t > total + 4) end();
      });
    },
  },
  {
    id: 'know', name: '你懂我嗎', kind: '默契', icon: 'heart', rule: '輪流拿手機，選自己的答案，再猜對方的。猜中比較多的人贏。',
    play(g) {
      const qs = Logic.shuffle(QUESTIONS).slice(0, 3), own = [[], []], guess = [[], []], name = g.names;
      const page = (...kids) => g.full.replaceChildren(h('div.know', ...kids));
      const pass = i => {
        const b = h('button.main', '我是' + name[i] + '，開始');
        g.on(b, 'click', () => { Sound.play('tap'); step(i, 0); });
        page(img(g.sprite[i] + '-ok', 'who'), h('h2', '手機交給' + name[i]), h('p', `${name[1 - i]}先轉過去，不要偷看。`), b);
      };
      const step = (i, k) => {
        if (k === 6) return i === 0 ? pass(1) : reveal();
        const [q, ...opts] = qs[k >> 1], mine = k % 2 === 0;
        page(h('p.tag' + (mine ? '' : '.other'), mine ? '選你自己的答案' : `猜${name[1 - i]}選了什麼`), h('h2', q),
          h('div.choices', opts.map((o, v) => { const b = h('button', o); g.on(b, 'click', () => { Sound.play('tap'); (mine ? own : guess)[i].push(v); step(i, k + 1); }); return b; })),
          h('p.small', `第 ${(k >> 1) + 1} 題，共 3 題`));
      };
      const reveal = () => {
        const hit = both(i => qs.filter((_, k) => guess[i][k] === own[1 - i][k]).length), w = hit[0] === hit[1] ? null : hit[0] > hit[1] ? 0 : 1;
        const b = h('button.main', '看結果');
        g.on(b, 'click', () => g.done(w, `只猜中 ${name[w]} ${hit[1 - w]} 題，對方猜中 ${hit[w]} 題`));
        const line = (i, k) => { const ok = guess[1 - i][k] === own[i][k], o = qs[k].slice(1); return h('li' + (ok ? '.ok' : ''), h('b', `${name[i]}選「${o[own[i][k]]}」`), h('span', ok ? `${name[1 - i]}猜中了` : `${name[1 - i]}猜「${o[guess[1 - i][k]]}」`)); };
        Sound.play('win');
        page(h('h2', '答案揭曉'), h('div.answers', qs.map((q, k) => h('section', h('h3', q[0]), h('ul', both(i => line(i, k)))))), h('p', `${name[0]}猜中 ${hit[0]} 題，${name[1]}猜中 ${hit[1]} 題`), b);
      };
      pass(0);
    },
  },
];
