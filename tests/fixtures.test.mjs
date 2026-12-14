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
// ソリティア(山札の残り・場札のルール)
{
  for (const [id, n] of [['SO-F3', 2], ['SO-F4', 1]]) {
    const a = val(F(id)).state;
    check(a.drawCount === 3 && a.stock.length === n && a.waste.length === 24 - n, `${id}: 3枚めくりで山札${n}枚`);
    check(a.foundations.flat().length + a.tableau.flat().length + a.stock.length + a.waste.length === 52, `${id}: 52枚`);
    const w = a.waste.length;
    SO.draw(a);
    check(a.stock.length === 0 && a.waste.length === w + n, `${id}: めくると${n}枚だけ移る`);
  }
  const r = val(F('SO-F5')).state;
  check(SO.canMove(r, 't1', 1, 't0'), 'SO-F5: ♠7♥6♣5の束を♥8へ動かせる');
  check(!SO.canMove(r, 't4', 0, 't0'), 'SO-F5: ♠9は♥8の上へ置けない');
  check(!SO.canMove(r, 't1', 3, 't5'), 'SO-F5: ♣5は♠6(同色)の上へ置けない');
  check(!SO.canMove(r, 't4', 0, 't2'), 'SO-F5: K以外は空の列へ置けない');
  check(SO.canMove(r, 't3', 1, 't2'), 'SO-F5: ♦Kは空の列へ置ける');
  check(SO.canMove(r, 't6', 0, 'f0') && SO.move(r, 't6', 0, 'f0') && SO.canMove(r, 'waste', 0, 'f0'), 'SO-F5: ♥Aの次に♥2を組札へ');
  SO.move(r, 't1', 1, 't0');
  check(r.tableau[1].length === 1 && r.tableau[1][0].up, 'SO-F5: 束を動かすと♣2が表向きになる');
  check(!SO.canMove(r, 't1', 0, 'f0'), 'SO-F5: ♣2は♥の組札に置けない');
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
// スパイダー(束・マーク混在)
{
  const a = val(F('SP-F3')).state;
  check(SP.canMove(a, 'c0', 1, 'c1') && SP.canMove(a, 'c0', 1, 'c2'), 'SP-F3: ♠8♠7♠6の束を動かせる(♠9の上・空の列)');
  check(!SP.canMove(a, 'c3', 0, 'c1'), 'SP-F3: ♠4は♠9の上へ置けない');
  SP.move(a, 'c0', 1, 'c1');
  check(a.cols[0].length === 1 && a.cols[0][0].up, 'SP-F3: 束を動かすと♠3が表向きになる');
  check(SP.canMove(a, 'c0', 0, 'c3'), 'SP-F3: ♠3は♠4の上へ置ける');
  const m = val(F('SP-F4')).state;
  check(m.suits === 2 && !SP.canMove(m, 'c0', 0, 'c1') && !SP.canMove(m, 'c0', 1, 'c1'), 'SP-F4: マークが混ざった並びは持ち上がらない');
  check(SP.canMove(m, 'c0', 2, 'c2'), 'SP-F4: ♥6だけなら♠7の上へ動かせる');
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
// 上海(手詰まり・花と季節)
{
  const st = val(F('SH-F3')).state;
  check(SH.remaining(st) === 16 && SH.findPairs(st).length === 0, 'SH-F3: 16枚で、消せる組がない');
  const c = JSON.parse(JSON.stringify(st));
  check(SH.reshuffle(c) && SH.findPairs(c).length > 0, 'SH-F3: 並べ直すと消せる組ができる');
  const f = val(F('SH-F4')).state;
  const idx = (re) => f.tiles.map((t, i) => (!t.removed && re.test(t.face) ? i : -1)).filter((i) => i >= 0);
  const fl = idx(/^f/), se = idx(/^z/);
  check(SH.remaining(f) === 12 && fl.length === 3 && se.length === 3, 'SH-F4: 12枚。花3枚・季節3枚');
  check([...fl, ...se].every((i) => SH.isFree(f, i)), 'SH-F4: 花と季節は、すべて自由牌');
  check(SH.canMatch(f, fl[0], fl[1]) && SH.canMatch(f, se[0], se[1]) && !SH.canMatch(f, fl[0], se[0]), 'SH-F4: 花どうし・季節どうしは消せる。花と季節は消せない');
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
// 神経衰弱(ベスト記録)
for (const [id, moves, sec, best, want] of [['MM-F2', 5, 30, { moves: 6, sec: 60 }, 'better'], ['MM-F3', 5, 30, { moves: 6, sec: 20 }, 'worse'], ['MM-F4', 9, 30, { moves: 6, sec: 25 }, 'worse']]) {
  const o = F(id), st = val(o);
  check(st.g.moves === moves && st.sec === sec && JSON.stringify(st.best.easy) === JSON.stringify(best), `${id}: 設定どおり`);
  const g = st.g;
  MM.flip(g, o.pair[0]); MM.flip(g, o.pair[1]);
  const finish = g.moves;
  const isBest = finish < best.moves || (finish === best.moves && st.sec < best.sec);
  check((want === 'better') === isBest, `${id}: ベスト更新の期待(${want})`);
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
