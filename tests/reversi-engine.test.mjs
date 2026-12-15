// リバーシの自動テスト。実行: node tests/reversi-engine.test.mjs
import * as E from '../src/pages/games/reversi/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };

// 初期配置
const b0 = E.newBoard();
check(E.count(b0).black === 2 && E.count(b0).white === 2, '初期は2対2');
const first = E.legalMoves(b0, E.BLACK).map((m) => m.index).sort((a, b) => a - b);
check(first.join() === '19,26,37,44', `黒の最初の手は4か所(19,26,37,44): ${first}`);
const first2 = E.legalMoves(b0, E.WHITE).map((m) => m.index).sort((a, b) => a - b);
check(first2.join() === '20,29,34,43', `白の最初の手は4か所: ${first2}`);

// 置く・ひっくり返す
const b1 = E.place(b0, 19, E.BLACK); // 行2列3(0始まり)
check(b1 && b1[19] === 1 && b1[27] === 1, '19に置くと、27の白が返る');
check(E.count(b1).black === 4 && E.count(b1).white === 1, '返したあとは 4対1');
check(E.place(b0, 0, E.BLACK) === null, '返せない場所には置けない');
check(E.place(b1, 19, E.WHITE) === null, '石のある場所には置けない');
check(b0[19] === 0, '元の盤面は変わらない');

// 複数方向を同時に返す
{
  const b = new Array(64).fill(0);
  // 中心(27)に黒を置き、右・下・右下に白→黒の列を作る
  b[28] = 2; b[29] = 1;
  b[35] = 2; b[43] = 1;
  b[36] = 2; b[45] = 1;
  const f = E.flipsAt(b, 27, E.BLACK).sort((x, y) => x - y);
  check(f.join() === '28,35,36', `3方向同時: ${f}`);
}
// 盤の端をまたがない
{
  const b = new Array(64).fill(0);
  b[7] = 2; b[8] = 1; // 行0の右端の白と、次の行の左端の黒:つながらない
  check(E.flipsAt(b, 6, E.BLACK).length === 0, '端をまたいで返らない');
}

// パスと終局
{
  const b = new Array(64).fill(1);
  b[0] = 0;
  check(!E.hasMove(b, E.WHITE) && !E.hasMove(b, E.BLACK), '全部黒で白が1つもなければ、どちらも置けない');
  check(E.isOver(b), '終局');
  check(E.winner(b) === E.BLACK, '黒の勝ち');
  const c = new Array(64).fill(0);
  c[0] = 1; c[1] = 2;
  check(E.winner(c) === 0 && !E.isOver(E.newBoard()), '引き分け/序盤は終わらない');
  const d = new Array(64).fill(0);
  d[0] = 1; d[1] = 2; d[2] = 2; // 黒は 2 の右に置けず、白も置けない
  check(E.hasMove(d, E.BLACK) && !E.hasMove(d, E.WHITE), '片方だけ置ける(パスが起きる)');
}

// CPU
for (const lv of Object.keys(E.LEVELS)) {
  const mv = E.cpuMove(b1, E.WHITE, lv);
  check(E.place(b1, mv, E.WHITE) !== null, `${lv}: 置ける場所を選ぶ`);
  check(E.cpuMove(new Array(64).fill(1), E.WHITE, lv) === -1, `${lv}: 置けなければ -1`);
}
// 角を取れるなら取る(normal / hard)
{
  const b = new Array(64).fill(0);
  b[1] = 1; b[2] = 2; // 黒の1の左(0)へ、白が置くと角を取れる
  b[9] = 1; b[18] = 2;
  for (const lv of ['normal', 'hard']) check(E.cpuMove(b, E.WHITE, lv) === 0, `${lv}: 角を取る`);
}

// 最後まで通して遊ぶ(合計が64以下で、石の増減が正しく、必ず終わる)
for (const [lv1, lv2] of [['easy', 'easy'], ['normal', 'easy'], ['hard', 'normal']]) {
  let b = E.newBoard();
  let color = E.BLACK;
  let turns = 0, passes = 0;
  while (!E.isOver(b) && turns < 200) {
    const mv = E.cpuMove(b, color, color === E.BLACK ? lv1 : lv2);
    if (mv < 0) { passes++; color = E.other(color); turns++; continue; }
    const before = E.count(b).black + E.count(b).white;
    b = E.place(b, mv, color);
    check(E.count(b).black + E.count(b).white === before + 1, '1手で石は1つだけ増える');
    color = E.other(color);
    turns++;
  }
  check(E.isOver(b), `${lv1} 対 ${lv2}: 終局まで進む`);
}
// つよい は よわい に、ほとんど勝つ
{
  let wins = 0;
  const G = 10;
  for (let g = 0; g < G; g++) {
    let b = E.newBoard();
    let color = E.BLACK;
    for (let t = 0; t < 200 && !E.isOver(b); t++) {
      const mv = E.cpuMove(b, color, color === E.WHITE ? 'hard' : 'easy');
      if (mv >= 0) b = E.place(b, mv, color);
      color = E.other(color);
    }
    if (E.winner(b) === E.WHITE) wins++;
  }
  check(wins >= 8, `つよい(白)が よわい(黒)に ${G}戦中 8勝以上(実際 ${wins})`);
}

if (failed) { console.error(failed + '件失敗'); process.exit(1); }
console.log('リバーシ: すべて合格');
