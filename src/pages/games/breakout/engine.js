// ブロック崩しの動き(画面とは別に、計算だけ)。テスト: tests/breakout-engine.test.mjs
// 広さは 360×480 の固定。画面側が、大きさに合わせて拡大・縮小する。
// state: { w, h, level, stage, paddle:{x(中心), y, w, h}, ball:{x, y, vx, vy, r}, bricks:[{x,y,w,h,hp,row}],
//          score, lives, status: 'ready'(ボールがパドルの上) | 'playing' | 'over' | 'won' }

export const W = 360;
export const H = 480;
export const STAGES = 3;
export const LEVELS = {
  easy: { name: 'かんたん', speed: 230, paddle: 84, lives: 5 },
  normal: { name: 'ふつう', speed: 290, paddle: 68, lives: 3 },
  hard: { name: 'むずかしい', speed: 350, paddle: 54, lives: 3 },
};
const COLS = 8;
const ROWS = 6;
const BRICK_W = 40;
const BRICK_H = 18;
const GAP = 2;
const TOP = 56;
const LEFT = (W - (COLS * (BRICK_W + GAP) - GAP)) / 2;
const PADDLE_Y = H - 36;
const PADDLE_H = 12;
const BALL_R = 6;
const MAX_ANGLE = (60 * Math.PI) / 180;

// ステージの形(1=ブロックあり、2=2回あてないと消えない)。6行×8列
const LAYOUTS = [
  [ // 1:ぜんぶ
    '11111111', '11111111', '11111111', '11111111', '11111111', '11111111',
  ],
  [ // 2:ピラミッド+すきま
    '00011000', '00111100', '01111110', '11111111', '11211211', '11111111',
  ],
  [ // 3:市松もよう+かたいブロック
    '21212121', '12121212', '21212121', '12121212', '21212121', '12121212',
  ],
];

export function makeBricks(stage) {
  const lay = LAYOUTS[stage - 1];
  const bricks = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const k = Number(lay[r][c]);
      if (k) bricks.push({ x: LEFT + c * (BRICK_W + GAP), y: TOP + r * (BRICK_H + GAP), w: BRICK_W, h: BRICK_H, hp: k, row: r });
    }
  return bricks;
}

export const speedOf = (level, stage) => LEVELS[level].speed * (1 + 0.08 * (stage - 1));

export function newGame(level = 'normal') {
  const L = LEVELS[level];
  const st = {
    w: W, h: H, level, stage: 1,
    paddle: { x: W / 2, y: PADDLE_Y, w: L.paddle, h: PADDLE_H },
    ball: { x: W / 2, y: PADDLE_Y - BALL_R, vx: 0, vy: 0, r: BALL_R },
    bricks: makeBricks(1),
    score: 0, lives: L.lives, status: 'ready',
  };
  return st;
}

// 試験用の開始状態(固定盤面から)。f: { stage, lives, score, bricks:[[行,列,かたさ]...], paddleX, aim(打ち出す角度) }
// 値が正しくなければ null(画面側は、ふつうに新しく始める)
export function fromFixture(level, f) {
  if (!f || typeof f !== 'object' || !LEVELS[level]) return null;
  const okInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  if (!okInt(f.stage, 1, STAGES) || !okInt(f.lives, 1, 9) || !okInt(f.score ?? 0, 0, 9999999)) return null;
  const st = newGame(level);
  st.stage = f.stage;
  st.lives = f.lives;
  st.score = f.score ?? 0;
  if (f.bricks !== undefined) {
    if (!Array.isArray(f.bricks) || f.bricks.length === 0 || f.bricks.length > ROWS * COLS) return null;
    if (!f.bricks.every((b) => Array.isArray(b) && okInt(b[0], 0, ROWS - 1) && okInt(b[1], 0, COLS - 1) && okInt(b[2], 1, 2))) return null;
    st.bricks = f.bricks.map(([r, c, hp]) => ({ x: LEFT + c * (BRICK_W + GAP), y: TOP + r * (BRICK_H + GAP), w: BRICK_W, h: BRICK_H, hp, row: r }));
  } else {
    st.bricks = makeBricks(st.stage);
  }
  if (typeof f.paddleX === 'number' && Number.isFinite(f.paddleX)) setPaddle(st, f.paddleX);
  if (typeof f.aim === 'number' && Number.isFinite(f.aim)) st.aim = f.aim;
  return st;
}

