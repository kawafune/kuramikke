// sitemap.xml を作る（public/sitemap.xml）。公開しているページだけを載せる。ビルドのたびに自動で実行される（package.json の prebuild）。
// 公開の判定：published: true で、専門家の確認待ち（expertReview: 'required'）でないもの。サイトの設定は src/config/site.js の READY。
import { readFileSync, writeFileSync } from 'node:fs';
import { AREAS } from '../src/data/areas.js';
import { PAGE_SIZE } from '../src/lib/areaMeta.js';

const BASE = (process.env.VITE_SITE_URL || 'https://kura-mikke.com').replace(/\/$/, '');
const read = (p) => readFileSync(p, 'utf-8');

// オブジェクトごとに分けて、slug/path と published・expertReview を読む
const chunks = (text, key) => text.split(new RegExp(`\\n  \\{\\n    ${key}:`)).slice(1).map((c) => `${key}:${c}`);
const isPublic = (c) => /published: true/.test(c) && !/expertReview: 'required'/.test(c);
const pick = (c, key) => c.match(new RegExp(`${key}: '([^']+)'`))?.[1];

const urls = ['/'];
const site = read('src/config/site.js');
const ready = (k) => new RegExp(`${k}:\\s*true`).test(site);

if (ready('SHUKATSU')) urls.push('/shukatsu');
chunks(read('src/data/shukatsuGuide.js'), 'slug').filter(isPublic).forEach((c) => urls.push(`/shukatsu/${pick(c, 'slug')}`));
if (ready('SEARCH')) urls.push('/search', '/search/nursing', '/search/map');
// 第1段階：src/data/areas.js の区だけ。区の入口・一覧ページ・その区の施設ページ。全国の施設（約11万件）は、まだ載せない
if (ready('SEARCH')) {
  const med = {}; const care = {};
  for (const a of AREAS) {
    med[a.prefCode] ??= JSON.parse(read(`public/data/medical/${a.prefCode}.json`));
    care[a.prefCode] ??= JSON.parse(read(`public/data/kaigo/${a.prefCode}.json`));
    const h = med[a.prefCode].filter((f) => f.city === a.city);
    const n = care[a.prefCode].filter((f) => f.city === a.city);
    urls.push(`/area/${a.slug}`);
    for (const [kind, list] of [['hospitals', h], ['nursing', n]]) {
      const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
      for (let p = 1; p <= pages; p++) urls.push(`/area/${a.slug}/${kind}${p > 1 ? `/${p}` : ''}`);
    }
    h.forEach((f) => urls.push(`/hospitals/${f.id}`));
    n.forEach((f) => urls.push(`/nursing-homes/${f.id}`));
  }
}
if (ready('COLUMN')) {
  urls.push('/column');
  chunks(read('src/data/column.js'), 'slug').filter(isPublic).forEach((c) => urls.push(`/column/${pick(c, 'slug')}`));
}
chunks(read('src/data/businessPages.js'), 'path').filter(isPublic).forEach((c) => urls.push(pick(c, 'path')));
urls.push('/sitemap');

const unique = [...new Set(urls)];
const MAX_PER_FILE = 40000; // sitemap の上限は1ファイル5万件。超えるときは、分割して sitemap.xml を「目次」にする（全国に広げたときのため）
const urlset = (list) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${list.map((u) => `  <url><loc>${BASE}${u}</loc></url>`).join('\n')}\n</urlset>\n`;
if (unique.length <= MAX_PER_FILE) {
  writeFileSync('public/sitemap.xml', urlset(unique));
  console.log(`sitemap.xml：${unique.length}ページ（${BASE}）`);
} else {
  const parts = [];
  for (let i = 0; i < unique.length; i += MAX_PER_FILE) parts.push(unique.slice(i, i + MAX_PER_FILE));
  parts.forEach((list, i) => writeFileSync(`public/sitemap-${i + 1}.xml`, urlset(list)));
  writeFileSync('public/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${parts.map((_, i) => `  <sitemap><loc>${BASE}/sitemap-${i + 1}.xml</loc></sitemap>`).join('\n')}\n</sitemapindex>\n`);
  console.log(`sitemap.xml（目次）＋ ${parts.length}ファイル：${unique.length}ページ（${BASE}）`);
}
