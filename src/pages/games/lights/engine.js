// あかり消しのルール(画面とは分けてある。テスト: tests/lights-engine.test.mjs)
// 状態: { level, size, cells: 0/1の配列(1=ついている), history: 押したマスの並び }
// マスを押すと、そのマスと、上下左右のとなりの、あかりが入れかわる。全部消せたらクリア。
export const LEVELS = {
  easy: { size: 3, label: 'かんたん(3×3)' },
  normal: { size: 4, label: 'ふつう(4×4)' },
  hard: { size: 5, label: 'むずかしい(5×5)' },
};

// 押したときに入れかわるマスの番号
export function affected(size, i) {
  const r = Math.floor(i / size), c = i % size;
  const a = [i];
  if (r > 0) a.push(i - size);
  if (r < size - 1) a.push(i + size);
  if (c > 0) a.push(i - 1);
  if (c < size - 1) a.push(i + 1);
  return a;
}

// 押したあとの盤面(元の配列は変えない)
export function press(cells, size, i) {
  const b = cells.slice();
  for (const j of affected(size, i)) b[j] ^= 1;
  return b;
}

export const isSolved = (cells) => cells.every((v) => v === 0);
export const litCount = (cells) => cells.reduce((a, b) => a + b, 0);

// 全部消えた状態から、ランダムに押して作る(だから、必ず解ける)。ついているあかりが少なすぎる盤面は作り直す
export function scramble(size, rng = Math.random) {
  const n = size * size;
  for (;;) {
    let b = new Array(n).fill(0);
    for (let i = 0; i < n; i++) if (rng() < 0.5) b = press(b, size, i);
    if (litCount(b) >= size) return b;
  }
}

export function newGame(level = 'normal', rng = Math.random) {
  const size = LEVELS[level].size;
  return { level, size, cells: scramble(size, rng), history: [] };
}

// マスを押す。押せたら true
export function tap(s, i) {
  if (isSolved(s.cells) || !Number.isInteger(i) || i < 0 || i >= s.cells.length) return false;
  s.cells = press(s.cells, s.size, i);
  s.history.push(i);
  return true;
}

// 同じマスをもう一度押すと元に戻る、という性質を使って、1つ戻す
export function undo(s) {
  if (!s.history.length) return false;
  s.cells = press(s.cells, s.size, s.history.pop());
  return true;
}

// 全部消すために押すマスの一覧(2回押すのは無駄なので、1回ずつ)。解けなければ null
// 0と1だけの連立方程式(足し算は、同じものが2回で消える)をガウスの消去法で解く
export function solve(cells, size) {
  const n = size * size;
  const rows = [];
  for (let i = 0; i < n; i++) {
    const row = new Array(n + 1).fill(0);
    for (const j of affected(size, i)) row[j] = 1; // マス j を押すと、マス i が変わる(となりあいは対称)
    row[n] = cells[i];
    rows.push(row);
  }
  const pivotCol = [];
  let r = 0;
  for (let c = 0; c < n && r < n; c++) {
    let p = r;
    while (p < n && !rows[p][c]) p++;
    if (p === n) continue;
    [rows[r], rows[p]] = [rows[p], rows[r]];
    for (let k = 0; k < n; k++) {
      if (k !== r && rows[k][c]) for (let m = c; m <= n; m++) rows[k][m] ^= rows[r][m];
    }
    pivotCol.push(c);
    r++;
  }
  for (let k = r; k < n; k++) if (rows[k][n]) return null;
  const out = [];
  pivotCol.forEach((c, k) => {
    if (rows[k][n]) out.push(c);
  });
  return out;
}

// 保存データが使える形か
export function valid(o) {
  if (!o || !LEVELS[o.level]) return false;
  const size = LEVELS[o.level].size;
  if (o.size !== size || !Array.isArray(o.cells) || o.cells.length !== size * size || !o.cells.every((v) => v === 0 || v === 1)) return false;
  return Array.isArray(o.history) && o.history.every((i) => Number.isInteger(i) && i >= 0 && i < size * size);
}
