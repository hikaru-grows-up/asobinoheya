import * as E from './engine.js';

const KEY = 'asobinoheya.breakout.v1';
const $ = (id) => document.getElementById(id);
const cv = $('cv');
const ctx = cv.getContext('2d');

let level = 'normal';
let best = { easy: 0, normal: 0, hard: 0 };
let st = E.newGame(level);
let paused = false;
let ended = false;
let fixtureState = null; // 試験用の開始状態(1回だけ使い、保存データからは消す)
let last = 0;
const keys = { left: false, right: false };
const KEY_SPEED = 420;
const ROW_COLORS = ['#ef476f', '#f78c6b', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5'];

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ level, best }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && E.LEVELS[o.level]) {
      level = o.level;
      for (const k of Object.keys(best)) if (o.best && Number.isInteger(o.best[k]) && o.best[k] >= 0) best[k] = o.best[k];
      if (o.fixture) {
        fixtureState = o.fixture;
        save(); // 開始状態は、1回使ったら消す(再読み込みでは残らない)
      }
    }
  } catch {
    /* 読めなければ新しく始める */
  }
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const w = Math.max(1, Math.round(cv.clientWidth * dpr));
  const h = Math.round((w * E.H) / E.W);
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
}

function draw() {
  const s = cv.width / E.W;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.clearRect(0, 0, E.W, E.H);
  for (const k of st.bricks) {
    if (k.hp <= 0) continue;
    ctx.fillStyle = ROW_COLORS[k.row % ROW_COLORS.length];
    ctx.fillRect(k.x, k.y, k.w, k.h);
    if (k.hp >= 2) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(k.x + 2, k.y + 2, k.w - 4, k.h - 4);
    }
  }
  const p = st.paddle;
  ctx.fillStyle = '#f1f1f1';
  ctx.beginPath();
  ctx.roundRect(p.x - p.w / 2, p.y, p.w, p.h, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd36b';
  ctx.beginPath();
  ctx.arc(st.ball.x, st.ball.y, st.ball.r, 0, Math.PI * 2);
  ctx.fill();
  if (paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, E.W, E.H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('一時停止中', E.W / 2, E.H / 2);
  }
}

function ui() {
  $('st-score').textContent = String(st.score);
  $('st-lives').textContent = String(st.lives);
  $('st-stage').textContent = `${st.stage}/${E.STAGES}`;
  $('st-best').textContent = String(best[level]);
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', b.dataset.level === level));
  $('btn-go').disabled = st.status !== 'ready' || paused;
  $('btn-pause').disabled = st.status === 'over' || st.status === 'won';
  $('btn-pause').textContent = paused ? '再開' : '一時停止';
  $('status').textContent = paused
    ? '一時停止中です'
    : st.status === 'ready'
      ? '画面をタップ(クリック)するか、スペースキーで、ボールを打ち出します'
      : st.status === 'playing'
        ? 'パドルを動かして、ボールを打ち返そう'
        : '';
}

function showEnd() {
  if (ended) return;
  ended = true;
  const isBest = st.score > best[level];
  if (isBest) {
    best[level] = st.score;
    save();
  }
  const m = $('msg');
  m.innerHTML =
    `<strong style="font-size:1.3rem">${st.status === 'won' ? '全ステージクリア! おめでとうございます' : 'ゲームオーバー'}</strong><br>` +
    `スコア ${st.score}${isBest && st.score > 0 ? '(ベスト更新!)' : ''}<br><button type="button" data-act="again">もう一度あそぶ</button>`;
  m.hidden = false;
  ui();
}

function newGame(lv = level) {
  level = lv;
  st = E.newGame(level);
  paused = false;
  ended = false;
  $('msg').hidden = true;
  $('msg').innerHTML = '';
  save();
  ui();
  draw();
}

function launch() {
  if (paused || st.status !== 'ready') return;
  E.launch(st);
  ui();
}

function setPause(v) {
  if (st.status === 'over' || st.status === 'won') return;
  paused = v;
  ui();
  draw();
}

function frame(t) {
  const dt = last ? (t - last) / 1000 : 0;
  last = t;
  if (!paused && !document.hidden && st.status !== 'over' && st.status !== 'won') {
    if (keys.left !== keys.right) E.setPaddle(st, st.paddle.x + (keys.right ? 1 : -1) * KEY_SPEED * dt);
    const before = st.status + st.stage + st.lives;
    E.step(st, dt);
    if (before !== st.status + st.stage + st.lives) ui();
    $('st-score').textContent = String(st.score);
    if (st.status === 'over' || st.status === 'won') showEnd();
  }
  draw();
  requestAnimationFrame(frame);
}

function pointerX(e) {
  const r = cv.getBoundingClientRect();
  return ((e.clientX - r.left) / r.width) * E.W;
}
cv.addEventListener('pointermove', (e) => {
  if (!paused) E.setPaddle(st, pointerX(e));
});
cv.addEventListener('pointerdown', (e) => {
  if (!paused) E.setPaddle(st, pointerX(e));
  cv.focus({ preventScroll: true });
  launch();
});
document.addEventListener('keydown', (e) => {
  const onButton = e.target.closest && e.target.closest('button');
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    keys[e.key === 'ArrowLeft' ? 'left' : 'right'] = true;
  } else if ((e.key === ' ' || e.key === 'Enter') && !onButton) {
    e.preventDefault();
    launch();
  } else if ((e.key === 'p' || e.key === 'P') && !e.repeat) {
    setPause(!paused);
  }
});
document.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft') keys.left = false;
  if (e.key === 'ArrowRight') keys.right = false;
});
window.addEventListener('blur', () => { keys.left = keys.right = false; });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && st.status === 'playing') setPause(true); // 見えなくなったら、自動で止める
});
$('btn-go').addEventListener('click', launch);
$('btn-pause').addEventListener('click', () => setPause(!paused));
$('btn-new').addEventListener('click', () => {
  if ((st.status === 'playing' || st.score > 0) && st.status !== 'over' && st.status !== 'won' && !confirm('いまのゲームをやめて、新しく始めますか?')) return;
  newGame();
});
$('msg').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="again"]')) newGame();
});
document.querySelectorAll('[data-level]').forEach((b) =>
  b.addEventListener('click', () => {
    if (b.dataset.level === level) return;
    if ((st.status === 'playing' || st.score > 0) && st.status !== 'over' && st.status !== 'won' && !confirm('むずかしさを変えると、新しいゲームが始まります。よろしいですか?')) return;
    newGame(b.dataset.level);
  })
);
window.addEventListener('pagehide', save);
if (window.ResizeObserver) new ResizeObserver(resize).observe(cv);
window.addEventListener('resize', resize);

load();
st = (fixtureState && E.fromFixture(level, fixtureState)) || E.newGame(level);
fixtureState = null;
resize();
ui();
requestAnimationFrame(frame);
