import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, '..');

const SITE_URL = 'https://fluxo.ir';
const today = new Date().toISOString().slice(0, 10);

const productsSource = fs.readFileSync(path.join(frontendRoot, 'data', 'products.ts'), 'utf8');
const productSlugs = Array.from(
  new Set(Array.from(productsSource.matchAll(/"slug":\s*"([^"]+)"/g), (match) => match[1])),
);

const guidesRaw = fs.readFileSync(path.join(frontendRoot, 'data', 'guides.json'), 'utf8');
const guides = JSON.parse(guidesRaw);

const excludedBlogSlugs = new Set([
  'spotify-premium-benefits',
  'apple-music-vs-spotify-2026',
  'google-drive-unlimited-storage',
]);
const blogPostsSource = fs.readFileSync(path.join(frontendRoot, 'data', 'blog-posts.ts'), 'utf8');
const extraBlogSlugs = Array.from(blogPostsSource.matchAll(/slug:\s*'([^']+)'/g), (match) => match[1]).filter(
  (slug) => !excludedBlogSlugs.has(slug),
);

const entries = [
  { loc: `${SITE_URL}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
  { loc: `${SITE_URL}/products/`, lastmod: today, changefreq: 'daily', priority: '0.9' },
  { loc: `${SITE_URL}/blog/`, lastmod: today, changefreq: 'weekly', priority: '0.8' },
  { loc: `${SITE_URL}/about/`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
  { loc: `${SITE_URL}/contact/`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
  { loc: `${SITE_URL}/policy/`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
];

for (const slug of productSlugs) {
  entries.push({
    loc: `${SITE_URL}/products/${slug}/`,
    lastmod: today,
    changefreq: 'daily',
    priority: '0.85',
  });
}

const seenBlogSlugs = new Set();
for (const guide of guides) {
  if (!guide || !guide.slug || seenBlogSlugs.has(guide.slug)) continue;
  seenBlogSlugs.add(guide.slug);
  entries.push({
    loc: `${SITE_URL}/blog/${guide.slug}/`,
    lastmod: typeof guide.publishDate === 'string' && guide.publishDate ? guide.publishDate : today,
    changefreq: 'monthly',
    priority: '0.7',
  });
}
for (const slug of extraBlogSlugs) {
  if (seenBlogSlugs.has(slug)) continue;
  seenBlogSlugs.add(slug);
  entries.push({
    loc: `${SITE_URL}/blog/${slug}/`,
    lastmod: today,
    changefreq: 'monthly',
    priority: '0.7',
  });
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

const xmlLines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries.map(
    (item) =>
      `  <url>\n    <loc>${escapeXml(item.loc)}</loc>\n    <lastmod>${escapeXml(item.lastmod)}</lastmod>\n    <changefreq>${escapeXml(item.changefreq)}</changefreq>\n    <priority>${escapeXml(item.priority)}</priority>\n  </url>`,
  ),
  '</urlset>',
  '',
];

const outPath = path.join(frontendRoot, 'public', 'sitemap.xml');
fs.writeFileSync(outPath, xmlLines.join('\n'), 'utf8');
console.log(`Generated sitemap.xml with ${entries.length} URLs (${productSlugs.length} products, ${seenBlogSlugs.size} guides/posts).`);
