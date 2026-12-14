// 四川省(二角取り)のルール。画面には依存しない。
//
// 盤面は rows × cols のマス。grid[r * cols + c] = 牌の絵柄(空きマスは null)。
// 同じ種類の牌を2枚選んで、「曲がり角が2回以内の線」でつなげたら消える。
// 線は、空きマスと、盤面の外側(1マス分の外周)だけを通れる。

const SUIT_IDS = [];
for (const k of ['m', 'p', 's']) for (let n = 1; n <= 9; n++) SUIT_IDS.push(k + n);
const HONOR_IDS = ['we', 'ws', 'ww', 'wn', 'dw', 'dg', 'dr'];
const ALL_KEYS = [...SUIT_IDS, ...HONOR_IDS, 'flower', 'season']; // 36種類 × 4枚 = 144枚

export const LEVELS = {
  easy: { label: 'かんたん', cols: 10, rows: 8, keys: 20 },
  normal: { label: 'ふつう', cols: 14, rows: 8, keys: 28 },
  hard: { label: 'むずかしい', cols: 16, rows: 9, keys: 36 },
};

export const keyOf = (id) => (id[0] === 'f' ? 'flower' : id[0] === 'z' ? 'season' : id);

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function facesForKey(key) {
  if (key === 'flower') return ['f1', 'f2', 'f3', 'f4'];
  if (key === 'season') return ['z1', 'z2', 'z3', 'z4'];
  return [key, key, key, key];
}

// ---------- 経路の探索 ----------
function makeGrid(state) {
  const { rows, cols, grid } = state;
  const empty = (r, c) => r < 0 || r >= rows || c < 0 || c >= cols || grid[r * cols + c] === null;
  // 2点の間(両端は含まない)がすべて空いている、まっすぐな線か
  const clear = (r1, c1, r2, c2) => {
    if (r1 === r2) {
      for (let c = Math.min(c1, c2) + 1; c < Math.max(c1, c2); c++) if (!empty(r1, c)) return false;
      return true;
    }
    if (c1 === c2) {
      for (let r = Math.min(r1, r2) + 1; r < Math.max(r1, r2); r++) if (!empty(r, c1)) return false;
      return true;
    }
    return false;
  };
  return { rows, cols, empty, clear };
}

// 牌 i と牌 j をつなぐ線(曲がり角2回以内)。つなげないなら null。
// 返り値は、線の通る点 [{r, c}, ...](両端は牌の位置)。
export function connect(state, i, j) {
  if (i === j) return null;
  const { rows, cols, empty, clear } = makeGrid(state);
  const A = { r: Math.floor(i / cols), c: i % cols };
  const B = { r: Math.floor(j / cols), c: j % cols };

  if (clear(A.r, A.c, B.r, B.c)) return [A, B];

  for (const P of [{ r: A.r, c: B.c }, { r: B.r, c: A.c }]) {
    if (empty(P.r, P.c) && clear(A.r, A.c, P.r, P.c) && clear(P.r, P.c, B.r, B.c)) return [A, P, B];
  }

  for (let c = -1; c <= cols; c++) {
    if (c === A.c && c === B.c) continue;
    if (!empty(A.r, c) || !empty(B.r, c)) continue;
    if (clear(A.r, A.c, A.r, c) && clear(A.r, c, B.r, c) && clear(B.r, c, B.r, B.c)) {
      return [A, { r: A.r, c }, { r: B.r, c }, B];
    }
  }
  for (let r = -1; r <= rows; r++) {
    if (r === A.r && r === B.r) continue;
    if (!empty(r, A.c) || !empty(r, B.c)) continue;
    if (clear(A.r, A.c, r, A.c) && clear(r, A.c, r, B.c) && clear(r, B.c, B.r, B.c)) {
      return [A, { r, c: A.c }, { r, c: B.c }, B];
    }
  }
  return null;
}

export function canRemove(state, i, j) {
  const a = state.grid[i];
  const b = state.grid[j];
  if (a === null || b === null || i === j) return null;
  if (keyOf(a) !== keyOf(b)) return null;
  return connect(state, i, j);
}

// 消せるペアを1つ探す。[i, j, 線] か null
export function findPair(state) {
  const idx = [];
  state.grid.forEach((f, i) => f !== null && idx.push(i));
  for (let a = 0; a < idx.length; a++) {
    for (let b = a + 1; b < idx.length; b++) {
      const path = canRemove(state, idx[a], idx[b]);
      if (path) return [idx[a], idx[b], path];
    }
  }
  return null;
}

// ---------- ゲームの進行 ----------
// portrait = true なら、縦長(スマホ向け)に行と列を入れ替える
export function newGame(level, portrait = false) {
  const L = LEVELS[level];
  const rows = portrait ? L.cols : L.rows;
  const cols = portrait ? L.rows : L.cols;
  const keys = shuffle([...ALL_KEYS]).slice(0, L.keys);
  const faces = keys.flatMap(facesForKey);
  const state = { level, rows, cols, grid: faces, moves: 0, shuffles: 0, done: false, history: [] };
  for (let t = 0; t < 300; t++) {
    shuffle(state.grid);
    if (findPair(state)) break;
  }
  return state;
}

export function remove(state, i, j) {
  const path = canRemove(state, i, j);
  if (!path) return null;
  state.history.push([i, j, state.grid[i], state.grid[j]]);
  state.grid[i] = null;
  state.grid[j] = null;
  state.moves++;
  state.done = state.grid.every((f) => f === null);
  return path;
}

export function undo(state) {
  const h = state.history.pop();
  if (!h) return false;
  state.grid[h[0]] = h[2];
  state.grid[h[1]] = h[3];
  state.moves = Math.max(0, state.moves - 1);
  state.done = false;
  return true;
}

export function remaining(state) {
  return state.grid.filter((f) => f !== null).length;
}

// 残った牌を、同じ場所の中で並べ替える。消せるペアが残るように何度か試す。
export function reshuffle(state) {
  const spots = [];
  state.grid.forEach((f, i) => f !== null && spots.push(i));
  const faces = spots.map((i) => state.grid[i]);
  for (let t = 0; t < 300; t++) {
    shuffle(faces);
    spots.forEach((i, k) => (state.grid[i] = faces[k]));
    if (findPair(state)) {
      state.shuffles++;
      return true;
    }
  }
  state.shuffles++;
  return false;
}
