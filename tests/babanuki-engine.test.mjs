// ババ抜きの自動テスト。実行: node tests/babanuki-engine.test.mjs
import * as E from '../src/pages/games/babanuki/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };
const C = (s, r) => ({ s, r });
const J = () => ({ s: 'j', r: 0 });

// デッキ
const d = E.newDeck();
check(d.length === 53 && d.filter(E.isJoker).length === 1, '53枚、ジョーカー1枚');
check(new Set(d.map((c) => c.s + c.r)).size === 53, '重複なし');

// ペア捨て
{
  const r = E.discardPairs([C('s', 7), C('h', 7), C('d', 3), J(), C('c', 3), C('d', 7)]);
  check(r.pairs.length === 2, '7が3枚・3が2枚 → ペア2組');
  check(r.hand.length === 2 && r.hand.some(E.isJoker) && r.hand.some((c) => c.r === 7 && !E.isJoker(c)), '残りは、ジョーカーと7が1枚');
  const k = E.discardPairs([J(), C('s', 1)]);
  check(k.pairs.length === 0 && k.hand.length === 2, 'ジョーカーは捨てない');
  const q = E.discardPairs([C('s', 5), C('h', 5), C('d', 5), C('c', 5)]);
  check(q.pairs.length === 2 && q.hand.length === 0, '4枚そろえば2組');
}

// 配り:全人数で、枚数が合い、最初のペアがない
for (const n of [2, 3, 4]) {
  for (let t = 0; t < 100; t++) {
    const g = E.newGame(n);
    const cnt = g.hands.reduce((a, h) => a + h.length, 0);
    check(g.hands.length === n && g.turn === 0, `${n}人: 人数と最初の番`);
    check(cnt <= 53 && cnt % 2 === 1, `${n}人: 捨てた後の合計は奇数(ジョーカーだけが相方なし) ${cnt}`);
    check(g.hands.every((h) => E.discardPairs(h).pairs.length === 0), `${n}人: 手札にペアが残らない`);
    check(g.hands.flat().filter(E.isJoker).length === 1, `${n}人: ジョーカーは1枚`);
    check(!E.isOver(g), `${n}人: 配った直後は終わらない`);
  }
}

// 引く相手
{
  const st = { n: 3, hands: [[C('s', 3)], [C('d', 3)], [J()]], finished: [], turn: 0 };
  check(E.target(st, 0) === 1 && E.target(st, 1) === 2 && E.target(st, 2) === 0, '次の人から引く');
  const st2 = { ...st, hands: [[C('s', 3)], [], [J()]] };
  check(E.target(st2, 0) === 2, '0枚の人は飛ばす');
}

// 引く:ペアが成立 → 2人あがり、ジョーカーの人が負け
{
  const st = { n: 3, hands: [[C('s', 3)], [C('d', 3)], [J()]], finished: [], turn: 0 };
  const r = E.draw(st, 0);
  check(r.paired && r.card.r === 3, 'ペア成立');
  check(r.state.hands[0].length === 0 && r.state.hands[1].length === 0, '2人とも0枚');
  check(r.state.finished.join() === '1,0', 'あがった順は 引かれた人→引いた人');
  check(E.isOver(r.state) && E.loser(r.state) === 2, 'ジョーカーを持つ人の負け');
  check(st.hands[1].length === 1, '元の状態は変わらない');
}
// ジョーカーを引く
{
  const st = { n: 2, hands: [[C('s', 3), C('h', 9)], [J()]], finished: [], turn: 0 };
  const r = E.draw(st, 0);
  check(!r.paired && E.isJoker(r.card), 'ジョーカーは、ペアにならない');
  check(r.state.hands[0].length === 3, '手札に加わる');
  check(E.isOver(r.state) && E.loser(r.state) === 0, '相手が0枚になり、自分が負け');
}
// 範囲外
check(E.draw({ n: 2, hands: [[C('s', 1)], [J()]], finished: [], turn: 0 }, 5) === null, '範囲外は引けない');

// 最後まで通して遊ぶ(必ず終わる・カードが増減しない・ジョーカーを持つ人が負け)
for (const n of [2, 3, 4]) {
  for (let t = 0; t < 200; t++) {
    let st = E.newGame(n);
    let steps = 0;
    while (!E.isOver(st) && steps < 1000) {
      const before = st.hands.reduce((a, h) => a + h.length, 0);
      const i = E.cpuPick(st);
      const r = E.draw(st, i);
      check(r !== null, '引ける');
      const after = r.state.hands.reduce((a, h) => a + h.length, 0);
      check(after === before - (r.paired ? 2 : 0), '手札の合計は、ペアのぶんだけ減る');
      st = r.state;
      steps++;
    }
    check(E.isOver(st), `${n}人: 終わる`);
    const l = E.loser(st);
    check(l >= 0 && st.hands[l].length === 1 && E.isJoker(st.hands[l][0]), `${n}人: 負けた人はジョーカー1枚だけ`);
    check(st.finished.length === n - 1 && !st.finished.includes(l), `${n}人: 負け以外が全員あがっている`);
  }
}

// 混ぜる:中身は変わらない
{
  const st = E.newGame(3);
  const s2 = E.shuffleHand(st, 0);
  check(s2.hands[0].length === st.hands[0].length && [...s2.hands[0]].map((c) => c.s + c.r).sort().join() === [...st.hands[0]].map((c) => c.s + c.r).sort().join(), '混ぜても同じカード');
  check(E.cardName(J()).includes('ババ') && E.cardName(C('s', 1)) === '♠A' && E.cardName(C('h', 12)) === '♥Q', 'カード名');
}

if (failed) { console.error(failed + '件失敗'); process.exit(1); }
console.log('ババ抜き: すべて合格');
