import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = new URL('./', import.meta.url);
const readText = path => readFileSync(new URL(path, root), 'utf8');
// 标题字体用裁过的子集（tools/subset-font.py 生成）。源码里出现子集外的新字时提醒重新生成；缺的字会退回系统字体显示。
const font = readFileSync(new URL('vendor/zcool-subset.woff2', root)).toString('base64');
const covered = new Set(readText('vendor/zcool-subset.txt'));
const sources = [
  'index.html',
  'src/style.css',
  ...readdirSync(new URL('src/', root), { recursive: true })
    .filter(f => f.endsWith('.js'))
    .map(f => 'src/' + f)
];
const missing = new Set();
for (const path of sources)
  for (const ch of readText(path))
    if (ch.codePointAt(0) > 0x7f && !covered.has(ch) && /\P{C}/u.test(ch)) missing.add(ch);
if (missing.size)
  console.warn(
    `字体子集缺 ${missing.size} 个字：${[...missing].join('')}\n请运行 python3 tools/subset-font.py 重新生成（需要 pip install fonttools brotli）。`
  );
const css = readText('src/style.css').replace(
  '../vendor/zcool-subset.woff2',
  () => 'data:font/woff2;base64,' + font
);
const licenses = ['vendor/three.LICENSE', 'vendor/zcool.LICENSE'].map(readText).join('\n');
// Build stamp for combat logs: date + git commit (if available).
let stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
try {
  stamp +=
    ' ' +
    execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
} catch {}
const html = readText('index.html')
  .replace('<link rel="stylesheet" href="src/style.css">', () => '<style>\n' + css + '\n</style>')
  .replace(
    /<script src="([^"]+)"><\/script>/g,
    (_, path) =>
      `<script data-src="${path}">\n` +
      readText(path)
        .replace("'__BUILD__'", () => JSON.stringify(stamp))
        .replace(/<\/script/gi, '<\\/script') +
      '\n</script>'
  )
  .replace('</body>', () => '<!-- Bundled licenses\n' + licenses + '\n-->\n</body>');
// Optional output path (tools/check builds a second copy); defaults to dist/.
const out = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('dist/Top Diff.html', root));
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
