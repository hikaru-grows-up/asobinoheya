// 試験用の固定盤面が、狙いどおりの状態になっているか調べる。実行: node tests/fixtures.test.mjs
import { FIXTURES, SC_TEST_CASES, MN_LAYOUT } from '../src/pages/test-fixtures/fixtures.js';
import * as SO from '../src/pages/games/solitaire/engine.js';
import * as SP from '../src/pages/games/spider/engine.js';
import * as SH from '../src/pages/games/shanghai/engine.js';
import * as SC from '../src/pages/games/sichuan/engine.js';
import * as CW from '../src/pages/games/crossword/engine.js';
import * as MM from '../src/pages/games/memory/engine.js';
import * as SL from '../src/pages/games/slide/engine.js';
import * as G48 from '../src/pages/games/2048/engine.js';
import * as RV from '../src/pages/games/reversi/engine.js';
import * as BB from '../src/pages/games/babanuki/engine.js';
import * as GK from '../src/pages/games/gomoku/engine.js';
import * as SV from '../src/pages/games/sevens/engine.js';
import * as MN from '../src/pages/games/mines/engine.js';
import * as HN from '../src/pages/games/hanoi/engine.js';
import * as LT from '../src/pages/games/lights/engine.js';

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
// 2048
{
  const a = val(F('G48-F1'));
  const r = G48.move(a.board, 'left');
  check(r.moved && r.board[0] === 2048 && G48.hasGoal(r.board), 'G48-F1: 左へ動かすと2048ができる');
  check(!a.won && a.best === 9500, 'G48-F1: ベストと、まだ達成していない状態');
  const b = val(F('G48-F2'));
  check(!G48.canMove(b.board) && b.board.every((v) => v), 'G48-F2: もう動かせない');
  const c = val(F('G48-F3'));
  check(c.won && G48.maxTile(c.board) === 16384 && c.board.length === 16, 'G48-F3: 大きな数字');
  check(a.best === 9500 && G48.move(a.board, 'left').score + a.score > a.best, 'G48-F1: 動かすとベスト(9500)を超える');
  const d = val(F('G48-F4'));
  const rd = G48.move(d.board, 'left');
  check(rd.score === 40 && rd.board.slice(0, 4).join() === '4,4,0,0' && rd.board.slice(4, 8).join() === '4,4,0,0' && rd.board.slice(8, 12).join() === '4,0,0,0' && rd.board.slice(12).join() === '8,16,0,0', 'G48-F4: 左へ動かすと40点で、連鎖して合わさらない');
  const e = val(F('G48-F5'));
  check(!G48.move(e.board, 'left').moved && !G48.move(e.board, 'up').moved && G48.move(e.board, 'right').moved && G48.move(e.board, 'down').moved, 'G48-F5: 左・上は動かず、右・下は動く');
  for (const id of ['G48-F1', 'G48-F2', 'G48-F3', 'G48-F4', 'G48-F5']) {
    const s = val(F(id));
    check(s.board.every((v) => v === 0 || (v & (v - 1)) === 0), `${id}: 2のべき乗だけ`);
  }
}
// リバーシ
{
  const a = val(F('RV-F1'));
  check(a.board.length === 64 && a.turn === RV.BLACK, 'RV-F1: 黒の番');
  check(!RV.hasMove(a.board, RV.BLACK) && RV.hasMove(a.board, RV.WHITE), 'RV-F1: 黒は置けず、白は置ける(パス→白が打つ)');
  const w = RV.place(a.board, RV.cpuMove(a.board, RV.WHITE, 'easy'), RV.WHITE);
  check(RV.isOver(w) && RV.winner(w) === RV.WHITE, 'RV-F1: 白が打つと終局(白の勝ち)');
  const b = val(F('RV-F2'));
  const lm = RV.legalMoves(b.board, RV.BLACK);
  check(lm.length === 1 && lm[0].index === 63 && lm[0].flips.join() === '62', 'RV-F2: 黒が置けるのは右下の角だけ(1枚返る)');
  const e = RV.place(b.board, 63, RV.BLACK);
  const cnt = RV.count(e);
  check(RV.isOver(e) && cnt.black === 61 && cnt.white === 3 && RV.winner(e) === RV.BLACK, 'RV-F2: 置くと終局、黒61対白3');
}
{
  const c = val(F('RV-F3'));
  check(RV.legalMoves(c.board, RV.BLACK).map((m) => m.index).join() === '3', 'RV-F3: 黒が置けるのは4列目(3)だけ');
  const b1 = RV.place(c.board, 3, RV.BLACK);
  check(!RV.hasMove(b1, RV.WHITE) && RV.hasMove(b1, RV.BLACK), 'RV-F3: 置いたあと白は置けず(パス)、黒は続けて置ける');
  const b2 = RV.place(b1, 5, RV.BLACK);
  check(b2 && RV.isOver(b2) && RV.count(b2).black === 6 && RV.count(b2).white === 0, 'RV-F3: 6列目(5)に置くと終局(黒6対白0)');
  const d = val(F('RV-F4'));
  check(RV.isOver(d.board) && RV.winner(d.board) === 0 && RV.count(d.board).black === 1 && RV.count(d.board).white === 1, 'RV-F4: 引き分けで終局');
  const e = val(F('RV-F5'));
  check(e.turn === RV.WHITE && RV.count(e.board).black === 4 && RV.count(e.board).white === 1 && e.history.length === 1, 'RV-F5: 白の番。黒4白1、戻す履歴1');
}
// ババ抜き
{
  const a = val(F('BB-F1')).st;
  check(BB.target(a, 0) === 1, 'BB-F1: あなたはたろうから引く');
  const r = BB.draw(a, 0);
  check(r.paired && BB.isOver(r.state) && BB.loser(r.state) === 2 && r.state.finished.join() === '1,0', 'BB-F1: ペア成立で、はなこの負け');
  const b = val(F('BB-F2')).st;
  const r2 = BB.draw(b, 0);
  check(BB.isJoker(r2.card) && BB.isOver(r2.state) && BB.loser(r2.state) === 0, 'BB-F2: ババを引いて、あなたの負け');
  const c = val(F('BB-F3')).st;
  check(c.n === 4 && c.hands.flat().filter(BB.isJoker).length === 1 && c.hands.every((h) => BB.discardPairs(h).pairs.length === 0), 'BB-F3: ババは1枚で、各手札にペアなし');
  const r3 = BB.draw(c, 0);
  check(r3.paired && r3.state.finished.join() === '1' && r3.state.turn === 2, 'BB-F3: ♦9を引くとペア、たろうがあがり、次ははなこ');
  // はなこがじろうから引いたあと、じろうがあなたの♠5を引くと、あなたがあがり、CPU2人が残る
  for (let i = 0; i < 3; i++) {
    const h = BB.draw(r3.state, i);
    const j = h.state.turn === 3 ? BB.draw(h.state, BB.target(h.state, 3) === 0 ? 0 : -1) : null;
    check(h.state.turn === 3 && j && j.state.finished.join() === '1,0' && !BB.isOver(j.state), 'BB-F3: はなこの引き方' + i + 'でも、あなたがあがりCPU2人が残る');
  }
  // どんな引き方でも、必ず終局する(固定の配りが不正でないこと)
  let stuck = 0;
  for (let seed = 1; seed <= 200; seed++) {
    let v = seed;
    let s = r3.state;
    for (let k = 0; k < 500 && !BB.isOver(s); k++) {
      v = (Math.imul(v, 1664525) + 1013904223) >>> 0;
      const from = BB.target(s, s.turn);
      const r = BB.draw(s, Math.floor((v / 4294967296) * s.hands[from].length));
      s = r.state;
    }
    if (!BB.isOver(s)) stuck++;
  }
  check(stuck === 0, 'BB-F3: 200通りの引き方すべてで終局する(未終局 ' + stuck + ')');
}


