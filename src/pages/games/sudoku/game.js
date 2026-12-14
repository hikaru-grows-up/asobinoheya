import { LEVELS, generate, PEERS, isPeer } from './engine.js';

const STORE_KEY = 'asobinoheya.sudoku.v1';
const OPT_KEY = 'asobinoheya.sudoku.opts.v1';

const $ = (id) => document.getElementById(id);
const boardEl = $('sd-board');
const padEl = $('sd-pad');
const messageEl = $('sd-message');
const noteBtn = $('sd-note');
const errorsChk = $('sd-errors');

let state = null; // { level, puzzle, solution, cells, notes, sel, seconds, hints, done }
let undoStack = [];
let noteMode = false;
let opts = { showErrors: true };

// ---------- 保存と読み込み ----------
function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    const ok = (a) => Array.isArray(a) && a.length === 81;
    if (s && LEVELS[s.level] && ok(s.puzzle) && ok(s.solution) && ok(s.cells) && ok(s.notes)) return s;
  } catch {
    /* 読めなければ新しく始める */
  }
  return null;
}

function loadOpts() {
  try {
    const o = JSON.parse(localStorage.getItem(OPT_KEY));
    if (o && typeof o.showErrors === 'boolean') opts = o;
  } catch {
    /* 初期設定を使う */
  }
}

function saveOpts() {
  try {
    localStorage.setItem(OPT_KEY, JSON.stringify(opts));
  } catch {
    /* 何もしない */
  }
}

// ---------- 画面の部品 ----------
const cellEls = [];
for (let i = 0; i < 81; i++) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'sd-cell';
  b.dataset.i = String(i);
  boardEl.appendChild(b);
  cellEls.push(b);
}

const padBtns = [];
for (let d = 1; d <= 9; d++) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'sd-padbtn';
  b.dataset.d = String(d);
  padEl.appendChild(b);
  padBtns.push(b);
}

