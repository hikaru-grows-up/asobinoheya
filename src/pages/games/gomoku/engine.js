// 五目並べのルールと、CPUの考え方。テスト: tests/gomoku-engine.test.mjs
// board は長さ 13×13=169 の配列。0=空き、1=黒(あなた)、2=白(CPU)。左上から右へ、下の行へ。
// ルール:たて・よこ・ななめに、同じ色を5つ以上ならべたほうの勝ち(禁じ手なし)。

export const N = 13;
export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = 2;
export const LEVELS = { easy: 'よわい', normal: 'ふつう', hard: 'つよい' };

export const other = (c) => (c === BLACK ? WHITE : BLACK);
export const newBoard = () => new Array(N * N).fill(EMPTY);

const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
const inside = (r, c) => r >= 0 && r < N && c >= 0 && c < N;

// 石を置いた新しい盤面。置けなければ null
export function place(board, idx, color) {
  if (!Number.isInteger(idx) || idx < 0 || idx >= N * N || board[idx] !== EMPTY) return null;
  const b = board.slice();
  b[idx] = color;
  return b;
}

// マス idx を通る、同じ色の連続(5つ以上)の番号の一覧。なければ空
export function lineAt(board, idx) {
  const color = board[idx];
  if (!color) return [];
  const r0 = Math.floor(idx / N), c0 = idx % N;
  for (const [dr, dc] of DIRS) {
    const line = [idx];
    for (const s of [1, -1]) {
      let r = r0 + dr * s, c = c0 + dc * s;
      while (inside(r, c) && board[r * N + c] === color) {
        line.push(r * N + c);
        r += dr * s;
        c += dc * s;
      }
    }
    if (line.length >= 5) return line.sort((a, b) => a - b);
  }
  return [];
}

// 盤面のどこかに5つ以上ならんでいれば { color, cells }。なければ null
export function findWin(board) {
  for (let i = 0; i < N * N; i++) {
    if (board[i]) {
      const cells = lineAt(board, i);
      if (cells.length) return { color: board[i], cells };
    }
  }
  return null;
}

export const isFull = (board) => board.every((v) => v !== EMPTY);
export const isOver = (board) => !!findWin(board) || isFull(board);
export const count = (board) => ({ black: board.filter((v) => v === BLACK).length, white: board.filter((v) => v === WHITE).length });

// ---- CPU ----
// マス idx に color を置いたと仮定したときの、4方向の形の点数の合計
function patternScore(n, open) {
  if (n >= 5) return 100000;
  if (open === 0) return 0;
  if (n === 4) return open === 2 ? 10000 : 1000;
  if (n === 3) return open === 2 ? 1000 : 100;
  if (n === 2) return open === 2 ? 100 : 10;
  return open === 2 ? 5 : 1;
}
export function scoreAt(board, idx, color) {
  const r0 = Math.floor(idx / N), c0 = idx % N;
  let total = 0;
  for (const [dr, dc] of DIRS) {
    let n = 1, open = 0;
    for (const s of [1, -1]) {
      let r = r0 + dr * s, c = c0 + dc * s;
      while (inside(r, c) && board[r * N + c] === color) {
        n++;
        r += dr * s;
        c += dc * s;
      }
      if (inside(r, c) && board[r * N + c] === EMPTY) open++;
    }
    total += patternScore(n, open);
  }
  return total;
}

// 石のまわり2マス以内の空きマス(石がなければ中央)
export function candidates(board) {
  const out = [];
  let any = false;
  for (let i = 0; i < N * N; i++) {
    if (board[i] !== EMPTY) { any = true; continue; }
    const r0 = Math.floor(i / N), c0 = i % N;
    let near = false;
    for (let dr = -2; dr <= 2 && !near; dr++)
      for (let dc = -2; dc <= 2; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (inside(r, c) && board[r * N + c] !== EMPTY) { near = true; break; }
      }
    if (near) out.push(i);
  }
  if (!any) return [Math.floor(N / 2) * N + Math.floor(N / 2)];
  return out;
}

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

// CPU が打つマス(置けるマスがなければ -1)
export function cpuMove(board, color, level, rng = Math.random) {
  const cands = candidates(board).filter((i) => board[i] === EMPTY);
  if (!cands.length) return -1;
  if (cands.length === 1) return cands[0];
  const foe = other(color);
  const rows = cands.map((i) => ({ i, a: scoreAt(board, i, color), d: scoreAt(board, i, foe) }));
  const win = rows.filter((r) => r.a >= 100000);
  if (win.length) return pick(win, rng).i; // 勝てるなら、必ず勝つ
  if (level !== 'easy') {
    const block = rows.filter((r) => r.d >= 100000);
    if (block.length) return pick(block, rng).i; // 5つ目を止める
  }
  const w = level === 'easy' ? 0.3 : 0.95;
  rows.forEach((r) => (r.t = r.a + r.d * w));
  rows.sort((x, y) => y.t - x.t);
  if (level === 'easy') return pick(rows.slice(0, 5), rng).i;
  if (level === 'normal') {
    const top = rows.filter((r) => r.t === rows[0].t);
    return pick(top, rng).i;
  }
  // つよい:上位の手を打ってみて、相手の最善の返しを引いた値で選ぶ
  let best = null;
  for (const r of rows.slice(0, 8)) {
    const b2 = place(board, r.i, color);
    let reply = 0;
    for (const j of candidates(b2)) {
      if (b2[j] !== EMPTY) continue;
      const v = scoreAt(b2, j, foe);
      if (v > reply) reply = v;
    }
    const value = r.t - 0.5 * reply;
    if (!best || value > best.value) best = { i: r.i, value };
  }
  return best.i;
}