// 五目並べ
{
  const at = (r, c) => (r - 1) * GK.N + (c - 1); // 1始まりの行・列
  const a = val(F('GK-F1'));
  const ca = GK.count(a.board);
  check(a.turn === 1 && ca.black === ca.white, 'GK-F1: 黒の番で、石の数が同じ');
  check(GK.findWin(a.board) === null, 'GK-F1: まだ勝負はついていない');
  const a2 = GK.place(a.board, at(6, 6), GK.BLACK);
  check(a2 && GK.findWin(a2) && GK.findWin(a2).color === 1 && GK.findWin(a2).cells.length === 5, 'GK-F1: 6行6列に置くと、黒の5つで勝ち');
  check(GK.cpuMove(a.board, GK.WHITE, 'normal', () => 0.5) === at(6, 6), 'GK-F1: 置かずにCPUの番なら、CPUが6行6列を止める(狙いの確認)');
  const b = val(F('GK-F2'));
  const cb = GK.count(b.board);
  check(b.turn === 1 && cb.black === cb.white && cb.white === 4, 'GK-F2: 黒の番で、石は4対4');
  check(GK.findWin(b.board) === null, 'GK-F2: まだ勝負はついていない');
  check(GK.scoreAt(b.board, at(6, 9), GK.WHITE) >= 100000, 'GK-F2: 白は6行9列に置くと5つになる');
  check(GK.scoreAt(b.board, at(6, 3), GK.WHITE) < 100000, 'GK-F2: 左側からは5つにならない(黒が止めている)');
  const b2 = GK.place(b.board, at(6, 9), GK.BLACK);
  for (const lv of ['easy', 'normal', 'hard']) check(!b2 || GK.scoreAt(b2, GK.cpuMove(b2, GK.WHITE, lv, () => 0.5), GK.WHITE) < 100000, 'GK-F2: ' + lv + ' 黒が止めたあと、白はすぐには勝てない');
  const c = val(F('GK-F3'));
  const cc = GK.count(c.board);
  check(cc.black === 84 && cc.white === 84 && c.board.filter((v) => v === 0).length === 1 && GK.findWin(c.board) === null, 'GK-F3: 空き1マス、84対84、勝負はついていない');
  const empty = c.board.indexOf(0);
  const c2 = GK.place(c.board, empty, GK.BLACK);
  check(c2 && GK.isFull(c2) && GK.findWin(c2) === null && GK.isOver(c2), 'GK-F3: 最後の1手で、満杯・5つなしの引き分け');
  const d = val(F('GK-F4'));
  check(d.turn === 2 && GK.count(d.board).black === 1 && GK.count(d.board).white === 0, 'GK-F4: 白の番(黒1・白0)');
}

