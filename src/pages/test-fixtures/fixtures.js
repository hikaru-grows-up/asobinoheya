// 試験用の盤面(固定の状態)を作る部品。公開サイトには載せるが、リンクはどこからも張らない。
// 使い方: /test-fixtures/ のページで、盤面を選ぶと、そのゲームの保存データ(localStorage)を書き換えて、ゲームのページへ移動する。
// ※ ここで書き換えるのは、ブラウザ内の進み具合だけ。サーバーには何も送られない。
// テスト: node tests/fixtures.test.mjs

import * as SD from '../games/sudoku/engine.js';
import * as SO from '../games/solitaire/engine.js';
import * as SP from '../games/spider/engine.js';
import * as SH from '../games/shanghai/engine.js';
import * as SC from '../games/sichuan/engine.js';
import * as CW from '../games/crossword/engine.js';
import * as MM from '../games/memory/engine.js';
import * as SL from '../games/slide/engine.js';
import * as WS from '../games/wordsearch/engine.js';
import * as G48 from '../games/2048/engine.js';
import * as RV from '../games/reversi/engine.js';
import * as BB from '../games/babanuki/engine.js';
import * as GK from '../games/gomoku/engine.js';
import * as SV from '../games/sevens/engine.js';
import * as MN from '../games/mines/engine.js';
import * as HN from '../games/hanoi/engine.js';
import * as LT from '../games/lights/engine.js';

const K = (g) => 'asobinoheya.' + g + '.v1';
const card = (s, r, up = true) => ({ s, r, up });
const run = (s, from, to) => {
  const a = [];
  for (let r = from; r <= to; r++) a.push(card(s, r));
  return a;
};

// ---- 数独 ----
function sudoku(wrong) {
  const { puzzle, solution } = SD.generate('easy');
  const cells = solution.slice();
  const empty = puzzle.findIndex((v) => v === 0);
  cells[empty] = wrong ? (solution[empty] % 9) + 1 : 0;
  // 空きは最後の1マスだけ。wrong のときは、まちがった数字で全マスが埋まっている
  const state = { level: 'easy', puzzle, solution, cells, notes: new Array(81).fill(0), sel: -1, seconds: 0, hints: 0, done: false };
  return { [K('sudoku')]: state, empty, answer: solution[empty] };
}

// ---- ソリティア ----
// 山札に♣Kが1枚。めくって組札へ送ると、残りは♠Kだけになり、自動仕上げが始まる。
// blocked のときは、場札に裏向きの♦Kが残るので、自動仕上げは始まらない。
function solitaire(blocked) {
  const f = [run('s', 1, 12), run('h', 1, 13), run('d', 1, blocked ? 12 : 13), run('c', 1, 12)];
  const tableau = [[card('s', 13)], blocked ? [card('d', 13, false)] : [], [], [], [], [], []];
  const stock = [card('c', 13, false)];
  return { [K('solitaire')]: { state: { stock, waste: [], foundations: f, tableau, drawCount: 1, moves: 0, done: false }, seconds: 0, drawSetting: 1 } };
}

// 3枚めくり。山札を n 枚だけ残して、あとは捨て札(表向き)にしてある。
function solitaireStock(n) {
  const g = SO.newGame(3);
  while (g.stock.length > n) {
    const c = g.stock.pop();
    c.up = true;
    g.waste.push(c);
  }
  g.moves = 8;
  return { [K('solitaire')]: { state: g, seconds: 0, drawSetting: 3 } };
}

// 場札のルール確認用(1枚めくり)。束の移動・空の列・裏札の反転・組札・置けない移動を、1つの盤面で試せる。
//  t0: ♥8  / t1: (裏)♣2 ♠7 ♥6 ♣5 / t2: 空 / t3: (裏)♦3 ♦K / t4: ♠9 / t5: ♠6 / t6: ♥A / 捨て札: ♥2 / 山札: (裏)♦4
function solitaireRules() {
  const t = [
    [card('h', 8)],
    [card('c', 2, false), card('s', 7), card('h', 6), card('c', 5)],
    [],
    [card('d', 3, false), card('d', 13)],
    [card('s', 9)],
    [card('s', 6)],
    [card('h', 1)],
  ];
  return { [K('solitaire')]: { state: { stock: [card('d', 4, false)], waste: [card('h', 2)], foundations: [[], [], [], []], tableau: t, drawCount: 1, moves: 0, done: false }, seconds: 0, drawSetting: 1 } };
}

