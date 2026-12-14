import { cardEl, slotEl, fitTable, enableDrag, fmtTime } from '/assets/js/cards.js';
import * as E from './engine.js';

const KEY = 'asobinoheya.spider.v1';
const $ = (id) => document.getElementById(id);
const table = $('table');
const pileEls = {};

let state = null;
let undoStack = [];
let seconds = 0;
let suitSetting = 1;
let dim = { cw: 30, ch: 42, gap: 4 };

// ---------- 保存 ----------
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ state, seconds, suitSetting }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && o.state && Array.isArray(o.state.cols) && o.state.cols.length === 10) return o;
  } catch {
    /* 読めなければ新しく始める */
  }
  return null;
}

// ---------- 画面の部品 ----------
function buildPiles() {
  const top = $('row-top');
  const tab = $('row-tab');
  // 上の段: 山札 / すき間 / 完成した8組の置き場
  const ids = ['stock', null, 'd0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7'];
  ids.forEach((id) => {
    const d = document.createElement('div');
    d.className = 'pile';
    if (id) {
      d.dataset.pileId = id;
      pileEls[id] = d;
    }
    top.appendChild(d);
  });
  for (let i = 0; i < 10; i++) {
    const d = document.createElement('div');
    d.className = 'pile';
    d.dataset.pileId = 'c' + i;
    d.dataset.drop = 'c' + i;
    pileEls['c' + i] = d;
    tab.appendChild(d);
  }
}

function layout() {
  dim = fitTable(table, 10, 84, 4);
}

function render() {
  const { ch } = dim;
  const upOff = Math.max(14, Math.round(ch * 0.3));
  const downOff = Math.max(6, Math.round(ch * 0.12));

  const st = pileEls.stock;
  st.replaceChildren();
  const deals = Math.ceil(state.stock.length / 10);
  if (deals > 0) {
    st.appendChild(cardEl({ up: false }, 'stock', 0, 0, 0));
    const b = document.createElement('span');
    b.className = 'badge';
    b.textContent = String(deals);
    st.appendChild(b);
  } else {
    st.appendChild(slotEl(''));
  }

  for (let i = 0; i < 8; i++) {
    const d = pileEls['d' + i];
    d.replaceChildren(slotEl(''));
    if (i < state.completed.length) d.appendChild(cardEl({ s: state.completed[i], r: 13, up: true }, 'done', i, 0, 0));
  }

  for (let i = 0; i < 10; i++) {
    const t = pileEls['c' + i];
    const p = state.cols[i];
    t.replaceChildren(slotEl(''));
    let y = 0;
    let lastTop = 0;
    p.forEach((c, idx) => {
      t.appendChild(cardEl(c, 'c' + i, idx, 0, y));
      lastTop = y;
      y += c.up ? upOff : downOff;
    });
    if (p.length) t.lastElementChild.classList.add('top-card');
    t.style.height = lastTop + ch + 'px';
  }

  $('st-moves').textContent = String(state.moves);
  $('st-time').textContent = fmtTime(seconds);
  $('st-done').textContent = `${state.completed.length}/8`;
  $('btn-undo').disabled = undoStack.length === 0 || state.done;
  document.querySelectorAll('[data-suits]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.suits) === suitSetting);
  });
}

// ---------- メッセージ ----------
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

function onWin() {
  showMsg(
    `<strong>クリア！おめでとうございます 🎉</strong><br>手数 ${state.moves}手 / タイム ${fmtTime(seconds)}<br>` +
      `<button type="button" id="again">もう1回あそぶ</button>`
  );
}

// ---------- 操作 ----------
function newGame() {
  state = E.newGame(suitSetting);
  undoStack = [];
  seconds = 0;
  hideMsg();
  save();
  layout();
  render();
}

function act(fn) {
  if (state.done) return false;
  const before = JSON.stringify(state);
  if (!fn()) return false;
  undoStack.push(before);
  if (undoStack.length > 300) undoStack.shift();
  hideMsg();
  save();
  render();
  if (state.done) onWin();
  return true;
}

function shake(pile, index) {
  const el = table.querySelector(`.card[data-pile="${pile}"][data-index="${index}"]`);
  if (!el) return;
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 320);
}

function hint() {
  if (state.done) return;
  const h = E.findHint(state);
  document.querySelectorAll('.hint').forEach((e) => e.classList.remove('hint'));
  if (!h) {
    showMsg('動かせるカードが見つかりません。「1つ戻す」か「新しいゲーム」を試してみてください。');
    return;
  }
  const marks = [];
  if (h.deal) {
    marks.push(pileEls.stock);
  } else {
    const c = table.querySelector(`.card[data-pile="${h.from}"][data-index="${h.index}"]`);
    if (c) marks.push(c);
    marks.push(pileEls[h.to]);
  }
  marks.forEach((e) => e.classList.add('hint'));
  setTimeout(() => marks.forEach((e) => e.classList.remove('hint')), 1800);
}

function hasProgress() {
  return state && !state.done && state.moves > 0;
}

enableDrag(table, {
  pick(pile, index) {
    if (state.done || pile[0] !== 'c') return 0;
    const col = E.colOf(state, pile);
    return E.isRun(col, index) ? col.length - index : 0;
  },
  drop(pile, index, to) {
    act(() => E.move(state, pile, index, to));
  },
  tap(pile, index) {
    const to = E.bestDestination(state, pile, index);
    if (to) act(() => E.move(state, pile, index, to));
    else shake(pile, index);
  },
});

// ---------- イベント ----------
buildPiles();

pileEls.stock.addEventListener('click', () => {
  if (state.done) return;
  const d = E.canDeal(state);
  if (!d.ok) {
    showMsg(d.reason);
    return;
  }
  act(() => E.deal(state));
});

$('btn-new').addEventListener('click', () => {
  if (hasProgress() && !confirm('いまのゲームをやめて、新しいゲームをはじめますか?')) return;
  newGame();
});
$('btn-undo').addEventListener('click', () => {
  if (state.done || !undoStack.length) return;
  state = JSON.parse(undoStack.pop());
  hideMsg();
  save();
  render();
});
$('btn-hint').addEventListener('click', hint);

document.querySelectorAll('[data-suits]').forEach((b) => {
  b.addEventListener('click', () => {
    const v = Number(b.dataset.suits);
    if (v === suitSetting) return;
    if (hasProgress() && !confirm('マークの数を変えると、新しいゲームになります。よろしいですか?')) return;
    suitSetting = v;
    newGame();
  });
});

$('msg').addEventListener('click', (e) => {
  if (e.target.id === 'again') newGame();
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    layout();
    render();
  }, 120);
});

setInterval(() => {
  if (!state || state.done || document.hidden) return;
  seconds++;
  $('st-time').textContent = fmtTime(seconds);
  if (seconds % 10 === 0) save();
}, 1000);
window.addEventListener('pagehide', () => state && save());

// ---------- 開始 ----------
const saved = load();
if (saved && !saved.state.done) {
  state = saved.state;
  seconds = saved.seconds || 0;
  suitSetting = [1, 2, 4].includes(saved.suitSetting) ? saved.suitSetting : 1;
  layout();
  render();
} else {
  if (saved && [1, 2, 4].includes(saved.suitSetting)) suitSetting = saved.suitSetting;
  newGame();
}
