import * as E from './engine.js';

const KEY = 'asobinoheya.reversi.v1';
const $ = (id) => document.getElementById(id);
const boardEl = $('board');
const N = E.N;
const CPU_DELAY = 600;

let level = 'normal';
let board = E.newBoard();
let turn = E.BLACK; // E.BLACK=あなた / E.WHITE=コンピューター
let history = []; // あなたが打つ前の盤面の一覧
let last = -1;
let hint = true;
let note = ''; // 「パスしました」などの知らせ
let cursor = 19;
let cells = [];
let timer = null;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ level, board, turn, history, last, hint, note }));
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

function build() {
  boardEl.replaceChildren();
  cells = [];
  for (let i = 0; i < N * N; i++) {
    const d = document.createElement('div');
    d.className = 'oth-cell';
    d.dataset.i = String(i);
    d.setAttribute('role', 'gridcell');
    d.innerHTML = '<span class="disc" hidden></span>';
    boardEl.appendChild(d);
    cells.push(d);
  }
}

const label = (i) => `${Math.floor(i / N) + 1}行${(i % N) + 1}列`;

function paint() {
  const legal = new Set(turn === E.BLACK && !E.isOver(board) ? E.legalMoves(board, E.BLACK).map((m) => m.index) : []);
  board.forEach((v, i) => {
    const el = cells[i];
    const ok = hint && legal.has(i);
    el.className =
      'oth-cell' + (v === 1 ? ' b' : v === 2 ? ' w' : '') + (ok ? ' ok' : '') + (i === last ? ' last' : '') + (i === cursor ? ' cursor' : '');
    el.querySelector('.disc').hidden = v === 0;
    el.setAttribute('aria-label', `${label(i)} ${v === 1 ? '黒' : v === 2 ? '白' : legal.has(i) ? '置ける' : '空き'}`);
  });
  const c = E.count(board);
  $('st-black').textContent = String(c.black);
  $('st-white').textContent = String(c.white);
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', b.dataset.level === level));
  $('btn-undo').disabled = history.length === 0 || (turn === E.WHITE && !E.isOver(board));
  $('btn-hint').classList.toggle('on', hint);
  $('btn-hint').setAttribute('aria-pressed', String(hint));
  const t = $('turn');
  if (E.isOver(board)) t.textContent = note; // 終局のあとも、最後のパスの知らせを残す
  else t.textContent = (note ? note + ' ' : '') + (turn === E.BLACK ? 'あなたの番です(黒)' : 'コンピューターが考えています…');
}

function showEnd() {
  const c = E.count(board);
  const w = E.winner(board);
  showMsg(
    `<strong style="font-size:1.3rem">${w === E.BLACK ? 'あなたの勝ちです! おめでとうございます' : w === E.WHITE ? 'コンピューターの勝ちです' : '引き分けです'}</strong><br>` +
      `黒(あなた) ${c.black} 対 白 ${c.white}<br><button type="button" data-act="again">もう一度あそぶ</button>`
  );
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

// いまの手番を整える:置ける場所がなければパス、終局なら結果、コンピューターの番なら少し待って打つ
function advance() {
  clearTimeout(timer);
  if (E.isOver(board)) {
    paint();
    showEnd();
    save();
    return;
  }
  if (!E.hasMove(board, turn)) {
    note = turn === E.BLACK ? 'あなたは置ける場所がないので、パスしました。' : 'コンピューターは置ける場所がないので、パスしました。';
    turn = E.other(turn);
  } else {
    note = '';
  }
  paint();
  save();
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
  if (history.length > 80) history.shift();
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
  note = '';
  cursor = 19;
  hideMsg();
  paint();
  save();
}

boardEl.addEventListener('click', (e) => {
  const c = e.target.closest('.oth-cell');
  if (!c) return;
  cursor = Number(c.dataset.i);
  playerMove(cursor);
  paint();
});
boardEl.addEventListener('keydown', (e) => {
  const d = { ArrowUp: -N, ArrowDown: N, ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (d !== undefined) {
    e.preventDefault();
    const r = Math.floor(cursor / N) + (d === -N ? -1 : d === N ? 1 : 0);
    const c = (cursor % N) + (d === -1 ? -1 : d === 1 ? 1 : 0);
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
  note = '';
  hideMsg();
  paint();
  save();
});
$('btn-hint').addEventListener('click', () => {
  hint = !hint;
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
  hint = saved.hint !== false;
  note = typeof saved.note === 'string' ? saved.note : '';
  advance(); // 置ける場所がなければパス、終局なら結果、コンピューターの番なら続きを打つ
} else {
  paint();
}
