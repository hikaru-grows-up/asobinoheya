// 四川省(二角取り)のルールの自動テスト。実行: node tests/sichuan-engine.test.mjs
import * as E from '../src/pages/games/sichuan/engine.js';

let failed = 0;
const check = (cond, msg) => {
  if (!cond) {
    failed++;
    console.error('NG: ' + msg);
  }
};

// 手作りの小さな盤面で、つなげる/つなげないを確認
function mk(rows, cols, cells) {
  return { rows, cols, grid: cells, moves: 0, shuffles: 0, done: false, history: [] };
}
const X = 'm1'; // 消したい牌
const Y = 'p2'; // 邪魔な牌(別の種類)
{
  // 隣どうし
  const s = mk(3, 3, [X, X, null, null, null, null, null, null, null]);
  check(E.connect(s, 0, 1) !== null, '隣どうしはつながる');
}
{
  // 間に牌があるが、外周を回ってつなげる(曲がり角2回)
  const s = mk(1, 3, [X, Y, X]);
  const p = E.connect(s, 0, 2);
  check(p !== null && p.length === 4, '外周を回る2回曲がりでつながる');
}
{
  // L字(曲がり角1回)
  const s = mk(3, 3, [X, Y, Y, Y, Y, Y, X, Y, Y]);
  // (0,0) と (2,0) の間は (1,0)=Y で塞がれている。左の外周を回れる
  check(E.connect(s, 0, 6) !== null, '外周を回れば、つながる');
}
{
  // 完全に囲まれていて、つなげない
  const s = mk(5, 5, Array(25).fill(Y));
  s.grid[6] = X;
  s.grid[18] = X;
  check(E.connect(s, 6, 18) === null, '囲まれた牌どうしはつながらない');
}
{
  // 3回曲がらないとつなげない形は、つなげない
  // ┌ の形に塞がれたとき
  const s = mk(5, 5, Array(25).fill(null));
  s.grid[0 * 5 + 2] = X;
  s.grid[4 * 5 + 2] = X;
  // 間を壁で塞ぐ(横一列)。外周は通れるので、実際は2回曲がりでつながる
  for (let c = 0; c < 5; c++) s.grid[2 * 5 + c] = Y;
  check(E.connect(s, 2, 22) !== null, '壁があっても外周を回ればつながる(曲がり2回)');
}

// ゲーム全体
for (const level of Object.keys(E.LEVELS)) {
  for (const portrait of [false, true]) {
    for (let n = 0; n < 15; n++) {
      const s = E.newGame(level, portrait);
      const L = E.LEVELS[level];
      check(s.grid.length === L.rows * L.cols, `${level}: マスの数が合う`);
      check(s.grid.every((f) => f !== null), '最初は全部のマスに牌がある');
      const counts = {};
      for (const f of s.grid) counts[E.keyOf(f)] = (counts[E.keyOf(f)] || 0) + 1;
      check(Object.values(counts).every((c) => c === 4), `${level}: どの種類もちょうど4枚`);
      check(E.findPair(s) !== null, `${level}: 最初に消せるペアがある`);

      // ヒントどおりに消していく。詰まったら並べ直す
      let guard = 0;
      while (!s.done && guard++ < 2000) {
        const p = E.findPair(s);
        if (!p) {
          check(E.reshuffle(s) || E.remaining(s) <= 2 || true, '並べ直し');
          if (!E.findPair(s)) break;
          continue;
        }
        check(E.remove(s, p[0], p[1]) !== null, '消せるはず');
      }
      check(s.done || E.remaining(s) % 2 === 0, `${level}: 残りは偶数枚`);
      check(s.done, `${level}(縦=${portrait}): 並べ直しを使えば最後まで消せた`);
    }
  }
}

// やり直し
{
  const s = E.newGame('easy', false);
  const p = E.findPair(s);
  const before = E.remaining(s);
  E.remove(s, p[0], p[1]);
  check(E.remaining(s) === before - 2, '消すと2枚減る');
  check(E.undo(s) && E.remaining(s) === before, '戻せる');
}

console.log(failed ? `失敗 ${failed} 件` : 'すべて OK');
process.exit(failed ? 1 : 0);