// ---- スパイダー ----
function spiderLast() {
  const cols = Array.from({ length: 10 }, () => []);
  cols[0] = run('s', 2, 13).reverse(); // K〜2
  cols[1] = [card('s', 1)];
  return { [K('spider')]: { state: { cols, stock: [], completed: Array(7).fill('s'), suits: 1, moves: 0, done: false }, seconds: 0, suitSetting: 1 } };
}
function spiderEmptyCol() {
  const s = SP.newGame(1);
  const moved = s.cols[9].splice(0);
  moved.forEach((c) => (c.up = false));
  s.cols[8].push(...moved);
  s.cols[8][s.cols[8].length - 1].up = true;
  return { [K('spider')]: { state: s, seconds: 0, suitSetting: 1 } };
}

// 束の移動・空の列・裏札の反転(1色)。
//  c0: (裏)♠3 ♠8 ♠7 ♠6 / c1: ♠9 / c2: 空 / c3: ♠4 / c4: ♠10 / ほかは空
function spiderRun() {
  const cols = Array.from({ length: 10 }, () => []);
  cols[0] = [card('s', 3, false), card('s', 8), card('s', 7), card('s', 6)];
  cols[1] = [card('s', 9)];
  cols[3] = [card('s', 4)];
  cols[4] = [card('s', 10)];
  return { [K('spider')]: { state: { cols, stock: [], completed: [], suits: 1, moves: 0, done: false }, seconds: 0, suitSetting: 1 } };
}
// マークが混ざった並び(2色)。c0: ♠8 ♠7 ♥6 / c1: ♠9 / c2: ♠7 / c3: 空
function spiderMixed() {
  const cols = Array.from({ length: 10 }, () => []);
  cols[0] = [card('s', 8), card('s', 7), card('h', 6)];
  cols[1] = [card('s', 9)];
  cols[2] = [card('s', 7)];
  return { [K('spider')]: { state: { cols, stock: [], completed: [], suits: 2, moves: 0, done: false }, seconds: 0, suitSetting: 2 } };
}

// ---- 上海 ----
function shanghaiLast(pairsLeft) {
  const g = SH.newGame();
  const order = g.solution;
  for (const [i, j] of order.slice(0, order.length - pairsLeft)) SH.remove(g, i, j);
  const { solution, ...rest } = g;
  return { [K('shanghai')]: { state: rest, seconds: 0 }, last: order.slice(-pairsLeft) };
}

// 残り(pairs 組ぶん)の牌の絵を、faces の順に割り当て直す。条件 ok を満たす盤面が見つかるまでくり返す。
function shanghaiSearch(pairs, makeFaces, ok) {
  for (let attempt = 0; attempt < 20000; attempt++) {
    const g = SH.newGame();
    const order = g.solution;
    for (const [i, j] of order.slice(0, order.length - pairs)) SH.remove(g, i, j);
    const alive = order.slice(-pairs).flat();
    const faces = makeFaces();
    alive.sort(() => Math.random() - 0.5).forEach((t, k) => (g.tiles[t].face = faces[k]));
    if (ok(g, alive)) {
      const { solution, ...rest } = g;
      return { state: rest, alive };
    }
  }
  throw new Error('試験用の上海の盤面を作れませんでした');
}
const BASIC = ['m1', 'm2', 'm3', 'p1', 'p2', 'p3', 's1', 's2', 's3', 'dr'];
const pick2 = () => {
  const a = BASIC.slice().sort(() => Math.random() - 0.5).slice(0, 8);
  return a.flatMap((f) => [f, f]);
};
// 手詰まり: 自由牌に同じ絵がなく、消せる組が1つもない。並べ直せば続けられる。
function shanghaiStuck() {
  const r = shanghaiSearch(8, pick2, (g) => SH.findPairs(g).length === 0 && SH.reshuffle(JSON.parse(JSON.stringify(g))));
  return { [K('shanghai')]: { state: r.state, seconds: 0 } };
}
// 花牌3枚(f1〜f3)と季節牌3枚(z1〜z3)が、すべて自由牌。ほかの6枚は基本牌3組。
function shanghaiFlowers() {
  const faces = () => ['f1', 'f2', 'f3', 'z1', 'z2', 'z3', 'm1', 'm1', 'p1', 'p1', 's1', 's1'];
  const r = shanghaiSearch(6, faces, (g) => g.tiles.every((t, i) => t.removed || !/^[fz]/.test(t.face) || SH.isFree(g, i)));
  return { [K('shanghai')]: { state: r.state, seconds: 0 } };
}

