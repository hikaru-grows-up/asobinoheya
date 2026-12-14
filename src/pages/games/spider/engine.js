// スパイダーソリティアのルール。画面には依存しない。
//
// 場所の名前: 'c0'〜'c9' = 10列の場札 / 'stock' = 配る用の山札
// カード: { s: 's'|'h'|'d'|'c', r: 1〜13, up: 表向きか }
// state: { cols, stock, completed: ['s', ...](完成させたマーク), suits, moves, done }

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newGame(suits = 1) {
  const used = suits === 1 ? ['s'] : suits === 2 ? ['s', 'h'] : ['s', 'h', 'd', 'c'];
  const deck = [];
  for (let k = 0; k < 8; k++) {
    for (let r = 1; r <= 13; r++) deck.push({ s: used[k % used.length], r, up: false });
  }
  shuffle(deck);
  const cols = Array.from({ length: 10 }, () => []);
  for (let i = 0; i < 54; i++) cols[i % 10].push(deck.pop());
  cols.forEach((c) => (c[c.length - 1].up = true));
  return { cols, stock: deck, completed: [], suits, moves: 0, done: false };
}

export const colOf = (state, id) => state.cols[Number(id.slice(1))];

// col の idx 番目から最後までが、同じマークで 1 つずつ小さくなる並びか
export function isRun(col, idx) {
  if (idx < 0 || idx >= col.length || !col[idx].up) return false;
  for (let i = idx; i < col.length - 1; i++) {
    if (col[i + 1].s !== col[i].s || col[i + 1].r !== col[i].r - 1 || !col[i + 1].up) return false;
  }
  return true;
}

export function canMove(state, from, idx, to) {
  if (from === to || from === 'stock' || to === 'stock') return false;
  const src = colOf(state, from);
  if (!isRun(src, idx)) return false;
  const dst = colOf(state, to);
  if (dst.length === 0) return true;
  const t = dst[dst.length - 1];
  return t.up && t.r === src[idx].r + 1;
}

// K〜A が同じマークでそろったら取り除く。取り除いたら true
function collect(state, col) {
  const n = col.length;
  if (n < 13) return false;
  const base = col[n - 13];
  if (!base.up || base.r !== 13) return false;
  for (let i = 0; i < 13; i++) {
    const c = col[n - 13 + i];
    if (!c.up || c.s !== base.s || c.r !== 13 - i) return false;
  }
  col.splice(n - 13, 13);
  state.completed.push(base.s);
  return true;
}

function afterChange(state, col) {
  collect(state, col);
  if (col.length && !col[col.length - 1].up) col[col.length - 1].up = true;
  state.done = state.completed.length === 8;
}

export function move(state, from, idx, to) {
  if (!canMove(state, from, idx, to)) return false;
  const src = colOf(state, from);
  const dst = colOf(state, to);
  dst.push(...src.splice(idx));
  afterChange(state, dst);
  if (src.length && !src[src.length - 1].up) src[src.length - 1].up = true;
  state.moves++;
  return true;
}

// 山札から配れるか。{ ok, reason }
export function canDeal(state) {
  if (state.stock.length === 0) return { ok: false, reason: 'もう配れるカードがありません。' };
  if (state.cols.some((c) => c.length === 0)) {
    return { ok: false, reason: '空の列があるときは、新しいカードを配れません。空の列にカードを置いてください。' };
  }
  return { ok: true };
}

export function deal(state) {
  if (!canDeal(state).ok) return false;
  for (const col of state.cols) {
    const c = state.stock.pop();
    c.up = true;
    col.push(c);
  }
  for (const col of state.cols) afterChange(state, col);
  state.moves++;
  return true;
}

// タップしたときの行き先。同じマークの上 > ふつうの列 > 空の列
export function bestDestination(state, from, idx) {
  const src = colOf(state, from);
  if (!isRun(src, idx)) return null;
  let best = null;
  let bestScore = -1;
  for (let i = 0; i < 10; i++) {
    const to = 'c' + i;
    if (!canMove(state, from, idx, to)) continue;
    const dst = state.cols[i];
    let score;
    if (dst.length === 0) {
      if (idx === 0) continue; // 列の先頭から空の列へ動かしても意味がない
      score = 1;
    } else {
      score = dst[dst.length - 1].s === src[idx].s ? 3 : 2;
    }
    if (score > bestScore) {
      best = to;
      bestScore = score;
    }
  }
  return best;
}

// ヒント。{ from, index, to } か { deal: true } か null
export function findHint(state) {
  let best = null;
  let bestScore = 0;
  for (let f = 0; f < 10; f++) {
    const src = state.cols[f];
    for (let idx = 0; idx < src.length; idx++) {
      if (!isRun(src, idx)) continue;
      for (let t = 0; t < 10; t++) {
        const from = 'c' + f;
        const to = 'c' + t;
        if (!canMove(state, from, idx, to)) continue;
        const dst = state.cols[t];
        let score = 0;
        if (idx > 0 && !src[idx - 1].up) score += 50; // 裏のカードをめくれる
        if (dst.length && dst[dst.length - 1].s === src[idx].s) score += 30; // 同じマークがつながる
        if (idx === 0 && dst.length) score += 20; // 列が空く
        if (dst.length === 0) {
          if (idx === 0) continue;
          score += 5;
        }
        // 同じマークの並びを、わざわざ切ってしまう手は避ける
        const splits = idx > 0 && src[idx - 1].up && src[idx - 1].s === src[idx].s && src[idx - 1].r === src[idx].r + 1;
        if (splits) score -= 40;
        if (score > bestScore) {
          bestScore = score;
          best = { from, index: idx, to };
        }
      }
    }
  }
  if (best) return best;
  if (canDeal(state).ok) return { deal: true };
  return null;
}
