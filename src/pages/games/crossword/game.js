import * as E from './engine.js';

const KEY = 'asobinoheya.crossword.v1';
const $ = (id) => document.getElementById(id);
const gridEl = $('grid');

let p = null; // 盤面
let entries = []; // 入力した文字
let hinted = []; // ヒントで出した文字か
let wrong = new Set(); // 答え合わせで見つかった、まちがいのマス
let sel = -1;
let dir = 'a';
let level = 'easy';
let hintCount = 0;
let cellEls = [];

// ---------- 保存 ----------
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ p, entries, hinted, sel, dir, level, hintCount }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && o.p && Array.isArray(o.p.cells) && o.p.cells.length === o.p.rows * o.p.cols && Array.isArray(o.entries)) return o;
  } catch {
    /* 読めなければ新しく始める */
  }
  return null;
}

// ---------- 画面 ----------
function buildGrid() {
  gridEl.replaceChildren();
  gridEl.style.gridTemplateColumns = `repeat(${p.cols}, var(--cs))`;
  cellEls = p.cells.map((ch, i) => {
    const el = document.createElement('div');
    if (ch === null) {
      el.className = 'cw-block';
    } else {
      el.className = 'cw-cell';
      el.dataset.i = String(i);
      if (p.nums[i]) {
        const n = document.createElement('span');
        n.className = 'cw-num';
        n.textContent = String(p.nums[i]);
        el.appendChild(n);
      }
      const t = document.createElement('span');
      t.className = 'cw-ch';
      el.appendChild(t);
    }
    gridEl.appendChild(el);
    return ch === null ? null : el;
  });
}

function fit() {
  const avail = Math.min(gridEl.parentElement.clientWidth, 560) - 20;
  const cs = Math.max(26, Math.min(46, Math.floor((avail - 2 * (p.cols - 1)) / p.cols)));
  gridEl.style.setProperty('--cs', cs + 'px');
}

function currentWord() {
  return sel >= 0 ? E.wordAt(p, sel, dir) : null;
}

function render() {
  const w = currentWord();
  const inWord = new Set(w ? E.wordCells(p, w) : []);
  cellEls.forEach((el, i) => {
    if (!el) return;
    el.classList.toggle('cur', i === sel);
    el.classList.toggle('inword', inWord.has(i) && i !== sel);
    el.classList.toggle('hinted', !!hinted[i]);
    el.classList.toggle('wrong', wrong.has(i));
    el.querySelector('.cw-ch').textContent = entries[i] || '';
  });
  const bar = $('clue-bar');
  if (w) {
    bar.innerHTML = '';
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = `${w.num} ${w.dir === 'a' ? 'よこ' : 'たて'}`;
    bar.append(tag, `${w.clue}(${[...w.word].length}文字)`);
  } else {
    bar.textContent = 'マスをタップして、文字を入れていきましょう。';
  }
  // カギの一覧の強調と、完成した言葉の表示
  document.querySelectorAll('#lists button').forEach((b) => {
    const ww = p.words[Number(b.dataset.w)];
    const cells = E.wordCells(p, ww);
    b.classList.toggle('on', !!w && ww === w);
    b.classList.toggle('done', cells.every((i) => entries[i] === p.cells[i]));
  });
  const st = E.checkEntries(p, entries);
  $('st-fill').textContent = `${st.filled}/${st.total}`;
  $('st-hint').textContent = `${hintCount}回`;
}

