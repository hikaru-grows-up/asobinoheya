// 上海(麻雀ソリティア)のルール。画面には依存しない。
//
// 牌 = { x, y, z, face, removed }。x, y は盤面の位置(牌1枚ぶんが 1)、z は高さ(0〜4)。
// 動かせる(消せる)牌 = 上に牌が乗っておらず、左か右のどちらかが空いている牌。
// 同じ種類(花どうし・季節どうしは、どれでも可)の動かせる牌を2枚選ぶと消える。

const SUIT_IDS = [];
for (const k of ['m', 'p', 's']) for (let n = 1; n <= 9; n++) SUIT_IDS.push(k + n);
const HONOR_IDS = ['we', 'ws', 'ww', 'wn', 'dw', 'dg', 'dr'];

export const keyOf = (id) => (id[0] === 'f' ? 'flower' : id[0] === 'z' ? 'season' : id);

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 亀の甲羅の形(144 か所)
function buildLayout() {
  const out = [];
  const rows = [[1, 12], [3, 10], [2, 11], [1, 12], [1, 12], [2, 11], [3, 10], [1, 12]];
  rows.forEach(([a, b], y) => {
    for (let x = a; x <= b; x++) out.push({ x, y, z: 0 });
  });
  out.push({ x: 0, y: 3.5, z: 0 }, { x: 13, y: 3.5, z: 0 }, { x: 14, y: 3.5, z: 0 });
  for (let y = 1; y <= 6; y++) for (let x = 4; x <= 9; x++) out.push({ x, y, z: 1 });
  for (let y = 2; y <= 5; y++) for (let x = 5; x <= 8; x++) out.push({ x, y, z: 2 });
  for (let y = 3; y <= 4; y++) for (let x = 6; x <= 7; x++) out.push({ x, y, z: 3 });
  out.push({ x: 6.5, y: 3.5, z: 4 });
  return out;
}
export const LAYOUT = buildLayout();

// 牌 i が動かせるか。alive(j) = 牌 j がまだ盤面にあるか
function freeWith(tiles, i, alive) {
  const t = tiles[i];
  let left = false;
  let right = false;
  for (let j = 0; j < tiles.length; j++) {
    if (j === i || !alive(j)) continue;
    const u = tiles[j];
    const dx = u.x - t.x;
    const dy = u.y - t.y;
    if (u.z === t.z + 1 && Math.abs(dx) < 1 && Math.abs(dy) < 1) return false;
    if (u.z === t.z && Math.abs(dy) < 1) {
      if (Math.abs(dx + 1) < 0.01) left = true;
      else if (Math.abs(dx - 1) < 0.01) right = true;
    }
  }
  return !(left && right);
}

export function isFree(state, i) {
  const tiles = state.tiles;
  return !tiles[i].removed && freeWith(tiles, i, (j) => !tiles[j].removed);
}

export function canMatch(state, i, j) {
  if (i === j) return false;
  const a = state.tiles[i];
  const b = state.tiles[j];
  if (a.removed || b.removed) return false;
  return keyOf(a.face) === keyOf(b.face) && isFree(state, i) && isFree(state, j);
}

// 消せるペアを全部探す
export function findPairs(state) {
  const tiles = state.tiles;
  const free = [];
  for (let i = 0; i < tiles.length; i++) if (isFree(state, i)) free.push(i);
  const pairs = [];
  for (let a = 0; a < free.length; a++) {
    for (let b = a + 1; b < free.length; b++) {
      if (keyOf(tiles[free[a]].face) === keyOf(tiles[free[b]].face)) pairs.push([free[a], free[b]]);
    }
  }
  return pairs;
}

// 逆再生で「必ず解ける」並びを作る。alive の牌に、pairs の絵柄を割り当てる。
// 成功したら、消す順番 [[i,j], ...] を返す。失敗したら null。
function assign(tiles, aliveIdx, pairs) {
  const remaining = new Set(aliveIdx);
  const alive = (j) => remaining.has(j);
  const order = [];
  let k = 0;
  while (remaining.size) {
    const free = [...remaining].filter((i) => freeWith(tiles, i, alive));
    if (free.length < 2) return null;
    shuffle(free);
    const a = free[0];
    const b = free[1];
    tiles[a].face = pairs[k][0];
    tiles[b].face = pairs[k][1];
    k++;
    remaining.delete(a);
    remaining.delete(b);
    order.push([a, b]);
  }
  return order;
}

function fullPairs() {
  const pairs = [];
  for (const id of [...SUIT_IDS, ...HONOR_IDS]) pairs.push([id, id], [id, id]);
  pairs.push(['f1', 'f2'], ['f3', 'f4'], ['z1', 'z2'], ['z3', 'z4']);
  return shuffle(pairs);
}

export function newGame() {
  for (let attempt = 0; attempt < 1000; attempt++) {
    const tiles = LAYOUT.map((p) => ({ x: p.x, y: p.y, z: p.z, face: null, removed: false }));
    const order = assign(tiles, tiles.map((_, i) => i), fullPairs());
    if (order) return { tiles, history: [], shuffles: 0, done: false, solution: order };
  }
  throw new Error('配牌を作れませんでした');
}

export function remove(state, i, j) {
  if (!canMatch(state, i, j)) return false;
  state.tiles[i].removed = true;
  state.tiles[j].removed = true;
  state.history.push([i, j]);
  state.done = state.tiles.every((t) => t.removed);
  return true;
}

export function undo(state) {
  const last = state.history.pop();
  if (!last) return false;
  state.tiles[last[0]].removed = false;
  state.tiles[last[1]].removed = false;
  state.done = false;
  return true;
}

export function remaining(state) {
  return state.tiles.filter((t) => !t.removed).length;
}

// 残った牌を並べ直す。並べ直したあとも、必ず最後まで解ける。
export function reshuffle(state) {
  const tiles = state.tiles;
  const aliveIdx = tiles.map((t, i) => (t.removed ? -1 : i)).filter((i) => i >= 0);
  const groups = {};
  for (const i of aliveIdx) (groups[keyOf(tiles[i].face)] ||= []).push(tiles[i].face);
  const pairs = [];
  for (const faces of Object.values(groups)) {
    shuffle(faces);
    for (let k = 0; k + 1 < faces.length; k += 2) pairs.push([faces[k], faces[k + 1]]);
  }
  for (let attempt = 0; attempt < 300; attempt++) {
    shuffle(pairs);
    const order = assign(tiles, aliveIdx, pairs);
    if (order) {
      state.shuffles++;
      state.solution = order;
      return true;
    }
  }
  return false;
}
