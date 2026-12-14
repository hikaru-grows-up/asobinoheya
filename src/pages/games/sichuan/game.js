import { tileEl, fmtTime } from '/assets/js/mahjong.js';
import * as E from './engine.js';

const KEY = 'asobinoheya.sichuan.v1';
const $ = (id) => document.getElementById(id);
const board = $('board');
const wrap = $('wrap');
const SVG_NS = 'http://www.w3.org/2000/svg';

let state = null;
let els = [];
let sel = -1;
let seconds = 0;
let busy = false;
let levelSetting = 'easy';
let dim = { tw: 40, th: 52 };

// ---------- 保存 ----------
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ state, seconds, levelSetting }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    const s = o && o.state;
    if (s && E.LEVELS[s.level] && Array.isArray(s.grid) && s.grid.length === s.rows * s.cols) return o;
  } catch {
    /* 読めなければ新しく始める */
  }
  return null;
}

// ---------- 画面 ----------
function buildTiles() {
  board.replaceChildren();
  els = state.grid.map((face, i) => {
    if (face === null) return null;
    const el = tileEl(face);
    el.dataset.i = String(i);
    board.appendChild(el);
    return el;
  });
}

function layout() {
  const margin = 0.6;
  const avail = wrap.parentElement.clientWidth - 24;
  const byWidth = Math.floor(avail / (state.cols + margin * 2));
  // パソコンでは、盤面全体が画面の高さにおさまるように、牌の大きさを抑える
  const byHeight = window.innerWidth >= 640 ? Math.floor((window.innerHeight - 300) / (state.rows * 1.3)) : 999;
  const tw = Math.max(24, Math.min(56, byWidth, byHeight));
  const th = Math.round(tw * 1.3);
  dim = { tw, th };
  const pad = Math.round(tw * margin);
  wrap.style.padding = pad + 'px';
  board.style.setProperty('--tw', tw + 'px');
  board.style.setProperty('--th', th + 'px');
  board.style.setProperty('--d', Math.max(2, Math.round(tw * 0.07)) + 'px');
  board.style.width = state.cols * tw + 'px';
  board.style.height = state.rows * th + 'px';
  els.forEach((el, i) => {
    if (!el) return;
    el.style.left = (i % state.cols) * tw + 'px';
    el.style.top = Math.floor(i / state.cols) * th + 'px';
  });
}

function render() {
  els.forEach((el, i) => {
    if (!el) return;
    el.classList.toggle('selected', i === sel);
  });
  $('st-left').textContent = String(E.remaining(state));
  $('st-time').textContent = fmtTime(seconds);
  $('st-shuf').textContent = `${state.shuffles}回`;
  $('btn-undo').disabled = state.history.length === 0 || state.done || busy;
  document.querySelectorAll('[data-level]').forEach((b) => {
    b.classList.toggle('active', b.dataset.level === levelSetting);
  });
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

function checkEnd() {
  if (state.done) {
    showMsg(
      `<strong>クリア！おめでとうございます 🎉</strong><br>タイム ${fmtTime(seconds)} / 並べ直し ${state.shuffles}回<br>` +
        `<button type="button" id="again">もう1回あそぶ</button>`
    );
    return;
  }
  if (!E.findPair(state)) {
    showMsg('消せる組がありません。残った牌を並べ直しましょう。<br><button type="button" id="do-shuffle">並べ直す</button>');
  }
}

function newGame() {
  const portrait = window.innerWidth < 640;
  state = E.newGame(levelSetting, portrait);
  seconds = 0;
  sel = -1;
  busy = false;
  hideMsg();
  buildTiles();
  layout();
  render();
  save();
}

function shake(i) {
  const el = els[i];
  if (!el) return;
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 320);
}

