import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('./', import.meta.url);
const readText = path => readFileSync(new URL(path, root), 'utf8');
const font = readFileSync(new URL('vendor/zcool.woff2', root)).toString('base64');
const css = readText('src/style.css').replace('../vendor/zcool.woff2', () => 'data:font/woff2;base64,' + font);
const licenses = ['vendor/three.LICENSE', 'vendor/zcool.LICENSE'].map(readText).join('\n');
const html = readText('index.html')
  .replace('<link rel="stylesheet" href="src/style.css">', () => '<style>\n' + css + '\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, path) =>
    '<script>\n' + readText(path).replace(/<\/script/gi, '<\\/script') + '\n</script>')
  .replace('</body>', () => '<!-- Bundled licenses\n' + licenses + '\n-->\n</body>');
mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/Top Diff.html', root), html);
