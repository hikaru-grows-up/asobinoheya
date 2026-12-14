import * as E from './engine.js';

const KEY = 'asobinoheya.wordsearch.v1';
const $ = (id) => document.getElementById(id);
const gridEl = $('grid');

let puz = null;
let found = [];
let level = 'easy';
let sec = 0;
let cellEls = [];
let timerId = null;

// 選択中の状態
let anchor = null; // タップ2回方式の、1回目のマス
let dragStart = null;
let dragX = 0;
let dragY = 0;
let preview = [];

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ puz, found, level, sec }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && o.puz && Array.isArray(o.puz.cells) && o.puz.cells.length === o.puz.size ** 2 && Array.isArray(o.puz.words) && Array.isArray(o.found)) return o;
  } catch {
    /* 読めなければ新しく始める */
  }
  return null;
}

function build() {
  gridEl.replaceChildren();
  gridEl.style.setProperty('--n', String(puz.size));
  cellEls = puz.cells.map((ch, i) => {
    const el = document.createElement('div');
    el.className = 'ws-cell';
    el.dataset.i = String(i);
    el.textContent = ch;
    gridEl.appendChild(el);
    return el;
  });
  const ul = $('words');
  ul.replaceChildren();
  puz.words.forEach((x, wi) => {
    const li = document.createElement('li');
    li.dataset.w = String(wi);
    li.textContent = x.w;
    ul.appendChild(li);
  });
}

function paint() {
  const color = new Map();
  found.forEach((wi, k) => E.wordCells(puz, wi).forEach((i) => color.set(i, k % 6)));
  cellEls.forEach((el, i) => {
    el.className = 'ws-cell' + (color.has(i) ? ' f' + color.get(i) : '');
    if (preview.includes(i)) el.classList.add('sel');
    if (anchor === i) el.classList.add('anchor');
  });
  [...$('words').children].forEach((li, wi) => li.classList.toggle('found', found.includes(wi)));
  $('st-found').textContent = `${found.length}/${puz.words.length}`;
  $('st-time').textContent = fmt(sec);
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', b.dataset.level === level));
  $('btn-hint').disabled = found.length === puz.words.length;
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
    if (!document.hidden && puz && found.length < puz.words.length) {
      sec++;
      $('st-time').textContent = fmt(sec);
      if (sec % 5 === 0) save();
    }
  }, 1000);
}

function newPuzzle(lv) {
  level = lv;
  puz = E.generate(lv);
  found = [];
  sec = 0;
  anchor = null;
  dragStart = null;
  preview = [];
  hideMsg();
  build();
  paint();
  save();
}

function tryLine(a, b) {
  const line = E.lineCells(puz.size, a, b);
  const wi = E.judge(puz, found, line);
  preview = [];
  anchor = null;
  if (wi >= 0) {
    found.push(wi);
    paint();
    save();
    if (found.length === puz.words.length) {
      showMsg(`<strong style="font-size:1.3rem">全部見つけました! おめでとうございます</strong><br>時間 ${fmt(sec)}<br><button type="button" data-act="again">もう一度あそぶ</button>`);
    }
  } else {
    paint();
  }
}

function cellAt(x, y) {
  const el = document.elementFromPoint(x, y);
  const c = el && el.closest ? el.closest('.ws-cell') : null;
  return c ? Number(c.dataset.i) : -1;
}

gridEl.addEventListener('pointerdown', (e) => {
  const i = cellAt(e.clientX, e.clientY);
  if (i < 0 || found.length === puz.words.length) return;
  e.preventDefault();
  if (anchor !== null && anchor !== i) {
    tryLine(anchor, i);
    return;
  }
  dragStart = i;
  dragX = e.clientX;
  dragY = e.clientY;
  preview = [i];
  paint();
});
gridEl.addEventListener('pointermove', (e) => {
  if (dragStart === null) return;
  const i = cellAt(e.clientX, e.clientY);
  if (i < 0) return;
  preview = E.lineCells(puz.size, dragStart, i) || [dragStart];
  paint();
});
function endDrag(e) {
  if (dragStart === null) return;
  const i = cellAt(e.clientX, e.clientY);
  const s = dragStart;
  dragStart = null;
  if (i < 0 && Math.hypot(e.clientX - dragX, e.clientY - dragY) > 12) {
    // 盤面の外まで引っぱって離した:選びかけを取り消す
    preview = [];
    paint();
  } else if (i < 0 || i === s) {
    // その場でのタップ:1回目なら目印をつける(もう一度同じ所なら解除)
    anchor = anchor === s ? null : s;
    preview = [];
    paint();
  } else {
    tryLine(s, i);
  }
}
// 盤面の外で指やマウスを離しても終わらせられるよう、ページ全体で受ける
window.addEventListener('pointerup', endDrag);
gridEl.addEventListener('pointercancel', () => {
  dragStart = null;
  preview = [];
  paint();
});

$('btn-hint').addEventListener('click', () => {
  const left = puz.words.map((_, wi) => wi).filter((wi) => !found.includes(wi));
  if (!left.length) return;
  const wi = left[Math.floor(Math.random() * left.length)];
  const [r, c] = puz.words[wi].start;
  const el = cellEls[r * puz.size + c];
  el.classList.remove('hintcell');
  void el.offsetWidth;
  el.classList.add('hintcell');
  $('help').textContent = `「${puz.words[wi].w}」の はじめの文字が、光っているマスです。(カギ:${puz.words[wi].clue})`;
});
$('btn-new').addEventListener('click', () => newPuzzle(level));
$('msg').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="again"]')) newPuzzle(level);
});
document.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => newPuzzle(b.dataset.level)));
window.addEventListener('pagehide', save);

const saved = load();
if (saved) {
  puz = saved.puz;
  found = saved.found;
  level = saved.level;
  sec = saved.sec || 0;
  build();
  paint();
} else {
  newPuzzle('easy');
}
startTimer();