// つないだ線を、少しの間だけ見せる
function drawLine(path) {
  const { tw, th } = dim;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'mj-line');
  svg.setAttribute('width', String(state.cols * tw));
  svg.setAttribute('height', String(state.rows * th));
  const pl = document.createElementNS(SVG_NS, 'polyline');
  pl.setAttribute('points', path.map((p) => `${(p.c + 0.5) * tw},${(p.r + 0.5) * th}`).join(' '));
  pl.setAttribute('fill', 'none');
  pl.setAttribute('stroke', '#ffd36b');
  pl.setAttribute('stroke-width', String(Math.max(3, Math.round(tw * 0.1))));
  pl.setAttribute('stroke-linecap', 'round');
  pl.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(pl);
  board.appendChild(svg);
  return svg;
}

function doRemove(a, b) {
  const path = E.remove(state, a, b);
  if (!path) return false;
  busy = true;
  const svg = drawLine(path);
  els[a].classList.add('selected');
  els[b].classList.add('selected');
  setTimeout(() => {
    svg.remove();
    els[a].remove();
    els[b].remove();
    els[a] = null;
    els[b] = null;
    sel = -1;
    busy = false;
    hideMsg();
    save();
    render();
    checkEnd();
  }, 380);
  return true;
}

function onTile(i) {
  if (busy || state.done || state.grid[i] === null) return;
  if (sel === -1) {
    sel = i;
  } else if (sel === i) {
    sel = -1;
  } else if (E.canRemove(state, sel, i)) {
    const a = sel;
    sel = -1;
    doRemove(a, i);
    return;
  } else {
    // つなげない: 同じ種類なら「つながらない」と知らせ、違う種類なら選び直す
    if (E.keyOf(state.grid[sel]) === E.keyOf(state.grid[i])) {
      shake(sel);
      shake(i);
    }
    sel = i;
  }
  render();
}

function reshuffle() {
  if (state.done || busy) return;
  E.reshuffle(state);
  sel = -1;
  hideMsg();
  buildTiles();
  layout();
  render();
  save();
  checkEnd();
}

function hint() {
  if (state.done || busy) return;
  document.querySelectorAll('.mj-tile.hint').forEach((e) => e.classList.remove('hint'));
  const p = E.findPair(state);
  if (!p) {
    checkEnd();
    return;
  }
  els[p[0]].classList.add('hint');
  els[p[1]].classList.add('hint');
  setTimeout(() => {
    els[p[0]]?.classList.remove('hint');
    els[p[1]]?.classList.remove('hint');
  }, 2000);
}

// ---------- イベント ----------
board.addEventListener('click', (e) => {
  const el = e.target.closest('.mj-tile');
  if (el) onTile(Number(el.dataset.i));
});

$('btn-new').addEventListener('click', () => {
  if (state.history.length && !state.done && !confirm('いまのゲームをやめて、新しいゲームをはじめますか?')) return;
  newGame();
});
$('btn-undo').addEventListener('click', () => {
  if (busy || state.done || !E.undo(state)) return;
  sel = -1;
  hideMsg();
  buildTiles();
  layout();
  render();
  save();
});
$('btn-hint').addEventListener('click', hint);
$('btn-shuffle').addEventListener('click', () => {
  if (!confirm('残った牌を並べ直します。よろしいですか?')) return;
  reshuffle();
});

document.querySelectorAll('[data-level]').forEach((b) => {
  b.addEventListener('click', () => {
    if (b.dataset.level === levelSetting) return;
    if (state.history.length && !state.done && !confirm('むずかしさを変えると、新しいゲームになります。よろしいですか?')) return;
    levelSetting = b.dataset.level;
    newGame();
  });
});

$('msg').addEventListener('click', (e) => {
  if (e.target.id === 'again') newGame();
  if (e.target.id === 'do-shuffle') reshuffle();
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(layout, 120);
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
  levelSetting = E.LEVELS[saved.levelSetting] ? saved.levelSetting : state.level;
  buildTiles();
  layout();
  render();
  checkEnd();
} else {
  if (saved && E.LEVELS[saved.levelSetting]) levelSetting = saved.levelSetting;
  newGame();
}
