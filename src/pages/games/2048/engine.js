// 2048 のルール。テスト: tests/game2048-engine.test.mjs
// board は長さ 16 の配列(4×4、左上から右へ、下の行へ)。0 が空きマス。

export const SIZE = 4;
export const GOAL = 2048;
export const DIRS = ['left', 'right', 'up', 'down'];

export const emptyBoard = () => new Array(SIZE * SIZE).fill(0);

// 1行を左へ寄せて、同じ数を1回だけ合わせる。 { line, score } を返す。
export function slideLine(line) {
  const vals = line.filter((v) => v !== 0);
  const out = [];
  let score = 0;
  for (let i = 0; i < vals.length; i++) {
    if (vals[i] === vals[i + 1]) {
      out.push(vals[i] * 2);
      score += vals[i] * 2;
      i++;
    } else {
      out.push(vals[i]);
    }
  }
  while (out.length < line.length) out.push(0);
  return { line: out, score };
}

// 各向きについて、「その向きの先頭から数えた1行」を作る並びの表(マス番号)
function lines(dir) {
  const L = [];
  for (let a = 0; a < SIZE; a++) {
    const row = [];
    for (let b = 0; b < SIZE; b++) {
      if (dir === 'left') row.push(a * SIZE + b);
      else if (dir === 'right') row.push(a * SIZE + (SIZE - 1 - b));
      else if (dir === 'up') row.push(b * SIZE + a);
      else row.push((SIZE - 1 - b) * SIZE + a);
    }
    L.push(row);
  }
  return L;
}

// 動かす。 { board, score(今回増えた点), moved(盤面が変わったか) }
export function move(board, dir) {
  const next = board.slice();
  let score = 0;
  for (const idx of lines(dir)) {
    const r = slideLine(idx.map((i) => board[i]));
    score += r.score;
    idx.forEach((i, k) => (next[i] = r.line[k]));
  }
  const moved = next.some((v, i) => v !== board[i]);
  return { board: moved ? next : board.slice(), score: moved ? score : 0, moved };
}

export const canMove = (board) => DIRS.some((d) => move(board, d).moved);
export const maxTile = (board) => Math.max(...board);
export const hasGoal = (board) => maxTile(board) >= GOAL;

// 空きマスに2(90%)か4(10%)を1つ出す。空きがなければ null。
export function spawn(board, rng = Math.random) {
  const empties = [];
  board.forEach((v, i) => v === 0 && empties.push(i));
  if (!empties.length) return null;
  const index = empties[Math.floor(rng() * empties.length)];
  const value = rng() < 0.9 ? 2 : 4;
  const next = board.slice();
  next[index] = value;
  return { board: next, index, value };
}

export function newBoard(rng = Math.random) {
  let b = emptyBoard();
  b = spawn(b, rng).board;
  b = spawn(b, rng).board;
  return b;
}
