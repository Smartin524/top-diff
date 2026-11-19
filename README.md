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
| 缩圈 | 规则同经典；双方 3 级、1000 金币开局，1:30 起出现黄圈并逐步缩小（每 45 秒一圈），圈外持续掉血（参数在 `src/game.js` 的 `STORM`） |

## 开发

直接打开仓库根目录的 `index.html` 可运行多文件开发版。它通过相对路径读取本地资源。交付前重新构建，避免把旧版本发给玩家。

| 文件 | 职责 |
| --- | --- |
| `src/game.js` | 对局状态、地形、装备、英雄技能、音效和战斗更新 |
| `src/ai.js` | 电脑决策、短期预演和状态还原 |
| `src/render.js` | 3D 场景、动画、镜头和战场绘制 |
| `src/input.js` | 鼠标、键盘和窗口切换 |
| `src/ui.js` | 选人、商店、HUD、暂停和结算 |
| `src/main.js` | 初始化和逐帧调度 |
| `src/style.css` | 界面样式 |

并行开发时，每项改动使用独立 Git 分支和工作树。各分支修改源码，合并后统一构建单文件。

## 标题字体子集

标题字体只保留源码里出现过的字（`vendor/zcool-subset.woff2`，完整字体 `vendor/zcool.woff2` 留作生成来源）。改了界面文字后，`npm run build` 若提示缺字，运行 `python3 tools/subset-font.py` 重新生成（需要 `pip install fonttools brotli`）。缺的字会退回系统字体，不会显示成方块。

## AI 自对弈调参

`src/ai.js` 顶部的 `AITUNE` 是 AI 的可调参数（单行 JSON）。`tools/ai-lab/` 用无画面引擎批量跑对局：

- `node tools/ai-lab/versus.cjs '{"lvlW":0.3}' '{}' 324`：两套参数对打，两边各执一次。
- `node tools/ai-lab/tuner.cjs --hours=8 --work=<目录> --push`：每轮随机改 1~2 个参数和现役参数对打，候选胜率 ≥55% 再复核一轮，合计 ≥53.5% 就写回 `AITUNE`、打包、跑测试、提交（加 `--push` 会推送）。采用记录写在 `tools/ai-lab/REPORT.md`，逐局结果和日志留在工作目录。

需要 `linkedom`：`npm i -D linkedom`，或用 `NODE_PATH` 指到已有的 `node_modules`。
