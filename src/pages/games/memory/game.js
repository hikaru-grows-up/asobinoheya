import * as E from './engine.js';

const KEY = 'asobinoheya.memory.v1';
const $ = (id) => document.getElementById(id);
const gridEl = $('grid');

let g = null;
let level = 'easy';
let sec = 0;
let best = {};
let timerId = null;
let missTimer = null;
let cardEls = [];

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ g, level, sec, best }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && o.best && typeof o.best === 'object') best = o.best;
    if (o && o.g && Array.isArray(o.g.deck) && o.g.deck.length === o.g.state.length && E.LEVELS[o.g.level]) return o;
  } catch {
    /* 読めなければ新しく始める */
  }
  return null;
}

function colsFor(lv) {
  const narrow = window.matchMedia('(max-width: 640px)').matches;
  return { easy: narrow ? 3 : 4, normal: narrow ? 4 : 5, hard: narrow ? 5 : 6 }[lv];
}

function build() {
  gridEl.replaceChildren();
  gridEl.style.setProperty('--cols', String(colsFor(g.level)));
  cardEls = g.deck.map((sym, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mm-card';
    b.dataset.i = String(i);
    b.dataset.face = E.SYMBOLS[sym][0];
    gridEl.appendChild(b);
    return b;
  });
}

function paint() {
  g.state.forEach((s, i) => {
    const el = cardEls[i];
    el.classList.toggle('up', s === 1);
    el.classList.toggle('done', s === 2);
    el.classList.toggle('miss', !!g.pending && g.pending.includes(i));
    el.setAttribute('aria-label', s === 0 ? `カード${i + 1}(裏)` : `カード${i + 1}:${E.SYMBOLS[g.deck[i]][1]}`);
  });
  $('st-moves').textContent = String(g.moves);
  $('st-left').textContent = `${g.pairsLeft}組`;
  $('st-time').textContent = fmt(sec);
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', b.dataset.level === g.level));
  const bv = best[g.level];
  $('best').textContent = bv ? `この難易度のベスト:${bv.moves}回(${fmt(bv.sec)})` : '';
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
    if (!document.hidden && g && !E.isWon(g)) {
      sec++;
      $('st-time').textContent = fmt(sec);
      if (sec % 5 === 0) save();
    }
  }, 1000);
}

function newGame(lv) {
  clearTimeout(missTimer);
  level = lv;
  g = E.newGame(lv);
  sec = 0;
  hideMsg();
  build();
  paint();
  save();
}

function settleMiss() {
  clearTimeout(missTimer);
  E.resolve(g);
  paint();
  save();
}

function onCard(i) {
  if (!g || E.isWon(g)) return;
  if (g.pending) settleMiss(); // 次を急ぐときは、はずれた2枚をすぐ戻す
  const r = E.flip(g, i);
  if (r === 'ignore') return;
  paint();
  if (r === 'match') {
    cardEls[i].classList.add('pop');
    if (E.isWon(g)) return win();
  } else if (r === 'miss') {
    missTimer = setTimeout(settleMiss, 1300);
  }
  save();
}

function win() {
  const prev = best[g.level];
  const isBest = !prev || g.moves < prev.moves || (g.moves === prev.moves && sec < prev.sec);
  if (isBest) best[g.level] = { moves: g.moves, sec };
  paint();
  save();
  showMsg(
    `<strong style="font-size:1.3rem">クリア! おめでとうございます</strong><br>` +
      `めくった回数 ${g.moves}回 / 時間 ${fmt(sec)}${isBest ? '<br>ベスト記録です!' : ''}<br>` +
      `<button type="button" data-act="again">もう一度あそぶ</button>`
  );
}

gridEl.addEventListener('click', (e) => {
  const b = e.target.closest('.mm-card');
  if (b) onCard(Number(b.dataset.i));
});
$('msg').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="again"]')) newGame(g.level);
});
$('btn-new').addEventListener('click', () => newGame(g.level));
document.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => newGame(b.dataset.level)));
window.addEventListener('pagehide', save);

// 画面の幅が変わったら、列の数を作り直す
let lastNarrow = window.matchMedia('(max-width: 640px)').matches;
window.addEventListener('resize', () => {
  const n = window.matchMedia('(max-width: 640px)').matches;
  if (n !== lastNarrow && g) {
    lastNarrow = n;
    build();
    paint();
  }
});

const saved = load();
if (saved) {
  g = saved.g;
  level = saved.level;
  sec = saved.sec || 0;
  if (g.pending) E.resolve(g); // 閉じたときに、はずれた2枚が見えていたら戻す
  build();
  paint();
  if (E.isWon(g)) showMsg('<strong>クリア済みです。</strong><br><button type="button" data-act="again">もう一度あそぶ</button>');
} else {
  newGame('easy');
}
startTimer();
