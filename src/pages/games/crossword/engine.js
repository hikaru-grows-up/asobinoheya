// クロスワードの盤面づくりとルール。画面には依存しない。
//
// 言葉の一覧(words.js)から、言葉をいくつか選んで、文字を重ねながら格子に並べる。
// 盤面 puzzle = {
//   rows, cols,
//   cells: 答えの文字(黒マスは null) の配列(rows*cols),
//   nums:  カギの番号(なければ 0) の配列,
//   words: [{ word, clue, r, c, dir: 'a'(よこ) | 'd'(たて), num }]
// }
import { WORDS } from './words.js';

export const LEVELS = {
  easy: { label: 'かんたん', size: 9, target: 9, maxLen: 5 },
  normal: { label: 'ふつう', size: 11, target: 14, maxLen: 6 },
  hard: { label: 'むずかしい', size: 13, target: 19, maxLen: 8 },
};

// 濁点・半濁点の切り替え(「゛゜」ボタン用)
const CYCLES = [
  'かが', 'きぎ', 'くぐ', 'けげ', 'こご',
  'さざ', 'しじ', 'すず', 'せぜ', 'そぞ',
  'ただ', 'ちぢ', 'つづ', 'てで', 'とど',
  'はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ',
].map((s) => [...s]);

export function toggleDakuten(ch) {
  for (const cyc of CYCLES) {
    const i = cyc.indexOf(ch);
    if (i >= 0) return cyc[(i + 1) % cyc.length];
  }
  return ch;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 1回ぶんの盤面づくり。うまくいった言葉の数などを持った結果を返す。
function tryBuild(n, target, pool) {
  const cells = Array(n * n).fill(null);
  const owner = Array(n * n).fill(0); // 1 = よこの言葉に使われている / 2 = たて
  const placed = [];
  const used = new Set();
  const byChar = new Map(); // 文字 → その文字が置かれたマスの一覧
  let crossTotal = 0;

  const bit = (dir) => (dir === 'a' ? 1 : 2);
  const inb = (r, c) => r >= 0 && r < n && c >= 0 && c < n;

  // 置けるなら、重なる文字の数(0以上)を。置けないなら -1 を返す。
  function check(chars, r, c, dir) {
    const di = dir === 'd' ? 1 : 0;
    const dj = dir === 'a' ? 1 : 0;
    const len = chars.length;
    if (!inb(r, c) || !inb(r + di * (len - 1), c + dj * (len - 1))) return -1;
    const br = r - di;
    const bc = c - dj;
    if (inb(br, bc) && cells[br * n + bc] !== null) return -1;
    const ar = r + di * len;
    const ac = c + dj * len;
    if (inb(ar, ac) && cells[ar * n + ac] !== null) return -1;
    let cross = 0;
    for (let i = 0; i < len; i++) {
      const rr = r + di * i;
      const cc = c + dj * i;
      const idx = rr * n + cc;
      if (cells[idx] !== null) {
        if (cells[idx] !== chars[i] || owner[idx] & bit(dir)) return -1;
        cross++;
      } else {
        // 空きマスに置くときは、となりに別の文字があってはいけない
        const pr1 = rr + dj;
        const pc1 = cc + di;
        const pr2 = rr - dj;
        const pc2 = cc - di;
        if (inb(pr1, pc1) && cells[pr1 * n + pc1] !== null) return -1;
        if (inb(pr2, pc2) && cells[pr2 * n + pc2] !== null) return -1;
      }
    }
    return cross;
  }

  function put(entry, r, c, dir, cross) {
    const di = dir === 'd' ? 1 : 0;
    const dj = dir === 'a' ? 1 : 0;
    entry.chars.forEach((ch, i) => {
      const idx = (r + di * i) * n + (c + dj * i);
      if (cells[idx] === null) {
        cells[idx] = ch;
        if (!byChar.has(ch)) byChar.set(ch, []);
        byChar.get(ch).push(idx);
      }
      owner[idx] |= bit(dir);
    });
    placed.push({ word: entry.word, clue: entry.clue, r, c, dir });
    used.add(entry.word);
    crossTotal += cross;
  }

  // 最初の言葉を、まん中のよこに置く
  const firsts = pool.filter((e) => e.chars.length >= 4);
  const first = (firsts.length ? firsts : pool)[Math.floor(Math.random() * (firsts.length || pool.length))];
  put(first, Math.floor(n / 2), Math.floor((n - first.chars.length) / 2), 'a', 0);

  while (placed.length < target) {
    let best = [];
    let bestCross = 0;
    for (const e of pool) {
      if (used.has(e.word)) continue;
      for (let i = 0; i < e.chars.length; i++) {
        const spots = byChar.get(e.chars[i]);
        if (!spots) continue;
        for (const idx of spots) {
          const cr = Math.floor(idx / n);
          const cc = idx % n;
          for (const dir of ['a', 'd']) {
            const r = dir === 'd' ? cr - i : cr;
            const c = dir === 'a' ? cc - i : cc;
            const x = check(e.chars, r, c, dir);
            if (x < 1) continue;
            if (x > bestCross) {
              bestCross = x;
              best = [];
            }
            if (x === bestCross) best.push([e, r, c, dir, x]);
          }
        }
      }
    }
    if (!best.length) break;
    // 重なりの多い置き方を選ぶ。ただし毎回同じにならないよう、ときどき1か所だけ重なる置き方も選ぶ
    let pick;
    if (bestCross >= 2 && Math.random() < 0.3) {
      const singles = [];
      for (const e of pool) {
        if (used.has(e.word)) continue;
        const i = Math.floor(Math.random() * e.chars.length);
        const spots = byChar.get(e.chars[i]);
        if (!spots) continue;
        const idx = spots[Math.floor(Math.random() * spots.length)];
        const dir = Math.random() < 0.5 ? 'a' : 'd';
        const r = dir === 'd' ? Math.floor(idx / n) - i : Math.floor(idx / n);
        const c = dir === 'a' ? (idx % n) - i : idx % n;
        const x = check(e.chars, r, c, dir);
        if (x >= 1) singles.push([e, r, c, dir, x]);
        if (singles.length >= 6) break;
      }
      pick = singles.length ? singles[Math.floor(Math.random() * singles.length)] : null;
    }
    if (!pick) pick = best[Math.floor(Math.random() * best.length)];
    put(pick[0], pick[1], pick[2], pick[3], pick[4]);
  }
  return { n, cells, placed, score: placed.length * 10 + crossTotal };
}

// 使っている範囲だけを切り出して、カギの番号をふる
function finish(res) {
  const { n, cells, placed } = res;
  let r0 = n;
  let r1 = -1;
  let c0 = n;
  let c1 = -1;
  cells.forEach((ch, idx) => {
    if (ch === null) return;
    const r = Math.floor(idx / n);
    const c = idx % n;
    r0 = Math.min(r0, r);
    r1 = Math.max(r1, r);
    c0 = Math.min(c0, c);
    c1 = Math.max(c1, c);
  });
  const rows = r1 - r0 + 1;
  const cols = c1 - c0 + 1;
  const out = Array(rows * cols).fill(null);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out[r * cols + c] = cells[(r + r0) * n + (c + c0)];
  const words = placed.map((w) => ({ ...w, r: w.r - r0, c: w.c - c0, num: 0 }));
  const nums = Array(rows * cols).fill(0);
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const here = words.filter((w) => w.r === r && w.c === c);
      if (!here.length) continue;
      k++;
      nums[r * cols + c] = k;
      here.forEach((w) => (w.num = k));
    }
  }
  words.sort((a, b) => a.num - b.num || (a.dir === 'a' ? -1 : 1));
  return { rows, cols, cells: out, nums, words };
}

