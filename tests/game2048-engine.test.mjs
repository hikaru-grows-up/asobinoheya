// 2048の自動テスト。実行: node tests/game2048-engine.test.mjs
import * as E from '../src/pages/games/2048/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// 1行の動き
check(eq(E.slideLine([2, 2, 0, 0]), { line: [4, 0, 0, 0], score: 4 }), '2+2=4');
check(eq(E.slideLine([2, 2, 2, 2]), { line: [4, 4, 0, 0], score: 8 }), '2222 → 44');
check(eq(E.slideLine([2, 2, 2, 0]), { line: [4, 2, 0, 0], score: 4 }), '222 → 42(先に動く側から合わさる)');
check(eq(E.slideLine([0, 2, 0, 2]), { line: [4, 0, 0, 0], score: 4 }), '間が空いていても合わさる');
check(eq(E.slideLine([4, 2, 2, 0]), { line: [4, 4, 0, 0], score: 4 }), '合わさった数は、その手でもう一度合わさらない');
check(eq(E.slideLine([2, 4, 8, 16]), { line: [2, 4, 8, 16], score: 0 }), '合わさらなければ、そのまま');

// 4方向
const b = new Array(16).fill(0);
b[0] = 2; b[3] = 2; b[12] = 4;
check(E.move(b, 'left').board[0] === 4 && E.move(b, 'left').board[3] === 0, '左');
check(E.move(b, 'right').board[3] === 4, '右');
check(E.move(b, 'up').board[0] === 2 && E.move(b, 'up').board[12] === 0 && E.move(b, 'up').board[4] === 4, '上(0列は 2 と 4 が縦に並ぶ)');
check(E.move(b, 'down').board[12] === 4 && E.move(b, 'down').board[8] === 2, '下');
check(E.move(b, 'left').score === 4, '点は合わさった数だけ');

// 動けないときは moved:false
const c = new Array(16).fill(0);
c[0] = 2;
check(E.move(c, 'left').moved === false && E.move(c, 'up').moved === false, '端にいれば動かない');
check(E.move(c, 'right').moved === true, '動けるなら moved');

// 手詰まり
const full = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
check(E.canMove(full) === false, '市松は動けない');
const full2 = full.slice(); full2[1] = 2;
check(E.canMove(full2) === true, '隣り合う同じ数があれば動ける');

// 出現
let seq = [0.0, 0.5];
const s = E.spawn(new Array(16).fill(0), () => seq.shift());
check(s.index === 0 && s.value === 2, 'spawn: 先頭の空き・2');
seq = [0.99, 0.95];
const s2 = E.spawn(new Array(16).fill(0), () => seq.shift());
check(s2.index === 15 && s2.value === 4, 'spawn: 末尾の空き・4');
check(E.spawn(full) === null, '空きがなければ null');
for (let t = 0; t < 100; t++) {
  const nb = E.newBoard();
  check(nb.filter((v) => v).length === 2 && nb.every((v) => v === 0 || v === 2 || v === 4), '新しい盤面は2つのタイル');
}

// ゴール
check(E.hasGoal([...new Array(15).fill(0), 2048]) && !E.hasGoal([...new Array(15).fill(0), 1024]), '2048で達成');

// ランダムに遊んでも壊れない(合計が、合わさった分では変わらない)
for (let g = 0; g < 50; g++) {
  let bd = E.newBoard();
  for (let i = 0; i < 400 && E.canMove(bd); i++) {
    const before = bd.reduce((x, y) => x + y, 0);
    const r = E.move(bd, E.DIRS[Math.floor(Math.random() * 4)]);
    check(r.board.reduce((x, y) => x + y, 0) === before, '動かしても、タイルの合計は変わらない');
    if (!r.moved) continue;
    bd = E.spawn(r.board).board;
  }
}

if (failed) { console.error(failed + '件失敗'); process.exit(1); }
console.log('2048: すべて合格');
