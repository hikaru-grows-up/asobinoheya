// ババ抜きのルール。テスト: tests/babanuki-engine.test.mjs
// カード: { s: 's'|'h'|'d'|'c'|'j', r: 1〜13 }。ジョーカーは { s: 'j', r: 0 }。
// state: { n(人数), hands: [[カード...]...], finished: [あがった人の番号(あがった順)], turn(いま引く人の番号) }
// 0番があなた。各自は「次の人(まだ持っている人)」から1枚引く。

export const NAMES = ['あなた', 'たろう', 'はなこ', 'じろう'];
export const LEVELS = { 2: '2人', 3: '3人', 4: '4人' };
export const JOKER = { s: 'j', r: 0 };
export const isJoker = (c) => c.s === 'j';

export function newDeck() {
  const d = [];
  for (const s of ['s', 'h', 'd', 'c']) for (let r = 1; r <= 13; r++) d.push({ s, r });
  d.push({ ...JOKER });
  return d;
}

export function shuffle(a, rng = Math.random) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

// 同じ数字のペアを捨てる(ジョーカーは捨てない)。 { hand, pairs: [[a,b],...] }
export function discardPairs(hand) {
  const byRank = new Map();
  const keep = [];
  const pairs = [];
  for (const c of hand) {
    if (isJoker(c)) { keep.push(c); continue; }
    const w = byRank.get(c.r);
    if (w) {
      byRank.delete(c.r);
      pairs.push([w, c]);
      keep.splice(keep.indexOf(w), 1);
    } else {
      byRank.set(c.r, c);
      keep.push(c);
    }
  }
  return { hand: keep, pairs };
}

const active = (st) => st.hands.map((h, i) => (h.length ? i : -1)).filter((i) => i >= 0);

// 配って、最初のペアを全員が捨てた状態から始める
export function newGame(n, rng = Math.random) {
  const deck = shuffle(newDeck(), rng);
  const hands = Array.from({ length: n }, () => []);
  deck.forEach((c, i) => hands[i % n].push(c));
  const st = { n, hands: hands.map((h) => discardPairs(h).hand), finished: [], turn: 0 };
  st.hands.forEach((h, i) => h.length === 0 && st.finished.push(i));
  return normalize(st);
}

// 誰かが0枚なら、その人は飛ばして、次に引く人を決める
function normalize(st) {
  if (isOver(st)) return st;
  let t = st.turn;
  for (let k = 0; k < st.n && st.hands[t].length === 0; k++) t = (t + 1) % st.n;
  return { ...st, turn: t };
}

export const isOver = (st) => active(st).length <= 1;
export const loser = (st) => (isOver(st) && active(st).length === 1 ? active(st)[0] : -1);

// i 番の人が引く相手(i の次の、まだカードを持っている人)
export function target(st, i) {
  for (let k = 1; k < st.n; k++) {
    const j = (i + k) % st.n;
    if (st.hands[j].length) return j;
  }
  return -1;
}

// いまの人(st.turn)が、相手 from の手札の index 番目を引く。
// { state, card(引いたカード), paired(ペアができたか), pairedWith(捨てたもう1枚) } を返す。
export function draw(st, index) {
  const me = st.turn;
  const from = target(st, me);
  if (from < 0 || index < 0 || index >= st.hands[from].length) return null;
  const hands = st.hands.map((h) => h.slice());
  const card = hands[from].splice(index, 1)[0];
  let pairedWith = null;
  if (!isJoker(card)) {
    const k = hands[me].findIndex((c) => !isJoker(c) && c.r === card.r);
    if (k >= 0) pairedWith = hands[me].splice(k, 1)[0];
  }
  if (!pairedWith) hands[me].push(card);
  const finished = st.finished.slice();
  if (hands[from].length === 0) finished.push(from);
  if (hands[me].length === 0) finished.push(me);
  const next = normalize({ ...st, hands, finished, turn: (me + 1) % st.n });
  return { state: next, card, paired: !!pairedWith, pairedWith, from, me };
}

// 手札を混ぜる(あなたが「まぜる」を押したとき、相手に引かれる前の並び替え)
export function shuffleHand(st, i, rng = Math.random) {
  const hands = st.hands.map((h, k) => (k === i ? shuffle(h, rng) : h));
  return { ...st, hands };
}

// コンピューターが引く場所(ランダム)
export const cpuPick = (st, rng = Math.random) => {
  const from = target(st, st.turn);
  return from < 0 ? -1 : Math.floor(rng() * st.hands[from].length);
};

export const cardName = (c) => (isJoker(c) ? 'ババ(ジョーカー)' : { s: '♠', h: '♥', d: '♦', c: '♣' }[c.s] + (({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[c.r] || c.r));