export function newPuzzle(level, words = WORDS) {
  const L = LEVELS[level];
  const pool = shuffle(
    words.filter((w) => w[0].length >= 2 && w[0].length <= L.maxLen).map(([word, clue]) => ({ word, clue, chars: [...word] }))
  );
  let best = null;
  for (let attempt = 0; attempt < 12; attempt++) {
    const res = tryBuild(L.size, L.target, pool);
    if (!best || res.score > best.score) best = res;
    if (res.placed.length >= L.target && attempt >= 2) break;
  }
  return { level, ...finish(best) };
}

// ---------- 盤面の操作 ----------
export function wordCells(p, w) {
  const out = [];
  const len = [...w.word].length;
  for (let i = 0; i < len; i++) out.push((w.dir === 'a' ? w.r : w.r + i) * p.cols + (w.dir === 'a' ? w.c + i : w.c));
  return out;
}

// マス idx を通る、向き dir の言葉(なければ null)
export function wordAt(p, idx, dir) {
  for (const w of p.words) {
    if (w.dir !== dir) continue;
    if (wordCells(p, w).includes(idx)) return w;
  }
  return null;
}

// 入力を答えと比べる。entries[i] は入力された文字(空は '')
export function checkEntries(p, entries) {
  const wrong = [];
  let filled = 0;
  let total = 0;
  p.cells.forEach((ch, i) => {
    if (ch === null) return;
    total++;
    if (entries[i]) {
      filled++;
      if (entries[i] !== ch) wrong.push(i);
    }
  });
  return { wrong, filled, total, complete: filled === total && wrong.length === 0 };
}
