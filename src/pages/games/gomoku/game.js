import * as E from './engine.js';

const KEY = 'asobinoheya.gomoku.v1';
const $ = (id) => document.getElementById(id);
const boardEl = $('board');
const N = E.N;
const CPU_DELAY = 500;

let level = 'normal';
let board = E.newBoard();
let turn = E.BLACK; // E.BLACK=あなた / E.WHITE=コンピューター
let history = []; // あなたが打つ前の盤面の一覧
let last = -1;
let cursor = Math.floor(N / 2) * N + Math.floor(N / 2);
let cells = [];
let timer = null;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ level, board, turn, history, last }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

const okBoard = (b) => Array.isArray(b) && b.length === N * N && b.every((v) => v === 0 || v === 1 || v === 2);

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && E.LEVELS[o.level] && okBoard(o.board) && (o.turn === 1 || o.turn === 2)) return o;
  } catch {
    /* 読めなければ新しく始める */
  }
  return null;
}

const STARS = new Set([3, 6, 9].flatMap((r) => [3, 6, 9].map((c) => r * N + c)));

function build() {
  boardEl.replaceChildren();
  cells = [];
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), c = i % N;
    const d = document.createElement('div');
    d.className = 'gk-cell' + (c === 0 ? ' l' : '') + (c === N - 1 ? ' r' : '') + (r === 0 ? ' t' : '') + (r === N - 1 ? ' bm' : '') + (STARS.has(i) ? ' star' : '');
    d.dataset.i = String(i);
    d.setAttribute('role', 'gridcell');
    d.innerHTML = (STARS.has(i) ? '<span class="dot"></span>' : '') + '<span class="stone" hidden></span>';
    boardEl.appendChild(d);
    cells.push(d);
  }
}

const label = (i) => `${Math.floor(i / N) + 1}行${(i % N) + 1}列`;

function paint() {
  const w = E.findWin(board);
  const win = new Set(w ? w.cells : []);
  board.forEach((v, i) => {
    const el = cells[i];
    const base = el.className.split(' ').filter((k) => ['gk-cell', 'l', 'r', 't', 'bm', 'star'].includes(k));
    el.className = base.join(' ') + (v === 1 ? ' b' : v === 2 ? ' w' : '') + (i === last ? ' last' : '') + (win.has(i) ? ' win' : '') + (i === cursor ? ' cursor' : '');
    el.querySelector('.stone').hidden = v === 0;
    el.setAttribute('aria-label', `${label(i)} ${v === 1 ? '黒' : v === 2 ? '白' : '空き'}`);
  });
  const c = E.count(board);
  $('st-black').textContent = String(c.black);
  $('st-white').textContent = String(c.white);
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', b.dataset.level === level));
  $('btn-undo').disabled = history.length === 0 || (turn === E.WHITE && !E.isOver(board));
  $('turn').textContent = E.isOver(board) ? '' : turn === E.BLACK ? 'あなたの番です(黒)' : 'コンピューターが考えています…';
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

function showEnd() {
  const w = E.findWin(board);
  const title = !w ? '引き分けです(盤面がうまりました)' : w.color === E.BLACK ? 'あなたの勝ちです! おめでとうございます' : 'コンピューターの勝ちです';
  const n = w ? `<br>${w.cells.length}つ、ならびました` : '';
  showMsg(`<strong style="font-size:1.3rem">${title}</strong>${n}<br><button type="button" data-act="again">もう一度あそぶ</button>`);
}

// いまの手番を整える:終局なら結果、コンピューターの番なら少し待って打つ
function advance() {
  clearTimeout(timer);
  paint();
  save();
  if (E.isOver(board)) {
    showEnd();
    return;
  }
  if (turn === E.WHITE) timer = setTimeout(cpuTurn, CPU_DELAY);
}

function cpuTurn() {
  const mv = E.cpuMove(board, E.WHITE, level);
  if (mv >= 0) {
    board = E.place(board, mv, E.WHITE);
    last = mv;
  }
  turn = E.BLACK;
  advance();
}

function playerMove(i) {
  if (turn !== E.BLACK || E.isOver(board)) return;
  const nb = E.place(board, i, E.BLACK);
  if (!nb) return;
  history.push(board);
  if (history.length > 100) history.shift();
  board = nb;
  last = i;
  cursor = i;
  turn = E.WHITE;
  hideMsg();
  advance();
}

function newGame(lv = level) {
  clearTimeout(timer);
  level = lv;
  board = E.newBoard();
  turn = E.BLACK;
  history = [];
  last = -1;
  cursor = Math.floor(N / 2) * N + Math.floor(N / 2);
  hideMsg();
  paint();
  save();
}

boardEl.addEventListener('click', (e) => {
  const c = e.target.closest('.gk-cell');
  if (!c) return;
  cursor = Number(c.dataset.i);
  playerMove(cursor);
  paint();
});
boardEl.addEventListener('keydown', (e) => {
  const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
  if (d) {
    e.preventDefault();
    const r = Math.floor(cursor / N) + d[0];
    const c = (cursor % N) + d[1];
    if (r >= 0 && r < N && c >= 0 && c < N) cursor = r * N + c;
    paint();
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    playerMove(cursor);
    paint();
  }
});
$('btn-undo').addEventListener('click', () => {
  if (!history.length || (turn === E.WHITE && !E.isOver(board))) return;
  clearTimeout(timer);
  board = history.pop();
  turn = E.BLACK;
  last = -1;
  hideMsg();
  paint();
  save();
});
$('btn-new').addEventListener('click', () => {
  if (history.length > 0 && !E.isOver(board) && !confirm('いまのゲームをやめて、新しく始めますか?')) return;
  newGame();
});
$('msg').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="again"]')) newGame();
});
document.querySelectorAll('[data-level]').forEach((b) =>
  b.addEventListener('click', () => {
    if (b.dataset.level === level) return;
    if (history.length > 0 && !E.isOver(board) && !confirm('強さを変えると、新しいゲームが始まります。よろしいですか?')) return;
    newGame(b.dataset.level);
  })
);
window.addEventListener('pagehide', save);

build();
const saved = load();
if (saved) {
  level = saved.level;
  board = saved.board;
  turn = saved.turn;
  history = Array.isArray(saved.history) ? saved.history.filter(okBoard) : [];
  last = Number.isInteger(saved.last) ? saved.last : -1;
  advance(); // 終局なら結果、コンピューターの番なら続きを打つ
} else {
  paint();
}
