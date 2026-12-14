// スパイダーソリティアのルールの自動テスト。実行: node tests/spider-engine.test.mjs
import * as E from '../src/pages/games/spider/engine.js';

let failed = 0;
const check = (cond, msg) => {
  if (!cond) {
    failed++;
    console.error('NG: ' + msg);
  }
};

function total(s) {
  return s.cols.flat().length + s.stock.length + s.completed.length * 13;
}
function invariant(s, label) {
  check(total(s) === 104, `${label}: 合計104枚のはず(${total(s)})`);
  for (const col of s.cols) {
    if (col.length) check(col[col.length - 1].up, `${label}: 各列の一番上は表向き`);
  }
  const counts = {};
  for (const c of [...s.cols.flat(), ...s.stock]) counts[c.s + c.r] = (counts[c.s + c.r] || 0) + 1;
  for (const k of s.completed) counts[k + 'done'] = (counts[k + 'done'] || 0) + 1;
}

for (const suits of [1, 2, 4]) {
  for (let n = 0; n < 20; n++) {
    const s = E.newGame(suits);
    invariant(s, `配った直後(${suits}色)`);
    check(s.stock.length === 50, '山札は50枚');
    check(s.cols.slice(0, 4).every((c) => c.length === 6) && s.cols.slice(4).every((c) => c.length === 5), '配り方: 6,6,6,6,5×6');
    const kinds = new Set([...s.cols.flat(), ...s.stock].map((c) => c.s));
    check(kinds.size === suits, `マークの数は ${suits}`);
  }
}

// ヒントに従って遊ぶ(ルールが壊れないか、クリアできるか)
const wins = { 1: 0, 2: 0, 4: 0 };
for (const suits of [1, 2, 4]) {
  for (let g = 0; g < 150; g++) {
    const s = E.newGame(suits);
    for (let step = 0; step < 3000 && !s.done; step++) {
      const h = E.findHint(s);
      if (!h) break;
      if (h.deal) {
        check(E.deal(s), 'deal できるはず');
      } else {
        check(E.canMove(s, h.from, h.index, h.to), 'ヒントの手は合法のはず');
        const to = step % 4 === 0 ? E.bestDestination(s, h.from, h.index) || h.to : h.to;
        check(E.move(s, h.from, h.index, to), '動かせるはず');
      }
      if (step % 100 === 0) invariant(s, `${suits}色 ゲーム${g} ステップ${step}`);
    }
    invariant(s, `${suits}色 ゲーム${g} 終了時`);
    if (s.done) wins[suits]++;
  }
}
console.log(`ヒント任せで 150 ゲーム中のクリア数(目安): 1色 ${wins[1]} / 2色 ${wins[2]} / 4色 ${wins[4]}`);
check(wins[1] > 0, '1色は、ヒント任せでも少なくとも何回かはクリアできるはず');

console.log(failed ? `失敗 ${failed} 件` : 'すべて OK');
process.exit(failed ? 1 : 0);
