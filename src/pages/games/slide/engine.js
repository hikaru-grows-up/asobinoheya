// スライドパズル(15パズル)のルール。テスト: tests/slide-engine.test.mjs
// tiles は長さ n*n の配列。0 が空きマス。完成形は [1,2,...,n*n-1,0]。

export const LEVELS = { easy: 3, normal: 4, hard: 5 };

export function solvedTiles(n) {
  const t = [];
  for (let i = 1; i < n * n; i++) t.push(i);
  t.push(0);
  return t;
}

export const isSolved = (tiles) => tiles.every((v, i) => v === (i === tiles.length - 1 ? 0 : i + 1));

// マス i をタップしたとき、空きマスと同じ行・列なら、間のタイルをまとめて空きマスのほうへ送る。
// 動かせたら新しい配列を、動かせなければ null を返す。
export function tap(tiles, n, i) {
  const b = tiles.indexOf(0);
  if (i === b || i < 0 || i >= tiles.length) return null;
  const ri = Math.floor(i / n), ci = i % n, rb = Math.floor(b / n), cb = b % n;
  if (ri !== rb && ci !== cb) return null;
  const step = ri === rb ? (i < b ? 1 : -1) : i < b ? n : -n;
  const t = tiles.slice();
  for (let p = b; p !== i; p -= step) t[p] = t[p - step];
  t[i] = 0;
  return t;
}

// 空きマスの隣のタイル(キー操作用)。dir: 'up'|'down'|'left'|'right' = タイルが動く向き
export function neighbor(tiles, n, dir) {
  const b = tiles.indexOf(0);
  const r = Math.floor(b / n), c = b % n;
  // 上に動かすタイルは、空きマスの「下」にある
  if (dir === 'up') return r + 1 < n ? b + n : -1;
  if (dir === 'down') return r > 0 ? b - n : -1;
  if (dir === 'left') return c + 1 < n ? b + 1 : -1;
  if (dir === 'right') return c > 0 ? b - 1 : -1;
  return -1;
}

// 完成形から、ランダムに1マスずつ動かして混ぜる(必ず解ける)
export function shuffle(n, rng = Math.random) {
  let t = solvedTiles(n);
  let last = -1;
  const total = n * n * 30;
  for (let k = 0; k < total || isSolved(t); k++) {
    const b = t.indexOf(0);
    const r = Math.floor(b / n), c = b % n;
    const opts = [];
    if (r > 0) opts.push(b - n);
    if (r < n - 1) opts.push(b + n);
    if (c > 0) opts.push(b - 1);
    if (c < n - 1) opts.push(b + 1);
    const cand = opts.filter((p) => p !== last);
    const pick = cand[Math.floor(rng() * cand.length)];
    last = b;
    t = tap(t, n, pick);
  }
  return t;
}

// 解けるかどうかの判定(テスト用)
export function isSolvable(tiles, n) {
  let inv = 0;
  const a = tiles.filter((v) => v !== 0);
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) inv++;
  if (n % 2 === 1) return inv % 2 === 0;
  const rowFromBottom = n - Math.floor(tiles.indexOf(0) / n);
  return (inv + rowFromBottom) % 2 === 1;
}