// ---- 四川省(かんたん・横長 8行×10列。マスの番号 = 行×10 + 列) ----
function sichuan(name, tiles) {
  const rows = 8, cols = 10;
  const grid = new Array(rows * cols).fill(null);
  for (const [r, c, face] of tiles) grid[r * cols + c] = face;
  // どの盤面にも、そばに消せる組(p9 が隣り合う2枚)を置いておく。(7行目の左はし)
  grid[7 * cols + 0] = 'p9';
  grid[7 * cols + 1] = 'p9';
  const cells = tiles.slice(0, 2).map(([r, c]) => `${r + 1}行${c + 1}列`).join('・') + '(組札のほかに、8行1列と8行2列に消せる隣り合う組がある)';
  return { [K('sichuan')]: { state: { level: 'easy', rows, cols, grid, moves: 0, shuffles: 0, done: false, history: [] }, seconds: 0, levelSetting: 'easy' }, cells };
}
const SC_CASES = {
  straight: [[2, 1, 'm1'], [2, 6, 'm1']], // 直線
  oneBend: [[1, 1, 'm1'], [5, 6, 'm1']], // 曲がり1回
  twoBend: [[1, 1, 'm1'], [5, 6, 'm1'], [1, 6, 'p1'], [5, 1, 'p2']], // 角2つがふさがれ、曲がり2回で結ぶ
  threeBend: [[3, 3, 'm1'], [3, 5, 'm1'], [2, 3, 'p1'], [4, 3, 'p2'], [3, 4, 'p3']], // 左だけ開いた袋に入った牌。曲がり3回が必要
  different: [[2, 1, 'm1'], [2, 2, 'm2']], // 隣り合うが、絵がちがう
};

// ---- クロスワード ----
function crossword(wrong) {
  const p = CW.newPuzzle('easy');
  const cellsIdx = p.cells.map((c, i) => (c === null ? -1 : i)).filter((i) => i >= 0);
  const entries = p.cells.map((c) => c || '');
  const last = cellsIdx[cellsIdx.length - 1];
  const answer = entries[last];
  entries[last] = wrong ? (answer === 'あ' ? 'い' : 'あ') : '';
  return { [K('crossword')]: { p, entries, hinted: p.cells.map(() => false), sel: last, dir: 'a', level: 'easy', hintCount: 0 }, last, answer };
}

// ---- 神経衰弱 ----
function memory(best = {}, moves = 5, sec = 30) {
  const g = MM.newGame('easy');
  // 1組だけ残して、ほかはそろった状態にする
  const keep = g.deck.findIndex((s, j) => j !== 0 && s === g.deck[0]);
  g.deck.forEach((_, i) => { g.state[i] = i === 0 || i === keep ? 0 : 2; });
  g.pairsLeft = 1;
  g.moves = moves;
  return { [K('memory')]: { g, level: 'easy', sec, best }, pair: [0, keep] };
}

// ---- 15パズル ----
function slide() {
  const tiles = [1, 2, 3, 4, 5, 6, 7, 0, 8]; // 8 を左に1つ動かせば完成
  return { [K('slide')]: { level: 'easy', tiles, start: tiles.slice(), history: [], moves: 0, sec: 0 } };
}

// ---- ワードサーチ ----
function wordsearch() {
  const puz = WS.generate('easy');
  const found = puz.words.map((_, i) => i).slice(0, puz.words.length - 1);
  return { [K('wordsearch')]: { puz, found, level: 'easy', sec: 0 }, left: puz.words[puz.words.length - 1].w };
}

// ---- 2048 ----
// board は左上から右へ。best は、この盤面を開いたときの「ベスト」。
function g2048(board, o = {}) {
  return { [K('2048')]: { board, score: o.score ?? 0, best: o.best ?? 0, history: [], won: !!o.won } };
}
const sparse = (pairs) => {
  const b = new Array(16).fill(0);
  pairs.forEach(([i, v]) => (b[i] = v));
  return b;
};

// ---- リバーシ ----
// 盤面を、文字(. 空き / b 黒=あなた / w 白=CPU)の8行で書く。
function reversi(rows, turn = RV.BLACK, level = 'normal') {
  const board = rows.join('').split('').map((ch) => (ch === 'b' ? RV.BLACK : ch === 'w' ? RV.WHITE : RV.EMPTY));
  return { [K('reversi')]: { level, board, turn, history: [], last: -1, hint: true, note: '' } };
}

function reversiCpuTurn() {
  const b = RV.place(RV.newBoard(), 19, RV.BLACK);
  return { [K('reversi')]: { level: 'normal', board: b, turn: RV.WHITE, history: [RV.newBoard()], last: 19, hint: true, note: '' } };
}