function buildLists() {
  for (const d of ['a', 'd']) {
    const ol = $(d === 'a' ? 'list-a' : 'list-d');
    ol.replaceChildren();
    p.words.forEach((w, k) => {
      if (w.dir !== d) return;
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.w = String(k);
      b.innerHTML = '<span class="n"></span><span class="t"></span> <span class="len"></span>';
      b.querySelector('.n').textContent = String(w.num);
      b.querySelector('.t').textContent = w.clue;
      b.querySelector('.len').textContent = `(${[...w.word].length}文字)`;
      li.appendChild(b);
      ol.appendChild(li);
    });
  }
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

function afterChange() {
  wrong = new Set();
  save();
  render();
  const st = E.checkEntries(p, entries);
  if (st.complete) {
    const all = p.words.map((w) => `${w.num}${w.dir === 'a' ? 'よこ' : 'たて'}「${w.word}」`).join('、');
    showMsg(
      `<strong>クリア！おめでとうございます 🎉</strong><br>ヒントを使った回数: ${hintCount}回<br>` +
        `<small>${all}</small><br><button type="button" id="again">もう1問あそぶ</button>`
    );
  } else if (st.filled === st.total) {
    showMsg('すべてのマスが入りましたが、まちがいがあります。「答え合わせ」を押してみましょう。');
  } else {
    hideMsg();
  }
}

// ---------- 操作 ----------
function select(i) {
  if (p.cells[i] === null) return;
  if (i === sel) {
    // もう一度タップしたら、よこ⇔たてを切り替える
    const other = dir === 'a' ? 'd' : 'a';
    if (E.wordAt(p, i, other)) dir = other;
  } else {
    sel = i;
    if (!E.wordAt(p, i, dir)) dir = dir === 'a' ? 'd' : 'a';
  }
  save();
  render();
}

function selectWord(k) {
  const w = p.words[k];
  dir = w.dir;
  const cells = E.wordCells(p, w);
  sel = cells.find((i) => !entries[i]) ?? cells[0];
  save();
  render();
  gridEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function step(delta) {
  const w = currentWord();
  if (!w) return;
  const cells = E.wordCells(p, w);
  const k = cells.indexOf(sel) + delta;
  if (k >= 0 && k < cells.length) sel = cells[k];
}

function typeChar(ch) {
  if (sel < 0) return;
  if (!hinted[sel]) entries[sel] = ch;
  step(1);
  afterChange();
}

function erase() {
  if (sel < 0) return;
  if (entries[sel] && !hinted[sel]) {
    entries[sel] = '';
  } else {
    step(-1);
    if (!hinted[sel]) entries[sel] = '';
  }
  afterChange();
}

function dakuten() {
  if (sel < 0 || !entries[sel] || hinted[sel]) return;
  entries[sel] = E.toggleDakuten(entries[sel]);
  afterChange();
}

function hint() {
  if (sel < 0) {
    showMsg('先に、知りたいマスをタップしてください。');
    return;
  }
  if (entries[sel] === p.cells[sel]) {
    showMsg('そのマスは、もう正しく入っています。');
    return;
  }
  entries[sel] = p.cells[sel];
  hinted[sel] = true;
  hintCount++;
  step(1);
  afterChange();
}

function checkAnswers() {
  const st = E.checkEntries(p, entries);
  wrong = new Set(st.wrong);
  render();
  if (st.complete) afterChange();
  else if (st.wrong.length) showMsg(`まちがいが ${st.wrong.length} か所あります(赤いマス)。`);
  else showMsg('いまのところ、まちがいはありません。この調子です！');
}

function newGame() {
  p = E.newPuzzle(level);
  entries = p.cells.map(() => '');
  hinted = p.cells.map(() => false);
  wrong = new Set();
  hintCount = 0;
  dir = 'a';
  sel = p.cells.findIndex((c) => c !== null);
  if (!E.wordAt(p, sel, dir)) dir = 'd';
  hideMsg();
  buildGrid();
  buildLists();
  fit();
  render();
  save();
}

// ---------- ボタンの組み立て ----------
const PAD = [
  ['わ', 'ん', '', '', ''],
  ['ら', 'り', 'る', 'れ', 'ろ'],
  ['や', '', 'ゆ', '', 'よ'],
  ['ま', 'み', 'む', 'め', 'も'],
  ['は', 'ひ', 'ふ', 'へ', 'ほ'],
  ['な', 'に', 'ぬ', 'ね', 'の'],
  ['た', 'ち', 'つ', 'て', 'と'],
  ['さ', 'し', 'す', 'せ', 'そ'],
  ['か', 'き', 'く', 'け', 'こ'],
  ['あ', 'い', 'う', 'え', 'お'],
];
const pad = $('pad');
for (let r = 0; r < 5; r++) {
  for (const col of PAD) {
    const ch = col[r];
    const b = document.createElement('button');
    b.type = 'button';
    if (ch) {
      b.textContent = ch;
      b.dataset.ch = ch;
    } else {
      b.className = 'gap';
      b.disabled = true;
      b.tabIndex = -1;
    }
    pad.appendChild(b);
  }
}

// ---------- イベント ----------
pad.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-ch]');
  if (b) typeChar(b.dataset.ch);
});
$('btn-dakuten').addEventListener('click', dakuten);
$('btn-erase').addEventListener('click', erase);
$('btn-hint').addEventListener('click', hint);
$('btn-check').addEventListener('click', checkAnswers);
$('btn-new').addEventListener('click', () => {
  const st = E.checkEntries(p, entries);
  if (st.filled > 0 && !st.complete && !confirm('いまの問題をやめて、新しい問題をはじめますか?')) return;
  newGame();
});
$('btn-reveal').addEventListener('click', () => {
  const w = currentWord();
  if (!w) {
    showMsg('先に、知りたい言葉のマスをタップしてください。');
    return;
  }
  if (!confirm('この言葉の答えを表示します。よろしいですか?')) return;
  for (const i of E.wordCells(p, w)) {
    if (entries[i] !== p.cells[i]) hintCount++;
    entries[i] = p.cells[i];
    hinted[i] = true;
  }
  afterChange();
});

