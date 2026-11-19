'use strict';
// AI switches and tunable parameters (AITUNE is rewritten by tools/ai-lab).

var AIOFF = { jaxleap: true }; // 评测用：关掉某项新打法

// 压测用开关（正常游戏全部关闭）：noRecall 不主动回城；aggro 提高双方战斗欲望（0 正常，0.3 明显更凶）
var AITEST = { noRecall: false, aggro: 0 };
/* 对线意图：像人一样先定一个持续几秒的大方向，再由预演和启发式决定这一下打不打。
   farm 正常补刀 / pressure 找机会换血 / allin 找机会击杀 / safe 稳住补塔下刀 / push 推线（对面不在或我方要回城） */

/* AI 可调参数。tools/ai-lab 的自对弈调参会改写下面这一行（保持单行 JSON），每一方也可以用 me.tune 单独覆盖。 */
// prettier-ignore
const AITUNE=/*AITUNE*/{"lvlW":0.2,"spikeK":1.25,"raceLead":0.1,"raceBack":0.25,"powerW":0.6,"allinT":0.35,"pressT":0.08,"safeT":0.35,"fightFarm":0.3,"fightPress":0.12,"fightSafe":0.45,"holdFarm":0.05,"shadowD":260,"shadowGap":0.2,"huntT":3.5,"horizon":2.4,"react":0,"jaxE":2,"syncRecall":1,"renektonE":1,"aatroxE":1,"mordekaiserE":1,"keyCd":0} /*END*/

const TN = (me, k) => (me.tune && me.tune[k] !== undefined ? me.tune[k] : AITUNE[k]);

// 预演看多远：horizon 秒（每步 0.05 秒）；电脑卡的时候降到三分之二
const rolloutSteps = (me, full) => Math.round(((TN(me, 'horizon') || 1.8) * (full ? 1 : 2 / 3)) / 0.05);
