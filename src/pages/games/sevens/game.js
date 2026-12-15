import * as E from './engine.js';

const KEY = 'asobinoheya.sevens.v1';
const $ = (id) => document.getElementById(id);
const CPU_DELAY = 800;
const FIRST_DELAY = 2500; // 新しく配った直後の、最初のCPUの1手だけは、長めに待つ(配った直後の画面を確かめられるように)
const PASS_DELAY = 1100;

let n = 3;
let st = null;
let log = [];
let timer = null;
let firstMove = false; // newGame の直後だけ true

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ n, st, log }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

const okCard = (c) => c && typeof c === 'object' && 'shdc'.includes(c.s) && typeof c.s === 'string' && c.s.length === 1 && Number.isInteger(c.r) && c.r >= 1 && c.r <= 13;
function okState(s, num) {
  return (
    s && s.n === num && Array.isArray(s.hands) && s.hands.length === num && s.hands.every((h) => Array.isArray(h) && h.every(okCard)) &&
    s.table && E.SUITS.every((k) => Array.isArray(s.table[k]) && s.table[k].length === 14) &&
    Array.isArray(s.passes) && s.passes.length === num && s.passes.every((v) => Number.isInteger(v) && v >= 0 && v <= E.MAX_PASS + 1) &&
    Array.isArray(s.out) && s.out.length === num && Number.isInteger(s.winner) && s.winner >= -1 && s.winner < num &&
    Number.isInteger(s.turn) && s.turn >= 0 && s.turn < num
  );
}

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && E.LEVELS[o.n] && okState(o.st, o.n)) return o;
  } catch {
    /* 読めなければ新しく始める */
  }
  return null;
}

const isRed = (s) => s === 'h' || s === 'd';

function cardHtml(c, playable) {
  const tag = playable ? 'button type="button"' : 'button type="button" disabled';
  return `<${tag} class="sv-card${isRed(c.s) ? ' red' : ''}" data-s="${c.s}" data-r="${c.r}" aria-label="${E.cardName(c)}${playable ? '(出せます)' : '(いまは出せません)'}">${E.rankLabel(c.r)}<span class="su">${E.SUIT_MARK[c.s]}</span></button>`;
}

function paintBoard() {
  $('board').innerHTML = E.SUITS.map((s) => {
    let slots = '';
    for (let r = 1; r <= 13; r++) {
      const on = st.table[s][r];
      slots += `<span class="sv-slot${on ? ' on' : ''}${isRed(s) ? ' red' : ''}${r === 7 && !on ? ' seven' : ''}"${on ? ` aria-label="${E.cardName({ s, r })}"` : ' aria-hidden="true"'}>${on || r === 7 ? E.rankLabel(r) : ''}</span>`;
    }
    return `<div class="sv-row"><span class="sv-suit${isRed(s) ? ' red' : ''}" aria-hidden="true">${E.SUIT_MARK[s]}</span>${slots}</div>`;
  }).join('');
}

function paint() {
  const over = E.isOver(st);
  const myTurn = !over && st.turn === 0;
  paintBoard();
  $('opps').innerHTML = st.hands
    .map((h, i) => {
      if (i === 0) return '';
      const badge = st.winner === i ? '<span class="sv-badge">あがり</span>' : st.out[i] ? '<span class="sv-badge">脱落</span>' : '';
      return `<div class="sv-opp${!over && st.turn === i ? ' turn' : ''}"><div class="sv-name">${E.NAMES[i]}<small>手札${h.length}枚 / パス${Math.min(st.passes[i], E.MAX_PASS)}/${E.MAX_PASS}</small>${badge}</div></div>`;
    })
    .join('');
  const hand = st.hands[0];
  $('hand').innerHTML = hand.length
    ? hand.map((c) => cardHtml(c, myTurn && E.isPlayable(st, c))).join('')
    : '<span class="sv-hint">手札がなくなりました。あがりです!</span>';
  const can = myTurn ? E.playableCards(st, 0).length : 0;
  const guide = myTurn ? (can ? 'あなたの番です。光っているカードを出してください' : 'あなたは出せるカードがないので、パスします') : '';
  $('st-mine').textContent = String(hand.length);
  $('st-pass').textContent = `${Math.min(st.passes[0], E.MAX_PASS)}/${E.MAX_PASS}`;
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', Number(b.dataset.level) === n));
  $('log').textContent = [log[log.length - 1] || '', guide].join('\n');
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
  const w = E.winnerOf(st);
  let title, detail;
  if (st.out[0]) {
    title = 'パスが4回になりました…あなたの負けです';
    detail = '';
  } else if (w === 0) {
    title = 'あがりました! あなたの勝ちです';
    detail = '';
  } else {
    title = `${E.NAMES[w]}が先にあがりました…あなたの負けです`;
    detail = `<br>あなたの残りの手札は ${st.hands[0].length}枚でした`;
  }
  showMsg(`<strong style="font-size:1.3rem">${title}</strong>${detail}<br><button type="button" data-act="again">もう一度あそぶ</button>`);
}

function describe(i, r) {
  const who = E.NAMES[i];
  if (r.kind === 'play') return `${who}は ${E.cardName(r.card)} を出しました。`;
  if (r.kind === 'pass') return `${who}は出せるカードがなく、パスしました(${st.passes[i]}/${E.MAX_PASS})。`;
  return `${who}は、パスが${E.MAX_PASS + 1}回になったので、脱落しました。手札はすべて場に出されました。`;
}

function advance() {
  clearTimeout(timer);
  paint();
  save();
  if (E.isOver(st)) {
    showEnd();
    return;
  }
  if (st.turn === 0) {
    if (!E.playableCards(st, 0).length) timer = setTimeout(() => step(0, null), PASS_DELAY);
    return; // 出せるカードがあれば、あなたが選ぶのを待つ
  }
  const wait = firstMove ? FIRST_DELAY : CPU_DELAY;
  firstMove = false;
  timer = setTimeout(() => step(st.turn, E.cpuPick(st, st.turn)), wait);
}

function step(i, card) {
  const r = E.act(st, i, card);
  if (!r) return;
  st = r.state;
  log.push(describe(i, r));
  if (log.length > 20) log.shift();
  advance();
}

function newGame(num = n) {
  clearTimeout(timer);
  n = num;
  st = E.newGame(n);
  firstMove = true;
  log = [`${n}人で始めます。♦7を持っている${E.NAMES[st.turn]}から始まります。`];
  hideMsg();
  advance();
}

$('hand').addEventListener('click', (e) => {
  const b = e.target.closest('button.sv-card');
  if (!b || b.disabled || E.isOver(st) || st.turn !== 0) return;
  step(0, { s: b.dataset.s, r: Number(b.dataset.r) });
});
$('btn-new').addEventListener('click', () => {
  if (!E.isOver(st) && !confirm('いまのゲームをやめて、新しく始めますか?')) return;
  newGame();
});
$('msg').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="again"]')) newGame();
});
document.querySelectorAll('[data-level]').forEach((b) =>
  b.addEventListener('click', () => {
    const v = Number(b.dataset.level);
    if (v === n) return;
    if (!E.isOver(st) && !confirm('人数を変えると、新しいゲームが始まります。よろしいですか?')) return;
    newGame(v);
  })
);
window.addEventListener('pagehide', save);

const saved = load();
if (saved) {
  n = saved.n;
  st = saved.st;
  log = Array.isArray(saved.log) ? saved.log.filter((s) => typeof s === 'string').slice(-20) : [];
  advance();
} else {
  newGame(3);
}