gridEl.addEventListener('click', (e) => {
  const el = e.target.closest('.cw-cell');
  if (el) select(Number(el.dataset.i));
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('#lists button');
  if (b) selectWord(Number(b.dataset.w));
});
$('msg').addEventListener('click', (e) => {
  if (e.target.id === 'again') newGame();
});

document.querySelectorAll('[data-level]').forEach((b) => {
  b.addEventListener('click', () => {
    if (b.dataset.level === level) return;
    const st = E.checkEntries(p, entries);
    if (st.filled > 0 && !st.complete && !confirm('むずかしさを変えると、新しい問題になります。よろしいですか?')) return;
    level = b.dataset.level;
    newGame();
    markLevel();
  });
});
function markLevel() {
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', b.dataset.level === level));
}

// パソコンのキーボード: 矢印で移動、Backspaceで消す
document.addEventListener('keydown', (e) => {
  if (e.target.closest('button, input, textarea, select') && e.key !== 'Backspace') return;
  if (sel < 0) return;
  const move = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
  if (move) {
    e.preventDefault();
    let r = Math.floor(sel / p.cols) + move[0];
    let c = (sel % p.cols) + move[1];
    while (r >= 0 && r < p.rows && c >= 0 && c < p.cols) {
      if (p.cells[r * p.cols + c] !== null) {
        const i = r * p.cols + c;
        if (E.wordAt(p, i, dir) || E.wordAt(p, i, dir === 'a' ? 'd' : 'a')) {
          sel = i;
          if (!E.wordAt(p, i, dir)) dir = dir === 'a' ? 'd' : 'a';
          save();
          render();
        }
        break;
      }
      r += move[0];
      c += move[1];
    }
  } else if (e.key === 'Backspace' || e.key === 'Delete') {
    e.preventDefault();
    erase();
  } else if (e.key === ' ') {
    e.preventDefault();
    select(sel);
  } else if (e.key.length === 1 && /[ぁ-ゖ]/.test(e.key)) {
    typeChar(e.key);
  }
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(fit, 120);
});
window.addEventListener('pagehide', () => p && save());

// ---------- 開始 ----------
const saved = load();
if (saved && !E.checkEntries(saved.p, saved.entries).complete) {
  p = saved.p;
  entries = saved.entries;
  hinted = saved.hinted || p.cells.map(() => false);
  sel = typeof saved.sel === 'number' ? saved.sel : -1;
  dir = saved.dir === 'd' ? 'd' : 'a';
  level = E.LEVELS[saved.level] ? saved.level : 'easy';
  hintCount = saved.hintCount || 0;
  buildGrid();
  buildLists();
  fit();
  render();
} else {
  if (saved && E.LEVELS[saved.level]) level = saved.level;
  newGame();
}
markLevel();
