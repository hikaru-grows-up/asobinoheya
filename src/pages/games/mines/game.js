import * as E from './engine.js';

const KEY = 'asobinoheya.mines.v1';
const $ = (id) => document.getElementById(id);
const boardEl = $('board');

let level = 'normal';
let s = E.newGame(level);
let best = { easy: 0, normal: 0, hard: 0 }; // いちばん早かった秒数(0 = まだ記録なし)
let flagMode = false;
let cursor = 0;
let cells = [];
let tick = null;
let newBest = false;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ level, game: s, best }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (!o || !E.LEVELS[o.level] || !E.valid(o.game) || o.game.level !== o.level) return null;
    const b = {};
    for (const k of Object.keys(E.LEVELS)) b[k] = o.best && Number.isInteger(o.best[k]) && o.best[k] > 0 ? o.best[k] : 0;
    return { level: o.level, game: o.game, best: b };
  } catch {
    return null;
  }
}

const fmt = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const label = (i) => `${Math.floor(i / s.w) + 1}行${(i % s.w) + 1}列`;

function build() {
  boardEl.replaceChildren();
  boardEl.style.setProperty('--cols', String(s.w));
  boardEl.style.setProperty('--wide', String(s.w));
  cells = [];
  for (let i = 0; i < s.w * s.h; i++) {
    const d = document.createElement('div');
    d.className = 'mn-cell';
    d.dataset.i = String(i);
    d.setAttribute('role', 'gridcell');
    boardEl.appendChild(d);
    cells.push(d);
  }
}

function describe(i) {
  const lost = s.status === 'lost';
  if (s.open[i]) {
    if (s.mine && s.mine[i]) return '地雷';
    const n = E.number(s, i);
    return n ? `数字${n}` : '何もない';
  }
  if (s.flag[i]) return lost && s.mine[i] === 0 ? '旗(まちがい)' : '旗';
  if (lost && s.mine[i]) return '地雷';
  return '閉じている';
}

function paint() {
  const lost = s.status === 'lost';
  for (let i = 0; i < cells.length; i++) {
    const el = cells[i];
    let cls = 'mn-cell';
    let txt = '';
    if (s.open[i]) {
      if (s.mine && s.mine[i]) {
        cls += ' open boom';
        txt = '💣';
      } else {
        const n = E.number(s, i);
        cls += ' open' + (n ? ' n' + n : '');
        txt = n ? String(n) : '';
      }
    } else if (s.flag[i]) {
      cls += ' flag' + (lost && !s.mine[i] ? ' wrong' : '');
      txt = '🚩';
    } else if (lost && s.mine && s.mine[i]) {
      cls += ' open mine';
      txt = '💣';
    }
    if (i === cursor) cls += ' cursor';
    el.className = cls;
    if (el.textContent !== txt) el.textContent = txt;
    el.setAttribute('aria-label', `${label(i)} ${describe(i)}`);
  }
  $('st-left').textContent = String(E.minesLeft(s));
  $('st-time').textContent = fmt(s.seconds);
  $('st-best').textContent = best[level] ? fmt(best[level]) : '―';
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', b.dataset.level === level));
  const fm = $('btn-flag');
  fm.classList.toggle('on', flagMode);
  fm.setAttribute('aria-pressed', String(flagMode));
  fm.textContent = flagMode ? '旗モード:オン' : '旗モード:オフ';
  $('status').textContent = E.isOver(s) ? '' : s.status === 'ready' ? 'どこでもいいので、1つ開いてみましょう(最初の1手は安全です)' : flagMode ? '旗モード:タップで旗を立てる・はずす' : '';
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
  if (s.status === 'won') {
    const extra = newBest ? '<br>ベスト記録を更新しました!' : '';
    showMsg(`<strong style="font-size:1.3rem">クリア! おめでとうございます</strong><br>${fmt(s.seconds)} でした${extra}<br><button type="button" data-act="again">もう一度あそぶ</button>`);
  } else {
    showMsg('<strong style="font-size:1.3rem">地雷を開いてしまいました</strong><br>地雷の場所を表示しています<br><button type="button" data-act="again">もう一度あそぶ</button>');
  }
}

function startTimer() {
  clearInterval(tick);
  if (s.status !== 'playing') return;
  tick = setInterval(() => {
    if (document.hidden || s.status !== 'playing') return;
    s.seconds++;
    $('st-time').textContent = fmt(s.seconds);
    save();
  }, 1000);
}

function afterMove() {
  if (E.isOver(s)) {
    clearInterval(tick);
    if (s.status === 'won' && (!best[level] || s.seconds < best[level])) {
      best[level] = Math.max(1, s.seconds);
      newBest = true;
    }
    paint();
    showEnd();
  } else {
    startTimer();
    paint();
  }
  save();
}

function act(i, forceFlag = false) {
  cursor = i;
  if (E.isOver(s)) return;
  let changed;
  if (forceFlag || flagMode) changed = E.toggleFlag(s, i);
  else if (s.open[i]) changed = E.chord(s, i);
  else changed = E.reveal(s, i);
  if (changed) afterMove();
  else paint();
}

function newGame(lv = level) {
  clearInterval(tick);
  level = lv;
  s = E.newGame(lv);
  newBest = false;
  cursor = 0;
  hideMsg();
  build();
  paint();
  save();
}

const started = () => s.status === 'playing';

boardEl.addEventListener('click', (e) => {
  const c = e.target.closest('.mn-cell');
  if (c) act(Number(c.dataset.i));
});
boardEl.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const c = e.target.closest('.mn-cell');
  if (c) act(Number(c.dataset.i), true);
});
boardEl.addEventListener('keydown', (e) => {
  const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
  if (d) {
    e.preventDefault();
    const r = Math.floor(cursor / s.w) + d[0];
    const c = (cursor % s.w) + d[1];
    if (r >= 0 && r < s.h && c >= 0 && c < s.w) cursor = r * s.w + c;
    paint();
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    act(cursor);
  } else if (e.key === 'f' || e.key === 'F') {
    e.preventDefault();
    act(cursor, true);
  }
});
$('btn-flag').addEventListener('click', () => {
  flagMode = !flagMode;
  paint();
});
$('btn-new').addEventListener('click', () => {
  if (started() && !confirm('いまのゲームをやめて、新しく始めますか?')) return;
  newGame();
});
$('msg').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="again"]')) newGame();
});
document.querySelectorAll('[data-level]').forEach((b) =>
  b.addEventListener('click', () => {
    if (b.dataset.level === level) return;
    if (started() && !confirm('むずかしさを変えると、新しいゲームが始まります。よろしいですか?')) return;
    newGame(b.dataset.level);
  })
);
window.addEventListener('pagehide', save);

const saved = load();
if (saved) {
  level = saved.level;
  s = saved.game;
  best = saved.best;
  build();
  paint();
  if (E.isOver(s)) showEnd();
  else startTimer();
} else {
  build();
  paint();
}
