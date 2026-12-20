// 地雷さがしの自動テスト。実行: node tests/mines-engine.test.mjs
import * as E from '../src/pages/games/mines/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };
// 決まった乱数(毎回同じ結果になる)
const seeded = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

// むずかしさ
check(E.LEVELS.easy.w === 9 && E.LEVELS.easy.mines === 10, 'かんたん: 9×9・地雷10');
check(E.LEVELS.normal.w === 11 && E.LEVELS.normal.mines === 20, 'ふつう: 11×11・地雷20');
check(E.LEVELS.hard.w === 13 && E.LEVELS.hard.mines === 35, 'むずかしい: 13×13・地雷35');

// となり
check(E.neighbors(9, 9, 0).length === 3, '角のとなりは3マス');
check(E.neighbors(9, 9, 4).length === 5, '上の辺のとなりは5マス');
check(E.neighbors(9, 9, 40).length === 8, '中のとなりは8マス');

// 最初の1手は必ず安全(まわりの8マスにも地雷がない)で、地雷の数が合う。むずかしさ3つ×多数の乱数で確認
for (const lv of Object.keys(E.LEVELS)) {
  const n = E.LEVELS[lv].w * E.LEVELS[lv].h;
  for (let seed = 1; seed <= 200; seed++) {
    const s = E.newGame(lv);
    check(s.status === 'ready' && s.mine === null, lv + ': 最初は未配置');
    const first = (seed * 7) % n;
    const rng = seeded(seed);
    E.reveal(s, first, rng);
    const total = s.mine.reduce((a, b) => a + b, 0);
    if (total !== E.LEVELS[lv].mines) { check(false, `${lv} seed${seed}: 地雷の数が ${total}`); break; }
    if (s.mine[first] || E.neighbors(s.w, s.h, first).some((j) => s.mine[j])) { check(false, `${lv} seed${seed}: 最初のマスのまわりに地雷`); break; }
    if (s.status === 'lost' || !s.open[first]) { check(false, `${lv} seed${seed}: 最初の1手でやられた/開いていない`); break; }
    check(E.number(s, first) === 0 || s.status === 'playing' || s.status === 'won', lv + ': 状態');
  }
}

// 固定の配置(9×9)。地雷は10個
const LAYOUT = [
  '*........',
  '.......*.',
  '....*....',
  '.*.......',
  '......*..',
  '....*....',
  '.*.......',
  '......*..',
  '...*....*',
];
const mk = () => {
  const s = E.newGame('easy');
  s.mine = LAYOUT.join('').split('').map((ch) => (ch === '*' ? 1 : 0));
  s.status = 'playing';
  return s;
};
const at = (r, c) => r * 9 + c;
check(mk().mine.reduce((a, b) => a + b, 0) === 10, '固定配置の地雷は10個');
check(E.valid(mk()), '固定配置は、保存データとして正しい');

// 数字
{
  const s = mk();
  check(E.number(s, at(0, 1)) === 1, '1行2列の数字は1');
  check(E.number(s, at(0, 3)) === 0, '1行4列の数字は0');
  check(E.number(s, at(3, 4)) === 1, '4行5列の数字は1(3行5列の地雷だけ)');
  check(E.number(s, at(6, 0)) === 1 && E.number(s, at(7, 5)) === 1 && E.number(s, at(4, 5)) === 2, '数字(7行1列=1、8行6列=1、5行6列=2)');
}

// 0を開くと、つながって開く。数字のマスで止まる。地雷は開かない
{
  const s = mk();
  E.reveal(s, at(0, 3));
  check(s.status === 'playing', '0を開いても、ゲームは続く');
  check(s.open[at(0, 3)] && s.open[at(0, 2)] && s.open[at(1, 2)], '0のとなりが開く');
  check(s.open[at(0, 1)] && E.number(s, at(0, 1)) === 1, '1行2列(数字1)まで開く');
  check(!s.open[at(0, 0)], '地雷は開かない');
  check(s.open.every((v, i) => !v || !s.mine[i]), '開いたマスに地雷はない');
  // 開いたマスの外側の0は無い(0なら、そのとなりもすべて開いている)
  check(s.open.every((v, i) => !v || E.number(s, i) !== 0 || E.neighbors(9, 9, i).every((j) => s.open[j])), '0のとなりは、すべて開いている');
}

