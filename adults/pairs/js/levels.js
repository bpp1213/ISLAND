// 關卡形狀。每一層是 [左移, 上移, ...列]，單位是一張牌；X 是牌，. 是空位，列首的 > 代表整列往右半張。
// single：有多少比例的牌只出現一對。只有一對的牌怎麼配都不會卡住，所以數字越小越難。
// flowers：放幾組花牌（春夏秋冬、梅蘭竹菊），組內可以互配。
(function (root) {
  'use strict';
  const LEVELS = [
    { name: '茶杯', single: 1, flowers: 0, layers: [
      [0, 0, 'XXXX..', 'XXXXXX', 'XXXX.X', 'XXXXXX', 'XXXX..'],
      [1, 1, 'XX', 'XX', '>X']] },
    { name: '燈籠', single: 1, flowers: 0, layers: [
      [0, 0, '..XX..', '.XXXX.', 'XXXXXX', 'XXXXXX', '.XXXX.', '..XX..', '>..X'],
      [2, 1, 'XX', 'XX', 'XX', 'XX'],
      [2.5, 2.5, 'X']] },
    { name: '小山', single: .6, flowers: 0, layers: [
      [0, 0, '>...X', '...XX', '>..XXX', '..XXXX', '>.XXXXX', '.XXXXXX', 'XXXXXXXX'],
      [2, 3, '.XX.', '>XXX', 'XXXX'],
      [3, 4.5, 'XX']] },
    { name: '小魚', single: .5, flowers: 0, layers: [
      [0, 0, '..XXX...', '.XXXXX.X', 'XXXXXXXX', 'XXXXXXXX', '.XXXXX.X', '..XXX...'],
      [1, 1, '.XXX', 'XXXX', 'XXXX', '.XXX'],
      [2.5, 2, 'X', 'X']] },
    { name: '花朵', single: .4, flowers: 1, layers: [
      [0, 0, '..XXX..', '..XXX..', 'XXXXXXX', 'XXXXXXX', 'XXXXXXX', '..XXX..', '...X...', '.XXXXX.'],
      [0, 0, '...X...', '.......', '..XXX..', 'X.XXX.X', '..XXX..'],
      [2.5, 2.5, 'XX', 'XX']] },
    { name: '房子', single: .35, flowers: 1, layers: [
      [0, 0, '...XX...', '..XXXX..', '.XXXXXX.', 'XXXXXXXX', '.XXXXXX.', '.XX..XX.', '.XX..XX.'],
      [0, 1, '...XX...', '..XXXX..', '.XXXXXX.', '.X.XX.X.', '.X....X.'],
      [3, 2.5, 'XX']] },
    { name: '蝴蝶', single: .3, flowers: 1, layers: [
      [0, 0, 'XX....XX', 'XXX..XXX', 'XXXXXXXX', '.XXXXXX.', 'XXXXXXXX', 'XXX..XXX', 'XX....XX'],
      [0, 1, 'XX....XX', '.XXXXXX.', '...XX...', '.XXXXXX.', 'XX....XX'],
      [3, 2, 'XX', 'XX', 'XX']] },
    { name: '石虎', single: .2, flowers: 2, layers: [
      [0, 0, 'X......X', 'XX....XX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.'],
      [0, 1, 'X......X', '..XXXX..', '.X.XX.X.', '.XXXXXX.', '..XXXX..'],
      [2, 2, '.XX.', '....', 'XXXX', '.XX.']] },
    { name: '鳳梨', single: .25, flowers: 2, layers: [
      [0, 0, '.X.XX.X.', '..XXXX..', '.XXXXXX.', '.XXXXXX.', '.XXXXXX.', '.XXXXXX.', '.XXXXXX.', '..XXXX..'],
      [2, 2, 'XXXX', 'XXXX', 'XXXX', 'XXXX', 'XXXX'],
      [2.5, 2.5, 'XXX', 'XXX', 'XXX', 'XXX']] },
    { name: '牌樓', single: .1, flowers: 2, layers: [
      [0, 0, '..XXXX..', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '.X.XX.X.', '.X.XX.X.', '.X.XX.X.', 'XXXXXXXX'],
      [0, 0, '..XXXX..', '.XXXXXX.', '.XXXXXX.', '..XXXX..', '.X.XX.X.', '.X.XX.X.', '.X.XX.X.'],
      [2, .5, 'XXXX', 'XXXX', '.XX.']] },
    { name: '小火車', single: .15, flowers: 2, layers: [
      [0, 0, 'XXX.....', 'XXX..X..', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XX..XX.'],
      [0, 0, 'XXX.....', 'XXX..X..', 'XXXXXXX.', 'XXXXXXX.', 'XXXXXXX.', '........', '.XX..XX.'],
      [0, 2, 'XX.XXX', 'XX.XXX', 'XX.XXX']] },
    { name: '大圓桌', single: 0, flowers: 2, layers: [
      [0, 0, '...XX...', '.XXXXX..', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..'],
      [1, 1, '.XXX..', 'XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX', '.XXXX.'],
      [2, 2, 'XXXX', 'XXXX', 'XXXX', '.XX.'],
      [3, 2.5, 'XX', 'XX']] },
  ];
  root.PairsLevels = LEVELS;
  if (typeof module !== 'undefined') module.exports = LEVELS;
})(typeof self !== 'undefined' ? self : globalThis);
