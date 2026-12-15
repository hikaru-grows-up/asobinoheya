// ブロック崩しの自動テスト。実行: node tests/breakout-engine.test.mjs
import * as E from '../src/pages/games/breakout/engine.js';

let failed = 0;
const check = (c, m) => { if (!c) { failed++; console.error('NG: ' + m); } };
const run = (st, sec) => { for (let t = 0; t < sec; t += 1 / 60) E.step(st, 1 / 60); };

// 初期状態
for (const lv of ['easy', 'normal', 'hard']) {
  const st = E.newGame(lv);
  check(st.status === 'ready' && st.lives === E.LEVELS[lv].lives && st.stage === 1 && st.score === 0, `${lv}:最初の状態`);
  check(st.paddle.w === E.LEVELS[lv].paddle, `${lv}:パドルの幅`);
}
check(E.newGame('easy').lives > E.newGame('normal').lives && E.newGame('easy').paddle.w > E.newGame('hard').paddle.w, 'かんたんは、ライフが多くパドルが広い');
for (let s = 1; s <= E.STAGES; s++) {
  const b = E.makeBricks(s);
  check(b.length > 20 && b.every((k) => k.x >= 0 && k.x + k.w <= E.W && k.y > 0), `ステージ${s}:ブロックが画面内にある(${b.length}個)`);
}
check(E.makeBricks(1).length === 48, 'ステージ1は48個');
check(E.makeBricks(3).some((k) => k.hp === 2), 'ステージ3にはかたいブロックがある');
check(E.speedOf('normal', 3) > E.speedOf('normal', 1), 'ステージが進むと速くなる');

