// ソリティア(クロンダイク)のルール。画面には依存しない。
//
// 場所の名前(pile id):
//   'stock' 山札 / 'waste' 捨て札 / 'f0'〜'f3' 組札(ここに A から K まで積む) / 't0'〜't6' 場札(7列)
// カード: { s: 's'|'h'|'d'|'c', r: 1〜13, up: 表向きか }

const SUITS = ['s', 'h', 'd', 'c'];
const isRed = (s) => s === 'h' || s === 'd';

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newGame(drawCount = 1) {
  const deck = [];
  for (const s of SUITS) for (let r = 1; r <= 13; r++) deck.push({ s, r, up: false });
  shuffle(deck);
  const tableau = Array.from({ length: 7 }, () => []);
  for (let i = 0; i < 7; i++) {
    for (let j = 0; j <= i; j++) {
      const c = deck.pop();
      c.up = j === i;
      tableau[i].push(c);
    }
  }
  return { stock: deck, waste: [], foundations: [[], [], [], []], tableau, drawCount, moves: 0, done: false };
}

export function pileOf(state, id) {
  if (id === 'stock') return state.stock;
  if (id === 'waste') return state.waste;
  if (id[0] === 'f') return state.foundations[Number(id[1])];
  return state.tableau[Number(id[1])];
}

export function canToTableau(card, pile) {
  if (pile.length === 0) return card.r === 13;
  const t = pile[pile.length - 1];
  return t.up && isRed(t.s) !== isRed(card.s) && t.r === card.r + 1;
}

export function canToFoundation(card, pile) {
  if (pile.length === 0) return card.r === 1;
  const t = pile[pile.length - 1];
  return t.s === card.s && card.r === t.r + 1;
}

export function canMove(state, from, index, to) {
  if (from === to || from === 'stock' || to === 'stock' || to === 'waste') return false;
  if (from[0] === 'f' && to[0] === 'f') return false;
  const src = pileOf(state, from);
  if (index < 0 || index >= src.length) return false;
  const card = src[index];
  if (!card.up) return false;
  const count = src.length - index;
  if ((from === 'waste' || from[0] === 'f') && count !== 1) return false;
  const dst = pileOf(state, to);
  if (to[0] === 'f') return count === 1 && canToFoundation(card, dst);
  return canToTableau(card, dst);
}

export function isWon(state) {
  return state.foundations.reduce((n, p) => n + p.length, 0) === 52;
}

export function move(state, from, index, to) {
  if (!canMove(state, from, index, to)) return false;
  const src = pileOf(state, from);
  const dst = pileOf(state, to);
  dst.push(...src.splice(index));
  if (from[0] === 't' && src.length && !src[src.length - 1].up) src[src.length - 1].up = true;
  state.moves++;
  state.done = isWon(state);
  return true;
}

// 山札をめくる(山札が空なら、捨て札を山札に戻す)
export function draw(state) {
  if (state.stock.length) {
    const n = Math.min(state.drawCount, state.stock.length);
    for (let i = 0; i < n; i++) {
      const c = state.stock.pop();
      c.up = true;
      state.waste.push(c);
    }
  } else if (state.waste.length) {
    while (state.waste.length) {
      const c = state.waste.pop();
      c.up = false;
      state.stock.push(c);
    }
  } else {
    return false;
  }
  state.moves++;
  return true;
}

// タップしたときに、いちばん良さそうな行き先を返す(なければ null)
export function bestDestination(state, from, index) {
  const src = pileOf(state, from);
  const card = src[index];
  if (!card || !card.up) return null;
  const count = src.length - index;
  if (count === 1) {
    for (let i = 0; i < 4; i++) if (state.foundations[i].length && canMove(state, from, index, 'f' + i)) return 'f' + i;
    for (let i = 0; i < 4; i++) if (canMove(state, from, index, 'f' + i)) return 'f' + i;
  }
  let empty = null;
  for (let i = 0; i < 7; i++) {
    const to = 't' + i;
    if (to === from || !canMove(state, from, index, to)) continue;
    if (state.tableau[i].length) return to;
    // 空の列に王を動かすのは、意味がある時だけ(列の先頭の王を動かしても何も変わらない)
    if (empty === null && (from[0] !== 't' || index > 0)) empty = to;
  }
  return empty;
}

export function autoFinishable(state) {
  return state.stock.length === 0 && state.waste.length === 0 && state.tableau.every((p) => p.every((c) => c.up));
}

// 組札に積める札を1枚動かす。動かせたら true
export function autoStep(state) {
  for (let i = 0; i < 7; i++) {
    const p = state.tableau[i];
    if (!p.length) continue;
    const to = bestDestination(state, 't' + i, p.length - 1);
    if (to && to[0] === 'f') return move(state, 't' + i, p.length - 1, to);
  }
  return false;
}

// ヒント。{ from, index, to } か { draw: true } か null
export function findHint(state) {
  const tops = ['waste', ...state.tableau.map((_, i) => 't' + i)];
  for (const from of tops) {
    const p = pileOf(state, from);
    if (!p.length) continue;
    for (let f = 0; f < 4; f++) if (canMove(state, from, p.length - 1, 'f' + f)) return { from, index: p.length - 1, to: 'f' + f };
  }
  let emptying = null;
  for (let t = 0; t < 7; t++) {
    const p = state.tableau[t];
    for (let idx = 0; idx < p.length; idx++) {
      if (!p[idx].up) continue;
      for (let u = 0; u < 7; u++) {
        if (u === t || !canMove(state, 't' + t, idx, 't' + u)) continue;
        if (idx > 0 && !p[idx - 1].up) return { from: 't' + t, index: idx, to: 't' + u };
        if (idx === 0 && state.tableau[u].length && !emptying) emptying = { from: 't' + t, index: idx, to: 't' + u };
        if (idx > 0 && p[idx].r === 13 && !state.tableau[u].length) return { from: 't' + t, index: idx, to: 't' + u };
      }
    }
  }
  if (state.waste.length) {
    const idx = state.waste.length - 1;
    for (let u = 0; u < 7; u++) if (canMove(state, 'waste', idx, 't' + u)) return { from: 'waste', index: idx, to: 't' + u };
  }
  if (emptying) return emptying;
  if (state.stock.length || state.waste.length) return { draw: true };
  return null;
}
