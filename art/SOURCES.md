# 默认皮肤与动作

游戏采用《英雄联盟》PC 版九位英雄的默认皮肤、纹理及骨骼动作。角色和原画归 Riot Games 所有。Khada 提供模型浏览与 GLB 导出。本项目为非官方同人游戏。参考核对日期为 2026-11-19。

| 英雄 | 官方原画及 P / Q / W / E / R 实机演示 | 默认模型与原动作 | 本游戏重点 |
| --- | --- | --- | --- |
| 亚托克斯 | [Riot](https://www.leagueoflegends.com/en-us/champions/aatrox/) | [Khada](https://modelviewer.lol/model-viewer?id=266000) | 背剑、拔剑、头顶架剑、三段 Q、开大展翼 |
| 盖伦 | [Riot](https://www.leagueoflegends.com/en-us/champions/garen/) | [Khada](https://modelviewer.lol/model-viewer?id=86000) | 日常单手、Q 双手握柄、强化劈砍、E 旋转 |
| 德莱厄斯 | [Riot](https://www.leagueoflegends.com/en-us/champions/darius/) | [Khada](https://modelviewer.lol/model-viewer?id=122000) | 战斧横扫、W 持斧移动、钩回与跃劈 |
| 雷克顿 | [Riot](https://www.leagueoflegends.com/en-us/champions/renekton/) | [Khada](https://modelviewer.lol/model-viewer?id=58000) | 低伏步态、月刃回旋、普通与强化 W 连击 |
| 莫德凯撒 | [Riot](https://www.leagueoflegends.com/en-us/champions/mordekaiser/) | [Khada](https://modelviewer.lol/model-viewer?id=82000) | 肩扛重锤、战斗持锤、护盾姿势与重砸 |
| 贾克斯 | [Riot](https://www.leagueoflegends.com/en-us/champions/jax/) | [Khada](https://modelviewer.lol/model-viewer?id=24000) | 长柄灯杖、跳斩、反击风暴移动与收招 |
| 菲奥娜 | [Riot](https://www.leagueoflegends.com/en-us/champions/fiora/) | [Khada](https://modelviewer.lol/model-viewer?id=114000) | 侧身剑架、弓步突刺及格挡反击 |
| 瑟提 | [Riot](https://www.leagueoflegends.com/en-us/champions/sett/) | [Khada](https://modelviewer.lol/model-viewer?id=875000) | 左右拳分别蓄力和命中、豪意重拳、抓取与摔落 |
| 泰达米尔 | [Riot](https://www.leagueoflegends.com/en-us/champions/tryndamere/) | [Khada](https://modelviewer.lol/model-viewer?id=23000) | 拖剑移动、暴击、旋风斩、怒吼 |

## 动作与游戏时间

原片段按当前对局的施法、伤害、位移与回城进度播放。站定的盖伦 Q 取自原版 Q 跑步的持剑姿势；剑魔近身架势取自原版第一段 Q 的举剑准备。两种动作都保留步态中的腿部动画，并在胸部坐标系重算独立武器骨骼。镜像对局双方各有独立骨架。原始大幅根位移在显示层收敛到角色脚下，避免角色动画和游戏位移重复叠加。无独立施法片段的强化状态保留普攻、移动和游戏已有特效。

剑魔三段 Q 的显示名在导出文件中分别为 `BlockCountToIdle`、`aatrox_ground_q2` 和 `Poppy_R_Mis_Atomic`。已通过 [默认动画映射](https://raw.communitydragon.org/latest/game/data/characters/aatrox/animations/skin0.bin.json) 中的动画资源路径校对。

## 维护

正常构建仍然只需在仓库根目录运行 `npm run build`。脚本会把压缩后的模型、动画、纹理和解码器内嵌到 HTML。只在对局首次用到某位英雄时解码其资源。Three.js 加载器和骨架工具使用与渲染器一致的 r128，meshoptimizer 解码器使用 1.3.0。

如需更换源模型，在临时目录放入九个默认皮肤的完整 GLB，命名为 `Aatrox.source.glb`、`Garen.source.glb` 等。目录同时放入 [Basis 转码器脚本](https://raw.githubusercontent.com/mrdoob/three.js/r166/examples/jsm/libs/basis/basis_transcoder.js)（本地名 `basis.cjs`）及[对应的 WASM](https://raw.githubusercontent.com/mrdoob/three.js/r166/examples/jsm/libs/basis/basis_transcoder.wasm)。在 `tools/hero-art` 下执行 `npm install` 和 `node pack.mjs <临时目录>`。导入器保留所列动作、骨骼和权重，将纹理缩到最长边 512 像素。重新构建后，在同一工具目录运行 `npm run check` 可用 Chrome 离线检查九位英雄和同英雄镜像对局。
