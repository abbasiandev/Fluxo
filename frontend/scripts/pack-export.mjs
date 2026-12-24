// Next 14 static export: preserve defer order and the original files for client navigation.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = 'out';
const cache = new Map();
function pack(paths) {
  const key = paths.join(',');
  if (!cache.has(key)) {
    const body = paths.map(path => readFileSync(join(root, decodeURIComponent(path)), 'utf8')).join('\n;\n');
    // Either the original request or its retry may arrive first.
    const source = 'if (!window.__fluxoEntryStarted) { window.__fluxoEntryStarted = true;\n' + body + '\n}';
    const hash = createHash('sha256').update(source).digest('hex').slice(0, 20);
    const path = '/_next/static/chunks/entry-' + hash + '.js';
    writeFileSync(join(root, path), source);
    cache.set(key, path);
  }
  return cache.get(key);
}
let pages = 0;
for (const file of readdirSync(root, { recursive: true })) {
  if (!file.endsWith('.html')) continue;
  const name = join(root, file);
  const html = readFileSync(name, 'utf8');
  const tags = [...html.matchAll(/<script src="(\/_next\/static\/[\w.%/-]+\.js)" defer=""><\/script>/g)];
  const paths = tags.map(tag => tag[1]);
  // Skip unfamiliar layouts, including custom asset prefixes or interleaved scripts.
  if (!paths[0]?.includes('/webpack-') || !paths[3]?.includes('/pages/_app-') ||
      !paths.at(-1)?.endsWith('/_ssgManifest.js') || !html.includes(tags.map(t => t[0]).join(''))) continue;
  // A single entry on gated pages avoids booting Next with missing dependencies.
  if (!html.includes('id="fluxo-live-price-gate"')) continue;
  const src = pack(paths);
  const scripts = '<script src="' + src + '" defer="" data-fluxo-entry></script>';
  writeFileSync(name, html.replace(tags.map(t => t[0]).join(''), scripts));
  pages++;
}
console.log('Packed deferred scripts for', pages, 'pages into', cache.size, 'distinct bundles');