// ---- ババ抜き ----
const C = (s, r) => ({ s, r });
const JK = () => ({ s: 'j', r: 0 });
function babanuki(hands) {
  const n = hands.length;
  return { [K('babanuki')]: { n, st: { n, hands, finished: [], turn: 0 }, log: ['(試験用の配りです)'] } };
}

// ---- 五目並べ ----
// 盤面を、文字(. 空き / b 黒=あなた / w 白=CPU)の13行で書く。
function gomoku(rows, turn = GK.BLACK, level = 'normal') {
  const board = rows.join('').split('').map((ch) => (ch === 'b' ? GK.BLACK : ch === 'w' ? GK.WHITE : GK.EMPTY));
  return { [K('gomoku')]: { level, board, turn, history: [], last: -1 } };
}
const GK_EMPTY = '.............';
const gkRows = (list) => Array.from({ length: 13 }, (_, r) => list[r] || GK_EMPTY);
// 引き分けになる盤面:空きは1マスだけ。そこに黒を置くと、満杯で、5つならばない(2行ごとに色をずらした市松もよう)
export function gomokuDrawRows() {
  const N = GK.N;
  const at = (r, c) => r * N + c;
  const base = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) base[at(r, c)] = (c + (Math.floor(r / 2) % 2)) % 2 ? GK.BLACK : GK.WHITE;
  for (let i = base.length - 1; i >= 0; i--) {
    if (base[i] !== GK.WHITE) continue;
    const full = base.slice();
    full[i] = GK.BLACK;
    if (GK.findWin(full) || GK.count(full).black !== 85) continue;
    const rows = [];
    for (let r = 0; r < N; r++) rows.push(Array.from({ length: N }, (_, c) => (at(r, c) === i ? '.' : base[at(r, c)] === GK.BLACK ? 'b' : 'w')).join(''));
    return { rows, empty: i };
  }
  return null;
}

// ---- 七並べ ----
// hands は、[あなた, たろう, ...] の手札。table は、すでに場に出ているカード。turn は、いま出す人。passes は、パスした回数。
function sevens(hands, o = {}) {
  const st = SV.makeState(hands);
  for (const c of o.table ?? []) st.table[c.s][c.r] = true;
  st.turn = o.turn ?? 0;
  st.passes = o.passes ?? st.passes;
  return { [K('sevens')]: { n: hands.length, st, log: ['(試験用の配りです)'] } };
}

// ---- ブロック崩し ----
function breakout(best, fixture, level = 'normal') {
  const o = { level, best: { easy: 0, normal: 0, hard: 0, ...best } };
  if (fixture) o.fixture = fixture; // 開いたとき1回だけ使われる開始状態
  return { [K('breakout')]: o };
}

