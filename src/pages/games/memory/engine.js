// 神経衰弱のルール(画面に依存しない部分)。テスト: tests/memory-engine.test.mjs

// 絵柄(15種類)。name はスクリーンリーダー用。
export const SYMBOLS = [
  ['🍎', 'りんご'], ['🍊', 'みかん'], ['🍇', 'ぶどう'], ['🍓', 'いちご'], ['🍑', 'もも'],
  ['🐶', 'いぬ'], ['🐱', 'ねこ'], ['🐰', 'うさぎ'], ['🐼', 'パンダ'], ['🐸', 'かえる'],
  ['🐥', 'ひよこ'], ['🌸', 'さくら'], ['🚗', 'くるま'], ['⚽', 'サッカーボール'], ['🎈', 'ふうせん'],
];

// むずかしさ → 組の数
export const LEVELS = { easy: 6, normal: 10, hard: 15 };

function shuffled(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 新しいゲーム。state: 0=裏 1=表(めくった) 2=そろった
export function newGame(level, rng = Math.random) {
  const pairs = LEVELS[level];
  const picked = shuffled(SYMBOLS.map((_, i) => i), rng).slice(0, pairs);
  const deck = shuffled([...picked, ...picked], rng);
  return { level, deck, state: deck.map(() => 0), first: -1, pending: null, moves: 0, pairsLeft: pairs };
}

// カードをめくる。戻り値: 'ignore' | 'first' | 'match' | 'miss'
export function flip(g, i) {
  if (g.pending || i < 0 || i >= g.deck.length || g.state[i] !== 0) return 'ignore';
  g.state[i] = 1;
  if (g.first === -1) {
    g.first = i;
    return 'first';
  }
  const f = g.first;
  g.first = -1;
  g.moves++;
  if (g.deck[f] === g.deck[i]) {
    g.state[f] = 2;
    g.state[i] = 2;
    g.pairsLeft--;
    return 'match';
  }
  g.pending = [f, i];
  return 'miss';
}

// はずれた2枚を裏に戻す
export function resolve(g) {
  if (!g.pending) return;
  for (const i of g.pending) g.state[i] = 0;
  g.pending = null;
}

export const isWon = (g) => g.pairsLeft === 0;
