
const paths = {
  phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  watch:'<rect x="6" y="7" width="12" height="10" rx="3"/><path d="m8 7 1-5h6l1 5m-8 10 1 5h6l1-5m-4-7v2l1 1"/>',
  screen:'<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M12 16v5m-4 0h8"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8m-8 4h6"/>',
  arrow:'<path d="M12 4v15m-5-5 5 5 5-5"/>',
  brain:'<path d="M12 5a3 3 0 0 0-5.5-1A4 4 0 0 0 4 10a4 4 0 0 0 0 6 4 4 0 0 0 8 1V5Zm0 3h4l3-3m-7 7h8m-8 4h4l3 3M7 8h2m-2 8h2"/><circle cx="19" cy="5" r="1"/><circle cx="20" cy="12" r="1"/><circle cx="19" cy="19" r="1"/>',
  flag:'<path d="M5 21V4c5-4 9 4 14 0v11c-5 4-9-4-14 0"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m15 9-2 4-4 2 2-4 4-2Z"/>',
  chart:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m6 15 4-5 3 3 5-6"/>',
  cloud:'<path d="M7 18a5 5 0 1 1 1-10 6 6 0 0 1 11 2 4 4 0 0 1 0 8Z"/>',
  books:'<path d="M4 4v16m5-16v16m5-16v16m3-15 4 14"/>',
  spark:'<path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4L12 2Z"/>',
  gem:'<path d="m2 9 5-5h10l5 5-10 12L2 9Zm0 0h20M8 9l4 12 4-12"/>',
  heart:'<path d="M20.8 8.4c0-4-5-5.6-8.8-1.3C8.2 2.8 3.2 4.4 3.2 8.4c0 4.5 8.8 10.6 8.8 10.6s8.8-6.1 8.8-10.6Z"/>',
  pulse:'<path d="M20.8 8.4c0-4-5-5.6-8.8-1.3C8.2 2.8 3.2 4.4 3.2 8.4c0 4.5 8.8 10.6 8.8 10.6s8.8-6.1 8.8-10.6Z"/><path d="M4 11h4l2-3 2 6 2-3h6"/>',
  db:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
  mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8"/>',
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m8 12 3 3 5-6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1"/><path d="m3 17 6-5 4 4 4-6 4 5"/>',
};
export const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
export const header = (title, state = '产品规划', symbol = '') => `<header><h1>${symbol ? icon(symbol, 'green') + ' ' : ''}${title}</h1><small>${state}</small></header>`;
export const tile = ([symbol,title,detail = '', cls = '']) => `<div class="tile ${cls}">${symbol ? icon(symbol) : ''}<span>${title}</span>${detail ? `<small>${detail}</small>` : ''}</div>`;
export const grid = (n, rows) => `<div class="grid cols${n}">${rows.map(tile).join('')}</div>`;
export const card = (title, desc, cls = '', symbol = '') => `<section class="card center ${cls}">${symbol ? icon(symbol,'leadicon') : ''}<h2>${title}</h2>${desc ? `<p class="description">${desc}</p>` : ''}</section>`;
export const arrow = () => `<div class="arrow">${icon('arrow')}</div>`;
export const connect = (...cards) => cards.join(arrow());
export const stacked = (...cards) => `<div class="stack">${cards.join('')}</div>`;
export const group = (title, content, cls = '') => `<section class="card ${cls}"><h2 class="subhead">${title}</h2>${content}</section>`;
export const route = (symbol, title, desc) => `<section class="card route">${icon(symbol)}<div><h3>${title}</h3><p class="description">${desc}</p></div></section>`;
export const prototype = '未来设计 / Prototype · 虚构示例数据';
const sample = '今天学懂了置信区间，晚上练了 40 分钟胸肌。';
export function phone(state = 'confirm') {
  const body = {listen:'正在听写…<br>点麦克风结束',confirm:sample,done:'已接收 · 处理中<br>原文已保存，可查看处理回执。'}[state];
  const action = {listen:'开始说话',confirm:'确认发送',done:'查看回执'}[state];
  return `<div class="phone"><span class="island"></span><span class="deviceTitle">人生冒险 · 随身入口</span><div class="recognized">${body}</div><span class="mic">${icon(state === 'done' ? 'check' : 'mic')}</span><span class="send">${action}</span><span class="homebar"></span></div>`;
}
export function watch() {
  return `<div class="watch"><span class="strap"></span><div class="watchFace"><b>人生冒险</b><span class="mic">${icon('mic')}</span><span>点按说话</span></div></div>`;
}
export const devicePair = () => `<div class="grid cols2 devices"><figure>${phone()}<figcaption>iPhone</figcaption></figure><figure>${watch()}<figcaption>Apple Watch</figcaption></figure></div>`;
export const figure = (name, content, css) => `<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name}</title><style>${css}</style><body><main class="plate" aria-label="${name}">${content}</main></body></html>`;
