// 麻雀牌の描画(上海・四川省で共通)。ブラウザ専用。
//
// 牌の id:
//   'm1'〜'm9' 萬子 / 'p1'〜'p9' 筒子 / 's1'〜's9' 索子
//   'we','ws','ww','wn' 東南西北 / 'dw','dg','dr' 白發中
//   'f1'〜'f4' 花(梅蘭菊竹) / 'z1'〜'z4' 季節(春夏秋冬)
// 花どうし、季節どうしは、どれとどれでも消せる。

const KANJI = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const WIND = { we: '東', ws: '南', ww: '西', wn: '北' };
const DRAGON = { dg: '發', dr: '中' };
const FLOWER = ['', '梅', '蘭', '菊', '竹'];
const SEASON = ['', '春', '夏', '秋', '冬'];

// 筒・索の並べ方(3×3 のどのマスに置くか。0〜8 = 左上から右下)
const SPOTS = {
  1: [4],
  2: [1, 7],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
  7: [0, 2, 3, 4, 5, 6, 8],
  8: [0, 1, 2, 3, 5, 6, 7, 8],
  9: [0, 1, 2, 3, 4, 5, 6, 7, 8],
};

// 同じ種類として消せるか調べるためのキー
export function keyOf(id) {
  if (id[0] === 'f') return 'flower';
  if (id[0] === 'z') return 'season';
  return id;
}

function spots(n, tag, cls) {
  return SPOTS[n]
    .map((c) => {
      const row = Math.floor(c / 3) + 1;
      const col = (c % 3) + 1;
      const mid = c === 4 && n % 2 === 1 ? ' mid' : '';
      return `<${tag} class="${cls}${mid}" style="grid-row:${row};grid-column:${col}"></${tag}>`;
    })
    .join('');
}

// 牌の絵(HTML)
export function faceHtml(id) {
  const k = id[0];
  const n = Number(id.slice(1));
  if (k === 'm') return `<span class="mj-top red">${KANJI[n]}</span><span class="mj-bot">萬</span>`;
  if (k === 'p') return `<span class="mj-grid p">${spots(n, 'i', 'dot')}</span><span class="mj-idx">${n}</span>`;
  if (k === 's') return `<span class="mj-grid s">${spots(n, 'b', 'stick')}</span><span class="mj-idx">${n}</span>`;
  if (k === 'w') return `<span class="mj-big">${WIND[id]}</span>`;
  if (id === 'dw') return `<span class="mj-white"></span>`;
  if (k === 'd') return `<span class="mj-big ${id === 'dg' ? 'green' : 'red'}">${DRAGON[id]}</span>`;
  if (k === 'f') return `<span class="mj-big flower">${FLOWER[n]}</span><span class="mj-idx">${n}</span>`;
  return `<span class="mj-big season">${SEASON[n]}</span><span class="mj-idx">${n}</span>`;
}

export function faceLabel(id) {
  const k = id[0];
  const n = Number(id.slice(1));
  if (k === 'm') return `${KANJI[n]}萬`;
  if (k === 'p') return `${n}筒`;
  if (k === 's') return `${n}索`;
  if (k === 'w') return WIND[id];
  if (id === 'dw') return '白';
  if (k === 'd') return DRAGON[id];
  if (k === 'f') return `花(${FLOWER[n]})`;
  return `季節(${SEASON[n]})`;
}

// 牌1枚の部品。位置は呼び出し側で style に入れる。
export function tileEl(id) {
  const el = document.createElement('div');
  el.className = 'mj-tile';
  el.innerHTML = `<span class="mj-face">${faceHtml(id)}</span>`;
  el.setAttribute('aria-label', faceLabel(id));
  return el;
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
