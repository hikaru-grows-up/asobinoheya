// 全ゲーム共通の機械チェック(ブラウザ不要)。ゲームが増えても、毎回、全部を一度に調べる。
// 使い方: npm run build のあとに  node tests/site-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));
let failed = 0;
const ng = (id, msg) => { failed++; console.log(`NG  [${id}] ${msg}`); };

const games = JSON.parse(read('data/games.json')).filter((g) => g.published);
const testFiles = fs.readdirSync(path.join(root, 'tests')).filter((f) => f.endsWith('.test.mjs'));
const fixturesSrc = read('src/pages/test-fixtures/fixtures.js');
const sitemap = exists('dist/sitemap.xml') ? read('dist/sitemap.xml') : null;
const docs = fs.readdirSync(path.join(root, 'docs/試験項目書')).filter((f) => /^\d\d_.*\.md$/.test(f));
const titles = new Map();
const descs = new Map();
if (!sitemap) ng('build', 'dist/sitemap.xml がありません。先に npm run build を実行してください');

for (const g of games) {
  const dir = `src/pages${g.url}`;
  const slug = g.url.split('/').filter(Boolean).pop();
  // S01 必要なファイル
  const needCss = exists(`${dir}index.html`) && /style\.css/.test(read(`${dir}index.html`));
  for (const f of ['index.html', 'game.js', 'engine.js', ...(needCss ? ['style.css'] : [])]) if (!exists(`${dir}${f}`)) ng('S01', `${g.id}: ${dir}${f} がありません`);
  if (!exists(`src/assets/img/cards/${g.id}.svg`)) ng('S02', `${g.id}: カードの絵 cards/${g.id}.svg がありません`);
  if (!g.name || !g.description || !g.emoji || !g.color) ng('S03', `${g.id}: games.json の項目(name/description/emoji/color)が足りません`);
  // S04 保存キーの名前
  const js = exists(`${dir}game.js`) ? read(`${dir}game.js`) : '';
  if (!js.includes(`asobinoheya.${g.id}.v1`)) ng('S04', `${g.id}: 保存キー asobinoheya.${g.id}.v1 が game.js に見つかりません`);
  // S05 外部への通信・外部ファイルの読み込みがない
  for (const f of ['index.html', 'game.js', 'style.css', 'engine.js']) {
    if (!exists(`${dir}${f}`)) continue;
    const src = read(`${dir}${f}`).replace(/http:\/\/www\.w3\.org\/\d+\/svg/g, '');
    const m = src.match(/https?:\/\/[^\s"'`)<>]+/g);
    if (m) ng('S05', `${g.id}: ${f} に外部のURLがあります: ${[...new Set(m)].slice(0, 3).join(', ')}`);
    if (/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket)\b/.test(src) && f.endsWith('.js')) ng('S05', `${g.id}: ${f} に通信のコードがあります`);
    if (/\b(document\.cookie)\b/.test(src)) ng('S05', `${g.id}: ${f} が Cookie を使っています`);
  }
  // S06 ルールの自動テスト
  const hasTest = testFiles.some((t) => read(`tests/${t}`).includes(`games/${slug}/engine.js`));
  if (!hasTest) ng('S06', `${g.id}: engine.js を調べる自動テストがありません`);
  // S07 固定盤面
  if (!fixturesSrc.includes(`game: '${g.id}'`) && !fixturesSrc.includes(`game: '${slug}'`)) ng('S07', `${g.id}: 試験用の固定盤面がありません`);
  // S08 試験項目書
  if (!docs.some((d) => read(`docs/試験項目書/${d}`).includes(`対象URL: https://asobinoheya.com${g.url}`))) ng('S08', `${g.id}: 試験項目書が見つかりません`);
  // S09 公開ページ(ビルド結果)
  const out = `dist${g.url}index.html`;
  if (!exists(out)) { ng('S09', `${g.id}: dist${g.url} がありません(ビルドしましたか)`); continue; }
  const html = read(out);
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  const h1 = (html.match(/<h1[^>]*>([^<]*)<\/h1>/) || [])[1] || '';
  if (!title) ng('S09', `${g.id}: title がありません`);
  if (!desc) ng('S09', `${g.id}: description がありません`);
  if (h1.trim() !== g.name.trim()) ng('S09', `${g.id}: 見出し「${h1}」が games.json の名前「${g.name}」と違います`);
  if (titles.has(title)) ng('S10', `${g.id}: title が ${titles.get(title)} と同じです`); else titles.set(title, g.id);
  if (descs.has(desc)) ng('S10', `${g.id}: description が ${descs.get(desc)} と同じです`); else descs.set(desc, g.id);
  if (sitemap && !sitemap.includes(g.url)) ng('S11', `${g.id}: sitemap.xml に ${g.url} がありません`);
  // S12 遊び方・コツ・FAQ の本文
  if (!/遊び方|ルール/.test(html) || !/よくある質問/.test(html)) ng('S12', `${g.id}: 「遊び方/ルール」か「よくある質問」の見出しがありません`);
  // S13 hidden 属性が効かなくなる書き方(display を指定したクラスに hidden を付ける)
  const css = exists(`${dir}style.css`) ? read(`${dir}style.css`) : '';
  const idx = read(`${dir}index.html`);
  const hiddenClasses = new Set();
  for (const m of (idx + js).matchAll(/<[^<>]*(?<![-\w])hidden\b[^<>]*>/g)) {
    const c = (m[0].match(/class\s*=\s*["']([^"']*)["']/) || [])[1] || '';
    for (const k of c.split(/\s+/)) if (k) hiddenClasses.add(k);
  }
  for (const c of hiddenClasses) {
    const decl = css.match(new RegExp(`(^|[\\s,}])\\.${c.replace(/[-]/g, '\\-')}\\s*\\{[^}]*display\\s*:`));
    const guard = css.includes(`.${c}[hidden]`);
    if (decl && !guard) ng('S13', `${g.id}: .${c} に display があり、hidden が効かない恐れ(.${c}[hidden] { display: none; } を足す)`);
  }
}
console.log(failed ? `\n失敗 ${failed} 件(${games.length} ゲームを確認)` : `全ゲーム共通の機械チェック: ${games.length} ゲームすべて合格`);
process.exit(failed ? 1 : 0);
