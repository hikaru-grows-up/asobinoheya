import * as E from './engine.js';

const KEY = 'asobinoheya.2048.v1';
const $ = (id) => document.getElementById(id);
const boardEl = $('board');
const N = E.SIZE * E.SIZE;

let board = [];
let score = 0;
let best = 0;
let history = [];
let won = false; // 2048 ができたと、もう知らせたか
let lastSpawn = -1;
let cells = [];

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ board, score, best, history, won }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

const okBoard = (b) => Array.isArray(b) && b.length === N && b.every((v) => v === 0 || (Number.isInteger(v) && v >= 2 && (v & (v - 1)) === 0));

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && okBoard(o.board)) return o;
  } catch {
    /* 読めなければ新しく始める */
  }
  return null;
}

function build() {
  boardEl.replaceChildren();
  boardEl.style.setProperty('--n', String(E.SIZE));
  cells = [];
  for (let i = 0; i < N; i++) {
    const d = document.createElement('div');
    boardEl.appendChild(d);
    cells.push(d);
  }
}

function paint() {
  board.forEach((v, i) => {
    const el = cells[i];
    el.className = 'g48-cell' + (v ? (v > 2048 ? ' big' : ' v' + v) : '') + (i === lastSpawn ? ' pop' : '');
    el.textContent = v ? String(v) : '';
    if (v) el.setAttribute('aria-label', `${v}`);
    else el.removeAttribute('aria-label');
  });
  $('st-score').textContent = String(score);
  $('st-best').textContent = String(best);
  $('btn-undo').disabled = history.length === 0;
}

function showMsg(html) {
  const m = $('msg');
  m.innerHTML = html;
  m.hidden = false;
}
function hideMsg() {
  const m = $('msg');
  m.hidden = true;
  m.innerHTML = '';
}

function checkEnd() {
  if (E.hasGoal(board) && !won) {
    won = true;
    showMsg(
      `<strong style="font-size:1.3rem">2048 ができました! おめでとうございます</strong><br>スコア ${score}<br>` +
        `<button type="button" data-act="close">そのまま続ける</button> <button type="button" data-act="again">新しいゲーム</button>`
    );
  } else if (!E.canMove(board)) {
    showMsg(
      `<strong style="font-size:1.3rem">動かせる手がなくなりました</strong><br>スコア ${score} / いちばん大きいタイル ${E.maxTile(board)}<br>` +
        `<button type="button" data-act="again">もう一度あそぶ</button>`
    );
  }
}

function newGame() {
  board = E.newBoard();
  score = 0;
  history = [];
  won = false;
  lastSpawn = -1;
  hideMsg();
  paint();
  save();
}

function doMove(dir) {
  if (!E.canMove(board)) return;
  const r = E.move(board, dir);
  if (!r.moved) return;
  history.push({ board, score });
  if (history.length > 300) history.shift();
  const sp = E.spawn(r.board);
  board = sp.board;
  lastSpawn = sp.index;
  score += r.score;
  best = Math.max(best, score);
  hideMsg();
  paint();
  save();
  checkEnd();
}

function undo() {
  if (!history.length) return;
  const h = history.pop();
  board = h.board;
  score = h.score;
  lastSpawn = -1;
  hideMsg();
  paint();
  save();
}

// ---- 操作 ----
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
document.addEventListener('keydown', (e) => {
  const dir = KEYS[e.key];
  if (!dir || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const a = document.activeElement;
  if (a !== document.body && a !== boardEl) return;
  // 盤面が画面にしっかり見えているときだけ、矢印キーを盤面に使う(ページの読み進めを邪魔しない)
  const r = boardEl.getBoundingClientRect();
  if (a !== boardEl && (r.top < 0 || r.bottom > window.innerHeight)) return;
  e.preventDefault();
  doMove(dir);
});

let p0 = null;
boardEl.addEventListener('pointerdown', (e) => {
  p0 = { x: e.clientX, y: e.clientY };
});
boardEl.addEventListener('pointerup', (e) => {
  if (!p0) return;
  const dx = e.clientX - p0.x;
  const dy = e.clientY - p0.y;
  p0 = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  doMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
});
boardEl.addEventListener('pointercancel', () => { p0 = null; });

document.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => doMove(b.dataset.dir)));
$('btn-undo').addEventListener('click', undo);
$('btn-new').addEventListener('click', () => {
  if (score > 0 && E.canMove(board) && !confirm('いまのゲームをやめて、新しく始めますか?')) return;
  newGame();
});
$('msg').addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]');
  if (!act) return;
  if (act.dataset.act === 'again') newGame();
  else hideMsg();
});
window.addEventListener('pagehide', save);

build();
const saved = load();
if (saved) {
  board = saved.board;
  score = saved.score || 0;
  best = Math.max(saved.best || 0, score);
  history = Array.isArray(saved.history) ? saved.history.filter((h) => h && okBoard(h.board)) : [];
  won = !!saved.won;
  paint();
  if (!E.canMove(board)) checkEnd();
} else {
  newGame();
}
