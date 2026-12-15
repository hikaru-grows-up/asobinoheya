// 七並べのルール。テスト: tests/sevens-engine.test.mjs
// カード: { s: 's'|'h'|'d'|'c', r: 1〜13 }(ジョーカーなし。52枚)。
// state: { n(人数), hands: [[カード...]...], table: { s:[...], h:[...], d:[...], c:[...] }(長さ14の配列。table[s][r] が true なら、場に出ている),
//          passes: [各自のパス回数], out: [脱落したか], winner(あがった人。いなければ -1), turn(いま出す人の番号) }
// 0番があなた。出せるカードがあるときは、必ず出す。出せないときはパス(3回まで。4回目で脱落し、手札は全部、場に出される)。
// いちばん先に手札をなくした人の勝ち。あなたが脱落したら、その場で負け。

export const NAMES = ['あなた', 'たろう', 'はなこ', 'じろう'];
export const LEVELS = { 2: '2人', 3: '3人', 4: '4人' };
export const MAX_PASS = 3;
export const SUITS = ['s', 'h', 'd', 'c'];
export const SUIT_MARK = { s: '♠', h: '♥', d: '♦', c: '♣' };

export const rankLabel = (r) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[r] || String(r));
export const cardName = (c) => SUIT_MARK[c.s] + rankLabel(c.r);
export const same = (a, b) => a.s === b.s && a.r === b.r;

export function newDeck() {
  const d = [];
  for (const s of SUITS) for (let r = 1; r <= 13; r++) d.push({ s, r });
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

// 手札を、マーク→数字の順に並べる
export const sortHand = (h) => h.slice().sort((a, b) => SUITS.indexOf(a.s) - SUITS.indexOf(b.s) || a.r - b.r);

export function emptyTable() {
  const t = {};
  for (const s of SUITS) t[s] = new Array(14).fill(false);
  return t;
}

export function makeState(hands) {
  const n = hands.length;
  const st = { n, hands: hands.map(sortHand), table: emptyTable(), passes: new Array(n).fill(0), out: new Array(n).fill(false), winner: -1, turn: 0 };
  const holder = st.hands.findIndex((h) => h.some((c) => c.s === 'd' && c.r === 7));
  st.turn = holder >= 0 ? holder : 0;
  return st;
}

// 配る(♦7を持つ人から始まる)
export function newGame(n, rng = Math.random) {
  const deck = shuffle(newDeck(), rng);
  const hands = Array.from({ length: n }, () => []);
  deck.forEach((c, i) => hands[i % n].push(c));
  return makeState(hands);
}

export const clone = (st) => JSON.parse(JSON.stringify(st));

export function isPlayable(st, c) {
  if (c.r === 7) return !st.table[c.s][7];
  if (st.table[c.s][c.r]) return false;
  return c.r < 7 ? !!st.table[c.s][c.r + 1] : !!st.table[c.s][c.r - 1];
}
export const playableCards = (st, i) => st.hands[i].filter((c) => isPlayable(st, c));

export const activePlayers = (st) => st.hands.map((_, i) => i).filter((i) => !st.out[i]);
export function isOver(st) {
  return st.winner >= 0 || st.out[0] || activePlayers(st).length <= 1;
}
// 勝った人(あなたが脱落していたら、他の人。決まらなければ -1)
export function winnerOf(st) {
  if (st.winner >= 0) return st.winner;
  if (st.out[0]) return -1;
  const a = activePlayers(st);
  return a.length === 1 ? a[0] : -1;
}

function nextTurn(st, from) {
  for (let k = 1; k <= st.n; k++) {
    const j = (from + k) % st.n;
    if (!st.out[j]) return j;
  }
  return from;
}

// i 番の人が、card を出す(card が null ならパス)。 { state, kind, card } か、できなければ null
// kind: 'play'(出した) / 'pass'(パス) / 'out'(パスの4回目で脱落)
export function act(st, i, card) {
  if (isOver(st) || st.turn !== i) return null;
  const can = playableCards(st, i);
  const s = clone(st);
  if (card) {
    const c = s.hands[i].find((x) => same(x, card));
    if (!c || !isPlayable(s, c)) return null;
    s.hands[i] = s.hands[i].filter((x) => !same(x, c));
    s.table[c.s][c.r] = true;
    if (s.hands[i].length === 0) s.winner = i;
    else s.turn = nextTurn(s, i);
    return { state: s, kind: 'play', card: c };
  }
  if (can.length) return null; // 出せるカードがあるときは、パスできない
  s.passes[i]++;
  if (s.passes[i] > MAX_PASS) {
    s.hands[i].forEach((c) => (s.table[c.s][c.r] = true));
    s.hands[i] = [];
    s.out[i] = true;
    if (!isOver(s)) s.turn = nextTurn(s, i);
    return { state: s, kind: 'out', card: null };
  }
  s.turn = nextTurn(s, i);
  return { state: s, kind: 'pass', card: null };
}

// CPU が出すカード(出せなければ null)。自分の手札の続きがつながるカードを選ぶ
export function cpuPick(st, i, rng = Math.random) {
  const can = playableCards(st, i);
  if (!can.length) return null;
  const hand = st.hands[i];
  const has = (s, r) => hand.some((c) => c.s === s && c.r === r);
  let best = null;
  for (const c of can) {
    let v = rng() * 0.9;
    // この札を出すと、自分の次の札(同じマークの、7から遠い側)が出せるようになる
    const nxt = c.r === 7 ? [6, 8] : c.r < 7 ? [c.r - 1] : [c.r + 1];
    for (const r of nxt) if (r >= 1 && r <= 13 && has(c.s, r)) v += 3;
    v += Math.abs(c.r - 7) * 0.3; // 7から遠いカードは、早めに出す
    if (c.r === 7) v -= 0.5;
    if (!best || v > best.v) best = { c, v };
  }
  return best.c;
}
