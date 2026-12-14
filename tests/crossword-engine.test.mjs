// クロスワードの自動テスト。実行: node tests/crossword-engine.test.mjs
import * as E from '../src/pages/games/crossword/engine.js';
import { WORDS } from '../src/pages/games/crossword/words.js';

let failed = 0;
const check = (cond, msg) => {
  if (!cond) {
    failed++;
    console.error('NG: ' + msg);
  }
};

// 1. 言葉の一覧が決まりを守っているか
const seen = new Set();
for (const [w, clue] of WORDS) {
  check(/^[ぁ-ゖ]+$/.test(w), `ひらがなだけのはず: ${w}`);
  check(!/[ぁぃぅぇぉっゃゅょゎー]/.test(w), `小さい文字・のばす棒は使わない: ${w}`);
  check([...w].length >= 2, `2文字以上のはず: ${w}`);
  check(!seen.has(w), `重複している: ${w}`);
  check(typeof clue === 'string' && clue.length >= 4, `カギが短すぎる: ${w}`);
  seen.add(w);
}
console.log(`言葉の数: ${WORDS.length}`);

// 2. 濁点の切り替え
check(E.toggleDakuten('か') === 'が' && E.toggleDakuten('が') === 'か', 'か⇔が');
check(E.toggleDakuten('は') === 'ば' && E.toggleDakuten('ば') === 'ぱ' && E.toggleDakuten('ぱ') === 'は', 'は→ば→ぱ→は');
check(E.toggleDakuten('あ') === 'あ', '濁点がつかない文字はそのまま');

// 3. 盤面づくり
const stats = {};
const t0 = Date.now();
for (const level of Object.keys(E.LEVELS)) {
  const counts = [];
  for (let n = 0; n < 40; n++) {
    const p = E.newPuzzle(level);
    counts.push(p.words.length);
    check(p.cells.length === p.rows * p.cols, `${level}: マスの数が合う`);

    // 置かれた言葉が、盤面の文字と一致するか
    const covered = Array(p.cells.length).fill(0);
    for (const w of p.words) {
      const idxs = E.wordCells(p, w);
      check(idxs.length === [...w.word].length, `${level}: 長さが合う ${w.word}`);
      idxs.forEach((idx, i) => {
        check(p.cells[idx] === [...w.word][i], `${level}: 文字が合う ${w.word}`);
        covered[idx] |= w.dir === 'a' ? 1 : 2;
      });
    }
    // 文字のあるマスは、必ずどれかの言葉に使われている
    p.cells.forEach((ch, i) => check(ch === null || covered[i] > 0, `${level}: 余分な文字がある`));

    // 並んだ2文字以上の並びは、必ず登録された言葉のはず(意図しない言葉ができていない)
    const registered = new Set(p.words.map((w) => `${w.dir}:${w.r}:${w.c}:${w.word}`));
    for (const dir of ['a', 'd']) {
      const outer = dir === 'a' ? p.rows : p.cols;
      const inner = dir === 'a' ? p.cols : p.rows;
      for (let o = 0; o < outer; o++) {
        let run = '';
        let start = 0;
        const flush = () => {
          if ([...run].length >= 2) {
            const r = dir === 'a' ? o : start;
            const c = dir === 'a' ? start : o;
            check(registered.has(`${dir}:${r}:${c}:${run}`), `${level}: 意図しない並び「${run}」`);
          }
          run = '';
        };
        for (let i = 0; i < inner; i++) {
          const idx = dir === 'a' ? o * p.cols + i : i * p.cols + o;
          if (p.cells[idx] !== null) {
            if (!run) start = i;
            run += p.cells[idx];
          } else flush();
        }
        flush();
      }
    }
    // 同じ言葉が2回出ない
    check(new Set(p.words.map((w) => w.word)).size === p.words.length, `${level}: 言葉の重複`);
    // 番号が1から順にふられている
    const nums = p.nums.filter((x) => x > 0);
    check(nums.every((x, i) => x === i + 1), `${level}: 番号が順番`);
    check(p.words.every((w) => w.num > 0 && p.nums[w.r * p.cols + w.c] === w.num), `${level}: 言葉の番号が開始マスと合う`);

    // 判定
    const entries = p.cells.map((ch) => ch || '');
    check(E.checkEntries(p, entries).complete, `${level}: 正解で完成になる`);
    const i0 = p.cells.findIndex((c) => c !== null);
    entries[i0] = entries[i0] === 'あ' ? 'い' : 'あ';
    const res = E.checkEntries(p, entries);
    check(!res.complete && res.wrong.length === 1, `${level}: まちがいを見つける`);
  }
  const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
  stats[level] = { avg: avg.toFixed(1), min: Math.min(...counts), max: Math.max(...counts) };
}
console.log('置けた言葉の数(40回):', JSON.stringify(stats));
console.log(`所要時間: ${Date.now() - t0}ms`);
check(stats.easy.min >= 7, 'かんたんは7個以上');
check(stats.normal.min >= 11, 'ふつうは11個以上');
check(stats.hard.min >= 15, 'むずかしいは15個以上');

console.log(failed ? `失敗 ${failed} 件` : 'すべて OK');
process.exit(failed ? 1 : 0);
