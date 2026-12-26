// Next Pages Router static export. Deliver the initial scripts in their original
// order after __NEXT_DATA__. Keep the original chunks for client navigation.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';

const root = resolve('out');
const chunks = new Map();
function inline(src) {
  const name = resolve(root, decodeURIComponent(src.slice(1)));
  if (!name.startsWith(root + sep)) throw new Error('Invalid static path');
  if (!chunks.has(name)) {
    // React creates a detached script using a literal closing tag.
    const js = readFileSync(name, 'utf8').replace(/<\/script/gi, tag => '<\\/' + tag.slice(2));
    if (/<\/script|<!--/i.test(js)) throw new Error('Unsafe inline script: ' + name);
    chunks.set(name, '<script>\n' + js + '\n</script>');
  }
  return chunks.get(name);
}
let count = 0;
for (const file of readdirSync(root, { recursive: true })) {
  if (!file.endsWith('.html')) continue;
  const name = resolve(root, file);
  const html = readFileSync(name, 'utf8');
  const scripts = [...html.matchAll(/<script src="(\/_next\/static\/[^"]+\.js)" defer=""><\/script>/g)];
  const tags = scripts.map(tag => tag[0]).join('');
  if (!scripts.length && process.env.NEXT_PUBLIC_BASE_PATH) continue;
  if (!scripts[0]?.[1].includes('/webpack-') || !scripts.at(-1)[1].endsWith('/_ssgManifest.js') ||
      !html.includes(tags) || !html.includes('id="__NEXT_DATA__"') || !html.includes('</body>')) {
    throw new Error('Unexpected Next script order in ' + file);
  }
  const startup = scripts.map(tag => inline(tag[1])).join('');
  writeFileSync(name, html.replace(tags, '').replace('</body>', () => startup + '</body>'));
  count++;
}
console.log('Inlined initial scripts for', count, 'pages');
