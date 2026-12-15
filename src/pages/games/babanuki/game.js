import * as E from './engine.js';

const KEY = 'asobinoheya.babanuki.v1';
const $ = (id) => document.getElementById(id);
const CPU_DELAY = 900;
const FAST_DELAY = 450; // あなたがあがったあと、残りの人どうしの勝負は少し早く進める

let n = 3;
let st = null;
let log = [];
let timer = null;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ n, st, log }));
  } catch {
    /* 保存できなくても遊べる */
  }
}

const okCard = (c) => c && typeof c === 'object' && ((c.s === 'j' && c.r === 0) || ('shdc'.includes(c.s) && c.s !== 'j' && Number.isInteger(c.r) && c.r >= 1 && c.r <= 13));
function okState(s, num) {
  return (
    s && s.n === num && Array.isArray(s.hands) && s.hands.length === num && s.hands.every((h) => Array.isArray(h) && h.every(okCard)) &&
    Array.isArray(s.finished) && Number.isInteger(s.turn) && s.turn >= 0 && s.turn < num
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

function cardHtml(c) {
  if (E.isJoker(c)) return '<span class="bb-card joker" aria-label="ババ(ジョーカー)">ババ<span class="su">🃏</span></span>';
  const su = { s: '♠', h: '♥', d: '♦', c: '♣' }[c.s];
  const rk = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[c.r] || c.r;
  return `<span class="bb-card${c.s === 'h' || c.s === 'd' ? ' red' : ''}" aria-label="${E.cardName(c)}">${rk}<span class="su">${su}</span></span>`;
}

function paint() {
  const over = E.isOver(st);
  const myTurn = !over && st.turn === 0;
  const tg = myTurn ? E.target(st, 0) : -1;
  // 相手
  $('opps').innerHTML = st.hands
    .map((h, i) => {
      if (i === 0) return '';
      const rank = st.finished.indexOf(i);
      const done = rank >= 0 ? `<span class="go">あがり</span>` : '';
      let cards = '';
      for (let k = 0; k < h.length; k++) {
        cards += i === tg
          ? `<button type="button" class="bb-card down" data-idx="${k}" aria-label="${E.NAMES[i]}のカード ${k + 1}枚目を引く"></button>`
          : `<span class="bb-card down" aria-hidden="true"></span>`;
      }
      return `<div class="bb-opp${i === tg ? ' target' : ''}"><div class="bb-name">${E.NAMES[i]}<small>${h.length}枚</small>${done}</div><div class="bb-fan">${cards}</div>${i === tg ? '<div class="bb-hint">ここから1枚引いてください</div>' : ''}</div>`;
    })
    .join('');
  // 自分
  $('hand').innerHTML = st.hands[0].map(cardHtml).join('') || '<span class="bb-hint">手札がなくなりました。あがりです!</span>';
  $('st-mine').textContent = String(st.hands[0].length);
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', Number(b.dataset.level) === n));
  $('btn-shuffle').disabled = st.hands[0].length < 2;
  $('log').textContent = log.slice(-3).join('\n');
  $('log').style.whiteSpace = 'pre-line';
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
  const l = E.loser(st);
  const order = st.finished.map((i, k) => `${k + 1}位 ${E.NAMES[i]}`).concat(l >= 0 ? [`${st.finished.length + 1}位(ババ) ${E.NAMES[l]}`] : []);
  showMsg(
    `<strong style="font-size:1.3rem">${l === 0 ? 'ババが残ってしまいました…あなたの負けです' : 'あがりました! あなたの勝ちです'}</strong><br>` +
      `${order.join(' / ')}<br><button type="button" data-act="again">もう一度あそぶ</button>`
  );
}

function describe(r) {
  const who = E.NAMES[r.me];
  const from = E.NAMES[r.from];
  const lines = [];
  const shown = r.me === 0 || r.from === 0; // あなたが関わる引き方は、カードを見せる
  if (r.me === 0) lines.push(`あなたは ${from} から ${E.cardName(r.card)} を引きました。${E.isJoker(r.card) ? 'ババです…!' : ''}`);
  else if (r.from === 0) lines.push(`${who} が、あなたの ${E.cardName(r.card)} を引きました。`);
  else lines.push(`${who} が ${from} から1枚引きました。`);
  if (r.paired) lines.push(shown ? ` ${E.cardName(r.card)} でペアができたので、2枚を捨てました。` : ' ペアができたので、2枚を捨てました。');
  return lines.join('');
}

function advance() {
  clearTimeout(timer);
  if (E.isOver(st)) {
    paint();
    showEnd();
    save();
    return;
  }
  if (st.turn === 0) {
    // 相手の手札の並びを、引く前にまぜておく(さっき動いたカードが、最後尾でわからないように)
    const tg = E.target(st, 0);
    st = E.shuffleHand(st, tg);
  }
  paint();
  save();
  if (st.turn !== 0) timer = setTimeout(cpuStep, st.finished.includes(0) ? FAST_DELAY : CPU_DELAY);
}

function step(index) {
  const before = st.finished.length;
  const r = E.draw(st, index);
  if (!r) return;
  const msgs = [describe(r)];
  st = r.state;
  st.finished.slice(before).forEach((i) => msgs.push(`${E.NAMES[i]} があがりました!`));
  log.push(msgs.join(' '));
  if (log.length > 20) log.shift();
  advance();
}

function cpuStep() {
  step(E.cpuPick(st));
}

function newGame(num = n) {
  clearTimeout(timer);
  n = num;
  st = E.newGame(n);
  log = [`${n}人で始めます。最初のペアは、自動で捨てました。`];
  hideMsg();
  advance();
}

$('opps').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-idx]');
  if (!b || E.isOver(st) || st.turn !== 0) return;
  step(Number(b.dataset.idx));
});
$('btn-shuffle').addEventListener('click', () => {
  st = E.shuffleHand(st, 0);
  paint();
  save();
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
