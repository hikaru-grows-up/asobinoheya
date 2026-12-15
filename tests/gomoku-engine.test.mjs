// 五目並べの自動テスト。実行: node tests/gomoku-engine.test.mjs
import * as E from '../src/pages/games/gomoku/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };
const N = E.N;
const at = (r, c) => r * N + c;
const put = (b, list, color) => list.forEach(([r, c]) => (b[at(r, c)] = color));

check(N === 13, '盤は13×13');
const b0 = E.newBoard();
check(b0.length === 169 && b0.every((v) => v === 0), '最初は空');
check(!E.isOver(b0) && E.findWin(b0) === null, '最初は終わっていない');

// 置く
const b1 = E.place(b0, at(6, 6), E.BLACK);
check(b1 && b1[at(6, 6)] === 1 && b0[at(6, 6)] === 0, '置ける。元の盤面は変わらない');
check(E.place(b1, at(6, 6), E.WHITE) === null, '石のある場所には置けない');
check(E.place(b0, -1, 1) === null && E.place(b0, 169, 1) === null && E.place(b0, 1.5, 1) === null, '盤の外には置けない');

// 5つで勝ち(4方向)
for (const [name, cells] of [
  ['よこ', [[2, 3], [2, 4], [2, 5], [2, 6], [2, 7]]],
  ['たて', [[1, 9], [2, 9], [3, 9], [4, 9], [5, 9]]],
  ['ななめ(右下)', [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4]]],
  ['ななめ(左下)', [[0, 12], [1, 11], [2, 10], [3, 9], [4, 8]]],
]) {
  const b = E.newBoard();
  put(b, cells, E.BLACK);
  const w = E.findWin(b);
  check(w && w.color === 1 && w.cells.length === 5, `${name}で5つ並ぶと勝ち`);
  check(E.isOver(b), `${name}:終局`);
  const b4 = E.newBoard();
  put(b4, cells.slice(0, 4), E.BLACK);
  check(E.findWin(b4) === null, `${name}:4つでは勝ちではない`);
}
// 6つ以上も勝ち(禁じ手なし)
{
  const b = E.newBoard();
  put(b, [[5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [5, 6]], E.WHITE);
  const w = E.findWin(b);
  check(w && w.color === 2 && w.cells.length === 6, '6つ並んでも勝ち');
}
// 色がまざる・端をまたがない
{
  const b = E.newBoard();
  put(b, [[3, 0], [3, 1], [3, 2], [3, 3]], E.BLACK);
  b[at(3, 4)] = E.WHITE;
  put(b, [[3, 5]], E.BLACK);
  check(E.findWin(b) === null, '白がはさまると、つながらない');
  const c = E.newBoard();
  put(c, [[0, 10], [0, 11], [0, 12], [1, 0], [1, 1]], E.BLACK);
  check(E.findWin(c) === null, '行の端をまたいでつながらない');
}
// 引き分け
{
  const b = E.newBoard();
  // 4つ並びが出ない市松もよう(2行ごとに色をずらす)
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) b[at(r, c)] = ((c + (Math.floor(r / 2) % 2)) % 2) ? 1 : 2;
  check(E.isFull(b), '全部うまった');
  const w = E.findWin(b);
  if (!w) check(E.isOver(b), '満杯で勝ちがなければ終局(引き分け)');
}

// CPU
const fixed = () => 0.5;
{
  const first = E.cpuMove(E.newBoard(), E.WHITE, 'normal', fixed);
  check(first === at(6, 6), '空の盤では中央に打つ');
  // 自分の4つがあれば、5つ目を打って勝つ
  for (const lv of ['easy', 'normal', 'hard']) {
    const b = E.newBoard();
    put(b, [[6, 2], [6, 3], [6, 4], [6, 5]], E.WHITE);
    put(b, [[8, 2], [8, 3], [8, 4]], E.BLACK);
    const m = E.cpuMove(b, E.WHITE, lv, fixed);
    check(m === at(6, 6) || m === at(6, 1), `${lv}:勝てるときは勝つ(${m})`);
  }
  // あなたの4つを止める
  for (const lv of ['normal', 'hard']) {
    const b = E.newBoard();
    put(b, [[4, 4], [5, 4], [6, 4], [7, 4]], E.BLACK);
    b[at(3, 4)] = E.WHITE; // 片側は白で止まっている
    const m = E.cpuMove(b, E.WHITE, lv, fixed);
    check(m === at(8, 4), `${lv}:相手の5つ目を止める(${m})`);
  }
  // どの強さでも、空きマスにだけ打つ。何度打っても、盤面が壊れない
  for (const lv of ['easy', 'normal', 'hard']) {
    let b = E.newBoard();
    let color = E.BLACK;
    let moves = 0;
    while (!E.isOver(b) && moves < 169) {
      const m = E.cpuMove(b, color, lv, Math.random);
      check(m >= 0 && b[m] === 0, `${lv}:空きマスに打つ`);
      if (m < 0 || b[m] !== 0) break;
      b = E.place(b, m, color);
      color = E.other(color);
      moves++;
    }
    check(E.isOver(b), `${lv}:CPU同士でも最後まで終わる`);
  }
  // つよい 対 よわい:つよいが負け越さない(10局で、つよいの勝ち数 >= よわいの勝ち数)
  let hardWins = 0, easyWins = 0;
  for (let g = 0; g < 10; g++) {
    let b = E.newBoard();
    const hardColor = g % 2 ? E.WHITE : E.BLACK;
    let color = E.BLACK;
    while (!E.isOver(b)) {
      const m = E.cpuMove(b, color, color === hardColor ? 'hard' : 'easy', Math.random);
      b = E.place(b, m, color);
      color = E.other(color);
    }
    const w = E.findWin(b);
    if (w) (w.color === hardColor ? hardWins++ : easyWins++);
  }
  check(hardWins >= easyWins && hardWins >= 8, `つよいはよわいに勝ち越す(${hardWins}対${easyWins})`);
}

if (failed) { console.error(`${failed} 件 NG`); process.exit(1); }
console.log('五目並べのテスト: すべて合格');
