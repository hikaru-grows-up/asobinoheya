import * as E from './engine.js';

const KEY = 'asobinoheya.slide.v1';
const $ = (id) => document.getElementById(id);
const boardEl = $('board');

let level = 'normal';
let n = 4;
let tiles = [];
let start = []; // 最初の並び(やり直し用)
let history = [];
let moves = 0;
let sec = 0;
let tileEls = new Map();
let timerId = null;

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ level, tiles, start, history, moves, sec }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function valid(t, size) {
  if (!Array.isArray(t) || t.length !== size * size) return false;
  return [...t].sort((a, b) => a - b).every((v, i) => v === i);
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && E.LEVELS[o.level] && valid(o.tiles, E.LEVELS[o.level]) && valid(o.start, E.LEVELS[o.level])) return o;
  } catch {
    /* 読めなければ新しく始める */
  }
  return null;
}

function build() {
  boardEl.replaceChildren();
  boardEl.style.setProperty('--n', String(n));
  tileEls = new Map();
  for (let v = 0; v < n * n; v++) {
    const d = document.createElement('div');
    d.className = 'sl-tile' + (v === 0 ? ' blank' : '');
    if (v !== 0) d.innerHTML = `<span>${v}</span>`;
    d.dataset.v = String(v);
    boardEl.appendChild(d);
    tileEls.set(v, d);
  }
}

function paint() {
  tiles.forEach((v, i) => {
    const el = tileEls.get(v);
    const x = (i % n) * 100;
    const y = Math.floor(i / n) * 100;
    el.style.transform = `translate(${x}%, ${y}%)`;
    el.dataset.pos = String(i);
    el.classList.toggle('ok', v !== 0 && v === i + 1);
    if (v !== 0) el.querySelector('span').setAttribute('aria-label', `${v}番のタイル`);
  });
  $('st-moves').textContent = String(moves);
  $('st-time').textContent = fmt(sec);
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', b.dataset.level === level));
  $('btn-undo').disabled = history.length === 0;
}

function buildGoal() {
  const g = $('goal');
  g.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
  g.innerHTML = E.solvedTiles(n)
    .map((v) => `<span>${v || ''}</span>`)
    .join('');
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

function startTimer() {
  clearInterval(timerId);
  timerId = setInterval(() => {
    if (!document.hidden && !E.isSolved(tiles)) {
      sec++;
      $('st-time').textContent = fmt(sec);
      if (sec % 5 === 0) save();
    }
  }, 1000);
}

function newPuzzle(lv) {
  level = lv;
  n = E.LEVELS[lv];
  tiles = E.shuffle(n);
  start = tiles.slice();
  history = [];
  moves = 0;
  sec = 0;
  hideMsg();
  build();
  buildGoal();
  paint();
  save();
}

function restart() {
  tiles = start.slice();
  history = [];
  moves = 0;
  sec = 0;
  hideMsg();
  paint();
  save();
}

function doTap(i) {
  if (E.isSolved(tiles)) return;
  const t = E.tap(tiles, n, i);
  if (!t) return;
  history.push(tiles);
  if (history.length > 500) history.shift();
  tiles = t;
  moves++;
  paint();
  save();
  if (E.isSolved(tiles)) {
    showMsg(
      `<strong style="font-size:1.3rem">完成! おめでとうございます</strong><br>` +
        `動かした数 ${moves} / 時間 ${fmt(sec)}<br><button type="button" data-act="again">もう一度あそぶ</button>`
    );
  }
}

boardEl.addEventListener('click', (e) => {
  const t = e.target.closest('.sl-tile');
  if (t && t.dataset.v !== '0') doTap(Number(t.dataset.pos));
});
boardEl.addEventListener('keydown', (e) => {
  const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
  if (!dir) return;
  e.preventDefault();
  const i = E.neighbor(tiles, n, dir);
  if (i >= 0) doTap(i);
});
$('btn-undo').addEventListener('click', () => {
  if (!history.length) return;
  tiles = history.pop();
  moves = Math.max(0, moves - 1);
  hideMsg();
  paint();
  save();
});
$('btn-restart').addEventListener('click', restart);
$('btn-new').addEventListener('click', () => newPuzzle(level));
$('btn-goal').addEventListener('click', () => {
  const g = $('goal');
  g.hidden = !g.hidden;
  $('btn-goal').textContent = g.hidden ? '完成形を見る' : '完成形をかくす';
});
$('msg').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="again"]')) newPuzzle(level);
});
document.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => newPuzzle(b.dataset.level)));
window.addEventListener('pagehide', save);

const saved = load();
if (saved) {
  level = saved.level;
  n = E.LEVELS[level];
  tiles = saved.tiles;
  start = saved.start;
  history = Array.isArray(saved.history) ? saved.history.filter((h) => valid(h, n)) : [];
  moves = saved.moves || 0;
  sec = saved.sec || 0;
  build();
  buildGoal();
  paint();
} else {
  newPuzzle('normal');
}
startTimer();
