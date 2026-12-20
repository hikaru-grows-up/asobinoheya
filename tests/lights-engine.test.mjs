// あかり消しの自動テスト。実行: node tests/lights-engine.test.mjs
import * as E from '../src/pages/games/lights/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };
const seeded = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

check(E.LEVELS.easy.size === 3 && E.LEVELS.normal.size === 4 && E.LEVELS.hard.size === 5, '大きさは 3・4・5');

// 押すと入れかわるマス(角は3つ・辺は4つ・中は5つ)
check(E.affected(3, 0).sort().join() === '0,1,3', '3×3 の左上: 自分・右・下');
check(E.affected(3, 1).sort().join() === '0,1,2,4', '3×3 の上の辺: 自分・左・右・下');
check(E.affected(3, 4).sort().join() === '1,3,4,5,7', '3×3 の中: 自分と上下左右');
check(E.affected(5, 24).sort((a, b) => a - b).join() === '19,23,24', '5×5 の右下: 自分・上・左');
check(E.affected(5, 4).length === 3 && E.affected(5, 9).length === 4 && E.affected(5, 12).length === 5, '5×5: 角3・辺4・中5');

// 押す
{
  const b = E.press(new Array(9).fill(0), 3, 4);
  check(b.join('') === '010111010', '中を押すと、十字にあかりがつく');
  const c = E.press(b, 3, 4);
  check(E.isSolved(c), '同じマスをもう一度押すと、元に戻る');
  const allOn = new Array(9).fill(1);
  check(E.press(allOn, 3, 0).join('') === '001011111', '全部ついた盤面で、左上を押すと、3つ消える');
  check(allOn.every((v) => v === 1), '押す前の配列は変わらない');
}

// 新しいゲームは、必ず解ける・最初から消えていない・ついている数が少なすぎない
for (const lv of Object.keys(E.LEVELS)) {
  const size = E.LEVELS[lv].size;
  let ok = true, maxSol = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const s = E.newGame(lv, seeded(seed));
    if (s.cells.length !== size * size || E.isSolved(s.cells) || E.litCount(s.cells) < size || s.history.length) ok = false;
    const sol = E.solve(s.cells, size);
    if (!sol) { ok = false; continue; }
    // 解のとおりに押すと、全部消える
    let b = s.cells;
    for (const i of sol) b = E.press(b, size, i);
    if (!E.isSolved(b)) ok = false;
    maxSol = Math.max(maxSol, sol.length);
  }
  check(ok, `${lv}: 300通りの盤面すべてが、必ず解け、最初は消えていない`);
  check(maxSol <= size * size, `${lv}: 解の手数は、マスの数以下`);
}

// 解けない盤面は null(5×5には、押しても作れない盤面がある)
{
  // 4×4 で 1マスだけついている盤面は、解けない(4×4は、解ける盤面が全体の1/4しかない)
  const b = new Array(16).fill(0);
  b[0] = 1;
  check(E.solve(b, 4) === null, '4×4 で、角の1つだけがついている盤面は、解けない');
  check(E.solve(new Array(25).fill(0), 5).length === 0, 'すでに全部消えていれば、押す必要はない');
  const one = E.press(new Array(25).fill(0), 5, 12);
  const sol = E.solve(one, 5);
  check(sol && sol.length >= 1 && sol.length <= 25, '十字1つの盤面は解ける');
  let t = one;
  for (const i of sol) t = E.press(t, 5, i);
  check(E.isSolved(t), '解のとおりに押すと消える');
}

// 遊ぶ・戻す・クリア
{
  const s = { level: 'easy', size: 3, cells: E.press(new Array(9).fill(0), 3, 4), history: [] };
  check(E.tap(s, 0) && s.history.join() === '0' && s.cells.join('') !== '010111010', '押せる。履歴に残る');
  check(E.undo(s) && s.cells.join('') === '010111010' && s.history.length === 0, '1つ戻す');
  check(!E.undo(s), '最初の状態では、戻せない');
  check(E.tap(s, 4) && E.isSolved(s.cells), '十字の中心を押すと、全部消えてクリア');
  check(!E.tap(s, 0) && s.history.length === 1, 'クリア後は、押せない');
  check(E.undo(s) && !E.isSolved(s.cells), 'クリア後でも、1つ戻せる');
  check(!E.tap(s, 99) && !E.tap(s, -1) && !E.tap(s, 1.5), '盤の外は押せない');
}

// 保存データの確認
{
  const s = E.newGame('hard', seeded(9));
  E.tap(s, 3);
  check(E.valid(JSON.parse(JSON.stringify(s))), '遊んだあとの状態は正しい');
  check(!E.valid(null) && !E.valid('abc') && !E.valid({}), '壊れたデータは使わない');
  check(!E.valid({ level: 'easy', size: 3, cells: [0, 1, 2, 0, 0, 0, 0, 0, 0], history: [] }), '0・1以外が入ったデータは使わない');
  check(!E.valid({ level: 'easy', size: 3, cells: [0, 1, 0], history: [] }), 'マスの数が合わないデータは使わない');
  check(!E.valid({ level: 'easy', size: 3, cells: new Array(9).fill(0), history: [9] }), '盤の外の履歴は使わない');
}

console.log(failed ? `失敗 ${failed}` : 'あかり消しのテスト: すべて合格');
process.exit(failed ? 1 : 0);
