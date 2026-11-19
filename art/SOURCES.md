# 低多边形英雄动作参考

九位英雄沿用本游戏原有的几何体、材质与武器。下表记录动作参考。参考角色与动画归 Riot Games 所有。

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

## 动作数据
每个片段以 15 Hz 采样。每帧依次记录右上臂、右前臂、右大腿、右小腿、左侧相同四段、肩线、躯干朝上方向及武器轴。这 11 个单位向量的每个分量编码为一个字节（128 为零，126 为量程）。播放时插值、归一化，再用本游戏的骨长还原关节朝向。盖伦 Q 与剑魔举剑另按本地武器的剑柄尺寸求解握点。伤害和位移由对局驱动。
