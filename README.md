# Top Diff

单人 3D 边路对线小游戏。用支持 WebGL 的桌面浏览器打开即可游玩。

## 离线单文件

在仓库根目录运行 `npm run build`，然后双击 `dist/Top Diff.html`。这个 HTML 可以单独复制到其他电脑。构建只需 Node.js，无需安装 npm 依赖。Three.js、字体、样式和游戏代码都会内嵌，音效由浏览器现场合成。

## 模式

| 模式 | 规则 |
| --- | --- |
| 经典 | 一血、一塔或先到 100 刀 |
| 推塔 | 推掉对面外塔 |
| 六级 | 双方 6 级、2000 金币开局，规则同经典 |
| 缩圈 | 规则同经典；双方 3 级、1000 金币开局，1:00 起出现黄圈并逐步缩小（每 45 秒一圈），圈外持续掉血（参数在 `src/core/map.js` 的 `STORM`） |

## 开发

直接打开仓库根目录的 `index.html` 可运行多文件开发版，它按 `index.html` 里的顺序加载 `src/` 下的脚本。交付前重新构建，避免把旧版本发给玩家。

代码结构、约定、每个英雄的代码分布和改动后要跑的检查，见 [`CLAUDE.md`](CLAUDE.md)。常用命令：

| 命令 | 作用 |
| --- | --- |
| `npm install` | 安装开发工具（只有开发需要，游戏和构建不需要） |
| `npm run build` | 生成 `dist/Top Diff.html` |
| `npm test` / `npm run lint` / `npm run format` | 单元测试 / 代码检查 / 格式化 |
| `npm run check` | 行为回归：工作区和 HEAD 跑 81 局固定种子对局，状态必须完全一致 |

并行开发时，每项改动使用独立 Git 分支和工作树。各分支修改源码，合并后统一构建单文件。

## 标题字体子集

标题字体只保留源码里出现过的字（`vendor/zcool-subset.woff2`，完整字体 `vendor/zcool.woff2` 留作生成来源）。改了界面文字后，`npm run build` 若提示缺字，运行 `python3 tools/subset-font.py` 重新生成（需要 `pip install fonttools brotli`）。缺的字会退回系统字体，不会显示成方块。

## AI 自对弈调参

`src/ai/config.js` 里的 `AITUNE` 是 AI 的可调参数（单行 JSON）。`tools/ai-lab/` 用无画面引擎批量跑对局：

- `node tools/ai-lab/versus.cjs '{"lvlW":0.3}' '{}' 324`：两套参数对打，两边各执一次。
- `node tools/ai-lab/tuner.cjs --hours=8 --work=<目录> --push`：每轮随机改 1~2 个参数和现役参数对打，候选胜率 ≥55% 再复核一轮，合计 ≥53.5% 就写回 `AITUNE`、打包、跑测试、提交（加 `--push` 会推送）。采用记录写在 `tools/ai-lab/REPORT.md`，逐局结果和日志留在工作目录。

- `node tools/ai-lab/duel.cjs mordekaiser i6653,dshield,boots mordekaiser i4633,dshield,boots 9 200`：单挑实验。缩圈模式、没有小兵、双方指定等级和装备、强制打到一方死，左右各打一半，输出胜率、交战时长和剩血。

AI 测试默认用缩圈模式：毒圈逼两边交手，结果更有参考价值。`AI_LAB_MODES=std,lv6,zone` 可以混入其他模式；`DUEL_HTML` 指定另一个打包文件做新旧对比，`DUEL_PATCH` 可以在单挑前临时改一段规则。

需要先 `npm install`（用到 `linkedom`）。