export const FIXTURES = [
  { id: 'SD-F1', game: 'sudoku', url: '/games/sudoku/', title: '数独:残り1マス(正解を入れるとクリア)', build: () => sudoku(false) },
  { id: 'SD-F2', game: 'sudoku', url: '/games/sudoku/', title: '数独:まちがった数字で全マスが埋まっている', build: () => sudoku(true) },
  { id: 'SO-F1', game: 'solitaire', url: '/games/solitaire/', title: 'ソリティア:山札をめくって♣Kを組札へ送ると、自動仕上げが始まる', build: () => solitaire(false) },
  { id: 'SO-F3', game: 'solitaire', url: '/games/solitaire/', title: 'ソリティア(3枚めくり):山札の残りが2枚', build: () => solitaireStock(2) },
  { id: 'SO-F4', game: 'solitaire', url: '/games/solitaire/', title: 'ソリティア(3枚めくり):山札の残りが1枚', build: () => solitaireStock(1) },
  { id: 'SO-F5', game: 'solitaire', url: '/games/solitaire/', title: 'ソリティア:場札のルール確認(束・空の列・裏札・組札)', build: solitaireRules },
  { id: 'SO-F2', game: 'solitaire', url: '/games/solitaire/', title: 'ソリティア:場札に裏向きの札が残っていて、自動仕上げは始まらない', build: () => solitaire(true) },
  { id: 'SP-F1', game: 'spider', url: '/games/spider/', title: 'スパイダー:最後の1組(Aを2の上へ動かすとクリア)', build: spiderLast },
  { id: 'SP-F3', game: 'spider', url: '/games/spider/', title: 'スパイダー(1色):束の移動・空の列・裏札の反転', build: spiderRun },
  { id: 'SP-F4', game: 'spider', url: '/games/spider/', title: 'スパイダー(2色):マークが混ざった並び', build: spiderMixed },
  { id: 'SP-F2', game: 'spider', url: '/games/spider/', title: 'スパイダー:空の列があり、山から配れない', build: spiderEmptyCol },
  { id: 'SH-F1', game: 'shanghai', url: '/games/shanghai/', title: '上海:最後の1組(2枚消すとクリア)', build: () => shanghaiLast(1) },
  { id: 'SH-F2', game: 'shanghai', url: '/games/shanghai/', title: '上海:あと5組(並べ直し・戻す・ヒントの確認用)', build: () => shanghaiLast(5) },
  { id: 'SH-F3', game: 'shanghai', url: '/games/shanghai/', title: '上海:手詰まり(消せる組が1つもない。16枚)', build: shanghaiStuck },
  { id: 'SH-F4', game: 'shanghai', url: '/games/shanghai/', title: '上海:花牌3枚と季節牌3枚がすべて自由牌(12枚)', build: shanghaiFlowers },
  { id: 'SC-F1', game: 'sichuan', url: '/games/sichuan/', title: '四川省:直線でつながる(3行目の2列と7列)', build: () => sichuan('straight', SC_CASES.straight) },
  { id: 'SC-F2', game: 'sichuan', url: '/games/sichuan/', title: '四川省:曲がり1回でつながる', build: () => sichuan('oneBend', SC_CASES.oneBend) },
  { id: 'SC-F3', game: 'sichuan', url: '/games/sichuan/', title: '四川省:曲がり2回でつながる', build: () => sichuan('twoBend', SC_CASES.twoBend) },
  { id: 'SC-F4', game: 'sichuan', url: '/games/sichuan/', title: '四川省:曲がり3回が必要で、消えない', build: () => sichuan('threeBend', SC_CASES.threeBend) },
  { id: 'SC-F5', game: 'sichuan', url: '/games/sichuan/', title: '四川省:隣り合うが、絵がちがう', build: () => sichuan('different', SC_CASES.different) },
  { id: 'CW-F1', game: 'crossword', url: '/games/crossword/', title: 'クロスワード:残り1マス(正解を入れるとクリア)', build: () => crossword(false) },
  { id: 'CW-F2', game: 'crossword', url: '/games/crossword/', title: 'クロスワード:1マスだけまちがって全部埋まっている', build: () => crossword(true) },
  { id: 'MM-F1', game: 'memory', url: '/games/memory/', title: '神経衰弱:あと1組(2枚そろえるとクリア)', build: memory },
  { id: 'MM-F2', game: 'memory', url: '/games/memory/', title: '神経衰弱:あと1組。ベスト=6回・60秒(今回は6回・約30秒でクリアできる)', build: () => memory({ easy: { moves: 6, sec: 60 } }) },
  { id: 'MM-F3', game: 'memory', url: '/games/memory/', title: '神経衰弱:あと1組。ベスト=6回・20秒(今回は6回・30秒以上でクリアになる)', build: () => memory({ easy: { moves: 6, sec: 20 } }) },
  { id: 'MM-F4', game: 'memory', url: '/games/memory/', title: '神経衰弱:あと1組。ベスト=6回・25秒(今回は10回でクリアになる)', build: () => memory({ easy: { moves: 6, sec: 25 } }, 9, 30) },
  { id: 'SL-F1', game: 'slide', url: '/games/slide/', title: '15パズル(3×3):あと1手でクリア', build: slide },
  { id: 'WS-F1', game: 'wordsearch', url: '/games/wordsearch/', title: 'ワードサーチ:あと1語(最後の言葉を見つけるとクリア)', build: wordsearch },
];