// パドル
{
  const st = E.newGame('normal');
  E.setPaddle(st, -100);
  check(st.paddle.x === st.paddle.w / 2, 'パドルは左の壁から出ない');
  E.setPaddle(st, 9999);
  check(st.paddle.x === E.W - st.paddle.w / 2, 'パドルは右の壁から出ない');
  E.setPaddle(st, 100);
  check(st.ball.x === 100, '打つ前は、ボールがパドルについてくる');
}
// 打ち出し
{
  const st = E.newGame('normal');
  check(E.launch(st, 0) && st.status === 'playing', '打ち出せる');
  check(st.ball.vx === 0 && Math.abs(st.ball.vy + E.speedOf('normal', 1)) < 1e-9, 'まっすぐ上へ、決まった速さ');
  check(!E.launch(st, 0), '打ち出したあとは、もう打てない');
  const before = { x: st.ball.x, y: st.ball.y };
  run(st, 0.05);
  check(st.ball.y < before.y, '上へ進む');
}
// 壁で跳ね返る
{
  const st = E.newGame('normal');
  st.bricks = [{ x: 0, y: 0, w: 1, h: 1, hp: 1, row: 0 }]; // 当たらない場所に1つだけ
  E.setPaddle(st, 180);
  E.launch(st, (45 * Math.PI) / 180);
  let hitLeftOrRight = false;
  const vx0 = st.ball.vx;
  for (let i = 0; i < 600 && st.status === 'playing'; i++) {
    E.step(st, 1 / 60);
    if (Math.sign(st.ball.vx) !== Math.sign(vx0)) { hitLeftOrRight = true; break; }
  }
  check(hitLeftOrRight, '横の壁で跳ね返る');
  check(st.ball.x >= st.ball.r && st.ball.x <= E.W - st.ball.r, 'ボールは壁の外に出ない');
}
// 天井で跳ね返る
{
  const st = E.newGame('normal');
  st.bricks = [{ x: 0, y: 300, w: 1, h: 1, hp: 1, row: 0 }];
  E.launch(st, 0);
  for (let i = 0; i < 300; i++) { E.step(st, 1 / 60); if (st.ball.vy > 0) break; }
  check(st.ball.vy > 0 && st.ball.y >= st.ball.r, '天井で跳ね返る');
}
// パドルで跳ね返る(角度)
{
  const st = E.newGame('normal');
  st.bricks = [{ x: 0, y: 0, w: 1, h: 1, hp: 1, row: 0 }];
  E.setPaddle(st, 180);
  st.status = 'playing';
  st.ball.x = 180 + st.paddle.w / 2 - 2; // 右はし
  st.ball.y = st.paddle.y - 10;
  st.ball.vx = 0;
  st.ball.vy = 290;
  run(st, 0.1);
  check(st.ball.vy < 0 && st.ball.vx > 0, '右はしに当たると、右上へ跳ぶ');
  check(Math.abs(Math.hypot(st.ball.vx, st.ball.vy) - 290) < 1, 'パドルで跳ねても、速さは変わらない');
  const st2 = E.newGame('normal');
  st2.bricks = [{ x: 0, y: 0, w: 1, h: 1, hp: 1, row: 0 }];
  E.setPaddle(st2, 180);
  st2.status = 'playing';
  st2.ball.x = 180;
  st2.ball.y = st2.paddle.y - 10;
  st2.ball.vx = 0;
  st2.ball.vy = 270;
  run(st2, 0.1);
  check(Math.abs(st2.ball.vx) < 1 && st2.ball.vy < 0, '真ん中に当たると、まっすぐ上へ');
}
// ブロックをこわす・かたいブロック・得点
{
  const st = E.newGame('normal');
  st.bricks = [{ x: 160, y: 200, w: 40, h: 18, hp: 1, row: 0 }, { x: 0, y: 20, w: 40, h: 18, hp: 1, row: 5 }];
  st.status = 'playing';
  st.ball.x = 180; st.ball.y = 240; st.ball.vx = 0; st.ball.vy = -290;
  run(st, 0.3);
  check(st.bricks[0].hp === 0 && st.score === 60, `一番上の行のブロックは60点(${st.score})`);
  check(st.ball.vy > 0, 'ブロックに当たると、跳ね返る');
  const h = E.newGame('normal');
  h.bricks = [{ x: 160, y: 200, w: 40, h: 18, hp: 2, row: 5 }, { x: 0, y: 20, w: 40, h: 18, hp: 1, row: 5 }];
  h.status = 'playing';
  h.ball.x = 180; h.ball.y = 240; h.ball.vx = 0; h.ball.vy = -290;
  run(h, 0.3);
  check(h.bricks[0].hp === 1 && h.score === 5, 'かたいブロックは、1回目では消えず5点');
}
// ライフ・ゲームオーバー
{
  const st = E.newGame('normal');
  st.bricks = [{ x: 0, y: 20, w: 40, h: 18, hp: 1, row: 0 }];
  E.setPaddle(st, 30);
  E.launch(st, 0.3);
  st.ball.x = 300;
  run(st, 10);
  check(st.lives === 2 && st.status === 'ready', 'ボールを落とすと、ライフが1減って、打ち直し');
  check(st.ball.x === st.paddle.x, '打ち直しは、パドルの上から');
  for (let k = 0; k < 2; k++) { E.launch(st, 0.3); st.ball.x = 300; run(st, 10); }
  check(st.lives === 0 && st.status === 'over', 'ライフが0でゲームオーバー');
  const sc = st.score;
  run(st, 1);
  check(st.score === sc && st.status === 'over', 'ゲームオーバーのあとは動かない');
}
// ステージクリア・全クリア
{
  const st = E.newGame('normal');
  st.bricks = [{ x: 160, y: 200, w: 40, h: 18, hp: 1, row: 0 }];
  st.status = 'playing';
  st.ball.x = 180; st.ball.y = 240; st.ball.vx = 0; st.ball.vy = -290;
  run(st, 0.3);
  check(st.stage === 2 && st.status === 'ready' && st.bricks.length === E.makeBricks(2).length, '全部こわすと、次のステージ(打ち直し)');
  st.stage = E.STAGES;
  st.bricks = [{ x: 160, y: 200, w: 40, h: 18, hp: 1, row: 5 }];
  st.status = 'playing';
  st.lives = 2;
  const s0 = st.score;
  st.ball.x = 180; st.ball.y = 240; st.ball.vx = 0; st.ball.vy = -290;
  run(st, 0.3);
  check(st.status === 'won' && st.score === s0 + 10 + 200, `最後のステージをこわすとクリア(残りライフ×100点)。${st.score - s0}`);
}
// 長い時間・大きな dt でも、壊れない。AI でステージ1をクリアできる(ブロックすり抜けなし)
{
  const st = E.newGame('easy');
  E.launch(st, 0.2);
  let t = 0, off = 0;
  while (st.status !== 'won' && st.status !== 'over' && t < 600) {
    if (st.ball.vy < 0) off = ((Math.floor(t * 7) % 9) / 8 - 0.5) * st.paddle.w * 0.9; // 毎回ちがう場所で受ける
    E.setPaddle(st, st.ball.x + off);
    E.step(st, 1 / 30);
    t += 1 / 30;
    check(st.ball.x >= 0 && st.ball.x <= E.W && Number.isFinite(st.ball.y), '位置が壊れない');
    if (st.status === 'ready') E.launch(st);
  }
  check(st.status === 'won', `ボールを追いかけるパドルなら、3ステージともクリアできる(${st.status}, ${st.stage}, ${t.toFixed(0)}秒)`);
  check(E.bricksLeft(st) === 0, 'クリア時はブロックが0個');
}