function notesHtml(mask) {
  let h = '<span class="notes">';
  for (let d = 1; d <= 9; d++) h += `<span>${mask & (1 << (d - 1)) ? d : ''}</span>`;
  return h + '</span>';
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function render() {
  const selVal = state.sel >= 0 ? state.cells[state.sel] : 0;
  const counts = new Array(10).fill(0);

  for (let i = 0; i < 81; i++) {
    const v = state.cells[i];
    if (v) counts[v]++;
    const el = cellEls[i];

    let cls = 'sd-cell';
    if (state.puzzle[i]) cls += ' given';
    if (i === state.sel) cls += ' selected';
    else if (state.sel >= 0 && isPeer(state.sel, i)) cls += ' peer';
    if (selVal && v === selVal) cls += ' same';
    if (v && !state.puzzle[i] && opts.showErrors && v !== state.solution[i]) cls += ' error';
    el.className = cls;

    if (v) el.textContent = String(v);
    else if (state.notes[i]) el.innerHTML = notesHtml(state.notes[i]);
    else el.textContent = '';

    el.setAttribute('aria-label', `${Math.floor(i / 9) + 1}行${(i % 9) + 1}列 ` + (v ? `${v}` : '空欄'));
  }

  padBtns.forEach((b, k) => {
    const d = k + 1;
    const rest = 9 - counts[d];
    b.innerHTML = `<span class="big">${d}</span><span class="rest">のこり${Math.max(rest, 0)}</span>`;
    b.disabled = rest <= 0 || state.done;
  });

  document.querySelectorAll('[data-level]').forEach((b) => {
    b.classList.toggle('active', b.dataset.level === state.level);
  });
  $('sd-level').textContent = LEVELS[state.level].label;
  updateStatus();
  noteBtn.classList.toggle('on', noteMode);
  noteBtn.setAttribute('aria-pressed', String(noteMode));
  $('sd-undo').disabled = undoStack.length === 0 || state.done;
}

function updateStatus() {
  $('sd-time').textContent = fmtTime(state.seconds);
  $('sd-hints').textContent = `ヒント ${state.hints}回`;
}

function showMessage(html) {
  messageEl.innerHTML = html;
  messageEl.hidden = false;
}

function hideMessage() {
  messageEl.hidden = true;
  messageEl.innerHTML = '';
}

// ---------- ゲームの操作 ----------
function newGame(level) {
  const { puzzle, solution } = generate(level);
  state = {
    level,
    puzzle,
    solution,
    cells: puzzle.slice(),
    notes: new Array(81).fill(0),
    sel: -1,
    seconds: 0,
    hints: 0,
    done: false,
  };
  undoStack = [];
  hideMessage();
  save();
  render();
}

function pushUndo() {
  undoStack.push({ cells: state.cells.slice(), notes: state.notes.slice() });
  if (undoStack.length > 300) undoStack.shift();
}

function canEdit() {
  return state && !state.done && state.sel >= 0 && !state.puzzle[state.sel];
}

function clearPeerNotes(i, d) {
  const bit = ~(1 << (d - 1));
  for (const p of PEERS[i]) state.notes[p] &= bit;
}

function afterChange() {
  checkDone();
  save();
  render();
}

function checkDone() {
  const filled = state.cells.every((v) => v);
  if (!filled) {
    if (!state.done) hideMessage();
    return;
  }
  if (state.cells.every((v, i) => v === state.solution[i])) {
    state.done = true;
    showMessage(
      `<strong>クリア！おめでとうございます 🎉</strong><br>` +
        `タイム ${fmtTime(state.seconds)} / ヒント ${state.hints}回<br>` +
        `<button type="button" id="sd-again">もう1問あそぶ(${LEVELS[state.level].label})</button>`
    );
  } else {
    showMessage('すべて埋まりましたが、どこかにまちがいがあります。「まちがいを赤く表示する」をオンにすると探しやすくなります。');
  }
}

function inputDigit(d) {
  if (!canEdit()) return;
  const i = state.sel;
  if (noteMode) {
    if (state.cells[i]) return;
    pushUndo();
    state.notes[i] ^= 1 << (d - 1);
  } else {
    pushUndo();
    if (state.cells[i] === d) {
      state.cells[i] = 0;
    } else {
      state.cells[i] = d;
      state.notes[i] = 0;
      clearPeerNotes(i, d);
    }
  }
  afterChange();
}

function erase() {
  if (!canEdit()) return;
  const i = state.sel;
  if (!state.cells[i] && !state.notes[i]) return;
  pushUndo();
  state.cells[i] = 0;
  state.notes[i] = 0;
  afterChange();
}

function undo() {
  if (!state || state.done || undoStack.length === 0) return;
  const prev = undoStack.pop();
  state.cells = prev.cells;
  state.notes = prev.notes;
  hideMessage();
  save();
  render();
}

function hint() {
  if (!state || state.done) return;
  const bad = (k) => !state.puzzle[k] && state.cells[k] !== state.solution[k];
  let i = state.sel;
  if (i < 0 || !bad(i)) {
    const list = [];
    for (let k = 0; k < 81; k++) if (bad(k)) list.push(k);
    if (list.length === 0) return;
    i = list.find((k) => state.cells[k] === 0);
    if (i === undefined) i = list[0];
  }
  pushUndo();
  state.cells[i] = state.solution[i];
  state.notes[i] = 0;
  clearPeerNotes(i, state.solution[i]);
  state.sel = i;
  state.hints++;
  afterChange();
}

function moveSel(dr, dc) {
  if (!state) return;
  if (state.sel < 0) {
    state.sel = 40;
  } else {
    const r = Math.min(8, Math.max(0, Math.floor(state.sel / 9) + dr));
    const c = Math.min(8, Math.max(0, (state.sel % 9) + dc));
    state.sel = r * 9 + c;
  }
  render();
}

function requestNewGame(level) {
  const progress = state && !state.done && state.cells.some((v, i) => v && !state.puzzle[i]);
  if (progress && !confirm('いまのゲームをやめて、あたらしいゲームをはじめますか?')) return;
  newGame(level);
}

// ---------- イベント ----------
boardEl.addEventListener('click', (e) => {
  const t = e.target.closest('.sd-cell');
  if (!t) return;
  state.sel = Number(t.dataset.i);
  render();
});

padEl.addEventListener('click', (e) => {
  const t = e.target.closest('.sd-padbtn');
  if (t) inputDigit(Number(t.dataset.d));
});

document.querySelectorAll('[data-level]').forEach((b) => {
  b.addEventListener('click', () => requestNewGame(b.dataset.level));
});

noteBtn.addEventListener('click', () => {
  noteMode = !noteMode;
  render();
});
$('sd-erase').addEventListener('click', erase);
$('sd-undo').addEventListener('click', undo);
$('sd-hint').addEventListener('click', hint);

errorsChk.addEventListener('change', () => {
  opts.showErrors = errorsChk.checked;
  saveOpts();
  render();
});

messageEl.addEventListener('click', (e) => {
  if (e.target.id === 'sd-again') newGame(state.level);
});

document.addEventListener('keydown', (e) => {
  if (!state || e.target.tagName === 'INPUT') return;
  if (e.ctrlKey || e.metaKey) {
    if (e.key === 'z') {
      e.preventDefault();
      undo();
    }
    return;
  }
  if (/^[1-9]$/.test(e.key)) {
    inputDigit(Number(e.key));
  } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
    erase();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    moveSel(-1, 0);
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    moveSel(1, 0);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    moveSel(0, -1);
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    moveSel(0, 1);
  } else if (e.key === 'n' || e.key === 'N') {
    noteMode = !noteMode;
    render();
  }
});

// タブが見えている間だけ時間を数える
setInterval(() => {
  if (!state || state.done || document.hidden) return;
  state.seconds++;
  updateStatus();
  if (state.seconds % 10 === 0) save();
}, 1000);

window.addEventListener('pagehide', () => state && save());

// ---------- 開始 ----------
loadOpts();
errorsChk.checked = opts.showErrors;
state = loadState();
if (state && !state.done) {
  render();
} else {
  newGame('easy');
}