FIXTURES.push(
  { id: 'G48-F1', game: '2048', url: '/games/2048/', title: '2048:左へ動かすと 1024+1024=2048 ができる(クリア表示)', build: () => g2048(sparse([[0, 1024], [1, 1024], [10, 2]]), { score: 9000, best: 9500 }) },
  { id: 'G48-F2', game: '2048', url: '/games/2048/', title: '2048:もう動かせない(ゲームオーバー表示)', build: () => g2048([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2], { score: 1234, best: 5000 }) },
  { id: 'G48-F3', game: '2048', url: '/games/2048/', title: '2048:大きな数字の表示(4096・8192・16384。2048達成済み)', build: () => g2048(sparse([[0, 16384], [1, 8192], [2, 4096], [3, 2048], [4, 1024], [5, 512], [6, 256], [7, 128], [8, 64], [9, 32], [10, 16], [11, 8], [12, 4], [13, 2]]), { score: 99999, best: 99999, won: true }) },
  { id: 'G48-F4', game: '2048', url: '/games/2048/', title: '2048:合体のルール確認(左へ動かすと、合計スコアが40点)', build: () => g2048([2, 2, 2, 2, 4, 2, 2, 0, 2, 0, 0, 2, 4, 4, 8, 8]) },
  { id: 'G48-F5', game: '2048', url: '/games/2048/', title: '2048:タイルが左上の1枚だけ(左・上へは動かない、右・下へは動く)', build: () => g2048(sparse([[0, 2]])) },
  { id: 'RV-F1', game: 'reversi', url: '/games/reversi/', title: 'リバーシ:あなた(黒)は置ける場所がなくパス。コンピューターが打って終局', build: () => reversi(['wwb.....', '........', '........', '........', '........', '........', '........', '........']) },
  { id: 'RV-F2', game: 'reversi', url: '/games/reversi/', title: 'リバーシ:最後の1手(右下の角に置くと終局。黒61対白3)', build: () => reversi(['wwbbbbbb', 'wbbbbbbb', 'bbbbbbbb', 'bbbbbbbb', 'bbbbbbbb', 'bbbbbbbb', 'bbbbbbbb', 'bbbbbbw.']) },
  { id: 'RV-F3', game: 'reversi', url: '/games/reversi/', title: 'リバーシ:あなたが3列目へ置くと、コンピューターは置ける場所がなくパス。続けて、あなたが6列目へ置くと終局', build: () => reversi(['bbw.w...', '........', '........', '........', '........', '........', '........', '........']) },
  { id: 'RV-F4', game: 'reversi', url: '/games/reversi/', title: 'リバーシ:どちらも置けない(黒1・白1の引き分けで終局)', build: () => reversi(['b.......', '........', '........', '........', '........', '........', '........', '.......w']) },
  { id: 'RV-F5', game: 'reversi', url: '/games/reversi/', title: 'リバーシ:あなたが打ったあと、コンピューター(白)の番から始まる', build: reversiCpuTurn },
  { id: 'BB-F1', game: 'babanuki', url: '/games/babanuki/', title: 'ババ抜き(3人):たろうの♦3を引くとペアで、あなたとたろうがあがる(はなこの負け)', build: () => babanuki([[C('s', 3)], [C('d', 3)], [JK()]]) },
  { id: 'BB-F2', game: 'babanuki', url: '/games/babanuki/', title: 'ババ抜き(2人):相手の手札はババ1枚だけ。引くと、あなたの負けが決まる', build: () => babanuki([[C('s', 3), C('h', 9)], [JK()]]) },
  { id: 'BB-F3', game: 'babanuki', url: '/games/babanuki/', title: 'ババ抜き(4人):終盤(あなた♠5♥9・たろう♦9・はなこ♠Q♠Kとババ・じろう♣5♥Q♥K)。♦9を引くとペア。そのあとあなたが引かれてあがり、CPU2人が残る', build: () => babanuki([[C('s', 5), C('h', 9)], [C('d', 9)], [C('s', 12), C('s', 13), JK()], [C('c', 5), C('h', 12), C('h', 13)]]) },
);

