// 数独の問題生成のテスト。実行: node tests/sudoku-engine.test.mjs
import { generate, solve, LEVELS } from '../src/pages/games/sudoku/engine.js';

let failed = 0;
for (const level of Object.keys(LEVELS)) {
  for (let n = 0; n < 15; n++) {
    const { puzzle, solution } = generate(level);
    const r = solve(puzzle, 2, false);
    if (r.count !== 1) {
      failed++;
      console.error(`NG: ${level} 答えが1通りではない`);
    }
    if (!puzzle.every((v, i) => v === 0 || v === solution[i])) {
      failed++;
      console.error(`NG: ${level} 問題と答えが食い違う`);
    }
  }
}
console.log(failed ? `失敗 ${failed} 件` : '数独: すべて OK');
process.exit(failed ? 1 : 0);
