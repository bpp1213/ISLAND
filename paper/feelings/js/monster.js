// 一隻怪獸由身體、兩隻手、眼睛、表情五張圖疊起來，換心情只換圖
const pic = name => `img/${name}.webp`;
const make = (tag, cls = '', html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };

class Monster {
  constructor(who) {
    this.who = who;
    this.el = make('div', 'monster', `<div class="bodywrap"><img class="body" src="${pic(who + '-body')}" alt="">
      <img class="face eyes" alt=""><img class="face shut" src="${pic('eyes-shut')}" alt=""><img class="face look" alt="">
      <img class="arm l" src="${pic(who + '-armL')}" alt=""><img class="arm r" src="${pic(who + '-armR')}" alt=""></div>
      <div class="fx"><img class="tear a" src="${pic('tear')}" alt=""><img class="tear b" src="${pic('tear')}" alt=""><img class="puff a" src="${pic('puff')}" alt=""><img class="puff b" src="${pic('puff')}" alt=""><img class="zz a" src="${pic('zzz')}" alt=""><img class="zz b" src="${pic('zzz')}" alt=""></div>`);
    this.el.style.setProperty('--blink', (3 + Math.random() * 2.5).toFixed(1) + 's');
  }
  // 除了六種心情，還有 calm（平靜）和 sleep（睡著）
  mood(m) {
    this.el.dataset.mood = m;
    const eyes = { happy: 'eyes-smile', sleep: 'eyes-shut', calm: this.who + '-open' }[m] || `${this.who}-${m}`;
    this.el.querySelector('.eyes').src = pic(eyes);
    this.el.querySelector('.look').src = pic('look-' + (m === 'sleep' ? 'calm' : m));
    return this;
  }
  move(name, ms = 600) {
    const w = this.el.querySelector('.bodywrap');
    w.classList.remove(...[...w.classList].filter(c => c.startsWith('do-')));
    void w.offsetWidth;
    w.classList.add('do-' + name);
    clearTimeout(this.t);
    this.t = setTimeout(() => w.classList.remove('do-' + name), ms);
  }
}
