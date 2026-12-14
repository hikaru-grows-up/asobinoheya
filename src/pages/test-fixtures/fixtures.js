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

// ---- 上海 ----
function shanghaiLast(pairsLeft) {
  const g = SH.newGame();
  const order = g.solution;
  for (const [i, j] of order.slice(0, order.length - pairsLeft)) SH.remove(g, i, j);
  const { solution, ...rest } = g;
  return { [K('shanghai')]: { state: rest, seconds: 0 }, last: order.slice(-pairsLeft) };
}

// ---- 四川省(かんたん・横長 8行×10列。マスの番号 = 行×10 + 列) ----
function sichuan(name, tiles) {
  const rows = 8, cols = 10;
  const grid = new Array(rows * cols).fill(null);
  for (const [r, c, face] of tiles) grid[r * cols + c] = face;
  // どの盤面にも、そばに消せる組(p9 が隣り合う2枚)を置いておく。(7行目の左はし)
  grid[7 * cols + 0] = 'p9';
  grid[7 * cols + 1] = 'p9';
  return { [K('sichuan')]: { state: { level: 'easy', rows, cols, grid, moves: 0, shuffles: 0, done: false, history: [] }, seconds: 0, levelSetting: 'easy' } };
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
function memory() {
  const g = MM.newGame('easy');
  // 1組だけ残して、ほかはそろった状態にする
  const keep = g.deck.findIndex((s, j) => j !== 0 && s === g.deck[0]);
  g.deck.forEach((_, i) => { g.state[i] = i === 0 || i === keep ? 0 : 2; });
  g.pairsLeft = 1;
  g.moves = 5;
  return { [K('memory')]: { g, level: 'easy', sec: 30, best: {} }, pair: [0, keep] };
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

export const FIXTURES = [
  { id: 'SD-F1', game: 'sudoku', url: '/games/sudoku/', title: '数独:残り1マス(正解を入れるとクリア)', build: () => sudoku(false) },
  { id: 'SD-F2', game: 'sudoku', url: '/games/sudoku/', title: '数独:まちがった数字で全マスが埋まっている', build: () => sudoku(true) },
  { id: 'SO-F1', game: 'solitaire', url: '/games/solitaire/', title: 'ソリティア:山札をめくって♣Kを組札へ送ると、自動仕上げが始まる', build: () => solitaire(false) },
  { id: 'SO-F2', game: 'solitaire', url: '/games/solitaire/', title: 'ソリティア:場札に裏向きの札が残っていて、自動仕上げは始まらない', build: () => solitaire(true) },
  { id: 'SP-F1', game: 'spider', url: '/games/spider/', title: 'スパイダー:最後の1組(Aを2の上へ動かすとクリア)', build: spiderLast },
  { id: 'SP-F2', game: 'spider', url: '/games/spider/', title: 'スパイダー:空の列があり、山から配れない', build: spiderEmptyCol },
  { id: 'SH-F1', game: 'shanghai', url: '/games/shanghai/', title: '上海:最後の1組(2枚消すとクリア)', build: () => shanghaiLast(1) },
  { id: 'SH-F2', game: 'shanghai', url: '/games/shanghai/', title: '上海:あと5組(並べ直し・戻す・ヒントの確認用)', build: () => shanghaiLast(5) },
  { id: 'SC-F1', game: 'sichuan', url: '/games/sichuan/', title: '四川省:直線でつながる(2行目の左と右)', build: () => sichuan('straight', SC_CASES.straight) },
  { id: 'SC-F2', game: 'sichuan', url: '/games/sichuan/', title: '四川省:曲がり1回でつながる', build: () => sichuan('oneBend', SC_CASES.oneBend) },
  { id: 'SC-F3', game: 'sichuan', url: '/games/sichuan/', title: '四川省:曲がり2回でつながる', build: () => sichuan('twoBend', SC_CASES.twoBend) },
  { id: 'SC-F4', game: 'sichuan', url: '/games/sichuan/', title: '四川省:曲がり3回が必要で、消えない', build: () => sichuan('threeBend', SC_CASES.threeBend) },
  { id: 'SC-F5', game: 'sichuan', url: '/games/sichuan/', title: '四川省:隣り合うが、絵がちがう', build: () => sichuan('different', SC_CASES.different) },
  { id: 'CW-F1', game: 'crossword', url: '/games/crossword/', title: 'クロスワード:残り1マス(正解を入れるとクリア)', build: () => crossword(false) },
  { id: 'CW-F2', game: 'crossword', url: '/games/crossword/', title: 'クロスワード:1マスだけまちがって全部埋まっている', build: () => crossword(true) },
  { id: 'MM-F1', game: 'memory', url: '/games/memory/', title: '神経衰弱:あと1組(2枚そろえるとクリア)', build: memory },
  { id: 'SL-F1', game: 'slide', url: '/games/slide/', title: '15パズル(3×3):あと1手でクリア', build: slide },
  { id: 'WS-F1', game: 'wordsearch', url: '/games/wordsearch/', title: 'ワードサーチ:あと1語(最後の言葉を見つけるとクリア)', build: wordsearch },
];

export const SC_TEST_CASES = SC_CASES;
