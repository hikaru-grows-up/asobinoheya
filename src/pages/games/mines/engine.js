// 地雷さがしのルール(画面とは分けてある。テスト: tests/mines-engine.test.mjs)
// 状態: { level, w, h, mine: 0/1の配列 または null(最初の1手まで未配置), open: 0/1, flag: 0/1, status, seconds, count }
// status: 'ready'(まだ開いていない) / 'playing' / 'won' / 'lost'
export const LEVELS = {
  easy: { w: 9, h: 9, mines: 10, label: 'かんたん' },
  normal: { w: 11, h: 11, mines: 20, label: 'ふつう' },
  hard: { w: 13, h: 13, mines: 35, label: 'むずかしい' },
};

export function newGame(level = 'normal') {
  const L = LEVELS[level];
  const n = L.w * L.h;
  return { level, w: L.w, h: L.h, count: L.mines, mine: null, open: new Array(n).fill(0), flag: new Array(n).fill(0), status: 'ready', seconds: 0, boom: -1 };
}

export function neighbors(w, h, i) {
  const r = Math.floor(i / w), c = i % w;
  const a = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < h && cc >= 0 && cc < w) a.push(rr * w + cc);
  }
  return a;
}

// 最初に開くマスと、そのまわり8マスには、地雷を置かない
export function placeMines(s, safe, rng = Math.random) {
  const n = s.w * s.h;
  const ban = new Set([safe, ...neighbors(s.w, s.h, safe)]);
  const pool = [];
  for (let i = 0; i < n; i++) if (!ban.has(i)) pool.push(i);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  s.mine = new Array(n).fill(0);
  pool.slice(0, s.count).forEach((i) => (s.mine[i] = 1));
}

// そのマスのまわりの地雷の数(地雷が未配置なら 0)
export function number(s, i) {
  if (!s.mine) return 0;
  return neighbors(s.w, s.h, i).filter((j) => s.mine[j]).length;
}

export const flagsUsed = (s) => s.flag.reduce((a, b) => a + b, 0);
export const minesLeft = (s) => s.count - flagsUsed(s);
export const isOver = (s) => s.status === 'won' || s.status === 'lost';

function checkWin(s) {
  for (let i = 0; i < s.mine.length; i++) if (!s.mine[i] && !s.open[i]) return false;
  s.status = 'won';
  for (let i = 0; i < s.mine.length; i++) if (s.mine[i]) s.flag[i] = 1; // 勝ったら、地雷に旗が立つ
  return true;
}

function flood(s, start) {
  const stack = [start];
  while (stack.length) {
    const i = stack.pop();
    if (s.open[i] || s.flag[i] || s.mine[i]) continue;
    s.open[i] = 1;
    if (number(s, i) === 0) for (const j of neighbors(s.w, s.h, i)) if (!s.open[j]) stack.push(j);
  }
}

// マスを開く。戻り値: 何か変わったら true
export function reveal(s, i, rng = Math.random) {
  if (isOver(s) || s.open[i] || s.flag[i]) return false;
  if (!s.mine) {
    placeMines(s, i, rng);
    s.status = 'playing';
  }
  if (s.mine[i]) {
    s.status = 'lost';
    s.boom = i;
    s.open[i] = 1;
    return true;
  }
  flood(s, i);
  checkWin(s);
  return true;
}

export function toggleFlag(s, i) {
  if (isOver(s) || s.open[i]) return false;
  if (!s.flag[i] && minesLeft(s) <= 0) return false; // 旗は、地雷の数まで
  s.flag[i] = s.flag[i] ? 0 : 1;
  return true;
}

// 開いている数字の、まわりの旗の数が数字と同じなら、まわりの残りを開く(旗がまちがっていると、地雷を開く)
export function chord(s, i) {
  if (isOver(s) || !s.open[i] || !s.mine) return false;
  const nb = neighbors(s.w, s.h, i);
  const num = number(s, i);
  if (num === 0 || nb.filter((j) => s.flag[j]).length !== num) return false;
  let did = false;
  for (const j of nb) {
    if (s.flag[j] || s.open[j]) continue;
    if (s.mine[j]) {
      s.status = 'lost';
      s.boom = j;
      s.open[j] = 1;
      did = true;
      continue;
    }
    flood(s, j);
    did = true;
  }
  if (s.status !== 'lost') checkWin(s);
  return did;
}

// 保存データが使える形か
export function valid(o) {
  if (!o || !LEVELS[o.level]) return false;
  const { w, h } = LEVELS[o.level];
  const n = w * h;
  const bin = (a) => Array.isArray(a) && a.length === n && a.every((v) => v === 0 || v === 1);
  if (o.w !== w || o.h !== h || !bin(o.open) || !bin(o.flag)) return false;
  if (!['ready', 'playing', 'won', 'lost'].includes(o.status)) return false;
  if (!Number.isInteger(o.seconds) || o.seconds < 0) return false;
  if (o.status === 'ready') return o.mine === null && o.open.every((v) => !v);
  if (!bin(o.mine)) return false;
  const total = o.mine.reduce((a, b) => a + b, 0);
  return total === o.count && total > 0 && total < n;
}
