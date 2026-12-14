// 神経衰弱の自動テスト。実行: node tests/memory-engine.test.mjs
import * as E from '../src/pages/games/memory/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };

for (const lv of Object.keys(E.LEVELS)) {
  for (let t = 0; t < 50; t++) {
    const g = E.newGame(lv);
    const n = E.LEVELS[lv] * 2;
    check(g.deck.length === n, `${lv}: 枚数`);
    const cnt = {};
    g.deck.forEach((s) => (cnt[s] = (cnt[s] || 0) + 1));
    check(Object.values(cnt).every((c) => c === 2), `${lv}: どの絵もちょうど2枚`);
    check(Object.keys(cnt).length === E.LEVELS[lv], `${lv}: 絵の種類数`);
    // 全部知っている人が遊ぶと、必ずクリアできる
    for (let a = 0; a < n; a++) {
      if (g.state[a] !== 0) continue;
      const b = g.deck.findIndex((s, j) => j !== a && s === g.deck[a]);
      check(E.flip(g, a) === 'first', 'first');
      check(E.flip(g, b) === 'match', 'match');
    }
    check(E.isWon(g) && g.moves === E.LEVELS[lv], `${lv}: 最短手数`);
  }
}

// はずれの動き
{
  const g = E.newGame('easy');
  const a = 0;
  const b = g.deck.findIndex((s, j) => j !== a && s !== g.deck[a]);
  E.flip(g, a);
  check(E.flip(g, a) === 'ignore', '同じ札は2回めくれない');
  check(E.flip(g, b) === 'miss', 'はずれ');
  check(g.moves === 1, '手数');
  const c = g.deck.findIndex((s, j) => j !== a && j !== b);
  check(E.flip(g, c) === 'ignore', 'はずれ表示中は他をめくれない');
  E.resolve(g);
  check(g.state[a] === 0 && g.state[b] === 0 && !g.pending, '裏に戻る');
  check(E.flip(g, c) === 'first', '戻ったらめくれる');
}
console.log(failed ? `失敗 ${failed}` : '神経衰弱: すべて合格');
process.exit(failed ? 1 : 0);
