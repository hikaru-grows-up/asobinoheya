// 七並べの自動テスト。実行: node tests/sevens-engine.test.mjs
import * as E from '../src/pages/games/sevens/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };
const C = (s, r) => ({ s, r });

// 配り
for (const n of [2, 3, 4]) {
  const st = E.newGame(n);
  const all = st.hands.flat();
  check(st.hands.length === n, `${n}人:手札の数`);
  check(all.length === 52 && new Set(all.map(E.cardName)).size === 52, `${n}人:52枚が重ならず配られる`);
  check(Math.max(...st.hands.map((h) => h.length)) - Math.min(...st.hands.map((h) => h.length)) <= 1, `${n}人:枚数の差は1枚まで`);
  check(st.hands[st.turn].some((c) => c.s === 'd' && c.r === 7), `${n}人:♦7を持つ人から始まる`);
  check(!E.isOver(st) && st.winner === -1, `${n}人:最初は終わっていない`);
}
check(E.newGame(3).hands.map((h) => h.length).sort().join() === '17,17,18', '3人は17・17・18枚');

// 出せるカード
{
  const st = E.makeState([[C('d', 7), C('d', 6), C('h', 7), C('s', 9), C('c', 1)], [C('d', 8)], [C('s', 7)]]);
  check(st.turn === 0, '♦7を持つあなたから');
  check(E.isPlayable(st, C('d', 7)) && E.isPlayable(st, C('h', 7)), '7は、いつでも出せる');
  check(!E.isPlayable(st, C('d', 6)) && !E.isPlayable(st, C('s', 9)), '7が出ていないマークの6や9は出せない');
  const r = E.act(st, 0, C('d', 7));
  check(r && r.kind === 'play' && r.state.table.d[7] && r.state.turn === 1, '♦7を出すと、次の人へ');
  check(!st.table.d[7] && st.hands[0].length === 5, '元の状態は変わらない');
  check(E.isPlayable(r.state, C('d', 6)) && E.isPlayable(r.state, C('d', 8)), '♦7のあと、♦6と♦8が出せる');
  check(!E.isPlayable(r.state, C('d', 5)) && !E.isPlayable(r.state, C('d', 9)), '♦5や♦9はまだ出せない');
  check(E.act(r.state, 0, C('d', 6)) === null, '順番でない人は出せない');
  check(E.act(st, 0, C('s', 9)) === null, '出せないカードは出せない');
  check(E.act(st, 0, C('h', 5)) === null, '持っていないカードは出せない');
  check(E.act(st, 0, null) === null, '出せるカードがあるときは、パスできない');
}

// パス・脱落
{
  let st = E.makeState([[C('d', 7), C('s', 12)], [C('s', 1), C('h', 2)], [C('c', 7)]]);
  st.turn = 1;
  check(E.playableCards(st, 1).length === 0, '出せるカードなし');
  for (let k = 1; k <= 3; k++) {
    const r = E.act(st, 1, null);
    check(r && r.kind === 'pass' && r.state.passes[1] === k, `パス${k}回目`);
    st = r.state;
    st.turn = 1; // 同じ人でくり返す
  }
  const r = E.act(st, 1, null);
  check(r && r.kind === 'out' && r.state.out[1] && r.state.hands[1].length === 0, '4回目で脱落し、手札が空になる');
  check(r.state.table.s[1] && r.state.table.h[2], '脱落した人の手札は、場に出される');
  check(r.state.turn !== 1 && !E.isOver(r.state), '脱落しても、ほかの人で続く');
  check(E.playableCards(r.state, 0).length >= 1, '脱落で場に出たカードは、他の人の手を変えうる');
}

// あなたが脱落したら負け
{
  const st = E.makeState([[C('s', 1)], [C('d', 7), C('h', 1)]]);
  st.turn = 0;
  st.passes[0] = 3;
  const r = E.act(st, 0, null);
  check(r && r.kind === 'out' && E.isOver(r.state) && E.winnerOf(r.state) === -1, 'あなたが脱落すると終局(あなたの負け)');
}
// 相手が脱落して、1人だけ残ったらその人の勝ち
{
  const st = E.makeState([[C('d', 7), C('s', 1)], [C('s', 5)]]);
  st.turn = 1;
  st.passes[1] = 3;
  const r = E.act(st, 1, null);
  check(r && r.kind === 'out' && E.isOver(r.state) && E.winnerOf(r.state) === 0, '相手が脱落して、あなただけになれば、あなたの勝ち');
}
// 先に手札をなくした人の勝ち
{
  const st = E.makeState([[C('d', 7)], [C('h', 7), C('h', 8)]]);
  const r = E.act(st, 0, C('d', 7));
  check(r.state.winner === 0 && E.isOver(r.state) && E.winnerOf(r.state) === 0, '最後の1枚を出したら勝ち');
  check(E.act(r.state, 1, C('h', 7)) === null, '終局のあとは何も出せない');
}

// CPU:どんな局面でも、出せるカードだけを出す。最後まで必ず終わる。52枚が場に出るか手札に残る
for (const n of [2, 3, 4]) {
  for (let g = 0; g < 30; g++) {
    let st = E.newGame(n);
    let steps = 0;
    while (!E.isOver(st) && steps++ < 1000) {
      const i = st.turn;
      const c = E.cpuPick(st, i);
      const r = E.act(st, i, c);
      check(r !== null, `${n}人:CPUの手が通る`);
      if (!r) break;
      st = r.state;
      const onTable = SUITS_COUNT(st) + st.hands.flat().length;
      if (onTable !== 52) { check(false, `${n}人:場+手札=52枚(${onTable})`); break; }
    }
    check(E.isOver(st), `${n}人:最後まで終わる`);
  }
}
function SUITS_COUNT(st) {
  let k = 0;
  for (const s of E.SUITS) for (let r = 1; r <= 13; r++) if (st.table[s][r]) k++;
  return k;
}

if (failed) { console.error(`${failed} 件 NG`); process.exit(1); }
console.log('七並べのテスト: すべて合格');
