// 上海のルールの自動テスト。実行: node tests/shanghai-engine.test.mjs
import * as E from '../src/pages/games/shanghai/engine.js';

let failed = 0;
const check = (cond, msg) => {
  if (!cond) {
    failed++;
    console.error('NG: ' + msg);
  }
};

check(E.LAYOUT.length === 144, `配置は144か所のはず(${E.LAYOUT.length})`);

function playSolution(s, label) {
  for (const [a, b] of s.solution) {
    check(E.canMatch(s, a, b), `${label}: 解の手が合法のはず`);
    if (!E.remove(s, a, b)) return false;
  }
  return true;
}

let t0 = Date.now();
for (let n = 0; n < 30; n++) {
  const s = E.newGame();
  // 絵柄の数: 各種類ちょうど4枚、花4・季節4
  const counts = {};
  for (const t of s.tiles) counts[t.face] = (counts[t.face] || 0) + 1;
  check(s.tiles.length === 144, '144枚');
  for (const [id, c] of Object.entries(counts)) {
    check(c === (id[0] === 'f' || id[0] === 'z' ? 1 : 4), `${id} の枚数が正しい(${c})`);
  }
  check(playSolution(s, `ゲーム${n}`), `ゲーム${n}: 解の通りに消すと全部なくなるはず`);
  check(s.done && E.remaining(s) === 0, `ゲーム${n}: 完了状態`);
}
console.log(`配牌の生成 30 回: ${Date.now() - t0}ms`);

// 途中で並べ直しても、解けること + 元に戻せること
for (let n = 0; n < 20; n++) {
  const s = E.newGame();
  const steps = 10 + Math.floor(Math.random() * 50);
  for (let k = 0; k < steps; k++) {
    const [a, b] = s.solution[k];
    E.remove(s, a, b);
  }
  const before = E.remaining(s);
  check(E.reshuffle(s), '並べ直しできるはず');
  check(E.remaining(s) === before, '並べ直しで枚数は変わらない');
  check(playSolution(s, `並べ直し後${n}`), `並べ直し後${n}: 最後まで解けるはず`);
}

// ヒントとやり直し
const s = E.newGame();
const pairs = E.findPairs(s);
check(pairs.length > 0, '最初に消せるペアがあるはず');
const [a, b] = pairs[0];
check(E.remove(s, a, b) && E.remaining(s) === 142, '消せる');
check(E.undo(s) && E.remaining(s) === 144, '戻せる');

console.log(failed ? `失敗 ${failed} 件` : 'すべて OK');
process.exit(failed ? 1 : 0);
