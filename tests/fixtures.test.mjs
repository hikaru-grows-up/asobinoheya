// 試験用の固定盤面が、狙いどおりの状態になっているか調べる。実行: node tests/fixtures.test.mjs
import { FIXTURES, SC_TEST_CASES } from '../src/pages/test-fixtures/fixtures.js';
import * as SO from '../src/pages/games/solitaire/engine.js';
import * as SP from '../src/pages/games/spider/engine.js';
import * as SH from '../src/pages/games/shanghai/engine.js';
import * as SC from '../src/pages/games/sichuan/engine.js';
import * as CW from '../src/pages/games/crossword/engine.js';
import * as MM from '../src/pages/games/memory/engine.js';
import * as SL from '../src/pages/games/slide/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };
const F = (id) => FIXTURES.find((f) => f.id === id).build();
const val = (o) => Object.values(o)[0];
const bends = (path) => (path ? path.length - 2 : -1);

for (const f of FIXTURES) {
  const o = f.build();
  check(JSON.stringify(Object.values(o)[0]).length > 10, `${f.id}: 保存データができる`);
}

// ソリティア
{
  const a = val(F('SO-F1')).state;
  check(!SO.autoFinishable(a), 'SO-F1: 最初は山札があるので、自動仕上げは始まらない');
  SO.draw(a);
  check(a.waste.length === 1 && a.waste[0].s === 'c' && a.waste[0].r === 13, 'SO-F1: めくると♣K');
  check(SO.move(a, 'waste', 0, 'f3'), 'SO-F1: ♣Kを組札へ送れる');
  check(SO.autoFinishable(a), 'SO-F1: 送ると自動仕上げの条件成立');
  let n = 0; while (!a.done && SO.autoStep(a) && n++ < 20);
  check(SO.isWon(a), 'SO-F1: 自動で完成する');
  const b = val(F('SO-F2')).state;
  SO.draw(b);
  SO.move(b, 'waste', 0, 'f3');
  check(!SO.autoFinishable(b), 'SO-F2: 裏向きの札があると自動仕上げは始まらない');
  check(b.foundations.flat().length + b.tableau.flat().length + b.stock.length + b.waste.length === 52, 'SO-F2: 52枚');
}
// スパイダー
{
  const s = val(F('SP-F1')).state;
  check(s.cols.flat().length === 13 && s.completed.length === 7, 'SP-F1: 残り13枚・完成7組');
  check(SP.canMove(s, 'c1', 0, 'c0'), 'SP-F1: Aを2の上へ動かせる');
  SP.move(s, 'c1', 0, 'c0');
  check(s.done && s.completed.length === 8, 'SP-F1: 動かすとクリア');
  const e = val(F('SP-F2')).state;
  check(e.cols.some((c) => c.length === 0) && !SP.canDeal(e).ok, 'SP-F2: 空の列があり配れない');
  check(e.cols.flat().length + e.stock.length === 104, 'SP-F2: 104枚');
}
// 上海
for (const [id, n] of [['SH-F1', 1], ['SH-F2', 5]]) {
  const o = F(id);
  const st = val(o);
  const rem = st.state.tiles.filter((t) => !t.removed).length;
  check(rem === n * 2, `${id}: 残り${n * 2}枚(実際 ${rem})`);
  if (n === 1) {
    const [i, j] = o.last[0];
    check(SH.canMatch(st.state, i, j), 'SH-F1: 最後の2枚は消せる');
    SH.remove(st.state, i, j);
    check(st.state.done, 'SH-F1: 消すとクリア');
  }
}
// 四川省
for (const [id, name, want] of [['SC-F1', 'straight', 0], ['SC-F2', 'oneBend', 1], ['SC-F3', 'twoBend', 2], ['SC-F4', 'threeBend', -1], ['SC-F5', 'different', -1]]) {
  const st = val(F(id)).state;
  const tiles = SC_TEST_CASES[name];
  const [a, b] = tiles.map(([r, c]) => r * 10 + c);
  const path = SC.canRemove(st, a, b);
  check(bends(path) === want, `${id}: 曲がり ${bends(path)} 回(期待 ${want})`);
}
// クロスワード
{
  const o = F('CW-F1'); const st = val(o);
  check(st.entries.filter((e, i) => st.p.cells[i] !== null && e === '').length === 1, 'CW-F1: 空きは1マス');
  const w = F('CW-F2'); const sw = val(w);
  const chk = CW.checkEntries(sw.p, sw.entries);
  check(chk.wrong.length >= 1 && !chk.complete, 'CW-F2: まちがいが1マス以上');
}
// 神経衰弱
{
  const o = F('MM-F1');
  const g = val(o).g;
  const [a, b] = o.pair;
  check(MM.flip(g, a) === 'first' && MM.flip(g, b) === 'match' && MM.isWon(g), 'MM-F1: そろえるとクリア');
}
// 15パズル
{
  const t = val(F('SL-F1')).tiles;
  check(!SL.isSolved(t) && SL.isSolved(SL.tap(t, 3, 8)), 'SL-F1: 8を動かすと完成');
}
// ワードサーチ
{
  const o = F('WS-F1'); const st = val(o);
  check(st.found.length === st.puz.words.length - 1, 'WS-F1: 残り1語');
}
console.log(failed ? `失敗 ${failed}` : '試験用の固定盤面: すべて合格');
process.exit(failed ? 1 : 0);