// 旗
{
  const s = mk();
  check(E.toggleFlag(s, at(0, 0)) && s.flag[at(0, 0)] === 1, '旗を立てられる');
  check(E.minesLeft(s) === 9, '旗を1つ立てると、のこりは9');
  check(!E.reveal(s, at(0, 0)) && !s.open[at(0, 0)], '旗のマスは開かない');
  check(E.toggleFlag(s, at(0, 0)) && s.flag[at(0, 0)] === 0, '旗をはずせる');
  // 旗は地雷の数(10)まで
  let ok = 0;
  for (let i = 0; i < 20; i++) if (E.toggleFlag(s, i)) ok++;
  check(ok === 10 && E.minesLeft(s) === 0, '旗は10本まで');
  // 開いたマスには旗を立てられない
  const t = mk();
  E.reveal(t, at(0, 3));
  check(!E.toggleFlag(t, at(0, 3)), '開いたマスには旗を立てられない');
}

// 地雷を開くと負け
{
  const s = mk();
  E.reveal(s, at(0, 0));
  check(s.status === 'lost' && s.boom === at(0, 0), '地雷を開くと負け。やられたマスを覚える');
  check(!E.reveal(s, at(5, 5)) && !E.toggleFlag(s, at(5, 5)), '終わったあとは、何も変わらない');
}

// 全部の安全なマスを開くと勝ち(のこりの地雷に旗が立つ)
{
  const s = mk();
  for (let i = 0; i < 81; i++) if (!s.mine[i] && i !== at(8, 0)) s.open[i] = 1;
  check(s.status === 'playing', 'あと1マスで、まだ勝っていない');
  E.reveal(s, at(8, 0));
  check(s.status === 'won', '最後の安全なマスを開くと勝ち');
  check(s.mine.every((m, i) => !m || s.flag[i]) && E.minesLeft(s) === 0, '勝つと、地雷に旗が立つ');
}

// まわりをまとめて開く(数字のまわりの旗が数字と同じとき)
{
  const s = mk();
  E.reveal(s, at(0, 3));
  check(!E.chord(s, at(0, 1)), '旗がないうちは、まとめて開けない');
  E.toggleFlag(s, at(0, 0));
  const before = s.open.reduce((a, b) => a + b, 0);
  check(E.chord(s, at(0, 1)) || before === s.open.reduce((a, b) => a + b, 0), '旗が合っていれば、まとめて開く(開くマスが無ければ、何も起きない)');
  check(s.status === 'playing', '旗が合っていれば、負けない');
  // 旗がまちがっているときは、地雷を開いて負け
  const t = mk();
  E.reveal(t, at(0, 3));
  E.toggleFlag(t, at(1, 0)); // 正しくは (0,0) が地雷。(1,0) は安全
  check(E.chord(t, at(0, 1)) && t.status === 'lost', '旗がまちがっていると、地雷を開いて負け');
  // 開いていない数字や、0 では、何も起きない
  const u = mk();
  check(!E.chord(u, at(0, 1)), '開いていないマスでは、まとめて開けない');
  E.reveal(u, at(0, 3));
  check(!E.chord(u, at(0, 3)), '0のマスでは、まとめて開けない');
}

// 保存データの確認
{
  const s = E.newGame('normal');
  check(E.valid(JSON.parse(JSON.stringify(s))), '新しいゲームは、保存データとして正しい');
  E.reveal(s, 60, seeded(5));
  check(E.valid(JSON.parse(JSON.stringify(s))), '遊んだあとも、保存データとして正しい');
  check(!E.valid(null) && !E.valid('abc') && !E.valid({}), '壊れたデータは使わない');
  const bad = JSON.parse(JSON.stringify(s));
  bad.mine[0] = bad.mine[0] ? 0 : 1;
  check(!E.valid(bad), '地雷の数が合わないデータは使わない');
  const bad2 = JSON.parse(JSON.stringify(s));
  bad2.open.pop();
  check(!E.valid(bad2), 'マスの数が合わないデータは使わない');
}

console.log(failed ? `失敗 ${failed}` : '地雷さがしのテスト: すべて合格');
process.exit(failed ? 1 : 0);
