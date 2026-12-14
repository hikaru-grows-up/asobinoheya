import { cardEl, slotEl, fitTable, enableDrag, fmtTime } from '/assets/js/cards.js';
import * as E from './engine.js';

const KEY = 'asobinoheya.solitaire.v1';
const $ = (id) => document.getElementById(id);
const table = $('table');
const pileEls = {};

let state = null;
let undoStack = [];
let seconds = 0;
let drawSetting = 1;
let dim = { cw: 60, ch: 85, gap: 6 };
let auto = false;

// ---------- 保存 ----------
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ state, seconds, drawSetting }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && o.state && Array.isArray(o.state.tableau) && o.state.tableau.length === 7) return o;
  } catch {
    /* 読めなければ新しく始める */
  }
  return null;
}

// ---------- 画面の部品を作る ----------
function buildPiles() {
  const top = $('row-top');
  const tab = $('row-tab');
  ['stock', 'waste', null, 'f0', 'f1', 'f2', 'f3'].forEach((id) => {
    const d = document.createElement('div');
    d.className = 'pile';
    if (id) {
      d.dataset.pileId = id;
      if (id[0] === 'f') d.dataset.drop = id;
      pileEls[id] = d;
    }
    top.appendChild(d);
  });
  for (let i = 0; i < 7; i++) {
    const d = document.createElement('div');
    d.className = 'pile';
    d.dataset.pileId = 't' + i;
    d.dataset.drop = 't' + i;
    pileEls['t' + i] = d;
    tab.appendChild(d);
  }
}

function layout() {
  dim = fitTable(table, 7);
}

function render() {
  const { cw, ch } = dim;
  const upOff = Math.round(ch * 0.28);
  const downOff = Math.round(ch * 0.13);

  const st = pileEls.stock;
  st.replaceChildren();
  if (state.stock.length) {
    st.appendChild(cardEl({ up: false }, 'stock', state.stock.length - 1, 0, 0));
    const b = document.createElement('span');
    b.className = 'badge';
    b.textContent = String(state.stock.length);
    st.appendChild(b);
  } else {
    st.appendChild(slotEl('↻'));
  }

  const w = pileEls.waste;
  w.replaceChildren(slotEl(''));
  const show = Math.min(state.drawCount === 3 ? 3 : 1, state.waste.length);
  for (let k = 0; k < show; k++) {
    const idx = state.waste.length - show + k;
    w.appendChild(cardEl(state.waste[idx], 'waste', idx, Math.round(k * cw * 0.32), 0));
  }

  for (let i = 0; i < 4; i++) {
    const f = pileEls['f' + i];
    const p = state.foundations[i];
    f.replaceChildren(slotEl('A'));
    if (p.length) f.appendChild(cardEl(p[p.length - 1], 'f' + i, p.length - 1, 0, 0));
  }

  for (let i = 0; i < 7; i++) {
    const t = pileEls['t' + i];
    const p = state.tableau[i];
    t.replaceChildren(slotEl('K'));
    let y = 0;
    let lastTop = 0;
    p.forEach((c, idx) => {
      t.appendChild(cardEl(c, 't' + i, idx, 0, y));
      lastTop = y;
      y += c.up ? upOff : downOff;
    });
    t.style.height = lastTop + ch + 'px';
  }

  $('st-moves').textContent = String(state.moves);
  $('st-time').textContent = fmtTime(seconds);
  $('btn-undo').disabled = undoStack.length === 0 || auto || state.done;
  document.querySelectorAll('[data-draw]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.draw) === drawSetting);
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
  state = E.newGame(drawSetting);
  undoStack = [];
  seconds = 0;
  auto = false;
  hideMsg();
  save();
  layout();
  render();
}

function act(fn) {
  if (auto || state.done) return false;
  const before = JSON.stringify(state);
  if (!fn()) return false;
  undoStack.push(before);
  if (undoStack.length > 300) undoStack.shift();
  hideMsg();
  afterAction();
  return true;
}

function afterAction() {
  save();
  render();
  if (state.done) onWin();
  else if (E.autoFinishable(state)) startAuto();
}

function startAuto() {
  if (auto) return;
  auto = true;
  const timer = setInterval(() => {
    const moved = E.autoStep(state);
    if (moved) render();
    if (!moved || state.done) {
      clearInterval(timer);
      auto = false;
      save();
      render();
      if (state.done) onWin();
    }
  }, 110);
}

function shake(pile, index) {
  const el = table.querySelector(`.card[data-pile="${pile}"][data-index="${index}"]`);
  if (!el) return;
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 320);
}

function hint() {
  if (auto || state.done) return;
  const h = E.findHint(state);
  document.querySelectorAll('.hint').forEach((e) => e.classList.remove('hint'));
  if (!h) {
    showMsg('動かせるカードが見つかりません。「1つ戻す」か「新しいゲーム」を試してみてください。');
    return;
  }
  const marks = [];
  if (h.draw) {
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
    if (auto || state.done || pile === 'stock') return 0;
    const p = E.pileOf(state, pile);
    const c = p[index];
    if (!c || !c.up) return 0;
    if (pile[0] === 't') return p.length - index;
    return index === p.length - 1 ? 1 : 0;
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
$('btn-new').addEventListener('click', () => {
  if (hasProgress() && !confirm('いまのゲームをやめて、新しいゲームをはじめますか?')) return;
  newGame();
});
$('btn-undo').addEventListener('click', () => {
  if (auto || state.done || !undoStack.length) return;
  state = JSON.parse(undoStack.pop());
  hideMsg();
  save();
  render();
});
$('btn-hint').addEventListener('click', hint);

document.querySelectorAll('[data-draw]').forEach((b) => {
  b.addEventListener('click', () => {
    const v = Number(b.dataset.draw);
    if (v === drawSetting) return;
    if (hasProgress() && !confirm('めくる枚数を変えると、新しいゲームになります。よろしいですか?')) return;
    drawSetting = v;
    newGame();
  });
});

$('msg').addEventListener('click', (e) => {
  if (e.target.id === 'again') newGame();
});

buildPiles();
pileEls.stock.addEventListener('click', () => {
  act(() => E.draw(state));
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
  drawSetting = saved.drawSetting === 3 ? 3 : 1;
  layout();
  render();
  if (E.autoFinishable(state)) startAuto();
} else {
  if (saved) drawSetting = saved.drawSetting === 3 ? 3 : 1;
  newGame();
}
