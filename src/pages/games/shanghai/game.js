import { tileEl, fmtTime } from '/assets/js/mahjong.js';
import * as E from './engine.js';

const KEY = 'asobinoheya.shanghai.v1';
const OPT_KEY = 'asobinoheya.shanghai.opts.v1';
const $ = (id) => document.getElementById(id);
const board = $('board');
const wrap = $('wrap');

let state = null;
let els = [];
let sel = -1;
let seconds = 0;
let dimBlocked = true;
let dim = { tw: 40, th: 52, d: 4 };

// ---------- 保存 ----------
function save() {
  try {
    const { solution, ...rest } = state;
    localStorage.setItem(KEY, JSON.stringify({ state: rest, seconds }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && o.state && Array.isArray(o.state.tiles) && o.state.tiles.length === 144) return o;
  } catch {
    /* 読めなければ新しく始める */
  }
  return null;
}

function loadOpts() {
  try {
    const o = JSON.parse(localStorage.getItem(OPT_KEY));
    if (o && typeof o.dimBlocked === 'boolean') dimBlocked = o.dimBlocked;
  } catch {
    /* 初期設定 */
  }
}

// ---------- 画面 ----------
function buildTiles() {
  board.replaceChildren();
  els = state.tiles.map((t, i) => {
    const el = tileEl(t.face);
    el.dataset.i = String(i);
    board.appendChild(el);
    return el;
  });
}

function layout() {
  const W = wrap.clientWidth - 24;
  const tw = Math.max(18, Math.min(56, Math.floor(W / 15.4)));
  const th = Math.round(tw * 1.3);
  const d = Math.max(2, Math.round(tw * 0.1));
  dim = { tw, th, d };
  board.style.setProperty('--tw', tw + 'px');
  board.style.setProperty('--th', th + 'px');
  board.style.setProperty('--d', d + 'px');
  board.style.width = 15 * tw + 4 * d + 'px';
  board.style.height = 8 * th + 4 * d + 'px';
  state.tiles.forEach((t, i) => {
    const el = els[i];
    el.style.left = t.x * tw + (4 - t.z) * d + 'px';
    el.style.top = t.y * th + (4 - t.z) * d + 'px';
    el.style.zIndex = String(t.z * 100000 + Math.round(t.y * 10) * 100 + Math.round(t.x * 2));
  });
}

function render() {
  state.tiles.forEach((t, i) => {
    const el = els[i];
    el.classList.toggle('gone', t.removed);
    el.classList.toggle('selected', i === sel);
    el.classList.toggle('blocked', dimBlocked && !t.removed && !E.isFree(state, i));
  });
  $('st-left').textContent = String(E.remaining(state));
  $('st-time').textContent = fmtTime(seconds);
  $('btn-undo').disabled = state.history.length === 0 || state.done;
  $('st-shuf').textContent = `${state.shuffles}回`;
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
  if (E.findPairs(state).length === 0) {
    showMsg(
      '動かせる牌がありません。残った牌を並べ直しましょう。<br>' +
        '<button type="button" id="do-shuffle">並べ直す</button>'
    );
  }
}

function newGame() {
  state = E.newGame();
  seconds = 0;
  sel = -1;
  hideMsg();
  buildTiles();
  layout();
  render();
  save();
}

function shake(i) {
  const el = els[i];
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 320);
}

function onTile(i) {
  if (state.done || state.tiles[i].removed) return;
  if (!E.isFree(state, i)) {
    shake(i);
    return;
  }
  if (sel === -1) {
    sel = i;
  } else if (sel === i) {
    sel = -1;
  } else if (E.canMatch(state, sel, i)) {
    E.remove(state, sel, i);
    sel = -1;
    hideMsg();
    save();
    render();
    checkEnd();
    return;
  } else {
    sel = i;
  }
  render();
}

function reshuffle() {
  if (state.done) return;
  if (!E.reshuffle(state)) {
    showMsg('並べ直せませんでした。もう一度ためしてください。');
    return;
  }
  sel = -1;
  hideMsg();
  buildTiles();
  layout();
  render();
  save();
  checkEnd();
}

function hint() {
  if (state.done) return;
  document.querySelectorAll('.mj-tile.hint').forEach((e) => e.classList.remove('hint'));
  const pairs = E.findPairs(state);
  if (!pairs.length) {
    checkEnd();
    return;
  }
  const [a, b] = pairs[Math.floor(Math.random() * pairs.length)];
  els[a].classList.add('hint');
  els[b].classList.add('hint');
  setTimeout(() => {
    els[a].classList.remove('hint');
    els[b].classList.remove('hint');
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
  if (state.done || !E.undo(state)) return;
  sel = -1;
  hideMsg();
  save();
  render();
});
$('btn-hint').addEventListener('click', hint);
$('btn-shuffle').addEventListener('click', () => {
  if (!confirm('残った牌を並べ直します。よろしいですか?')) return;
  reshuffle();
});
$('opt-dim').addEventListener('change', (e) => {
  dimBlocked = e.target.checked;
  try {
    localStorage.setItem(OPT_KEY, JSON.stringify({ dimBlocked }));
  } catch {
    /* 何もしない */
  }
  render();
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
loadOpts();
$('opt-dim').checked = dimBlocked;
const saved = load();
if (saved && !saved.state.done) {
  state = saved.state;
  seconds = saved.seconds || 0;
  buildTiles();
  layout();
  render();
  checkEnd();
} else {
  newGame();
}
