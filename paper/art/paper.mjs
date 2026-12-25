// 剪紙拼貼風的繪圖工具：色盤、紙紋與陰影濾鏡、基本形狀。
export const C = {
  cream: '#fffaf0', bun: '#fbeee0', paper: '#f3e2c0', ink: '#33304a', ink2: '#434463', teal: '#2f8f95', tealD: '#1f6a74',
  red: '#d9503f', redD: '#ae3a38', mouth: '#7d3247', tongue: '#e58084', orange: '#ee8a45', orangeD: '#c96a2b', yellow: '#f3bf4f',
  yellowL: '#f6d27a', pink: '#e98a8f', pinkD: '#c9626f', blush: '#f0a08e', green: '#6b9e63', greenD: '#3f7f62', leaf: '#7fb07c',
  wood: '#8e6248', woodL: '#c99b6a', blue: '#4a7fa8', blueD: '#345f86', sky: '#a9d8dc', hill: '#a8c48a',
  ele: '#9fa9bb', eleD: '#6f7a92', gir: '#edb757', girD: '#a9683a', bear: '#a8734e', bearD: '#855536', purple: '#8a6bb0',
};

// 三種厚度：B 背景、M 主體、S 細節。k 是撕紙邊緣的粗糙程度。
const filter = (id, dy, blur, op, k, W, H) => `<filter id="${id}" filterUnits="userSpaceOnUse" x="-20" y="-20" width="${W + 40}" height="${H + 40}" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="${k}" result="s"/>
<feTurbulence type="fractalNoise" baseFrequency=".8 .6" numOctaves="3" seed="9" result="n"/><feDiffuseLighting in="n" surfaceScale=".5" diffuseConstant="1.12" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="62"/></feDiffuseLighting>
<feComposite in="l" in2="s" operator="in" result="lt"/><feBlend in="s" in2="lt" mode="multiply" result="t"/>
<feOffset in="s" dx="-1" dy="-1.2" result="e"/><feComposite in="s" in2="e" operator="out" result="r1"/><feFlood flood-color="#000" flood-opacity=".16"/><feComposite in2="r1" operator="in" result="rd"/>
<feOffset in="s" dx="1" dy="1.2" result="e2"/><feComposite in="s" in2="e2" operator="out" result="r2"/><feFlood flood-color="#fff" flood-opacity=".5"/><feComposite in2="r2" operator="in" result="rl"/>
<feGaussianBlur in="s" stdDeviation="${blur}"/><feOffset dx="${dy * .6}" dy="${dy}" result="sb"/><feFlood flood-color="#1d1430" flood-opacity="${op}"/><feComposite in2="sb" operator="in" result="sd"/>
<feMerge><feMergeNode in="sd"/><feMergeNode in="t"/><feMergeNode in="rd"/><feMergeNode in="rl"/></feMerge></filter>`;

export const svg = (W, H, body, k = 4) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>
${filter('B', 9, 8, .38, k, W, H)}${filter('M', 5, 4, .4, k, W, H)}${filter('S', 2.2, 1.6, .38, k * .6, W, H)}</defs>${body}</svg>`;

// 陰影方向固定，所以旋轉放在濾鏡裡面。
const wrap = (lv, inner, t) => `<g ${lv ? `filter="url(#${lv})"` : ''}><g ${t ? `transform="${t}"` : ''}>${inner}</g></g>`;
export const P = (c, d, lv = 'M', t) => wrap(lv, `<path d="${d}" fill="${C[c] || c}"/>`, t);
export const E = (c, x, y, rx, ry = rx, lv = 'M', t) => wrap(lv, `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${C[c] || c}"/>`, t);
export const R = (c, x, y, w, h, r = 6, lv = 'M', t) => wrap(lv, `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${C[c] || c}"/>`, t);
export const L = (c, d, w, lv = 'S', t) => wrap(lv, `<path d="${d}" fill="none" stroke="${C[c] || c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, t);
// 花瓣狀的邊，獅子鬃毛和星星都用它
export const scallop = (x, y, r, n, amp) => {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const at = (t, k) => `${(x + r * k * Math.cos(t)).toFixed(1)} ${(y + r * k * Math.sin(t)).toFixed(1)}`;
    const a = i / n * Math.PI * 2, step = Math.PI / n;
    d += i ? `Q${at(a - step, 1 + amp)} ${at(a, 1)}` : `M${at(0, 1)}`;
  }
  return d + 'Z';
};
