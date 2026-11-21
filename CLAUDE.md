# Top Diff 开发说明（给 AI 和开发者）

单人 3D 上路对线小游戏。纯浏览器脚本 + Three.js，没有框架、没有打包器。`npm run build` 把所有脚本内联成一个可以双击打开的 `dist/Top Diff.html`。

## 运行和检查

| 命令 | 作用 |
| --- | --- |
| `npm install` | 装开发工具（eslint、prettier、linkedom）。游戏本身和构建不需要任何依赖 |
| `npm run build` | 生成 `dist/Top Diff.html`。提示字体缺字时见 README |
| `npm test` | 单元测试（AI 预演的状态回滚） |
| `npm run lint` | ESLint。必须 0 error |
| `npm run format` | Prettier 格式化。提交前跑 |
| `npm run check` | **行为回归**：把 HEAD 和工作区各打包一份，跑 81 局固定种子的无画面对局，要求状态逐字节相同（约 3–6 分钟） |
| `npm run check -- <ref> --visual` | 另外比对 64 张固定场景截图（约 20 分钟，需要 Playwright + Chromium） |

开发版直接打开根目录 `index.html` 即可（按顺序加载 `src/` 下的脚本）。

**改动后的要求**

- 纯重构、改名、整理（不该改变玩法）：必须 `npm run check` 通过；动了 `src/render/`、`src/ui/` 再加 `--visual`。
- 有意改玩法或 AI：`check` 会失败，这是正常的。改 AI 时用 `tools/ai-lab/versus.cjs` 做自对弈对比、`tools/ai-lab/duel.cjs` 做单挑对比（见 README）。
- **AI 测试一律用缩圈（`zone`）模式**：毒圈逼两边交手，结果才有参考价值。versus/tuner 默认就是 zone（`AI_LAB_MODES` 可改），duel 直接在已缩到半径 1250 的圈里开打。
- AI 互打只能当参考：两边都是同一套 AI，"更敢打"往往占便宜，真人会惩罚的毛病测不出来。用户贴的战斗日志更能说明问题。
- 改了画面：用 Playwright 截图自己看一遍，再说"改好了"。
- 提交前：`npm run format`、`npm run lint`、`npm test`、`npm run build`。

## 代码结构

所有文件都是普通 `<script>`，共享一个全局作用域。**加载顺序写在 `index.html` 里，顺序很重要**：一个文件顶层直接执行的代码，只能用前面文件里已经定义的东西。函数体里的引用不受影响（运行时所有文件都已加载）。新增文件时要在 `index.html` 里放到合适的位置；构建和测试都按这个顺序读取。

```
src/
  core/        util.js（$、clamp、dist、R5、SIM 标志）  map.js（路线、导航、毒圈、草丛）
  data/        rules.js（复活时间、难度）  heroes.js（英雄数值、技能数据、出装）  items.js（装备表）
  game/        模拟层，不碰画面
    units.js       G（整局状态）、单位创建、属性计算、射程/位移表
    combat.js      控制、伤害、击杀、移动、castSkill / castSkill0（技能分发）
    equipment.js   装备效果      actions.js  召唤师技能、药、回城、买卖、普攻
    audio.js       程序合成音效  feedback.js  fx()/text()/say()/impact()：模拟层请求表现的唯一出口
    update.js      update(dt)：每帧推进整局
    combatlog.js   战斗日志：玩家在暂停菜单/结算界面点"复制战斗日志"，贴给你看
  heroes/      每个英雄一个文件：技能（cast<Hero>）、额外逐帧逻辑、AI 连招（aiCombo<Hero>）、3D 模型（model<Hero>）
  ai/          config.js（AITUNE 等开关和参数）  lane.js（对线意图、优势判断）  rollout.js（预演搜索）
               shop.js  positioning.js  lasthit.js  think.js（aiThink：每 0.06 秒的决策入口）
  render/      Three.js 画面：core（V、几何/材质工具）models  environment  scene  effects（fx 的实现）
               motion（技能动作、武器拖尾）  lowpoly-motion + pose-samples（真实动作采样回放）
               entities（单位同步到模型、脚下指示圈）  frame（每帧渲染、血条叠层）
  ui/          icons  selection（选人）  hud  shop  menus（暂停、结算、设置）  input（鼠标键盘）
  main.js      浏览器入口：初始化、主循环
tools/ai-lab/  无画面引擎、自对弈对比、自动调参
tools/check/   行为回归（sim-snapshot、visual-snapshot、visual-diff、compare）
tests/         node --test 单元测试
```

## 关键约定

- **模拟和画面分离。** `src/game`、`src/heroes` 里的技能逻辑、`src/ai` 只改状态，不直接操作 Three.js。要出特效就调 `fx(kind, opts)`，要飘字就调 `text()`。无画面引擎（`tools/ai-lab/engine.cjs`）会把这些替换成空函数。
- **`SIM` 为真时是 AI 预演。** `ai/rollout.js` 会给整局拍快照，往后模拟 1–2 秒再回滚。预演里不能有外部副作用：不发声音、不出特效（`fx` 已经处理了），不能用 `performance.now()` 之类的真实时间影响结果。
- **随机数只用 `Math.random()`。** 预演和回归检查会替换它来保证可复现。
- **时间用 `G.t`（模拟时钟，秒）**，不要用墙上时间。
- **`AITUNE` 那一行必须保持单行 JSON**（`src/ai/config.js`），调参工具会用正则改写它。
- 角度单位是弧度。世界坐标里，游戏的 `(x, y)` 对应 Three.js 的 `(x, z)`。