FIXTURES.push(
  { id: 'GK-F1', game: 'gomoku', url: '/games/gomoku/', title: '五目並べ:あなた(黒)が横に4つ。右どなりの1か所(6行6列)に置くと5つで勝ち', build: () => gomoku(gkRows(['', '', '', '', '', 'wbbbb.w......', '', 'w.w..........', '', ''])) },
  { id: 'GK-F2', game: 'gomoku', url: '/games/gomoku/', title: '五目並べ:白(CPU)が横に4つ並ぶ。左は黒で止まっている。あなたが右はしの1か所(6行9列)に置かないと、白が5つで勝つ', build: () => gomoku(gkRows(['', '', '', '', 'b...b..b.....', '...bwwww.....', '', '', '', ''])) },
  { id: 'GK-F3', game: 'gomoku', url: '/games/gomoku/', title: '五目並べ:空きマスが1つだけ。置くと盤面がうまり、5つならばず、引き分けで終局', build: () => gomoku(gomokuDrawRows().rows) },
  { id: 'GK-F4', game: 'gomoku', url: '/games/gomoku/', title: '五目並べ:白(CPU)の番から始まる(黒1・白0。コンピューターが自動で打つ)', build: () => gomoku(gkRows(['', '', '', '', '', '', '......b......']), GK.WHITE) },
  { id: 'SV-F1', game: 'sevens', url: '/games/sevens/', title: '七並べ(3人):あなたの手札は♥8の1枚だけ。出すとあがり(勝ち)', build: () => sevens([[C('h', 8)], [C('s', 7), C('s', 9)], [C('c', 7), C('c', 5)]], { table: [C('h', 7)] }) },
  { id: 'SV-F2', game: 'sevens', url: '/games/sevens/', title: '七並べ(3人):あなたは出せるカードがなく、すでに3回パス済み。自動で4回目のパスになり、脱落(負け)', build: () => sevens([[C('s', 5), C('c', 9)], [C('d', 8), C('h', 7)], [C('h', 8), C('c', 7)]], { table: [C('d', 7)], passes: [3, 0, 0] }) },
  { id: 'SV-F3', game: 'sevens', url: '/games/sevens/', title: '七並べ(3人):あなたは出せるカードがなく、自動でパス(1回目)。そのあと、たろう・はなこが続く', build: () => sevens([[C('s', 5), C('c', 9)], [C('d', 8), C('h', 7)], [C('h', 8), C('c', 7)]], { table: [C('d', 7)] }) },
  { id: 'SV-F4', game: 'sevens', url: '/games/sevens/', title: '七並べ(3人):たろうの番。出せるカードがなく、3回パス済み。脱落して、手札(♠4♠5)が場に出る。ゲームは続く', build: () => sevens([[C('d', 8), C('c', 7)], [C('s', 5), C('s', 4)], [C('h', 7), C('h', 8)]], { table: [C('d', 7)], turn: 1, passes: [0, 3, 0] }) },
  { id: 'SV-F5', game: 'sevens', url: '/games/sevens/', title: '七並べ(3人):たろうの番。たろうの手札は♥8の1枚だけで、出せる。出すとたろうがあがり、あなたの負け', build: () => sevens([[C('s', 5), C('c', 9)], [C('h', 8)], [C('c', 7), C('c', 8)]], { table: [C('h', 7)], turn: 1 }) },
  { id: 'SV-F6', game: 'sevens', url: '/games/sevens/', title: '七並べ(3人):あなたの番(場は空)。手札は♦7♥7(出せる)と♦6♠9♣2(出せない)', build: () => sevens([[C('d', 7), C('h', 7), C('d', 6), C('s', 9), C('c', 2)], [C('s', 7), C('s', 8)], [C('c', 7), C('h', 8), C('d', 8)]], { turn: 0 }) },
  { id: 'BO-F2', game: 'breakout', url: '/games/breakout/', title: 'ブロック崩し:ステージ3の最後の1個(パドルの真上)。パドルは動かさず、そのまま打ち出すと全ステージクリア(ライフ2)', build: () => breakout({}, { stage: 3, lives: 2, score: 500, bricks: [[5, 3, 1]], paddleX: 159, aim: 0 }) },
  { id: 'BO-F3', game: 'breakout', url: '/games/breakout/', title: 'ブロック崩し:ステージ1の最後の1個(パドルの真上)。パドルは動かさず、そのまま打ち出すと、ステージ2へ進む', build: () => breakout({}, { stage: 1, lives: 3, score: 200, bricks: [[5, 3, 1]], paddleX: 159, aim: 0 }) },
  { id: 'BO-F4', game: 'breakout', url: '/games/breakout/', title: 'ブロック崩し:ライフ1・スコア500・「ふつう」のベスト100。ボールを落とすとゲームオーバー(ベスト更新)', build: () => breakout({ normal: 100 }, { stage: 1, lives: 1, score: 500 }) },
  { id: 'BO-F1', game: 'breakout', url: '/games/breakout/', title: 'ブロック崩し:「ふつう」のベストが1234点(ほかは0点)', build: () => breakout({ normal: 1234 }) },
);

// ---- 地雷さがし ----
// 9×9(かんたん)。地雷は10個。'*' が地雷。
export const MN_LAYOUT = [
  '*........',
  '.......*.',
  '....*....',
  '.*.......',
  '......*..',
  '....*....',
  '.*.......',
  '......*..',
  '...*....*',
];
function mines(o = {}) {
  const s = MN.newGame('easy');
  s.mine = MN_LAYOUT.join('').split('').map((ch) => (ch === '*' ? 1 : 0));
  s.status = 'playing';
  s.seconds = o.seconds ?? 0;
  if (o.reveal) o.reveal.forEach((i) => MN.reveal(s, i));
  if (o.allBut !== undefined) for (let i = 0; i < s.mine.length; i++) if (!s.mine[i] && i !== o.allBut) s.open[i] = 1;
  return { [K('mines')]: { level: 'easy', game: s, best: { easy: o.best ?? 0, normal: 0, hard: 0 } } };
}

