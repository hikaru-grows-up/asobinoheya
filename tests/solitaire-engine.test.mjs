// ソリティアのルールの自動テスト。実行: node tests/solitaire-engine.test.mjs
import * as E from '../src/pages/games/solitaire/engine.js';

let failed = 0;
const check = (cond, msg) => {
  if (!cond) {
    failed++;
    console.error('NG: ' + msg);
  }
};

function allCards(s) {
  return [...s.stock, ...s.waste, ...s.foundations.flat(), ...s.tableau.flat()];
}
function invariant(s, label) {
  const cards = allCards(s);
  check(cards.length === 52, `${label}: 52枚あるはず(${cards.length})`);
  check(new Set(cards.map((c) => c.s + c.r)).size === 52, `${label}: 重複なし`);
  for (const p of s.tableau) {
    p.forEach((c, i) => {
      if (i < p.length - 1 && !c.up) {
        // 裏向きの後ろに表向きがあるのは普通。表向きの後ろに裏向きがあるのはおかしい
      }
      if (c.up && p.slice(i + 1).some((d) => !d.up)) check(false, `${label}: 表の下に裏がある`);
    });
    if (p.length) check(p[p.length - 1].up, `${label}: 各列の一番上は表向き`);
  }
}

// 配り方
for (let n = 0; n < 50; n++) {
  const s = E.newGame(n % 2 ? 3 : 1);
  invariant(s, '配った直後');
  check(s.stock.length === 24, '山札は24枚');
  check(s.tableau.every((p, i) => p.length === i + 1), '列の枚数は 1〜7');
}

// ランダムに遊んで、ルールが壊れないか確認
let wins = 0;
for (let g = 0; g < 300; g++) {
  const s = E.newGame(g % 2 ? 3 : 1);
  for (let step = 0; step < 600 && !s.done; step++) {
    const h = E.findHint(s);
    if (!h) break;
    if (h.draw) {
      check(E.draw(s), 'draw できるはず');
    } else {
      check(E.canMove(s, h.from, h.index, h.to), 'ヒントの手は合法のはず');
      // ときどき、ヒントではなく bestDestination を使う
      const to = step % 3 === 0 ? E.bestDestination(s, h.from, h.index) || h.to : h.to;
      check(E.move(s, h.from, h.index, to), '動かせるはず');
    }
    if (E.autoFinishable(s)) {
      while (E.autoStep(s));
    }
    if (step % 50 === 0) invariant(s, `ゲーム${g} ステップ${step}`);
  }
  invariant(s, `ゲーム${g} 終了時`);
  if (s.done) wins++;
}
console.log(`ランダム(ヒント任せ)で 300 ゲーム中 ${wins} ゲームがクリア(目安。0 でなければ OK)`);
check(wins > 0, 'ヒントに従うだけでも、少なくとも何回かはクリアできるはず');

console.log(failed ? `失敗 ${failed} 件` : 'すべて OK');
process.exit(failed ? 1 : 0);
