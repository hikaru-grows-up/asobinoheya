// 静的サイトの生成スクリプト。
// src/pages のページを src/templates/layout.html に流し込み、dist/ に書き出す。
// 依存パッケージなし(Node.js だけで動く)。

import { readFile, writeFile, mkdir, cp, readdir, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(root, 'src');
const pagesDir = path.join(srcDir, 'pages');
const distDir = path.join(root, 'dist');

const site = JSON.parse(await readFile(path.join(root, 'data', 'site.json'), 'utf8'));
const allGames = JSON.parse(await readFile(path.join(root, 'data', 'games.json'), 'utf8'));
const games = allGames.filter((g) => g.published);
const layout = await readFile(path.join(srcDir, 'templates', 'layout.html'), 'utf8');

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ページ先頭の --- で囲まれた部分(title, description)を読む
function parsePage(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) return { meta: {}, body: raw };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: m[2] };
}

function cardArt(g) {
  try {
    return readFileSync(path.join(root, 'src/assets/img/cards', g.id + '.svg'), 'utf8');
  } catch {
    return esc(g.emoji || '🎮');
  }
}

function renderGameList() {
  if (games.length === 0) {
    return '<p class="empty">ゲームは準備中です。もうしばらくお待ちください。</p>';
  }
  const items = games
    .map((g) => {
      const tags = (g.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('');
      return (
        `<li class="game-card"><a href="${esc(g.url)}">` +
        `<span class="game-card__art" aria-hidden="true" style="background:${esc(g.color || '')}">${cardArt(g)}</span>` +
        `<span class="game-card__body"><strong>${esc(g.name)}</strong>` +
        `<span class="game-card__desc">${esc(g.description)}</span>` +
        `<span class="tags">${tags}</span></span>` +
        `<span class="game-card__cta">あそぶ →</span></a></li>`
      );
    })
    .join('\n');
  return `<ul class="game-list">\n${items}\n</ul>`;
}

// トップのカルーセル(games.json から自動で作る。ゲームを足すと、スライドも増える)
function renderHeroSlides() {
  if (games.length === 0) return '';
  const slides = games
    .map((g, i) =>
      `<li class="slide${i === 0 ? ' is-active' : ''}" role="group" aria-roledescription="スライド" aria-label="${i + 1} / ${games.length}">` +
      `<a href="${esc(g.url)}" tabindex="${i === 0 ? '0' : '-1'}">` +
      `<span class="slide__art" aria-hidden="true" style="background:${esc(g.color || '')}">${cardArt(g)}</span>` +
      `<span class="slide__body"><strong>${esc(g.name)}</strong><span>${esc(g.description)}</span></span>` +
      `<span class="slide__cta">あそぶ →</span></a></li>`
    )
    .join('\n');
  return (
    `<div class="carousel" role="region" aria-roledescription="カルーセル" aria-label="ゲームの紹介">` +
    `<ul class="carousel__track">\n${slides}\n</ul>` +
    `<div class="carousel__ctrl" hidden>` +
    `<button type="button" class="carousel__btn" data-dir="-1" aria-label="前のゲーム">‹</button>` +
    `<span class="carousel__dots"></span>` +
    `<button type="button" class="carousel__btn" data-dir="1" aria-label="次のゲーム">›</button>` +
    `</div></div>`
  );
}

function fill(template, vars) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => (key in vars ? vars[key] : ''));
}

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

// 出力先を空にして作り直す
await rm(distDir, { recursive: true, force: true });
await mkdir(distDir, { recursive: true });

// 共通ファイル(CSS・画像など)をそのままコピー
await cp(path.join(srcDir, 'assets'), path.join(distDir, 'assets'), { recursive: true });

// ページを生成(html 以外のファイルはそのままコピー)
let pageCount = 0;
const sitemapUrls = []; // 検索エンジンに知らせるページ
for await (const file of walk(pagesDir)) {
  const rel = path.relative(pagesDir, file);
  const out = path.join(distDir, rel);
  await mkdir(path.dirname(out), { recursive: true });

  if (path.extname(file) !== '.html') {
    await cp(file, out);
    continue;
  }

  const { meta, body } = parsePage(await readFile(file, 'utf8'));
  const urlPath = '/' + rel.split(path.sep).join('/').replace(/index\.html$/, '');
  const pageTitle = meta.title ? `${meta.title} | ${site.name}` : `${site.name} - ${site.tagline}`;

  const content = fill(body, { games: renderGameList(), heroSlides: renderHeroSlides(), gameCount: String(games.length), siteName: esc(site.name) });
  const html = fill(layout, {
    title: esc(pageTitle),
    description: esc(meta.description || site.description),
    canonical: esc(site.url + urlPath),
    ogImage: esc(site.url + '/assets/img/og.png'),
    siteName: esc(site.name),
    year: String(new Date().getFullYear()),
    content,
  });
  await writeFile(out, html, 'utf8');
  pageCount++;
  if (!/noindex/.test(body)) sitemapUrls.push(site.url + urlPath);
}

// 検索エンジン向け:sitemap.xml と robots.txt(ページが増えても自動で更新される)
sitemapUrls.sort();
await writeFile(
  path.join(distDir, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    sitemapUrls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n') +
    '\n</urlset>\n',
  'utf8'
);
await writeFile(path.join(distDir, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`, 'utf8');

// 独自ドメインの設定ファイル(GitHub Pages 用)
if (site.customDomain) {
  await writeFile(path.join(distDir, 'CNAME'), site.customDomain + '\n', 'utf8');
}

// 試験や不具合の連絡で「どの版か」を言えるように、版の情報を書き出す
let rev = 'unknown';
try { rev = execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* git が無くても続ける */ }
await writeFile(path.join(distDir, 'version.txt'), `commit: ${rev}\nbuilt: ${new Date().toISOString()}\n`);

console.log(`ビルド完了: ${pageCount} ページ, 公開ゲーム ${games.length} 本 → dist/`);