// 試験用の開始状態
{
  const f = E.fromFixture('normal', { stage: 3, lives: 2, score: 500, bricks: [[5, 3, 1]], paddleX: 159, aim: 0 });
  check(f && f.stage === 3 && f.lives === 2 && f.score === 500 && f.bricks.length === 1 && f.paddle.x === 159 && f.status === 'ready', '固定の開始状態ができる');
  check(E.launch(f) && f.ball.vx === 0 && f.aim === undefined, '指定した角度(まっすぐ)で打ち出し、指定は1回で消える');
  let t = 0;
  while (f.status === 'playing' && t < 5) { E.step(f, 1 / 60); t += 1 / 60; }
  check(f.status === 'won' && f.score === 500 + 10 + 200, `最後のブロックを壊すとクリア(${f.status}, ${f.score})`);
  const g = E.fromFixture('normal', { stage: 1, lives: 3, bricks: [[5, 3, 1]], paddleX: 159, aim: 0 });
  E.launch(g);
  for (let i = 0; i < 300 && g.stage === 1; i++) E.step(g, 1 / 60);
  check(g.stage === 2 && g.status === 'ready' && g.bricks.length === E.makeBricks(2).length, '最後の1個で、ステージ2へ進む');
  const h = E.fromFixture('normal', { stage: 1, lives: 1, score: 500, paddleX: 30 });
  h.bricks = [{ x: 0, y: 20, w: 40, h: 18, hp: 1, row: 0 }];
  E.launch(h, 0.3); h.ball.x = 300;
  for (let i = 0; i < 600 && h.status === 'playing'; i++) E.step(h, 1 / 60);
  check(h.status === 'over' && h.score === 500, 'ライフ1で落とすとゲームオーバー(得点は保たれる)');
  for (const bad of [null, {}, { stage: 0, lives: 1 }, { stage: 1, lives: 0 }, { stage: 1, lives: 1, bricks: [] }, { stage: 1, lives: 1, bricks: [[9, 0, 1]] }, { stage: 1, lives: 1, bricks: 'x' }, { stage: 1, lives: 1, score: -1 }])
    check(E.fromFixture('normal', bad) === null, '正しくない開始状態は使わない: ' + JSON.stringify(bad));
}
if (failed) { console.error(`${failed} 件 NG`); process.exit(1); }
console.log('ブロック崩しのテスト: すべて合格');