// ---- ハノイの塔 ----
// 最短の手順のうち、最初の k 手まで進めた状態(履歴つき)
function hanoi(n, k) {
  const s = HN.newGame(n);
  HN.solve(n).slice(0, k).forEach(([a, b]) => HN.move(s, a, b));
  return { [K('hanoi')]: { n, pegs: s.pegs, moves: s.moves, history: s.history, best: { 3: 0, 4: 0, 5: 0, 6: 0 } } };
}
// 3枚。いちばん小さい円盤を、真ん中へ動かして戻す(2手)。そのあと最短の最初の6手。あと1手(次でクリア=合計9手)
function hanoiDetour(best) {
  const s = HN.newGame(3);
  for (const [a, b] of [[0, 1], [1, 0]]) HN.move(s, a, b);
  HN.solve(3).slice(0, 6).forEach(([a, b]) => HN.move(s, a, b));
  return { [K('hanoi')]: { n: 3, pegs: s.pegs, moves: s.moves, history: s.history, best: { 3: best, 4: 0, 5: 0, 6: 0 } } };
}
function hanoiRules() {
  return { [K('hanoi')]: { n: 3, pegs: [[3], [2], [1]], moves: 0, history: [], best: { 3: 0, 4: 0, 5: 0, 6: 0 } } };
}

// ---- あかり消し ----
function lights(level, cells, o = {}) {
  const size = LT.LEVELS[level].size;
  return { [K('lights')]: { level, size, cells, history: o.history ?? [], best: { easy: 0, normal: 0, hard: 0, ...(o.best || {}) } } };
}
const ltOne = (level, i) => LT.press(new Array(LT.LEVELS[level].size ** 2).fill(0), LT.LEVELS[level].size, i);

FIXTURES.push(
  { id: 'MN-F1', game: 'mines', url: '/games/mines/', title: '地雷さがし(かんたん):安全なマスが、あと1つだけ(9行1列)。開くとクリア。ベスト記録はまだない', build: () => mines({ allBut: 72, seconds: 65 }) },
  { id: 'MN-F2', game: 'mines', url: '/games/mines/', title: '地雷さがし(かんたん):1行1列が地雷。開くと負け(開いたマスはまだない)', build: () => mines({ seconds: 10 }) },
  { id: 'MN-F3', game: 'mines', url: '/games/mines/', title: '地雷さがし(かんたん):1行4列を開いた直後(つながって開いた状態)。1行1列が地雷', build: () => mines({ reveal: [3], seconds: 5 }) },
  { id: 'MN-F4', game: 'mines', url: '/games/mines/', title: '地雷さがし(かんたん):安全なマスがあと1つ(9行1列)。ベストは30秒(今回は65秒でクリアするので、更新されない)', build: () => mines({ allBut: 72, seconds: 65, best: 30 }) },
  { id: 'HN-F1', game: 'hanoi', url: '/games/hanoi/', title: 'ハノイの塔(3枚):あと1手(いちばん小さい円盤を、左の棒から右の棒へ)。最短の7手でクリア。ベスト記録はまだない', build: () => hanoi(3, 6) },
  { id: 'HN-F2', game: 'hanoi', url: '/games/hanoi/', title: 'ハノイの塔(3枚):あと1手。ここまで8手、ベストは7手(今回は9手でクリアするので、更新されない)', build: () => hanoiDetour(7) },
  { id: 'HN-F3', game: 'hanoi', url: '/games/hanoi/', title: 'ハノイの塔(3枚):ルール確認(左=3・真ん中=2・右=1。1は、どこへでも動かせる。2は1の上に置けない。3は動かせない)', build: hanoiRules },
  { id: 'HN-F4', game: 'hanoi', url: '/games/hanoi/', title: 'ハノイの塔(4枚):あと1手。最短の15手でクリア。ベスト記録はまだない', build: () => hanoi(4, 14) },
  { id: 'LT-F1', game: 'lights', url: '/games/lights/', title: 'あかり消し(むずかしい5×5):まんなか(3行3列)を押すと、全部消える(あかりは十字の5つ)', build: () => lights('hard', ltOne('hard', 12)) },
  { id: 'LT-F2', game: 'lights', url: '/games/lights/', title: 'あかり消し(かんたん3×3):全部のあかりがついている(押すと入れかわるマスの確認用。角3・辺4・中5)', build: () => lights('easy', new Array(9).fill(1)) },
  { id: 'LT-F3', game: 'lights', url: '/games/lights/', title: 'あかり消し(かんたん3×3):まんなかを押すと、全部消える。ここまで5手、ベストは3手(今回は6手でクリアするので、更新されない)', build: () => lights('easy', ltOne('easy', 4), { history: [0, 1, 2, 3, 5], best: { easy: 3 } }) },
);

export const SC_TEST_CASES = SC_CASES;