export const clone = (st) => JSON.parse(JSON.stringify(st));

function resetBall(st) {
  st.ball.x = st.paddle.x;
  st.ball.y = st.paddle.y - st.ball.r;
  st.ball.vx = 0;
  st.ball.vy = 0;
  st.status = 'ready';
}

// パドルを動かす(中心の x。壁の中に収める)
export function setPaddle(st, x) {
  const half = st.paddle.w / 2;
  st.paddle.x = Math.max(half, Math.min(st.w - half, x));
  if (st.status === 'ready') st.ball.x = st.paddle.x;
}

// ボールを打ち出す。angle はたての向きから、ななめにずらす角度(ラジアン)
export function launch(st, angle = st.aim ?? (Math.random() * 40 - 20) * (Math.PI / 180)) {
  if (st.status !== 'ready') return false;
  delete st.aim; // 試験用の「まっすぐ打つ」指定は、最初の1回だけ
  const sp = speedOf(st.level, st.stage);
  st.ball.vx = sp * Math.sin(angle);
  st.ball.vy = -sp * Math.cos(angle);
  st.status = 'playing';
  return true;
}

const SUB = 1 / 120;

export function step(st, dt) {
  if (st.status === 'ready') {
    st.ball.x = st.paddle.x;
    st.ball.y = st.paddle.y - st.ball.r;
    return;
  }
  if (st.status !== 'playing') return;
  let left = Math.min(dt, 0.1);
  while (left > 1e-9 && st.status === 'playing') {
    const d = Math.min(SUB, left);
    left -= d;
    sub(st, d);
  }
}

function sub(st, dt) {
  const b = st.ball;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  // 壁
  if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
  if (b.x > st.w - b.r) { b.x = st.w - b.r; b.vx = -Math.abs(b.vx); }
  if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); }
  // パドル
  const p = st.paddle;
  if (b.vy > 0 && b.y + b.r >= p.y && b.y - b.r <= p.y + p.h && b.x >= p.x - p.w / 2 - b.r && b.x <= p.x + p.w / 2 + b.r) {
    const sp = Math.hypot(b.vx, b.vy);
    const off = Math.max(-1, Math.min(1, (b.x - p.x) / (p.w / 2)));
    const a = off * MAX_ANGLE;
    b.vx = sp * Math.sin(a);
    b.vy = -sp * Math.cos(a);
    b.y = p.y - b.r;
  }
  // ブロック(1回に1つ)
  for (const k of st.bricks) {
    if (k.hp <= 0) continue;
    const cx = k.x + k.w / 2, cy = k.y + k.h / 2;
    const dx = b.x - cx, dy = b.y - cy;
    const ox = k.w / 2 + b.r - Math.abs(dx);
    const oy = k.h / 2 + b.r - Math.abs(dy);
    if (ox > 0 && oy > 0) {
      if (ox < oy) { b.vx = dx > 0 ? Math.abs(b.vx) : -Math.abs(b.vx); b.x += dx > 0 ? ox : -ox; }
      else { b.vy = dy > 0 ? Math.abs(b.vy) : -Math.abs(b.vy); b.y += dy > 0 ? oy : -oy; }
      k.hp--;
      st.score += k.hp === 0 ? 10 * (ROWS - k.row) : 5;
      break;
    }
  }
  // 全部こわしたら、次のステージ(最後なら、クリア)
  if (st.bricks.every((k) => k.hp <= 0)) {
    if (st.stage >= STAGES) {
      st.status = 'won';
      st.score += st.lives * 100; // 残りライフのボーナス
    } else {
      st.stage++;
      st.bricks = makeBricks(st.stage);
      resetBall(st);
    }
    return;
  }
  // 落とした
  if (b.y - b.r > st.h) {
    st.lives--;
    if (st.lives <= 0) { st.lives = 0; st.status = 'over'; }
    else resetBall(st);
  }
}

export const bricksLeft = (st) => st.bricks.filter((k) => k.hp > 0).length;