// 七並べ
{
  const a = val(F('SV-F1')).st;
  check(a.n === 3 && a.turn === 0 && SV.isPlayable(a, { s: 'h', r: 8 }), 'SV-F1: あなたは♥8を出せる');
  const ra = SV.act(a, 0, { s: 'h', r: 8 });
  check(ra && SV.isOver(ra.state) && SV.winnerOf(ra.state) === 0, 'SV-F1: 出すとあなたの勝ち');
  const b = val(F('SV-F2')).st;
  check(b.turn === 0 && SV.playableCards(b, 0).length === 0 && b.passes[0] === 3, 'SV-F2: あなたは出せるカードがなく、3回パス済み');
  const rb = SV.act(b, 0, null);
  check(rb && rb.kind === 'out' && SV.isOver(rb.state) && SV.winnerOf(rb.state) === -1, 'SV-F2: 4回目のパスで脱落して、負け');
  const c = val(F('SV-F3')).st;
  check(c.turn === 0 && SV.playableCards(c, 0).length === 0 && c.passes[0] === 0, 'SV-F3: あなたは出せるカードがなく、パス0回');
  const rc = SV.act(c, 0, null);
  check(rc && rc.kind === 'pass' && rc.state.passes[0] === 1 && rc.state.turn === 1, 'SV-F3: パスして、たろうの番');
  check(SV.playableCards(rc.state, 1).length >= 1, 'SV-F3: たろうは出せる(♦8)');
  const d = val(F('SV-F4')).st;
  check(d.turn === 1 && SV.playableCards(d, 1).length === 0 && d.passes[1] === 3, 'SV-F4: たろうは出せず、3回パス済み');
  const rd = SV.act(d, 1, null);
  check(rd && rd.kind === 'out' && rd.state.out[1] && rd.state.table.s[4] && rd.state.table.s[5] && !SV.isOver(rd.state) && rd.state.turn === 2, 'SV-F4: たろうが脱落し、♠4♠5が場に出て、はなこの番');
  const e = val(F('SV-F5')).st;
  check(e.turn === 1 && SV.isPlayable(e, { s: 'h', r: 8 }), 'SV-F5: たろうは♥8を出せる');
  const re = SV.act(e, 1, SV.cpuPick(e, 1));
  check(re && SV.isOver(re.state) && SV.winnerOf(re.state) === 1, 'SV-F5: たろうが出して、あがる(あなたの負け)');
  for (const k of ['SV-F1', 'SV-F2', 'SV-F3', 'SV-F4', 'SV-F5']) {
    const s = val(F(k)).st;
    const all = s.hands.flat();
    check(new Set(all.map(SV.cardName)).size === all.length, k + ': 手札にカードのだぶりがない');
    check(all.every((x) => !s.table[x.s][x.r]), k + ': 場に出たカードが、手札にもある、ということがない');
  }
}

