// リバーシのルールと、CPUの考え方。テスト: tests/reversi-engine.test.mjs
// board は長さ 64 の配列。0=空き、1=黒(あなた)、2=白(CPU)。左上から右へ、下の行へ。

export const N = 8;
export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = 2;
export const LEVELS = { easy: 'よわい', normal: 'ふつう', hard: 'つよい' };

export const other = (c) => (c === BLACK ? WHITE : BLACK);

export function newBoard() {
  const b = new Array(N * N).fill(EMPTY);
  b[3 * N + 3] = WHITE;
  b[3 * N + 4] = BLACK;
  b[4 * N + 3] = BLACK;
  b[4 * N + 4] = WHITE;
  return b;
}

const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

// マス idx に color の石を置いたとき、ひっくり返る石の番号の一覧(置けなければ空)
export function flipsAt(board, idx, color) {
  if (idx < 0 || idx >= N * N || board[idx] !== EMPTY) return [];
  const r0 = Math.floor(idx / N), c0 = idx % N;
  const out = [];
  for (const [dr, dc] of DIRS) {
    const line = [];
    let r = r0 + dr, c = c0 + dc;
    while (r >= 0 && r < N && c >= 0 && c < N && board[r * N + c] === other(color)) {
      line.push(r * N + c);
      r += dr;
      c += dc;
    }
    if (line.length && r >= 0 && r < N && c >= 0 && c < N && board[r * N + c] === color) out.push(...line);
  }
  return out;
}

export function legalMoves(board, color) {
  const m = [];
  for (let i = 0; i < N * N; i++) {
    const f = flipsAt(board, i, color);
    if (f.length) m.push({ index: i, flips: f });
  }
  return m;
}

// 石を置いた新しい盤面。置けなければ null
export function place(board, idx, color) {
  const f = flipsAt(board, idx, color);
  if (!f.length) return null;
  const b = board.slice();
  b[idx] = color;
  f.forEach((i) => (b[i] = color));
  return b;
}

export function count(board) {
  let black = 0, white = 0;
  for (const v of board) v === BLACK ? black++ : v === WHITE && white++;
  return { black, white };
}

export const hasMove = (board, color) => legalMoves(board, color).length > 0;
export const isOver = (board) => !hasMove(board, BLACK) && !hasMove(board, WHITE);

export function winner(board) {
  const { black, white } = count(board);
  return black > white ? BLACK : white > black ? WHITE : 0; // 0 は引き分け
}

// ---- CPU ----
const W = [
  100, -20, 10, 5, 5, 10, -20, 100,
  -20, -50, -2, -2, -2, -2, -50, -20,
  10, -2, -1, -1, -1, -1, -2, 10,
  5, -2, -1, -1, -1, -1, -2, 5,
  5, -2, -1, -1, -1, -1, -2, 5,
  10, -2, -1, -1, -1, -1, -2, 10,
  -20, -50, -2, -2, -2, -2, -50, -20,
  100, -20, 10, 5, 5, 10, -20, 100,
];

// color 側から見た、盤面の良さ(角が強く、角の隣が弱い。置ける場所が多いほど良い)
function evaluate(board, color) {
  let s = 0;
  for (let i = 0; i < N * N; i++) {
    if (board[i] === color) s += W[i];
    else if (board[i] !== EMPTY) s -= W[i];
  }
  const mob = legalMoves(board, color).length - legalMoves(board, other(color)).length;
  return s + mob * 6;
}

function search(board, color, me, depth, alpha, beta) {
  if (depth === 0) return evaluate(board, me);
  const moves = legalMoves(board, color);
  if (!moves.length) {
    if (!hasMove(board, other(color))) {
      const { black, white } = count(board);
      const diff = me === BLACK ? black - white : white - black;
      return diff * 1000;
    }
    return search(board, other(color), me, depth - 1, alpha, beta);
  }
  if (color === me) {
    let best = -Infinity;
    for (const m of moves) {
      best = Math.max(best, search(place(board, m.index, color), other(color), me, depth - 1, alpha, beta));
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    best = Math.min(best, search(place(board, m.index, color), other(color), me, depth - 1, alpha, beta));
    beta = Math.min(beta, best);
    if (alpha >= beta) break;
  }
  return best;
}

// CPU が打つマスを選ぶ。置ける場所がなければ -1。
//  easy:   置ける場所からランダム
//  normal: 1手先まで見て、角を取り、角の隣を避ける
//  hard:   4手先まで読む
export function cpuMove(board, color, level, rng = Math.random) {
  const moves = legalMoves(board, color);
  if (!moves.length) return -1;
  if (level === 'easy') return moves[Math.floor(rng() * moves.length)].index;
  const depth = level === 'hard' ? 4 : 1;
  let best = -Infinity;
  let pool = [];
  for (const m of moves) {
    const nb = place(board, m.index, color);
    const v = depth === 1 ? evaluate(nb, color) : search(nb, other(color), color, depth - 1, -Infinity, Infinity);
    if (v > best) { best = v; pool = [m.index]; }
    else if (v === best) pool.push(m.index);
  }
  return pool[Math.floor(rng() * pool.length)];
}
