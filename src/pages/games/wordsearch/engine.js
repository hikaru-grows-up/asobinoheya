// ワードサーチのルール(画面に依存しない部分)。テスト: tests/wordsearch-engine.test.mjs
// 言葉は、クロスワードの言葉一覧(../crossword/words.js)をそのまま使う。

import { WORDS } from '../crossword/words.js';

// むずかしさごとの設定: 盤の大きさ / 言葉の数 / 言葉の長さ / 並ぶ向き
const D = {
  right: [0, 1], down: [1, 0], diag: [1, 1], left: [0, -1], up: [-1, 0], diagUp: [-1, 1], diagBack: [1, -1], diagBackUp: [-1, -1],
};
export const LEVELS = {
  easy: { size: 7, count: 5, min: 3, max: 4, dirs: [D.right, D.down] },
  normal: { size: 9, count: 8, min: 3, max: 5, dirs: [D.right, D.down, D.diag] },
  hard: { size: 11, count: 12, min: 3, max: 5, dirs: Object.values(D) },
};

const isPalindrome = (w) => w === [...w].reverse().join('');
// 使える言葉(3文字以上・左右対称でないもの)
export const POOL = WORDS.map(([w, clue]) => ({ w, clue })).filter((x) => [...x.w].length >= 3 && !isPalindrome(x.w));

function shuffled(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 盤面の中で、言葉が何か所に現れるか(使える向きだけ数える)
export function countOccurrences(cells, size, word, dirs) {
  const ch = [...word];
  let n = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      for (const [dr, dc] of dirs) {
        let ok = true;
        for (let k = 0; k < ch.length && ok; k++) {
          const rr = r + dr * k, cc = c + dc * k;
          if (rr < 0 || cc < 0 || rr >= size || cc >= size || cells[rr * size + cc] !== ch[k]) ok = false;
        }
        if (ok) n++;
      }
    }
  }
  return n;
}

// 新しい問題。戻り値: { level, size, cells:[ひらがな], words:[{w,clue,start:[r,c],dir:[dr,dc]}] }
export function generate(level, rng = Math.random) {
  const L = LEVELS[level];
  for (let attempt = 0; attempt < 200; attempt++) {
    const cand = shuffled(
      POOL.filter((x) => [...x.w].length >= L.min && [...x.w].length <= L.max),
      rng
    );
    const cells = new Array(L.size * L.size).fill(null);
    const placed = [];
    for (const x of cand) {
      if (placed.length >= L.count) break;
      if (placed.some((p) => p.w === x.w)) continue;
      const ch = [...x.w];
      let done = false;
      for (let t = 0; t < 60 && !done; t++) {
        const dir = L.dirs[Math.floor(rng() * L.dirs.length)];
        const r = Math.floor(rng() * L.size), c = Math.floor(rng() * L.size);
        const er = r + dir[0] * (ch.length - 1), ec = c + dir[1] * (ch.length - 1);
        if (er < 0 || ec < 0 || er >= L.size || ec >= L.size) continue;
        let ok = true;
        for (let k = 0; k < ch.length; k++) {
          const v = cells[(r + dir[0] * k) * L.size + c + dir[1] * k];
          if (v !== null && v !== ch[k]) { ok = false; break; }
        }
        if (!ok) continue;
        for (let k = 0; k < ch.length; k++) cells[(r + dir[0] * k) * L.size + c + dir[1] * k] = ch[k];
        placed.push({ w: x.w, clue: x.clue, start: [r, c], dir });
        done = true;
      }
    }
    if (placed.length < L.count) continue;
    // 空きマスを埋める。使われている文字から選ぶので、見た目では見分けにくい
    const letters = [...new Set(POOL.flatMap((x) => [...x.w]))];
    for (let fill = 0; fill < 30; fill++) {
      const out = cells.map((v) => v ?? letters[Math.floor(rng() * letters.length)]);
      // どの言葉も、ちょうど1か所にだけ現れること(ほかの偶然の一致を避ける)
      if (placed.every((p) => countOccurrences(out, L.size, p.w, L.dirs) === 1)) {
        return { level, size: L.size, cells: out, words: placed };
      }
    }
  }
  throw new Error('問題を作れませんでした');
}

// 始点と終点を結ぶ直線(縦・横・ななめ)のマス番号の並び。直線でなければ null。
export function lineCells(size, a, b) {
  const r1 = Math.floor(a / size), c1 = a % size, r2 = Math.floor(b / size), c2 = b % size;
  const dr = r2 - r1, dc = c2 - c1;
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const len = Math.max(Math.abs(dr), Math.abs(dc));
  const sr = Math.sign(dr), sc = Math.sign(dc);
  const out = [];
  for (let k = 0; k <= len; k++) out.push((r1 + sr * k) * size + c1 + sc * k);
  return out;
}

// 選んだマスが、まだ見つかっていない言葉に当たるか。当たれば、その言葉の番号。
export function judge(puz, found, cellsSel) {
  if (!cellsSel || cellsSel.length < 2) return -1;
  const s = cellsSel.map((i) => puz.cells[i]).join('');
  const rev = [...s].reverse().join('');
  return puz.words.findIndex((x, wi) => !found.includes(wi) && (x.w === s || x.w === rev) && x.w.length === cellsSel.length);
}

// 言葉が置かれたマス番号の一覧
export function wordCells(puz, wi) {
  const { w, start, dir } = puz.words[wi];
  return [...w].map((_, k) => (start[0] + dir[0] * k) * puz.size + start[1] + dir[1] * k);
}
