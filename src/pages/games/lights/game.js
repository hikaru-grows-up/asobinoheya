import * as E from './engine.js';

const KEY = 'asobinoheya.lights.v1';
const $ = (id) => document.getElementById(id);
const boardEl = $('board');

let level = 'normal';
let s = E.newGame(level);
let best = { easy: 0, normal: 0, hard: 0 }; // いちばん少なかった手数(0 = まだ記録なし)
let cursor = 0;
let hint = -1;
let cells = [];
let newBest = false;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ level, size: s.size, cells: s.cells, history: s.history, best }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (!E.valid(o)) return null;
    const b = {};
    for (const k of Object.keys(E.LEVELS)) b[k] = o.best && Number.isInteger(o.best[k]) && o.best[k] > 0 ? o.best[k] : 0;
    return { game: { level: o.level, size: o.size, cells: o.cells, history: o.history }, best: b };
  } catch {
    return null;
  }
}

function build() {
  boardEl.replaceChildren();
  boardEl.style.setProperty('--cols', String(s.size));
  cells = [];
  for (let i = 0; i < s.size * s.size; i++) {
    const d = document.createElement('div');
    d.className = 'lt-cell';
    d.dataset.i = String(i);
    d.setAttribute('role', 'gridcell');
    boardEl.appendChild(d);
    cells.push(d);
  }
}

const label = (i) => `${Math.floor(i / s.size) + 1}行${(i % s.size) + 1}列`;

function paint() {
  cells.forEach((el, i) => {
    el.className = 'lt-cell' + (s.cells[i] ? ' on' : '') + (i === hint ? ' hint' : '') + (i === cursor ? ' cursor' : '');
    el.setAttribute('aria-label', `${label(i)} ${s.cells[i] ? 'ついている' : '消えている'}${i === hint ? '(ヒント:ここを押す)' : ''}`);
  });
  $('st-moves').textContent = String(s.history.length);
  $('st-lit').textContent = String(E.litCount(s.cells));
  $('st-best').textContent = best[level] ? String(best[level]) : '―';
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', b.dataset.level === level));
  const over = E.isSolved(s.cells);
  $('btn-undo').disabled = s.history.length === 0;
  $('btn-hint').disabled = over;
  $('status').textContent = over ? '' : hint >= 0 ? `ヒント:${label(hint)} を押してみましょう` : 'あかりを、ぜんぶ消しましょう';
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
  const extra = newBest ? '<br>ベスト記録を更新しました!' : '';
  showMsg(`<strong style="font-size:1.3rem">クリア! おめでとうございます</strong><br>${s.history.length} 手でした${extra}<br><button type="button" data-act="again">もう一度あそぶ</button>`);
}

function press(i) {
  cursor = i;
  hint = -1;
  if (!E.tap(s, i)) return paint();
  if (E.isSolved(s.cells)) {
    if (!best[level] || s.history.length < best[level]) {
      best[level] = s.history.length;
      newBest = true;
    }
    paint();
    showEnd();
  } else {
    paint();
  }
  save();
}

function newGame(lv = level) {
  level = lv;
  s = E.newGame(lv);
  hint = -1;
  newBest = false;
  cursor = 0;
  hideMsg();
  build();
  paint();
  save();
}

boardEl.addEventListener('click', (e) => {
  const c = e.target.closest('.lt-cell');
  if (c) press(Number(c.dataset.i));
});
boardEl.addEventListener('keydown', (e) => {
  const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
  if (d) {
    e.preventDefault();
    const r = Math.floor(cursor / s.size) + d[0];
    const c = (cursor % s.size) + d[1];
    if (r >= 0 && r < s.size && c >= 0 && c < s.size) cursor = r * s.size + c;
    paint();
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    press(cursor);
  }
});
$('btn-hint').addEventListener('click', () => {
  const sol = E.solve(s.cells, s.size);
  if (!sol || !sol.length) return;
  hint = sol[0];
  paint();
});
$('btn-undo').addEventListener('click', () => {
  if (!E.undo(s)) return;
  hint = -1;
  hideMsg();
  paint();
  save();
});
$('btn-new').addEventListener('click', () => {
  if (s.history.length > 0 && !E.isSolved(s.cells) && !confirm('いまのゲームをやめて、新しく始めますか?')) return;
  newGame();
});
$('msg').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="again"]')) newGame();
});
document.querySelectorAll('[data-level]').forEach((b) =>
  b.addEventListener('click', () => {
    if (b.dataset.level === level) return;
    if (s.history.length > 0 && !E.isSolved(s.cells) && !confirm('むずかしさを変えると、新しいゲームが始まります。よろしいですか?')) return;
    newGame(b.dataset.level);
  })
);
window.addEventListener('pagehide', save);

const saved = load();
if (saved) {
  level = saved.game.level;
  s = saved.game;
  best = saved.best;
  if (E.isSolved(s.cells) && s.history.length === 0) s = E.newGame(level); // 消えた状態で履歴がないデータは使わない
}
build();
paint();
if (E.isSolved(s.cells)) showEnd();
