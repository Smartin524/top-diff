"""把标题字体裁成只含游戏里用到的字，生成 vendor/zcool-subset.woff2。

用法（需要 fonttools 和 brotli：pip install fonttools brotli）：
    python3 tools/subset-font.py

改了界面文字后重新运行一次。npm run build 会检查源码里有没有子集外的新字，有就提示。
缺字时浏览器会退回苹方/雅黑显示，不会出现方块。
"""
import unicodedata
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
SOURCES = [ROOT / 'index.html', *sorted((ROOT / 'src').rglob('*.js')), *sorted((ROOT / 'src').rglob('*.css'))]
FULL = ROOT / 'vendor' / 'zcool.woff2'
OUT = ROOT / 'vendor' / 'zcool-subset.woff2'
LIST = ROOT / 'vendor' / 'zcool-subset.txt'


def wanted_chars():
    chars = {chr(c) for c in range(0x20, 0x7f)}  # 英文、数字、符号全留
    for path in SOURCES:
        chars.update(ch for ch in path.read_text(encoding='utf-8') if ord(ch) > 0x7f)
    return ''.join(sorted(ch for ch in chars if unicodedata.category(ch)[0] != 'C'))  # 和 build.mjs 的检查一致：去掉控制字符


def main():
    text = wanted_chars()
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = ['*']
    options.name_IDs = ['*']
    options.notdef_outline = True
    font = subset.load_font(str(FULL), options)
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=text)
    subsetter.subset(font)
    subset.save_font(font, str(OUT), options)
    LIST.write_text(text, encoding='utf-8')
    print(f'{len(text)} 个字符，{FULL.stat().st_size // 1024} KB -> {OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