## 英雄

内部代号就是英雄英文名（`e.kind`）：

| 代号 | 英雄 | 文件 |
| --- | --- | --- |
| `renekton` | 雷克顿（鳄鱼） | `src/heroes/renekton.js` |
| `darius` | 德莱厄斯（诺手） | `src/heroes/darius.js` |
| `aatrox` | 亚托克斯（剑魔） | `src/heroes/aatrox.js` |
| `mordekaiser` | 莫德凯撒（铁男） | `src/heroes/mordekaiser.js` |
| `jax` | 贾克斯（武器） | `src/heroes/jax.js` |
| `fiora` | 菲奥娜（剑姬） | `src/heroes/fiora.js` |
| `tryndamere` | 泰达米尔（蛮王） | `src/heroes/tryndamere.js` |
| `garen` | 盖伦 | `src/heroes/garen.js` |
| `sett` | 瑟提（腕豪） | `src/heroes/sett.js` |

注意：单位身上的 `e.bleed`（流血层数）、`e.rage`（鳄鱼怒气）是状态字段，不是英雄代号。

一个英雄的东西除了 `src/heroes/<代号>.js`，还分散在这些以代号为键的表里：

| 内容 | 位置 |
| --- | --- |
| 基础数值、技能数据、称号、头像配色、出装 | `data/heroes.js`：`HEROES`、`CHAMPION_DATA`、`HERO_META`、`PV`、`HERO_BUILD` |
| 技能分发 | `game/combat.js` 的 `castSkill0` |
| 位移能力、技能射程（AI 用） | `game/units.js`：`MOBI`、`SRNG` |
| 音效 | `game/audio.js`：`SFX` 里的 `aa_<代号>`、`SKILL_SFX` |
| AI 强势期、打法类型、连招入口 | `ai/lane.js`：`POWER`、`SHORT_TRADE`；`ai/think.js`：`HERO_AI_COMBO` |
| 模型入口、骨架比例、武器缩放 | `render/models.js`：`makeModel`、`RIG`、`WSC` |
| 动作 | `render/lowpoly-motion.js`：`heroClips`；`render/pose-samples.js`：`POSE_SAMPLES`；`render/motion.js`：`MOTION_IDLE`、`HERO_GAIT`、`recordHeroCast` 的出手时间、`heroMotion`、`TRAIL_*` |
| 界面图标、配色 | `ui/icons.js`：`HERO_PORTRAIT`、`HERO_STYLE` |
| 技能形状预览（悬停技能图标） | `render/frame.js`：`SKILL_SHAPES`，数值要和 `heroes/<代号>.js` 里 `G.delayed` 的指示器一致 |

用 `grep -rn "'<代号>'" src` 能找到其余零散的特判。还有三处用代号拼字符串查表，grep 代号时搜不到，改代号或加英雄时别漏：技能图标 `ICONS['<代号>0'…'<代号>3']`（`ui/icons.js`，按 `p.kind + i` 查），普攻音效 `'aa_' + kind`，动作调整 `CLIP_TUNE['<代号>/<动作名>']`（`render/lowpoly-motion.js`）。

## 技能和动作的时间

技能命中由 `G.delayed` 里的延迟事件结算（`{t, total, fn, ...}`，带 `shape` 的会画地面指示器）。动作层在 `render/motion.js` 的 `recordHeroCast` 里记录每个技能的 `duration` 和 `hit`（出手帧），`render/lowpoly-motion.js` 的 `livePose` 把动作采样的接触帧对齐到 `hit`。改了技能延迟，就要同步改这两个地方，否则动作和伤害会错开。

## 战斗日志

用户反馈问题时，常会贴一段"Top Diff 战斗日志"（`src/game/combatlog.js` 生成，只记录浏览器里的真实对局）。读法：

- 第一行：构建时间和提交号（对应哪个版本的代码）、模式、双方英雄代号。
- `时间 你/电脑 Q 技能名（距离｜双方血量%）`：放技能；同一技能 3 秒内再按记为"（再按）"。
- `起–止 换血 你→电脑 N(物/魔/真) 电脑→你 N 兵→… 塔→…｜结束时 血量`：一次交手的伤害汇总（2.5 秒无英雄间伤害即结束）。
- `电脑 意图 A→B`（对线意图：补刀/压制/击杀/稳住/推线）、`电脑 后撤 / 决定回城 / 回到线上`、`电脑 预演选择 开打/短换/梭哈/后撤/卡距离`：电脑的判断，对照 `src/ai/` 理解它为什么这么打。
- `— m:ss` 每分钟快照，`结束：…` 结果。

新增要记录的事件时：只读状态、不要改状态；`SIM` 为真（AI 预演）时不记录。
