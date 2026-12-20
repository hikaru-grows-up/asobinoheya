// ハノイの塔のルール(画面とは分けてある。テスト: tests/hanoi-engine.test.mjs)
// 状態: { n, pegs: [[..],[..],[..]], moves, history }
//   pegs は、棒ごとの円盤の並び(下から上へ)。円盤は大きさの数字(1が一番小さい、n が一番大きい)。
//   history は、動かす前の pegs の一覧(1つ戻す用)。
export const SIZES = [3, 4, 5, 6];
export const GOAL = 2; // 右の棒

export const minMoves = (n) => 2 ** n - 1;

export function newGame(n = 4) {
  const first = [];
  for (let d = n; d >= 1; d--) first.push(d);
  return { n, pegs: [first, [], []], moves: 0, history: [] };
}

const copyPegs = (p) => p.map((a) => a.slice());

// from の棒の一番上の円盤を、to の棒へ動かせるか
export function canMove(pegs, from, to) {
  if (from === to || !pegs[from] || !pegs[to] || from < 0 || to < 0) return false;
  const a = pegs[from];
  if (!a.length) return false;
  const top = a[a.length - 1];
  const b = pegs[to];
  return !b.length || b[b.length - 1] > top;
}

// 動かす。動かせたら true(状態を書きかえる)
export function move(s, from, to) {
  if (isWon(s) || !canMove(s.pegs, from, to)) return false;
  s.history.push(copyPegs(s.pegs));
  s.pegs[to].push(s.pegs[from].pop());
  s.moves++;
  return true;
}

export function undo(s) {
  if (!s.history.length) return false;
  s.pegs = s.history.pop();
  s.moves--;
  return true;
}

// 全部の円盤が、右の棒にある
export const isWon = (s) => s.pegs[GOAL].length === s.n;

// 最短の手順([from, to] の並び)。ふつうの再帰
export function solve(n, from = 0, to = GOAL, via = 1, out = []) {
  if (n === 0) return out;
  solve(n - 1, from, via, to, out);
  out.push([from, to]);
  solve(n - 1, via, to, from, out);
  return out;
}

// 保存データが使える形か(円盤が1〜n、すべて1回ずつ。下ほど大きい)
export function valid(o) {
  if (!o || !SIZES.includes(o.n) || !Array.isArray(o.pegs) || o.pegs.length !== 3) return false;
  const okPegs = (p) => {
    if (!Array.isArray(p) || p.length !== 3 || !p.every(Array.isArray)) return false;
    const all = p.flat();
    if (all.length !== o.n || [...all].sort((a, b) => a - b).some((v, i) => v !== i + 1)) return false;
    return p.every((a) => a.every((v, i) => i === 0 || a[i - 1] > v));
  };
  if (!okPegs(o.pegs)) return false;
  if (!Number.isInteger(o.moves) || o.moves < 0) return false;
  if (!Array.isArray(o.history) || o.history.length > o.moves || !o.history.every(okPegs)) return false;
  return true;
}
