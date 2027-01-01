/**
 * コラムのページを原稿から作る。
 *
 * 使い方: node scripts/build-column.mjs
 *   docs/column/<slug>.md            原稿（frontmatter: title / description / excerpt / slug / date）
 *   docs/column/<slug>.figures.html  図。`<!-- figure -->` で区切り、原稿の `<!-- 図: … -->` に上から順に入る。
 *                                    先頭の `<!-- hero -->` の塊は題の下に入る
 *   lp/images/column/<slug>-eyecatch.png  共有用の画像を兼ねる（1200×630）
 *   → lp/column/<slug>/index.html と lp/column/index.html
 *
 * i18n.js は読み込まない（title と description をトップページのものに書き換えるため）。
 * 使える書式: ## 見出し / 段落 / - 箇条書き / 1. 手順 / [文字](URL) / **強調** / 裸の URL
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'docs', 'column');
const OUT = join(ROOT, 'lp', 'column');
const SITE = 'https://pomocare.com';

// css / js はブラウザに 7 日残るので、中身が変わったら URL も変わるようにする
const asset = (path) =>
  `${path}?v=${createHash('sha256').update(readFileSync(join(ROOT, 'lp', path))).digest('hex').slice(0, 8)}`;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function link(url, text) {
  const external = !url.startsWith(SITE) && !url.startsWith('https://app.pomocare.com');
  const href = url.startsWith(SITE + '/') ? url.slice(SITE.length) : url;
  return `<a href="${href}"${external ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`;
}

function inline(s) {
  return esc(s)
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)|(https?:\/\/[^\s（）]+)/g, (_, t, u, bare) => (bare ? link(bare, bare) : link(u, t)))
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function renderBody(md, figures, slug) {
  let used = 0;
  const html = md.split(/\r?\n\s*\r?\n/).map((b) => b.trim()).filter(Boolean).map((b) => {
    if (/^<!-- 図:/.test(b)) {
      if (used >= figures.length) throw new Error(`${slug}: 図が足りない: ${b}`);
      return figures[used++];
    }
    if (b.startsWith('## ')) return `<h2>${inline(b.slice(3))}</h2>`;
    const lines = b.split(/\r?\n/);
    const list = (re, tag) => `<${tag}>\n${lines.map((l) => `  <li>${inline(l.replace(re, ''))}</li>`).join('\n')}\n</${tag}>`;
    if (lines.every((l) => /^- /.test(l))) return list(/^- /, 'ul');
    if (lines.every((l) => /^\d+\. /.test(l))) return list(/^\d+\. /, 'ol');
    return `<p>${inline(lines.join(''))}</p>`;
  });
  if (used !== figures.length) throw new Error(`${slug}: 使われていない図がある（${figures.length - used} 点）`);
  return html.join('\n');
}

const jaDate = (d) => { const [y, m, day] = d.split('-').map(Number); return `${y}年${m}月${day}日`; };

function page({ title, headTitle, description, path, main, jsonLd, ogType, ogImage, ogAlt }) {
  const nav = `<li><a href="/#features">機能</a></li>
        <li><a href="/#pricing">料金</a></li>
        <li><a href="/#faq">FAQ</a></li>`;
  return `<!DOCTYPE html>
<html lang="ja" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(headTitle)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${SITE}${path}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:url" content="${SITE}${path}">
  <meta property="og:image" content="${SITE}${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
${ogAlt ? `  <meta property="og:image:alt" content="${ogAlt}">\n` : ''}  <meta property="og:site_name" content="PomoCare">
  <meta property="og:locale" content="ja_JP">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/svg+xml" href="/images/favicon.svg">
  <link rel="stylesheet" href="${asset('/css/style.css')}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+JP:wght@400;500;600;700;800&display=swap" rel="stylesheet">
</head>
<body>

  <header class="header" id="header">
    <nav class="nav container">
      <a href="/" class="logo" aria-label="PomoCare">
        <img src="/images/logo_dark.svg" class="logo-img" alt="PomoCare" height="26">
      </a>
      <ul class="nav-links">
        ${nav}
      </ul>
      <div class="nav-actions">
        <a href="https://app.pomocare.com" class="btn btn-sm btn-primary nav-cta">アプリを開く</a>
      </div>
      <button class="hamburger" id="hamburger" aria-label="メニュー">
        <span></span><span></span><span></span>
      </button>
    </nav>
  </header>

  <div class="mobile-nav" id="mobileNav">
    <a href="/#features">機能</a>
    <a href="/#pricing">料金</a>
    <a href="/#faq">FAQ</a>
    <a href="https://app.pomocare.com" class="btn btn-primary">アプリを開く</a>
  </div>

  <main class="column-page">
${main}
  </main>

  <footer class="footer">
    <div class="container footer-inner">
      <div class="footer-top">
        <div>
          <div class="footer-brand">
            <img src="/images/logo_dark.svg" class="logo-img" alt="PomoCare" height="22">
          </div>
          <p class="footer-brand-desc">ポモドーロ・テクニックで集中力を高めるフォーカスタイマーアプリ</p>
        </div>
        <div class="footer-columns">
          <div class="footer-col">
            <h4>プロダクト</h4>
            <ul>
              <li><a href="/#features">機能</a></li>
              <li><a href="/#pricing">料金</a></li>
              <li><a href="/#faq">FAQ</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h4>リソース</h4>
            <ul>
              <li><a href="/manual/">マニュアル</a></li>
              <li><a href="/column/">コラム</a></li>
              <li><a href="/support/">サポート</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h4>法的情報</h4>
            <ul>
              <li><a href="/privacy/">プライバシーポリシー</a></li>
              <li><a href="/terms/">利用規約</a></li>
              <li><a href="/tokushoho/">特定商取引法に基づく表記</a></li>
            </ul>
          </div>
        </div>
      </div>
      <div class="footer-bottom">
        <div class="footer-copy">
          <p>&copy; 2026 PomoCare</p>
        </div>
      </div>
    </div>
  </footer>

  <div id="cookieBanner" class="cookie-banner">
    <div class="cookie-banner__inner">
      <div id="cookieBannerText" class="cookie-banner__text"></div>
      <div class="cookie-banner__actions">
        <button id="cookieDecline" class="btn btn-sm btn-outline">拒否する</button>
        <button id="cookieAccept" class="btn btn-sm btn-primary">同意する</button>
      </div>
    </div>
  </div>

  <script src="${asset('/js/analytics.js')}"></script>
  <script src="${asset('/js/theme.js')}"></script>
  <script src="${asset('/js/main.js')}"></script>
  <script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2).replace(/</g, '\\u003c')}
  </script>
</body>
</html>
`;
}

const crumbs = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })),
});

// ---------------------------------------------
const articles = [];
for (const file of readdirSync(SRC).filter((f) => f.endsWith('.md'))) {
  const raw = readFileSync(join(SRC, file), 'utf-8');
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) continue; // 原稿だけが frontmatter を持つ
  const meta = Object.fromEntries(m[1].split(/\r?\n/).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  for (const k of ['title', 'description', 'excerpt', 'slug', 'date']) if (!meta[k]) throw new Error(`${file}: ${k} が無い`);

  const figFile = join(SRC, `${meta.slug}.figures.html`);
  const parts = existsSync(figFile) ? readFileSync(figFile, 'utf-8').split(/<!-- figure -->/) : [''];
  const hero = parts[0].replace('<!-- hero -->', '').trim();
  const ogAlt = (hero.match(/ alt="([^"]*)"/) || [])[1]; // アイキャッチの alt をそのまま使う
  const figures = parts.slice(1).map((s) => s.trim());

  const [body, sources] = m[2].split(/^## 出典\s*$/m);
  const path = `/column/${meta.slug}/`;
  const ogPath = `/images/column/${meta.slug}-eyecatch.png`;
  const ogImage = existsSync(join(ROOT, 'lp', ogPath)) ? ogPath : '/images/og-image.png';
  const main = `    <nav class="column-breadcrumb" aria-label="現在の場所"><a href="/">PomoCare</a> / <a href="/column/">コラム</a></nav>
    <article>
      <h1 class="column-title">${esc(meta.title)}</h1>
      <p class="column-date"><time datetime="${meta.date}">${jaDate(meta.date)}</time></p>
${hero}
      <div class="column-body">
${renderBody(body, figures, meta.slug)}
${sources ? `<section class="column-sources">\n<h2>出典</h2>\n${renderBody(sources, [], meta.slug)}\n</section>` : ''}
      </div>
    </article>`;
  mkdirSync(join(OUT, meta.slug), { recursive: true });
  writeFileSync(join(OUT, meta.slug, 'index.html'), page({
    title: meta.title, headTitle: `${meta.title} | PomoCare`, description: meta.description, path, main, ogType: 'article', ogImage, ogAlt,
    jsonLd: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'Article', headline: meta.title, description: meta.description, datePublished: meta.date, inLanguage: 'ja',
        image: SITE + ogImage, mainEntityOfPage: SITE + path,
        author: { '@type': 'Organization', name: 'PomoCare', url: SITE + '/' }, publisher: { '@type': 'Organization', name: 'PomoCare', url: SITE + '/' } },
      crumbs([['PomoCare', '/'], ['コラム', '/column/'], [meta.title, path]]),
    ] },
  }));
  articles.push(meta);
  console.log(`lp/column/${meta.slug}/index.html`);
}

articles.sort((a, b) => b.date.localeCompare(a.date));
writeFileSync(join(OUT, 'index.html'), page({
  title: 'コラム', headTitle: 'コラム | PomoCare', path: '/column/', ogType: 'website', ogImage: '/images/og-image.png',
  description: 'ポモドーロ・テクニックと、時間の区切り方についてのコラム。',
  main: `    <nav class="column-breadcrumb" aria-label="現在の場所"><a href="/">PomoCare</a></nav>
    <h1 class="column-title">コラム</h1>
    <ul class="column-list">
${articles.map((a) => `      <li><a href="/column/${a.slug}/"><h2>${esc(a.title)}</h2><p>${esc(a.excerpt)}</p><p class="column-list__date"><time datetime="${a.date}">${jaDate(a.date)}</time></p></a></li>`).join('\n')}
    </ul>`,
  jsonLd: { '@context': 'https://schema.org', ...crumbs([['PomoCare', '/'], ['コラム', '/column/']]) },
}));
console.log('lp/column/index.html');
