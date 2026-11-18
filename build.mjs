import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';

const root = new URL('./', import.meta.url);
const readText = path => readFileSync(new URL(path, root), 'utf8');
// 标题字体用裁过的子集（tools/subset-font.py 生成）。源码里出现子集外的新字时提醒重新生成；缺的字会退回系统字体显示。
const font = readFileSync(new URL('vendor/zcool-subset.woff2', root)).toString('base64');
const covered = new Set(readText('vendor/zcool-subset.txt'));
const sources = ['index.html', 'src/style.css', ...readdirSync(new URL('src/', root)).filter(f => f.endsWith('.js')).map(f => 'src/' + f)];
const missing = new Set();
for (const path of sources) for (const ch of readText(path)) if (ch.codePointAt(0) > 0x7f && !covered.has(ch) && /\P{C}/u.test(ch)) missing.add(ch);
if (missing.size) console.warn(`字体子集缺 ${missing.size} 个字：${[...missing].join('')}\n请运行 python3 tools/subset-font.py 重新生成（需要 pip install fonttools brotli）。`);
const css = readText('src/style.css').replace('../vendor/zcool-subset.woff2', () => 'data:font/woff2;base64,' + font);
const licenses = ['vendor/three.LICENSE', 'vendor/zcool.LICENSE', 'art/meshopt.LICENSE'].map(readText).join('\n');
const html = readText('index.html')
  .replace('<link rel="stylesheet" href="src/style.css">', () => '<style>\n' + css + '\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, path) =>
    (path.startsWith('art/') ? '<script data-hero-art>\n' : '<script>\n') + readText(path).replace(/<\/script/gi, '<\\/script') + '\n</script>')
  .replace('</body>', () => '<!-- Bundled licenses\n' + licenses + '\n-->\n</body>');
mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/Top Diff.html', root), html);
