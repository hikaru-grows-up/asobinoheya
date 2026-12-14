// 15パズルの自動テスト。実行: node tests/slide-engine.test.mjs
import * as E from '../src/pages/games/slide/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };

for (const [lv, n] of Object.entries(E.LEVELS)) {
  check(E.isSolved(E.solvedTiles(n)), `${lv}: 完成形`);
  check(E.isSolvable(E.solvedTiles(n), n), `${lv}: 完成形は解ける判定`);
  for (let t = 0; t < 200; t++) {
    const s = E.shuffle(n);
    check(!E.isSolved(s), `${lv}: 混ぜたあとは完成していない`);
    check(E.isSolvable(s, n), `${lv}: 必ず解ける`);
    check([...s].sort((a, b) => a - b).every((v, i) => v === i), `${lv}: タイルの欠け・重複なし`);
  }
}

// タップの動き(3×3 で手作り)
{
  const n = 3;
  const t = [1, 2, 3, 4, 5, 6, 7, 0, 8];
  check(E.tap(t, n, 8).join() === '1,2,3,4,5,6,7,8,0', '隣を動かす');
  check(E.tap(t, n, 0) === null, '空きマスと別の行・列は動かない');
  check(E.tap(t, n, 7) === null, '空きマス自体は動かない');
  const u = [1, 2, 3, 4, 5, 6, 0, 7, 8];
  check(E.tap(u, n, 8).join() === '1,2,3,4,5,6,7,8,0', '2枚まとめて動く');
  const v = [1, 0, 3, 4, 2, 6, 7, 5, 8];
  check(E.tap(v, n, 7).join() === '1,2,3,4,5,6,7,0,8', '縦に2枚まとめて動く');
  check(E.neighbor(t, n, 'left') === 8, '左キー: 右隣が動く');
  check(E.neighbor(t, n, 'right') === 6, '右キー: 左隣が動く');
  check(E.neighbor(t, n, 'up') === -1, '上キー: 下に何も無ければ動かない');
  check(E.neighbor(t, n, 'down') === 4, '下キー: 上隣が動く');
}

// タップを繰り返して、元の並びに戻せること(逆の操作)
{
  const n = 4;
  let t = E.shuffle(n);
  const start = t.slice();
  const hist = [];
  for (let k = 0; k < 100; k++) {
    const b = t.indexOf(0);
    const cands = [];
    for (let i = 0; i < n * n; i++) if (E.tap(t, n, i)) cands.push(i);
    const i = cands[Math.floor(Math.random() * cands.length)];
    hist.push(t);
    t = E.tap(t, n, i);
  }
  while (hist.length) t = hist.pop();
  check(t.join() === start.join(), '戻す操作で元に戻る');
}
console.log(failed ? `失敗 ${failed}` : '15パズル: すべて合格');
process.exit(failed ? 1 : 0);
