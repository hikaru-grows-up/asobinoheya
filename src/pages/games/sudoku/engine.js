// 数独のエンジン(問題の生成と解の数え上げ)。画面には依存しない。

export const LEVELS = {
  easy: { label: 'やさしい', clues: 40 },
  normal: { label: 'ふつう', clues: 32 },
  hard: { label: 'むずかしい', clues: 26 },
};

const ROW = Array.from({ length: 81 }, (_, i) => Math.floor(i / 9));
const COL = Array.from({ length: 81 }, (_, i) => i % 9);
const BOX = Array.from({ length: 81 }, (_, i) => Math.floor(ROW[i] / 3) * 3 + Math.floor(COL[i] / 3));

// 各マスと「同じ行・列・ブロック」にあるマスの一覧
export const PEERS = Array.from({ length: 81 }, (_, i) => {
  const list = [];
  for (let j = 0; j < 81; j++) {
    if (j !== i && (ROW[j] === ROW[i] || COL[j] === COL[i] || BOX[j] === BOX[i])) list.push(j);
  }
  return list;
});

export function isPeer(a, b) {
  return a !== b && PEERS[a].includes(b);
}

function popcount(m) {
  let n = 0;
  while (m) {
    m &= m - 1;
    n++;
  }
  return n;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 解を数える。limit 個見つかった時点で打ち切る。
// randomize=true なら、ランダムな順で試す(完成盤面を作るのに使う)。
export function solve(board, limit = 2, randomize = false) {
  const b = board.slice();
  const rows = new Array(9).fill(0);
  const cols = new Array(9).fill(0);
  const boxes = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) {
    if (b[i]) {
      const bit = 1 << (b[i] - 1);
      rows[ROW[i]] |= bit;
      cols[COL[i]] |= bit;
      boxes[BOX[i]] |= bit;
    }
  }

  let count = 0;
  let solution = null;

  const rec = () => {
    // 候補がいちばん少ないマスから埋める(速くなる)
    let best = -1;
    let bestMask = 0;
    let bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (b[i]) continue;
      const m = ~(rows[ROW[i]] | cols[COL[i]] | boxes[BOX[i]]) & 0x1ff;
      const n = popcount(m);
      if (n < bestN) {
        best = i;
        bestMask = m;
        bestN = n;
        if (n === 0) return false;
        if (n === 1) break;
      }
    }
    if (best === -1) {
      count++;
      if (!solution) solution = b.slice();
      return count >= limit;
    }
    const digits = [];
    for (let d = 1; d <= 9; d++) if (bestMask & (1 << (d - 1))) digits.push(d);
    if (randomize) shuffle(digits);
    for (const d of digits) {
      const bit = 1 << (d - 1);
      b[best] = d;
      rows[ROW[best]] |= bit;
      cols[COL[best]] |= bit;
      boxes[BOX[best]] |= bit;
      const stop = rec();
      b[best] = 0;
      rows[ROW[best]] &= ~bit;
      cols[COL[best]] &= ~bit;
      boxes[BOX[best]] &= ~bit;
      if (stop) return true;
    }
    return false;
  };

  rec();
  return { count, solution };
}

// 問題を作る。答えが1通りだけになるように、数字を1つずつ取り除いていく。
export function generate(level) {
  const target = LEVELS[level].clues;
  const full = solve(new Array(81).fill(0), 1, true).solution;
  const puzzle = full.slice();
  let clues = 81;
  for (const i of shuffle(Array.from({ length: 81 }, (_, k) => k))) {
    if (clues <= target) break;
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (solve(puzzle, 2, false).count === 1) clues--;
    else puzzle[i] = keep;
  }
  return { puzzle, solution: full };
}