// 七並べ(自分の番で、出せる札と出せない札がある)
{
  const a = val(F('SV-F6')).st;
  check(a.turn === 0 && a.hands[0].length === 5 && Object.values(a.table).every((t) => t.every((v) => !v)), 'SV-F6: あなたの番で、場は空');
  check(SV.playableCards(a, 0).map(SV.cardName).sort().join() === ['♦7', '♥7'].sort().join(), 'SV-F6: 出せるのは♦7と♥7だけ');
  const r = SV.act(a, 0, { s: 'd', r: 7 });
  check(r && SV.isPlayable(r.state, { s: 'd', r: 6 }) && SV.playableCards(r.state, 0).length === 0 === false, 'SV-F6: ♦7を出すと、♦6が出せる');
  const all = a.hands.flat();
  check(new Set(all.map(SV.cardName)).size === all.length, 'SV-F6: カードのだぶりがない');
}
// ブロック崩し(開始状態)
{
  const BO = await import('../src/pages/games/breakout/engine.js');
  for (const [id, stage, lives] of [['BO-F2', 3, 2], ['BO-F3', 1, 3], ['BO-F4', 1, 1]]) {
    const o = val(F(id));
    const s = BO.fromFixture(o.level, o.fixture);
    check(s && s.stage === stage && s.lives === lives, id + ': 開始状態を、ゲーム側が読める');
  }
  const w = BO.fromFixture('normal', val(F('BO-F2')).fixture);
  BO.launch(w);
  for (let i = 0; i < 400 && w.status === 'playing'; i++) BO.step(w, 1 / 60);
  check(w.status === 'won', 'BO-F2: パドルを動かさず打ち出すと、全ステージクリア');
  const x = BO.fromFixture('normal', val(F('BO-F3')).fixture);
  BO.launch(x);
  for (let i = 0; i < 400 && x.stage === 1; i++) BO.step(x, 1 / 60);
  check(x.stage === 2, 'BO-F3: パドルを動かさず打ち出すと、ステージ2へ進む');
  check(val(F('BO-F4')).best.normal === 100, 'BO-F4: ベストは100');
}
// ブロック崩し
{
  const a = val(F('BO-F1'));
  check(a.level === 'normal' && a.best.normal === 1234 && a.best.easy === 0 && a.best.hard === 0, 'BO-F1: 「ふつう」のベストが1234点');
}

