// ワードサーチの自動テスト。実行: node tests/wordsearch-engine.test.mjs
import * as E from '../src/pages/games/wordsearch/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };

check(E.POOL.length > 50, `使える言葉が十分ある(${E.POOL.length}語)`);

for (const lv of Object.keys(E.LEVELS)) {
  const L = E.LEVELS[lv];
  for (let t = 0; t < 40; t++) {
    const p = E.generate(lv);
    check(p.cells.length === L.size * L.size, `${lv}: 盤の大きさ`);
    check(p.cells.every((c) => typeof c === 'string' && /^[ぁ-ゖ]$/.test(c)), `${lv}: すべてひらがな1文字`);
    check(p.words.length === L.count, `${lv}: 言葉の数`);
    check(new Set(p.words.map((x) => x.w)).size === p.words.length, `${lv}: 言葉の重複なし`);
    for (let wi = 0; wi < p.words.length; wi++) {
      const cells = E.wordCells(p, wi);
      check(cells.map((i) => p.cells[i]).join('') === p.words[wi].w, `${lv}: 言葉が置かれた場所の文字が合う`);
      check(E.countOccurrences(p.cells, p.size, p.words[wi].w, L.dirs) === 1, `${lv}: ${p.words[wi].w} は1か所だけ`);
      // 正しくなぞれば見つかる(順方向・逆方向どちらでも)
      const a = cells[0], b = cells[cells.length - 1];
      check(E.judge(p, [], E.lineCells(p.size, a, b)) === wi, `${lv}: 順になぞって判定`);
      check(E.judge(p, [], E.lineCells(p.size, b, a)) === wi, `${lv}: 逆になぞって判定`);
      check(E.judge(p, [wi], E.lineCells(p.size, a, b)) !== wi, `${lv}: 見つけた言葉は二重に数えない`);
    }
  }
}

// 直線の判定
check(E.lineCells(5, 0, 12).join() === '0,6,12', 'ななめ');
check(E.lineCells(5, 0, 11) === null, '直線でない');
check(E.lineCells(5, 4, 0).join() === '4,3,2,1,0', '左向き');
console.log(failed ? `失敗 ${failed}` : 'ワードサーチ: すべて合格');
process.exit(failed ? 1 : 0);
