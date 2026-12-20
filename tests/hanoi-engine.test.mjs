// ハノイの塔の自動テスト。実行: node tests/hanoi-engine.test.mjs
import * as E from '../src/pages/games/hanoi/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };

check(E.SIZES.join() === '3,4,5,6', '円盤の数は3・4・5・6枚');
check(E.minMoves(3) === 7 && E.minMoves(4) === 15 && E.minMoves(5) === 31 && E.minMoves(6) === 63, '最短の手数は 2^n - 1');

// 最初
const s0 = E.newGame(4);
check(JSON.stringify(s0.pegs) === '[[4,3,2,1],[],[]]' && s0.moves === 0, '最初は、左の棒に大きい順');
check(!E.isWon(s0), '最初は勝ちではない');

// 動かせる・動かせない
const p = [[3], [2], [1]];
check(!E.canMove(p, 0, 1), '大きい円盤は、小さい円盤の上に置けない(3→2)');
check(!E.canMove(p, 1, 2), '2は1の上に置けない');
check(E.canMove(p, 2, 1) && E.canMove(p, 2, 0), '1は、どの円盤にも置ける');
check(!E.canMove(p, 1, 1), '同じ棒には動かせない');
check(!E.canMove([[], [], []], 0, 1), '空の棒からは動かせない');
check(E.canMove([[3], [], [1]], 0, 1), '空の棒には、どの円盤も置ける');
check(!E.canMove(p, 3, 0) && !E.canMove(p, 0, -1), '棒の外は選べない');

// 動かす・戻す
{
  const s = E.newGame(3);
  check(E.move(s, 0, 2) && JSON.stringify(s.pegs) === '[[3,2],[],[1]]' && s.moves === 1, '動かせる');
  check(!E.move(s, 0, 2) && s.moves === 1, '2は1の上に置けない。手数は増えない');
  check(E.move(s, 0, 1) && JSON.stringify(s.pegs) === '[[3],[2],[1]]' && s.moves === 2, '2は空の棒へ動かせる');
  check(E.undo(s) && JSON.stringify(s.pegs) === '[[3,2],[],[1]]' && s.moves === 1, '1つ戻す');
  check(E.undo(s) && JSON.stringify(s.pegs) === '[[3,2,1],[],[]]' && s.moves === 0, '最初まで戻る');
  check(!E.undo(s), '最初の状態では、戻せない');
}

// 最短の手順でクリア(3〜6枚)
for (const n of E.SIZES) {
  const s = E.newGame(n);
  const steps = E.solve(n);
  check(steps.length === E.minMoves(n), `${n}枚: 最短の手順は ${E.minMoves(n)} 手`);
  let okAll = true;
  steps.forEach(([a, b], i) => {
    if (E.isWon(s)) okAll = false;
    if (!E.move(s, a, b)) okAll = false;
  });
  check(okAll && E.isWon(s) && s.moves === E.minMoves(n), `${n}枚: 最短の手順で、右の棒に全部そろう`);
  check(!E.move(s, 2, 0), `${n}枚: クリア後は動かせない`);
  check(E.valid(JSON.parse(JSON.stringify(s))), `${n}枚: クリア後も、保存データとして正しい`);
}
{
  // 左の棒にそろっただけでは勝ちではない。真ん中でも勝ちではない
  check(!E.isWon({ n: 3, pegs: [[], [3, 2, 1], []] }), '真ん中の棒にそろっても、勝ちではない');
  check(E.isWon({ n: 3, pegs: [[], [], [3, 2, 1]] }), '右の棒にそろうと勝ち');
}

// 保存データの確認
{
  const s = E.newGame(5);
  E.move(s, 0, 1);
  E.move(s, 0, 2);
  check(E.valid(JSON.parse(JSON.stringify(s))), '遊んだあとの状態は正しい');
  check(!E.valid(null) && !E.valid('abc') && !E.valid({}), '壊れたデータは使わない');
  check(!E.valid({ n: 3, pegs: [[3, 1, 2], [], []], moves: 0, history: [] }), '大きさの順がちがうデータは使わない');
  check(!E.valid({ n: 3, pegs: [[3, 2], [], []], moves: 0, history: [] }), '円盤が足りないデータは使わない');
  check(!E.valid({ n: 7, pegs: [[7, 6, 5, 4, 3, 2, 1], [], []], moves: 0, history: [] }), '7枚はない');
  check(!E.valid({ n: 3, pegs: [[3, 2, 1], [], []], moves: 0, history: [[[3, 2, 1], [], []]] }), '手数より多い履歴は使わない');
}

console.log(failed ? `失敗 ${failed}` : 'ハノイの塔のテスト: すべて合格');
process.exit(failed ? 1 : 0);