// 地雷さがし
{
  const at = (r, c) => r * 9 + c;
  check(MN_LAYOUT.join('').split('*').length - 1 === 10 && MN_LAYOUT.every((r) => r.length === 9) && MN_LAYOUT.length === 9, 'MN: 配置は9×9で地雷10個');
  for (const id of ['MN-F1', 'MN-F2', 'MN-F3', 'MN-F4']) check(MN.valid(val(F(id)).game), id + ': 保存データとして正しい');
  const a = val(F('MN-F1')).game;
  const left = a.mine.map((m, i) => (!m && !a.open[i] ? i : -1)).filter((i) => i >= 0);
  check(left.length === 1 && left[0] === at(8, 0) && a.status === 'playing' && a.seconds === 65, 'MN-F1: 安全なマスは9行1列だけが残る(65秒)');
  MN.reveal(a, at(8, 0));
  check(a.status === 'won', 'MN-F1: 9行1列を開くとクリア');
  check(val(F('MN-F1')).best.easy === 0 && val(F('MN-F4')).best.easy === 30, 'MN-F1/F4: ベストは0と30秒');
  const b = val(F('MN-F2')).game;
  check(b.status === 'playing' && b.open.every((v) => !v) && b.mine[0] === 1, 'MN-F2: 開いたマスなし・1行1列が地雷');
  MN.reveal(b, 0);
  check(b.status === 'lost', 'MN-F2: 1行1列を開くと負け');
  const c = val(F('MN-F3')).game;
  check(c.open[3] === 1 && c.open[0] === 0 && c.open[1] === 1 && MN.number(c, 1) === 1 && c.open.reduce((x, y) => x + y, 0) > 5, 'MN-F3: 1行4列から、つながって開いている(1行2列は数字1・1行1列は閉じている)');
  MN.toggleFlag(c, 0);
  check(MN.chord(c, 1) && c.status === 'playing', 'MN-F3: 1行1列に旗を立てて、1行2列(数字1)を押すと、まとめて開く');
}
// ハノイの塔
{
  for (const id of ['HN-F1', 'HN-F2', 'HN-F3', 'HN-F4']) check(HN.valid(val(F(id))), id + ': 保存データとして正しい');
  const a = val(F('HN-F1'));
  check(a.n === 3 && a.moves === 6 && !HN.isWon(a) && a.best[3] === 0, 'HN-F1: 3枚・6手済み・ベストなし');
  const s = { n: a.n, pegs: a.pegs.map((p) => p.slice()), moves: a.moves, history: a.history };
  check(JSON.stringify(s.pegs) === '[[1],[],[3,2]]', 'HN-F1: 小さい円盤は左の棒、のこりは右の棒');
  check(HN.move(s, 0, 2) && HN.isWon(s) && s.moves === 7, 'HN-F1: 小さい円盤を左から右へ動かすと、7手でクリア');
  const b = val(F('HN-F2'));
  check(b.moves === 8 && b.best[3] === 7 && b.history.length === 8, 'HN-F2: 8手済み・ベスト7手');
  const t = { n: 3, pegs: b.pegs.map((p) => p.slice()), moves: b.moves, history: b.history };
  check(JSON.stringify(t.pegs) === '[[1],[],[3,2]]' && HN.move(t, 0, 2) && HN.isWon(t) && t.moves === 9, 'HN-F2: 次の1手で、9手でクリア');
  const r = val(F('HN-F3'));
  check(!HN.canMove(r.pegs, 0, 1) && !HN.canMove(r.pegs, 1, 2) && HN.canMove(r.pegs, 2, 0) && HN.canMove(r.pegs, 2, 1), 'HN-F3: 3も2も動かせない。1はどこへでも動かせる');
  const d = val(F('HN-F4'));
  check(d.n === 4 && d.moves === 14 && JSON.stringify(d.pegs) === '[[],[1],[4,3,2]]', 'HN-F4: 4枚・14手済み・あと1手');
}
// あかり消し
{
  for (const id of ['LT-F1', 'LT-F2', 'LT-F3']) check(LT.valid(val(F(id))), id + ': 保存データとして正しい');
  const a = val(F('LT-F1'));
  check(a.level === 'hard' && LT.litCount(a.cells) === 5 && [7, 11, 12, 13, 17].every((i) => a.cells[i] === 1), 'LT-F1: 5×5で、十字の5つだけついている');
  check(LT.isSolved(LT.press(a.cells, 5, 12)), 'LT-F1: 3行3列を押すと、全部消える');
  const sol = LT.solve(a.cells, 5);
  check(sol && sol.length >= 1, 'LT-F1: ヒントが出せる');
  const b = val(F('LT-F2'));
  check(b.level === 'easy' && b.cells.every((v) => v === 1) && LT.solve(b.cells, 3) !== null, 'LT-F2: 3×3で全部ついている(解ける)');
  const c = val(F('LT-F3'));
  check(c.history.length === 5 && c.best.easy === 3 && LT.litCount(c.cells) === 5 && LT.isSolved(LT.press(c.cells, 3, 4)), 'LT-F3: 5手済み・ベスト3手・中を押すと全部消える');
}

console.log(failed ? `失敗 ${failed}` : '試験用の固定盤面: すべて合格');
process.exit(failed ? 1 : 0);
