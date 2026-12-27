(() => {
  const $ = id => document.getElementById(id), root = document.body;
  const D = Data, F = D.feelings, wait = ms => new Promise(r => setTimeout(r, ms));
  const kinds = Object.keys(D.monsters);
  let run = 0, level = 'small', lastPics = [], replay = '', idle;

  // 回首頁時 run 會加一，舊流程的等待就不再往下走
  const live = p => { const r = run; return new Promise(ok => Promise.resolve(p).then(v => { if (r === run) ok(v); })); };
  const caption = t => { $('caption').textContent = t; };
  const say = (t, o) => { caption(t); return live(Sound.say(t, o)); };
  const show = s => { root.dataset.screen = s; };
  const sky = c => { root.style.setProperty('--sky', c); };
  const goal = k => { $('goal').style.setProperty('--k', Math.min(1, k)); };
  const load = list => list.forEach(n => { new Image().src = pic(n); });

  function reset() {
    run++; Sound.hush(); clearInterval(idle);
    $('tray').replaceChildren(); $('actor').replaceChildren(); $('play').replaceChildren(); $('play').className = '';
    root.classList.remove('sunny', 'acting', 'asking'); $('thought').classList.remove('on');
    goal(0); caption(''); sky('');
  }

  function enter(who, mood) {
    const m = new Monster(who).mood(mood);
    $('actor').replaceChildren(m.el);
    m.el.classList.add('enter');
    return m;
  }

  const faceCard = (who, f) => {
    const b = make('button', 'card face', '<span class="art"></span><b></b>');
    b.firstChild.append(new Monster(who).mood(f).el);
    b.lastChild.textContent = F[f].word;
    return b;
  };
  const toolCard = t => { const b = make('button', 'card tool', `<span class="art"><img src="${pic('do-' + t)}" alt=""></span><b></b>`); b.lastChild.textContent = D.tools[t].word; return b; };

  // 出卡片並等孩子選。check 回傳 false 代表再看看；閒置一陣子會重講一次問題
  function ask(cards, question, check = () => true, hint) {
    const r = run, tray = $('tray');
    tray.replaceChildren(); tray.dataset.n = cards.length;
    root.classList.add('asking');
    replay = question;
    say(question);
    return new Promise(done => {
      let quiet = 0;
      clearInterval(idle);
      idle = setInterval(() => { if (++quiet % 12 === 0) { say(replay); if (quiet >= 24) hint?.classList.add('hint'); } }, 1000);
      cards.forEach((b, i) => {
        b.type = 'button'; b.style.setProperty('--i', i);
        b.onclick = () => {
          if (r !== run) return;
          quiet = 0;
          if (check(b) === false) return;
          clearInterval(idle); cards.forEach(c => { c.disabled = true; c.classList.toggle('chosen', c === b); });
          root.classList.remove('asking');
          setTimeout(() => { if (r === run) { tray.replaceChildren(); done(b); } }, 650);
        };
        tray.append(b);
      });
    });
  }

  async function comfort(m, tools, feeling, event) {
    const cards = tools.map(toolCard), n = D.monsters[m.who];
    const b = await ask(cards, event ? `我們怎麼陪${n}呢？` : '你想試試看哪一個？', () => { Sound.tap(); });
    const t = tools[cards.indexOf(b)], r = run, box = $('play');
    const how = Logic.fill(D.tools[t].how, m.who);
    root.classList.add('acting'); box.className = 'act-' + t; goal(0);
    await live(wait(450));
    replay = how; say(how);
    let quiet = 0;
    const seen = k => { if (r !== run) return; goal(k); quiet = 0; };
    clearInterval(idle);
    // 只有進度真的停住才提醒
    let before = -1;
    idle = setInterval(() => { const k = $('goal').style.getPropertyValue('--k'); quiet = k === before ? quiet + 1 : 0; before = k; if (quiet && quiet % 12 === 0) say(how); }, 1000);
    await live(Acts[t]({ box, m, goal: k => { if (r === run) goal(k); }, say: (x, o) => say(x, o), caption: x => { if (r === run) caption(x); }, event, word: F[feeling].word, live: () => r === run }));
    clearInterval(idle);
    goal(1);
    const sleepy = feeling === 'tired';
    m.mood(sleepy ? 'sleep' : feeling === 'happy' ? 'happy' : 'calm');
    root.classList.add('sunny'); sky(sleepy ? '#5f6a9a' : ''); Sound.calm();
    await live(wait(500));
    if (event) {
      await say(sleepy ? `${n}舒服地睡著了。` : feeling === 'happy' ? `${n}更開心了，謝謝你陪牠。` : `${n}好多了，謝謝你陪牠。`);
      if (!sleepy) { m.mood('happy'); m.move('hop'); await live(wait(900)); }
    }
    root.classList.remove('acting'); box.className = ''; box.replaceChildren(); goal(0);
  }

  async function game(lv) {
    reset(); Isle.start(); level = lv; show('game');
    const list = Logic.plan(lv, Math.random, lastPics);
    lastPics = list.map(q => q.event.pic);
    list.forEach(q => load([`${q.who}-body`, `${q.who}-armL`, `${q.who}-armR`, `${q.who}-open`, 'ev-' + q.event.pic, 'eyes-smile', ...q.faces.flatMap(f => ['look-' + f, f === 'happy' ? 'eyes-smile' : `${q.who}-${f}`]), ...q.tools.map(t => 'do-' + t)]));
    $('dots').replaceChildren(...list.map(() => make('i')));
    for (const [i, q] of list.entries()) {
      const n = D.monsters[q.who], f = F[q.feeling];
      root.classList.remove('sunny'); sky('');
      $('dots').children[i].className = 'now';
      const m = enter(q.who, 'calm');
      await say(i ? `又有一隻小怪獸來了，牠是${n}。` : `你好，這是${n}。`);
      $('event').src = pic('ev-' + q.event.pic); $('thought').classList.add('on');
      m.mood(q.feeling); Sound.soft();
      await say(Logic.fill(q.event.what, q.who));
      const cards = q.faces.map(x => faceCard(q.who, x)), right = cards[q.faces.indexOf(q.feeling)];
      await ask(cards, `看看${n}的臉，牠現在覺得怎麼樣？`, b => {
        const x = q.faces[cards.indexOf(b)];
        if (x === q.feeling) { Sound.yes(); return true; }
        Sound.hmm(); b.classList.add('rest'); b.disabled = true;
        right.classList.toggle('hint', cards.filter(c => !c.disabled).length === 1);
        m.move('nod', 900);
        say(`這是${F[x].word}的臉。再看看${n}，${f.clue}`);
        return false;
      }, right);
      sky(f.sky);
      await say(`對，${n}很${f.word}。`.replace('很累累', '累累的'));
      await say(f.ok);
      $('thought').classList.remove('on');
      await comfort(m, q.tools, q.feeling, q.event);
      $('dots').children[i].className = 'done';
      m.el.classList.add('leave'); await live(wait(700));
    }
    finish(list);
  }

  // 我的心情：孩子選自己的心情，小怪獸陪他做。沒有對錯，也不會記錄
  async function mine() {
    reset(); Isle.start(); show('game'); $('dots').replaceChildren();
    const who = kinds[Math.floor(Math.random() * kinds.length)], all = Object.keys(F), m = enter(who, 'calm');
    const cards = all.map(f => faceCard(who, f));
    const f = all[cards.indexOf(await ask(cards, '你現在覺得怎麼樣？選一個跟你一樣的臉。', () => { Sound.yes(); }))];
    m.mood(f); sky(F[f].sky);
    await say(`你現在${f === 'tired' ? '累累的' : '很' + F[f].word}。謝謝你告訴我。`);
    await say(F[f].ok);
    let tools = [...F[f].me];
    for (;;) {
      await comfort(m, tools, f, null);
      if (Isle.last) break;
      const good = make('button', 'card face', '<span class="art"></span><b>好多了</b>'), more = make('button', 'card tool', `<span class="art"><img src="${pic('heart')}" alt=""></span><b>還要陪</b>`);
      good.firstChild.append(new Monster(who).mood('happy').el);
      if (await ask([good, more], '現在有沒有好一點？', () => { Sound.tap(); }) === good) break;
      await say('沒關係，我們再試一個。');
    }
    m.mood('happy'); m.move('hop'); Sound.calm();
    await say('太好了。也可以把你的心情，告訴身邊的大人。');
    if (f === 'tired') await say('累累的時候，去休息一下吧。');
    finish([{ who, feeling: f }], true);
  }

  async function finish(list, self) {
    reset(); Isle.done(); Isle.rest(); show('end'); root.classList.add('sunny');
    $('friends').replaceChildren(...list.map(q => new Monster(q.who).mood('happy').el));
    $('chat').textContent = D.chat[list[Math.floor(Math.random() * list.length)].feeling];
    $('again').onclick = () => { Sound.tap(); self ? mine() : game(level); };
    $('again').hidden = true;
    Sound.calm();
    replay = (self ? '' : `今天你陪了${'零一二三四'[list.length]}隻小怪獸，你好溫柔。`) + '眼睛也要休息囉，看看窗外，動一動身體吧。';
    say(replay);
    await live(wait(9000));                    // 先休息一下，再出現「再玩一次」
    $('again').hidden = false;
  }

  function home() { Isle.rest(); reset(); show('home'); }

  // 首頁的怪獸，點一下會換心情
  const crowd = [['maomao', 'happy'], ['bobo', 'sad'], ['doudou', 'angry'], ['huhu', 'shy']];
  $('crowd').append(...crowd.map(([who, mood]) => {
    const m = new Monster(who).mood(mood), b = make('button', 'pal'), all = Object.keys(F);
    b.type = 'button'; b.setAttribute('aria-label', D.monsters[who]); b.append(m.el);
    b.onclick = () => { const next = all[(all.indexOf(m.el.dataset.mood) + 1) % all.length]; m.mood(next); m.move('hop'); Sound.jump(); Sound.say(F[next].word); };
    return b;
  }));

  $('small').onclick = () => { Sound.tap(); game('small'); };
  $('big').onclick = () => { Sound.tap(); game('big'); };
  $('mine').onclick = () => { Sound.tap(); mine(); };
  document.querySelectorAll('.tohome').forEach(b => { b.onclick = () => { Sound.tap(); home(); }; });
  $('repeat').onclick = () => { if (replay) say(replay); };
  $('mute').onclick = () => { const on = !Sound.muted; Sound.setMuted(on); $('mute').setAttribute('aria-pressed', on); $('mute').lastChild.textContent = on ? '聲音關' : '聲音開'; };
  $('tips').onclick = () => $('guide').showModal();
  $('guide').onclick = e => { if (e.target === $('guide') || e.target.closest('button')) $('guide').close(); };
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('dragstart', e => e.preventDefault());
  show('home');
})();
