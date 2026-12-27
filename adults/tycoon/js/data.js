// 所有數值都在這裡，調完用 node tycoon/tools/simulate.js 檢查難度。
(function (root) {
  const D = {
    NIGHTS: 28,
    DAYS: ['週一', '週二', '週三', '週四', '週五', '週六', '週日'],
    CROWD: [.75, .8, .9, .95, 1.25, 1.5, 1.3],
    // 客人：學生、家庭、上班族、觀光客。wtp 願意付的價錢，wait 能忍受的排隊人數
    TYPES: {
      student: { name: '學生', wtp: .94, wait: 6 },
      family: { name: '家庭', wtp: 1.02, wait: 5 },
      worker: { name: '上班族', wtp: 1.14, wait: 3.6 },
      tourist: { name: '觀光客', wtp: 1.26, wait: 6.5 },
    },
    MIX: [[.4, .2, .3, .1], [.4, .2, .3, .1], [.38, .22, .3, .1], [.36, .22, .3, .12], [.28, .2, .4, .12], [.24, .34, .1, .32], [.18, .45, .1, .27]],
    // cost 食材行情、fair 行情價、serve 做一份的秒數、spoil 沒賣完隔天壞掉的比例、hot 正數是熱食、love 對應四種客人
    STALLS: {
      hulu: { name: '糖葫蘆', cost: 12, fair: 40, serve: 0.58, spoil: .15, hot: 0, love: [.55, 1, .15, .55], open: 1200 },
      tea: { name: '珍珠奶茶', cost: 15, fair: 50, serve: 0.66, spoil: .2, hot: -.5, love: [1, .45, .55, .45], open: 1500 },
      chicken: { name: '鹽酥雞', cost: 28, fair: 80, serve: 0.98, spoil: .35, hot: .25, love: [.95, .5, .65, .4], open: 2500 },
      noodle: { name: '擔仔麵', cost: 25, fair: 75, serve: 0.90, spoil: .4, hot: .5, love: [.35, .75, .7, .55], open: 3200 },
      coffin: { name: '棺材板', cost: 36, fair: 100, serve: 1.17, spoil: .4, hot: .3, love: [.35, .45, .35, 1.05], open: 6500 },
      squid: { name: '烤魷魚', cost: 52, fair: 135, serve: 1.25, spoil: .5, hot: .2, love: [.4, .4, .9, .7], open: 10500 },
      ice: { name: '芒果冰', cost: 48, fair: 130, serve: 1.09, spoil: .65, hot: -1, love: [.55, .65, .35, .9], open: 14500 },
      beef: { name: '牛肉湯', cost: 65, fair: 160, serve: 1.01, spoil: 1, hot: 1, love: [.2, .55, 1.05, .6], open: 22000 },
    },
    STARTERS: ['hulu', 'tea', 'chicken'],
    BUILDS: {
      lamps: { name: '燈籠串', cost: 2500, gain: '人潮多 12%' },
      freezer: { name: '大冰櫃', cost: 3500, gain: '沒賣完的食材只壞一半' },
      roof: { name: '遮雨棚', cost: 4500, gain: '下雨天客人少跑掉很多' },
      seats: { name: '座位區', cost: 7000, gain: '客人更願意排隊，也更常吃第二攤' },
      cat: { name: '招財貓', cost: 9000, gain: '客人願意多付 6%' },
      gate: { name: '夜市牌樓', cost: 12000, gain: '人潮多 18%' },
      stage: { name: '表演舞台', cost: 14000, gain: '週五到週日人潮多 25%' },
    },
    PERKS: {
      bulk: { name: '團購進貨', gain: '所有食材便宜 12%' },
      regular: { name: '老主顧', gain: '每晚人潮多 10%' },
      late: { name: '延長營業', gain: '每晚多開 5 秒' },
      tips: { name: '小費罐', gain: '營業額多 5%' },
      music: { name: '街頭音樂', gain: '客人多忍受 1.5 個人的隊伍' },
      recipe: { name: '私房配方', gain: '客人願意多付 7%' },
      drill: { name: '出餐訓練', gain: '每一攤出餐快 12%' },
      bento: { name: '員工宵夜', gain: '員工休息時多恢復 1 格體力' },
      horn: { name: '新大聲公', gain: '每晚多 2 次老闆出手' },
      keep: { name: '真空保鮮', gain: '食材壞掉的量再少 35%' },
    },
    LEVELS: {
      easy: { name: '輕鬆', cash: 5000, crowd: 1.1, star: -.3, net: .75, note: '本錢多，人潮旺' },
      normal: { name: '正常', cash: 3500, crowd: 1, star: 0, net: 1, note: '需要看天氣和客人備貨' },
      hard: { name: '老手', cash: 2500, crowd: .9, star: .1, net: .85, note: '本錢少，浪費不起' },
    },
    GOALS: [{ stalls: 3, star: 3.2, net: 7000 }, { stalls: 4, star: 3.4, net: 18000 }, { stalls: 6, star: 3.6, net: 32000 }, { stalls: 8, star: 3.7, net: 44000 }],
    TITLES: [[8, '夜市大亨'], [7.5, '整條街的老闆'], [6, '半條街的老闆'], [4, '夜市紅人'], [2, '小有名氣'], [0, '擺攤新手']],
    WHO: { cat: '咪姨', leopard: '石虎', dog: '阿黑', monkey: '猴哥', buffalo: '牛伯', duck: '鴨妹', owl: '夜鷹', frog: '蛙仔', goat: '羊叔', mouse: '小米' },
    HP: 5,
  };
  // 事件：when 決定能不能發生，opts 是選項。效果寫在 core.js 的 FX
  D.EVENTS = {
    fair: { w: 3, title: '廟口辦熱鬧', text: '隔壁廟今晚辦活動，帶小孩的家庭會特別多。', opts: [{ t: '知道了', fx: 'fair' }] },
    exam: { w: 3, title: '段考結束', text: '附近學校今天考完試，學生準備出來大吃。', opts: [{ t: '知道了', fx: 'exam' }] },
    bus: { w: 3, title: '遊覽車來了', text: '三台遊覽車今晚停在巷口，觀光客會變多。', opts: [{ t: '知道了', fx: 'bus' }] },
    payday: { w: 3, title: '發薪日', text: '附近公司今天發薪水，上班族想好好吃一頓。', opts: [{ t: '知道了', fx: 'payday' }] },
    sale: { w: 3, title: '批發市場出清', text: '{stall}的食材今天只要半價，要不要多囤一點？', opts: [{ t: '知道了', fx: 'sale' }] },
    star: { w: 2, title: '網紅想來拍片', text: '對方希望吃的都由你招待，影片今晚就會上線。', opts: [{ t: '招待他，花 {fee}', hint: '今晚人潮多 35%', fx: 'starYes', fee: 700 }, { t: '照價收費', hint: '四成機會還是幫你宣傳', fx: 'starNo' }] },
    check: { w: 2, title: '聽說今晚有稽查', text: '環境還沒整理好，要先找人打掃嗎？', opts: [{ t: '打掃，花 {fee}', hint: '一定過關，星等小漲', fx: 'checkYes', fee: 600 }, { t: '賭他不來', hint: '一半機會被罰 {fine}，星等下降', fx: 'checkNo' }] },
    broken: { w: 2, title: '攤車出狀況', text: '{stall}的爐台怪怪的，師傅說可以馬上修。', opts: [{ t: '修好，花 {fee}', hint: '今晚正常出餐', fx: 'fixYes', fee: 500 }, { t: '先撐一晚', hint: '今晚出餐慢三成', fx: 'fixNo' }] },
    raise: { w: 2, staff: true, title: '{who}想談薪水', text: '{who}說最近很拚，希望每晚多 {raise} 元。', opts: [{ t: '答應加薪', hint: '體力全滿，手腳進步 1 級', fx: 'raiseYes' }, { t: '這次先不加', hint: '體力少 2 格', fx: 'raiseNo' }] },
    leave: { w: 2, staff: true, title: '{who}想請假', text: '{who}家裡有事，今晚想早點回去。', opts: [{ t: '准假', hint: '今晚不能上班，回來體力全滿', fx: 'leaveYes' }, { t: '請他幫忙撐一下', hint: '今晚能上班，體力少 2 格', fx: 'leaveNo' }] },
    order: { w: 3, title: '公司團購', text: '附近公司要訂 {n} 份{stall}，開市前就來拿，付 {pay}。', opts: [{ t: '接單', hint: '備貨時要多留 {n} 份，交不出來星等會掉', fx: 'orderYes' }, { t: '婉拒', hint: '專心做今晚的客人', fx: 'none' }] },
  };
  if (typeof module !== 'undefined') module.exports = D; else root.Data = D;
})(this);
