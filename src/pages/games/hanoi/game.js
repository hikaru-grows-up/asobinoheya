import * as E from './engine.js';

const KEY = 'asobinoheya.hanoi.v1';
const $ = (id) => document.getElementById(id);
const pegEls = [...document.querySelectorAll('.hn-peg')];

let s = E.newGame(4);
let best = { 3: 0, 4: 0, 5: 0, 6: 0 }; // いちばん少なかった手数(0 = まだ記録なし)
let sel = -1; // 持ち上げている円盤がある棒(なければ -1)
let newBest = false;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ n: s.n, pegs: s.pegs, moves: s.moves, history: s.history, best }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (!E.valid(o)) return null;
    const b = {};
    for (const n of E.SIZES) b[n] = o.best && Number.isInteger(o.best[n]) && o.best[n] > 0 ? o.best[n] : 0;
    return { game: { n: o.n, pegs: o.pegs, moves: o.moves, history: o.history }, best: b };
  } catch {
    return null;
  }
}

const NAMES = ['左', '真ん中', '右'];
const COLORS = ['#ef476f', '#f78c6b', '#ffd166', '#06d6a0', '#118ab2', '#7b5ea7'];

function paint() {
  pegEls.forEach((el, p) => {
    const disks = s.pegs[p];
    el.classList.toggle('sel', sel === p);
    el.querySelector('.hn-disks').replaceChildren(
      ...disks.map((d, i) => {
        const x = document.createElement('span');
        x.className = 'hn-disk' + (sel === p && i === disks.length - 1 ? ' lift' : '');
        x.style.width = `${28 + (d / s.n) * 66}%`;
        x.style.background = COLORS[(d - 1) % COLORS.length];
        x.dataset.size = String(d);
        return x;
      })
    );
    const top = disks.length ? `いちばん上は${disks[disks.length - 1]}番目に小さい円盤` : '円盤なし';
    el.setAttribute('aria-label', `${NAMES[p]}の棒。円盤${disks.length}枚。${top}${sel === p ? '。持ち上げ中' : ''}`);
  });
  $('st-moves').textContent = String(s.moves);
  $('st-min').textContent = String(E.minMoves(s.n));
  $('st-best').textContent = best[s.n] ? String(best[s.n]) : '―';
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', Number(b.dataset.level) === s.n));
  $('btn-undo').disabled = s.history.length === 0;
  $('status').textContent = E.isWon(s) ? '' : sel >= 0 ? `${NAMES[sel]}の円盤を持ち上げ中。動かす先の棒を選んでください` : '動かしたい円盤がある棒を選んでください';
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
  const min = E.minMoves(s.n);
  const rate = s.moves === min ? '最短の手数でクリア!' : `最短は ${min} 手です`;
  const extra = newBest ? '<br>ベスト記録を更新しました!' : '';
  showMsg(`<strong style="font-size:1.3rem">クリア! おめでとうございます</strong><br>${s.moves} 手でした(${rate})${extra}<br><button type="button" data-act="again">もう一度あそぶ</button>`);
}

function tapPeg(p) {
  if (E.isWon(s)) return;
  if (sel < 0) {
    if (s.pegs[p].length) sel = p; // 円盤のある棒だけ選べる
  } else if (sel === p) {
    sel = -1; // 同じ棒をもう一度で、持ち上げをやめる
  } else if (E.canMove(s.pegs, sel, p)) {
    E.move(s, sel, p);
    sel = -1;
    if (E.isWon(s)) {
      if (!best[s.n] || s.moves < best[s.n]) {
        best[s.n] = s.moves;
        newBest = true;
      }
      paint();
      showEnd();
      save();
      return;
    }
    hideMsg();
    save();
  } else {
    flash(p); // 動かせない棒
    return;
  }
  paint();
}

function flash(p) {
  const el = pegEls[p];
  el.classList.add('no');
  setTimeout(() => el.classList.remove('no'), 350);
  $('status').textContent = '大きい円盤は、小さい円盤の上には置けません';
}

function newGame(n = s.n) {
  s = E.newGame(n);
  sel = -1;
  newBest = false;
  hideMsg();
  paint();
  save();
}

pegEls.forEach((el, p) => el.addEventListener('click', () => tapPeg(p)));
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, select, textarea')) return;
  const p = { '1': 0, '2': 1, '3': 2 }[e.key];
  if (p !== undefined && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    tapPeg(p);
  }
});
$('btn-undo').addEventListener('click', () => {
  if (!E.undo(s)) return;
  sel = -1;
  hideMsg();
  paint();
  save();
});
$('btn-new').addEventListener('click', () => {
  if (s.moves > 0 && !E.isWon(s) && !confirm('いまのゲームをやめて、新しく始めますか?')) return;
  newGame();
});
$('msg').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="again"]')) newGame();
});
document.querySelectorAll('[data-level]').forEach((b) =>
  b.addEventListener('click', () => {
    const n = Number(b.dataset.level);
    if (n === s.n) return;
    if (s.moves > 0 && !E.isWon(s) && !confirm('円盤の数を変えると、新しいゲームが始まります。よろしいですか?')) return;
    newGame(n);
  })
);
window.addEventListener('pagehide', save);

const saved = load();
if (saved) {
  s = saved.game;
  best = saved.best;
}
paint();
if (E.isWon(s)) showEnd();
