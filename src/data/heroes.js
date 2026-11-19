'use strict';
// Champion data: base stats, spell values, titles, portrait colours, item builds.

// Base stats: Riot Data Dragon 16.22.1, imported by work/import_official_stats.py.
// AD growth cross-checked against the game-resource CharacterRecord snapshot.
// Skill formulas and level-growth curve remain partially simplified; not a full LoL simulation.
const HEROES = {
  renekton: {
    name: '雷克顿',
    mrL: 2.05,
    regenL: 0.15,
    mpRegen: 0,
    mpRegenL: 0,
    hp: 660,
    hpL: 111,
    ad: 69,
    adL: 4.15,
    armor: 35,
    armorL: 5.2,
    mr: 28,
    as: 0.665,
    asL: 0.0275,
    ms: 345,
    range: 125,
    regen: 1.6,
    mp: 0,
    mpL: 0,
    res: '怒气',
    order: [0, 2, 1, 0, 0, 3, 0, 2, 0, 2, 3, 2, 2, 1, 1, 3, 1, 1],
    skills: [
      {
        key: 'Q',
        name: '巨鳄狂袭',
        cd: [7, 7, 7, 7, 7],
        desc: '挥砍周围，造成 60~180 + 100% 额外攻击力伤害并回血，命中英雄回得更多。<b>强化</b>：伤害更高，回血三倍'
      },
      {
        key: 'W',
        name: '冷酷捕猎',
        cd: [16, 14, 12, 10, 8],
        desc: '重置普攻，下次普攻连击两下并眩晕 0.75 秒。<b>强化</b>：连击三下，眩晕 1.5 秒'
      },
      {
        key: 'E',
        name: '横冲直撞',
        cd: [16, 14.5, 13, 11.5, 10],
        desc: '冲刺 450，造成 40~160 + 90% 额外攻击力伤害，命中后 4 秒内可再冲一次。<b>强化第二段</b>：伤害 +50%，削减护甲'
      },
      {
        key: 'R',
        name: '终极统治',
        cd: [120, 100, 80],
        desc: '变大 15 秒：生命上限 +300/500/700，持续获得怒气，并灼烧身边敌人'
      }
    ],
    passive: '被动：普攻和技能攒怒气，满 50 时下个技能强化。脱战 12 秒后流失。'
  },
  darius: {
    name: '德莱厄斯',
    mrL: 2.05,
    regenL: 0.19,
    mpRegen: 1.32,
    mpRegenL: 0.07,
    hp: 652,
    hpL: 114,
    ad: 64,
    adL: 5.0,
    armor: 37,
    armorL: 5.2,
    mr: 32,
    as: 0.625,
    asL: 0.01,
    ms: 340,
    range: 175,
    regen: 2,
    mp: 263,
    mpL: 58,
    res: '法力',
    order: [0, 1, 2, 0, 0, 3, 0, 2, 0, 2, 3, 2, 2, 1, 1, 3, 1, 1],
    skills: [
      {
        key: 'Q',
        name: '大杀四方',
        cd: [9, 7.75, 6.5, 5.25, 4],
        cost: [25, 30, 35, 40, 45],
        desc: '蓄力 0.75 秒后挥出一圈，外圈刀刃造成 50~170 + 100%~140% 攻击力伤害，命中英雄回血；内圈伤害很低'
      },
      {
        key: 'W',
        name: '致残打击',
        cd: [5, 5, 5, 5, 5],
        cost: [40, 40, 40, 40, 40],
        desc: '重置普攻，下次普攻额外造成 40%~60% 攻击力伤害，减速 90% 1 秒'
      },
      {
        key: 'E',
        name: '无情铁手',
        cd: [26, 23.5, 21, 18.5, 16],
        cost: [70, 60, 50, 40, 30],
        desc: '把前方扇形内的敌人拉到身前，减速 40%。被动：无视 20%~40% 护甲'
      },
      {
        key: 'R',
        name: '诺克萨斯断头台',
        cd: [120, 100, 80],
        cost: [100, 100, 0],
        desc: '跃向敌方英雄，造成 125/250/375 + 75% 额外攻击力真实伤害，每层流血 +20%。击杀则刷新'
      }
    ],
    passive: '被动：普攻和刀刃命中叠流血，最多 5 层。对英雄叠满进入血怒，攻击力大幅提高。'
  }
};

Object.assign(HEROES, {
  aatrox: {
    name: '亚托克斯',
    mrL: 2.05,
    regenL: 0.1,
    mpRegen: 0,
    mpRegenL: 0,
    hp: 650,
    hpL: 114,
    ad: 60,
    adL: 5.0,
    armor: 38,
    armorL: 4.8,
    mr: 32,
    as: 0.651,
    asL: 0.025,
    ms: 345,
    range: 175,
    regen: 0.6,
    mp: 0,
    mpL: 0,
    res: '嗜血',
    order: [0, 2, 1, 0, 0, 3, 0, 2, 0, 2, 3, 2, 2, 1, 1, 3, 1, 1],
    skills: [
      {
        key: 'Q',
        name: '暗裔利刃',
        cd: [14, 12, 10, 8, 6],
        desc: '可连放三次：直线 → 扇形 → 圆形，伤害逐段提升。打中<b>甜区</b>伤害 +75% 并击飞'
      },
      {
        key: 'W',
        name: '恶火束链',
        cd: [18, 16.5, 15, 13.5, 12],
        desc: '甩出锁链，命中造成魔法伤害并减速；1.5 秒后目标还在范围内会被拽回'
      },
      {
        key: 'E',
        name: '暗影冲决',
        cd: [9, 8, 7, 6, 5],
        desc: '冲刺 300 并重置普攻。被动：对英雄造成伤害时回血'
      },
      {
        key: 'R',
        name: '大灭',
        cd: [120, 100, 80],
        desc: '10 秒内攻击力 +20/30/40%、治疗效果提升并加速；参与击杀延长 5 秒'
      }
    ],
    passive:
      '被动：每隔 22~10 秒强化下一次普攻：射程 +50，附带目标 4%~10% 最大生命伤害并回血。命中英雄缩短冷却。'
  },
  mordekaiser: {
    name: '莫德凯撒',
    mrL: 2.05,
    regenL: 0.15,
    mpRegen: 0,
    mpRegenL: 0,
    hp: 645,
    hpL: 104,
    ad: 61,
    adL: 4.0,
    armor: 37,
    armorL: 4.2,
    mr: 32,
    as: 0.625,
    asL: 0.01,
    ms: 335,
    range: 175,
    regen: 1,
    mp: 0,
    mpL: 0,
    res: '护盾储备',
    order: [0, 2, 1, 0, 0, 3, 0, 2, 0, 2, 3, 2, 2, 1, 1, 3, 1, 1],
    skills: [
      {
        key: 'Q',
        name: '破灭之锤',
        cd: [8, 7, 6, 5, 4],
        desc: '0.5 秒后向前砸下，造成 80~220 + 120% 额外攻击力 + 70% 法强魔法伤害；只砸中一个敌人时伤害 +30%~50%'
      },
      {
        key: 'W',
        name: '不坏之身',
        cd: [12, 11, 10, 9, 8],
        desc: '储存造成和承受的伤害，施放后转为护盾；再按一次把剩余护盾转为治疗'
      },
      {
        key: 'E',
        name: '断魂一扼',
        cd: [16, 14, 12, 10, 8],
        desc: '把前方敌人拉近，造成 60~140 + 60% 法强魔法伤害。被动：5%~15% 法术穿透'
      },
      {
        key: 'R',
        name: '轮回绝境',
        cd: [120, 110, 100],
        desc: '把敌方英雄拖进幽冥单挑 7 秒，并偷取其 10% 属性'
      }
    ],
    passive: '被动：命中英雄三次后进入黑暗升腾 5 秒：普攻附带魔法伤害，持续伤害身边敌人并加速。'
  }
});

Object.assign(HEROES, {
  jax: {
    name: '贾克斯',
    mrL: 2.05,
    regenL: 0.11,
    mpRegen: 1.64,
    mpRegenL: 0.14,
    hp: 650,
    hpL: 103,
    ad: 68,
    adL: 4.25,
    armor: 36,
    armorL: 4.2,
    mr: 32,
    as: 0.638,
    asL: 0.034,
    ms: 350,
    range: 125,
    regen: 1.7,
    mp: 339,
    mpL: 52,
    res: '法力',
    order: [2, 1, 0, 1, 1, 3, 1, 0, 1, 0, 3, 0, 0, 2, 2, 3, 2, 2],
    skills: [
      {
        key: 'Q',
        name: '跳斩',
        cd: [8, 7.5, 7, 6.5, 6],
        cost: [50, 50, 50, 50, 50],
        desc: '跳向 700 内的敌方单位，造成 65~225 + 100% 额外攻击力伤害'
      },
      {
        key: 'W',
        name: '蓄力一击',
        cd: [7, 6, 5, 4, 3],
        cost: [30, 30, 30, 30, 30],
        desc: '重置普攻，下次普攻或跳斩附带 50~190 + 60% 法强魔法伤害'
      },
      {
        key: 'E',
        name: '反击风暴',
        cd: [17, 15, 13, 11, 9],
        cost: [50, 60, 70, 80, 90],
        desc: '2 秒内闪避普攻、减免范围技能伤害，结束时眩晕身边敌人 1 秒；每闪避一次伤害 +20%。可再按提前结束'
      },
      {
        key: 'R',
        name: '武器大师',
        cd: [110, 100, 90],
        cost: [100, 100, 100],
        desc: '被动：每第三次普攻附带魔法伤害。主动：伤害身边敌人；命中英雄后 8 秒内获得双抗，被动改为每两次普攻触发'
      }
    ],
    passive: '被动：每次普攻叠一层攻速，最多 8 层，2.5 秒不攻击清空。'
  },
  fiora: {
    name: '菲奥娜',
    mrL: 2.05,
    regenL: 0.11,
    mpRegen: 1.6,
    mpRegenL: 0.14,
    hp: 645,
    hpL: 110,
    ad: 68,
    adL: 3.3,
    armor: 33,
    armorL: 4.7,
    mr: 32,
    as: 0.69,
    asL: 0.032,
    ms: 345,
    range: 150,
    regen: 1.7,
    mp: 300,
    mpL: 60,
    res: '法力',
    order: [0, 2, 1, 0, 0, 3, 0, 2, 0, 2, 3, 2, 2, 1, 1, 3, 1, 1],
    skills: [
      {
        key: 'Q',
        name: '破空斩',
        cd: [13, 11.25, 9.5, 7.75, 6],
        cost: [20, 20, 20, 20, 20],
        desc: '突进 400 并刺击附近敌人，造成 70~110 + 90%~110% 额外攻击力伤害，可以打要害。命中后冷却减半'
      },
      {
        key: 'W',
        name: '劳伦特心眼刀',
        cd: [24, 22, 20, 18, 16],
        cost: [50, 50, 50, 50, 50],
        desc: '0.75 秒内格挡所有伤害和控制，然后向前刺出，造成魔法伤害并减速 50%；格挡到控制则改为眩晕 2 秒'
      },
      {
        key: 'E',
        name: '夺命连刺',
        cd: [11, 10, 9, 8, 7],
        cost: [40, 40, 40, 40, 40],
        desc: '重置普攻，接下来两次普攻加攻速：第一下减速，第二下必定暴击'
      },
      {
        key: 'R',
        name: '无双挑战',
        cd: [110, 90, 70],
        cost: [100, 100, 100],
        desc: '标出敌方英雄四个方向的要害，持续 8 秒。全部击破或击杀后生成胜利领域，持续回血'
      }
    ],
    passive: '被动：敌方英雄身上会出现一个方向的要害，从该方向命中造成目标 4% 最大生命真实伤害，回血并加速。'
  }
});

Object.assign(HEROES, {
  tryndamere: {
    name: '泰达米尔',
    mrL: 2.05,
    regenL: 0.18,
    mpRegen: 0,
    mpRegenL: 0,
    hp: 696,
    hpL: 108,
    ad: 66,
    adL: 4.5,
    armor: 33,
    armorL: 4.8,
    mr: 32,
    as: 0.67,
    asL: 0.034,
    ms: 345,
    range: 175,
    regen: 1.7,
    mp: 0,
    mpL: 0,
    res: '狂怒',
    order: [0, 2, 1, 0, 0, 3, 0, 2, 0, 2, 3, 2, 2, 1, 1, 3, 1, 1],
    skills: [
      {
        key: 'Q',
        name: '嗜血杀戮',
        cd: [12, 12, 12, 12, 12],
        desc: '被动：损失生命越多攻击力越高。主动：消耗全部狂怒回血'
      },
      {
        key: 'W',
        name: '蔑视',
        cd: [14, 14, 14, 14, 14],
        desc: '850 内敌方英雄攻击力降低 4 秒，背对你的还会被减速'
      },
      {
        key: 'E',
        name: '旋风斩',
        cd: [12, 11, 10, 9, 8],
        desc: '旋转冲刺 660，造成 80~240 + 100% 额外攻击力伤害。暴击缩短冷却'
      },
      {
        key: 'R',
        name: '无尽怒火',
        cd: [120, 100, 80],
        desc: '获得 50/75/100 狂怒，5 秒内不会死亡。被眩晕时也能放'
      }
    ],
    passive: '被动：普攻、暴击和击杀攒狂怒，每点 +0.5% 暴击率。脱战 8 秒后流失。'
  }
});

Object.assign(HEROES, {
  garen: {
    name: '盖伦',
    mrL: 1.55,
    regenL: 0.1,
    mpRegen: 0,
    mpRegenL: 0,
    hp: 690,
    hpL: 98,
    ad: 69,
    adL: 4.5,
    armor: 38,
    armorL: 4.2,
    mr: 32,
    as: 0.625,
    asL: 0.0365,
    ms: 340,
    range: 175,
    regen: 1.6,
    mp: 0,
    mpL: 0,
    res: '坚韧',
    order: [2, 0, 1, 2, 2, 3, 2, 0, 2, 0, 3, 0, 0, 1, 1, 3, 1, 1],
    skills: [
      {
        key: 'Q',
        name: '致命打击',
        cd: [8, 8, 8, 8, 8],
        desc: '解除减速并加速。下一次普攻额外造成 30~150 + 50% 攻击力伤害，沉默 1.5 秒'
      },
      {
        key: 'W',
        name: '勇气',
        cd: [22, 19.5, 17, 14.5, 12],
        desc: '4 秒内减伤 25%~41%，并获得短暂护盾和韧性。被动：击杀单位叠加双抗'
      },
      {
        key: 'E',
        name: '审判',
        cd: [9, 8.25, 7.5, 6.75, 6],
        desc: '旋转 3 秒，可移动，持续伤害周围敌人；同一目标命中 6 次后削减其 25% 护甲。再按结束'
      },
      {
        key: 'R',
        name: '德玛西亚正义',
        cd: [120, 100, 80],
        desc: '对 400 内敌方英雄造成 125/200/275 + 已损生命 25%/30%/35% 的真实伤害'
      }
    ],
    passive: '坚韧：8 秒未受到英雄或防御塔伤害后，持续回复生命。'
  }
});

Object.assign(HEROES, {
  sett: {
    name: '瑟提',
    mrL: 2.05,
    regenL: 0.1,
    mpRegen: 0,
    mpRegenL: 0,
    hp: 670,
    hpL: 114,
    ad: 60,
    adL: 4.0,
    armor: 33,
    armorL: 4.7,
    mr: 28,
    as: 0.625,
    asL: 0.0175,
    ms: 340,
    range: 125,
    regen: 1.4,
    mp: 0,
    mpL: 0,
    res: '豪意',
    order: [0, 2, 1, 0, 0, 3, 0, 1, 0, 1, 3, 1, 1, 2, 2, 3, 2, 2],
    skills: [
      {
        key: 'Q',
        name: '屈人之威',
        cd: [9, 8, 7, 6, 5],
        desc: '朝敌方英雄移动时加速并重置普攻；接下来两次普攻附带目标最大生命百分比伤害'
      },
      {
        key: 'W',
        name: '蓄意轰拳',
        cd: [18, 16.5, 15, 13.5, 12],
        desc: '消耗全部豪意获得护盾，蓄力后打出重拳；正中区域造成真实伤害'
      },
      {
        key: 'E',
        name: '强手裂颅',
        cd: [16, 14.5, 13, 11.5, 10],
        desc: '拉拢两侧敌人，造成伤害并减速 70%；两侧都拉到时改为眩晕 1 秒'
      },
      {
        key: 'R',
        name: '叹为观止',
        cd: [120, 100, 80],
        desc: '抱住敌方英雄跃起砸落，造成 200/300/400 + 被抱目标额外生命 40%/50%/60% 的范围伤害'
      }
    ],
    passive: '被动：左右拳交替，右拳更快、伤害更高。损失生命越多回复越快。承受伤害积累豪意。'
  }
});

const HERO_META = {
  renekton: { title: '荒漠屠夫' },
  darius: { title: '诺克萨斯之手' },
  aatrox: { title: '暗裔剑魔' },
  mordekaiser: { title: '铁铠冥魂' },
  jax: { title: '武器大师' },
  fiora: { title: '无双剑姬' },
  tryndamere: { title: '蛮族之王' },
  garen: { title: '德玛西亚之力' },
  sett: { title: '腕豪' }
};

const PV = {
  sett: ['#a4657a', '#321e32', '#efd7ae'],
  garen: ['#4776ab', '#152c48', '#e5d2a4'],
  tryndamere: ['#d08a5a', '#3a1c12', '#fff3e6'],
  jax: ['#c08a3e', '#2b1d0e', '#fff0d0'],
  fiora: ['#7fb4d8', '#16263a', '#f2f8ff'],
  renekton: ['#e0a257', '#4a3113', '#efe8d6'],
  darius: ['#5d7aa3', '#1c2534', '#ffd76a'],
  aatrox: ['#c0392b', '#2a0d10', '#f6dada'],
  mordekaiser: ['#4f8f78', '#10201b', '#b8ffd9']
};

// Numeric source: Riot Data Dragon 16.22.1 + game-resource snapshot retrieved 2026-11-17.
// Resource mirror: https://raw.communitydragon.org/latest/game/data/characters/{id}/{id}.bin.json
// Preserve the snapshot in work/official-data; this table contains raw rank-indexed values (index 0 is unlearned).
const CHAMPION_DATA = {
  renekton: {
    spells: {
      RenektonPreExecute: {
        BaseDamagePerHit: [-10.0, 5.0, 20.0, 35.0, 50.0, 65.0, 80.0],
        TotalADPerHit: [0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75],
        StunDuration: [0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75],
        EnragedStunDuration: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
        BonusFuryVsChamps: [10.0, 10.0, 10.0, 10.0, 10.0, 10.0, 10.0],
        BuffDuration: [6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0]
      },
      RenektonPredator: {
        FuryPerAttack: [5.0, 5.0, 5.0, 5.0, 5.0, 5.0, 5.0],
        FuryIncreasePercent: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        LowHealthPercentThreshold: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        InCombatDuration: [12.0, 12.0, 12.0, 12.0, 12.0, 12.0, 12.0],
        FuryCost: [50.0, 50.0, 50.0, 50.0, 50.0, 50.0, 50.0]
      },
      RenektonDice: { BaseDamage: [0.0, 30.0, 60.0, 90.0, 120.0, 150.0, 0.0] },
      RenektonSliceAndDice: {
        BaseDamage: [10.0, 40.0, 70.0, 100.0, 130.0, 160.0, 190.0],
        BaseADRatio: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9],
        EnragedBaseDamage: [25.0, 70.0, 115.0, 160.0, 205.0, 250.0, 295.0],
        EnragedADRatio: [1.35, 1.35, 1.35, 1.35, 1.35, 1.35, 1.35],
        EnragedArmorShred: [22.5, 25.0, 27.5, 30.0, 32.5, 35.0, 37.5],
        ShredTimer: [4.0, 4.0, 4.0, 4.0, 4.0, 4.0, 4.0],
        MinionRageGeneration: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
        ChampionRageGeneration: [10.0, 10.0, 10.0, 10.0, 10.0, 10.0, 10.0],
        FuryMax: [30.0, 30.0, 30.0, 30.0, 30.0, 30.0, 30.0],
        DiceTimer: [4.0, 4.0, 4.0, 4.0, 4.0, 4.0, 4.0],
        BaseDashSpeed: [750.0, 750.0, 750.0, 750.0, 750.0, 750.0, 750.0]
      },
      RenektonCleave: {
        BaseDamage: [30.0, 60.0, 90.0, 120.0, 150.0, 180.0, 210.0],
        BaseADRatio: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        BaseMinionHeal: [1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0],
        MinionHealADRatio: [0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02],
        ChampHeal: [4.0, 12.0, 20.0, 28.0, 36.0, 44.0, 52.0],
        ChampionHealADRatio: [0.17, 0.17, 0.17, 0.17, 0.17, 0.17, 0.17],
        BasicHealCap: [25.0, 50.0, 75.0, 100.0, 125.0, 150.0, 175.0],
        EmpoweredBaseDamage: [45.0, 90.0, 135.0, 180.0, 225.0, 270.0, 315.0],
        EmpoweredADRatio: [1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 1.4],
        EmpoweredHealCap: [100.0, 200.0, 300.0, 400.0, 500.0, 600.0, 700.0],
        EmpoweredHealMultiplier: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
        Range: [400.0, 400.0, 400.0, 400.0, 400.0, 400.0, 400.0],
        UltimateRangeMod: [1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2],
        MinionFuryGain: [2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5],
        ChampionFuryGain: [10.0, 10.0, 10.0, 10.0, 10.0, 10.0, 10.0],
        FuryGainCap: [30.0, 30.0, 30.0, 30.0, 30.0, 30.0, 30.0]
      },
      RenektonReignOfTheTyrant: {
        HealthGain: [100.0, 300.0, 500.0, 700.0, 900.0, 1100.0, 1300.0],
        AuraDamagePerSecond: [-30.0, 60.0, 150.0, 240.0, 330.0, 420.0, 510.0],
        FuryPerSecond: [5.0, 5.0, 5.0, 5.0, 5.0, 5.0, 5.0],
        FuryOnCast: [20.0, 20.0, 20.0, 20.0, 20.0, 20.0, 20.0],
        BuffDuration: [15.0, 15.0, 15.0, 15.0, 15.0, 15.0, 15.0],
        TickRate: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
      }
    },
    adGrowth: 4.15,
    attackSpeedRatio: 0.665,
    windup: 0.177305
  },
  darius: {
    spells: {
      DariusNoxianTacticsONH: {
        SlowPercent: [90.0, 90.0, 90.0, 90.0, 90.0, 90.0, 90.0],
        PercentCDRefund: [50.0, 50.0, 50.0, 50.0, 50.0, 50.0, 50.0],
        ADRatio: [1.5, 1.4, 1.45, 1.5, 1.55, 1.6, 1.65],
        SlowDuration: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]
      },
      DariusHemoMarker: {
        MonsterMod: [2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5],
        SecondsPerTick: [1.26, 1.26, 1.26, 1.26, 1.26, 1.26, 1.26],
        BleedDuration: [5.0, 5.0, 5.0, 5.0, 5.0, 5.0, 5.0],
        MaxStacks: [5.0, 5.0, 5.0, 5.0, 5.0, 5.0, 5.0]
      },
      DariusCleave: {
        MissingHealthHeal: [17.0, 17.0, 17.0, 17.0, 17.0, 17.0, 17.0],
        TotalADRatio: [90.0, 100.0, 110.0, 120.0, 130.0, 140.0, 150.0],
        BaseDamage: [10.0, 50.0, 80.0, 110.0, 140.0, 170.0, 200.0],
        InnerCircleDamagePercent: [35.0, 35.0, 35.0, 35.0, 35.0, 35.0, 35.0],
        MissingHealPercent: [51.0, 51.0, 51.0, 51.0, 51.0, 51.0, 51.0]
      },
      DariusAxeGrabCone: {
        PassivePercentArmorPen: [20.0, 20.0, 25.0, 30.0, 35.0, 40.0, 45.0],
        SlowPercent: [40.0, 40.0, 40.0, 40.0, 40.0, 40.0, 40.0],
        SlowDuration: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]
      },
      DariusExecute: {
        RBaseDamage: [0.0, 125.0, 250.0, 375.0, 500.0, 625.0, 750.0],
        RDamagePercentPerHemoStack: [0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2],
        RRecastDuration: [20.0, 20.0, 20.0, 20.0, 20.0, 20.0, 20.0]
      }
    },
    adGrowth: 5.0,
    attackSpeedRatio: 0.625,
    windup: 0.2
  },
  aatrox: {
    spells: {
      AatroxR: {
        RDuration: [10.0, 10.0, 10.0, 10.0, 10.0, 10.0, 10.0],
        RERechargeBonus: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        RMovementSpeed: [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4],
        RMovementSpeedBonus: [0.4, 0.6, 0.8, 1.0, 1.2, 1.4, 1.6],
        RTotalADAmp: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7],
        RBonusADRange: [75.0, 75.0, 75.0, 75.0, 75.0, 75.0, 75.0],
        RSpeedMinDuration: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
        RFXExtraDuration: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6],
        RPercentBloodWellToBoostToMax: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8],
        RHealingAmp: [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75],
        RExtension: [5.0, 5.0, 5.0, 5.0, 5.0, 5.0, 5.0],
        RFearRadius: [600.0, 600.0, 600.0, 600.0, 600.0, 600.0, 600.0],
        RMinionFearDuration: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
        RChampionFearDuration: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]
      },
      AatroxQ: {
        QBaseDamage: [-5.0, 10.0, 25.0, 40.0, 55.0, 70.0, 85.0],
        QTotalADRatio: [0.525, 0.6, 0.675, 0.75, 0.825, 0.9, 0.975],
        QSweetSpotBonus: [0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75],
        QKnockupDuration: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25],
        QRampBonus: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25],
        QMonsterBonus: [25.0, 25.0, 25.0, 25.0, 25.0, 25.0, 25.0],
        QExtensionTime: [4.0, 4.0, 4.0, 4.0, 4.0, 4.0, 4.0]
      },
      AatroxPassive: {
        PBonusAARange: [50.0, 50.0, 50.0, 50.0, 50.0, 50.0, 50.0],
        PChargeRate: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
        PDamageTADBonusLevel1: [0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15],
        PDamageTADBonusLevel18: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25],
        PStructureCap: [100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0],
        PHealShieldReduction: [0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4],
        PDebuffDuration: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
        PHealingMinionMod: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25],
        PHealingRatio: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]
      },
      AatroxW: {
        WBaseDamage: [20.0, 30.0, 40.0, 50.0, 60.0, 70.0, 80.0],
        WBonusADRatio: [0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4],
        WSlowPercentage: [-0.25, -0.25, -0.275, -0.3, -0.325, -0.35, -0.35],
        WSlowDuration: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
        WTotalADRatio: [0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4]
      },
      AatroxE: {
        ESpellVamp: [16.0, 16.0, 16.0, 16.0, 16.0, 16.0, 16.0],
        EBonusAD: [5.0, 15.0, 25.0, 35.0, 45.0, 55.0, 65.0],
        EResistancePerAD: [5.0, 10.0, 15.0, 20.0, 25.0, 30.0, 35.0],
        EDashSpeed: [800.0, 800.0, 800.0, 800.0, 800.0, 800.0, 800.0],
        EMaxRange: [300.0, 300.0, 300.0, 300.0, 300.0, 300.0, 300.0],
        EDuration: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
        EBaseRechargeTime: [30.0, 26.0, 22.0, 18.0, 14.0, 10.0, 6.0],
        EMinRange: [75.0, 75.0, 75.0, 75.0, 75.0, 75.0, 75.0],
        ESpellVampEmpowered: [16.0, 16.0, 16.0, 16.0, 16.0, 16.0, 16.0],
        EVampHPRatio: [0.013, 0.013, 0.013, 0.013, 0.013, 0.013, 0.013]
      }
    },
    adGrowth: 5.0,
    attackSpeedRatio: 0.651,
    windup: 0.3
  },
  mordekaiser: {
    spells: {
      MordekaiserQ: {
        QBaseDamage: [45.0, 80.0, 115.0, 150.0, 185.0, 220.0, 255.0],
        APRatio: [0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7],
        IsolationScalar: [1.25, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55],
        IsolationTooltip: [0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55],
        MaceStartDistance: [400.0, 400.0, 400.0, 400.0, 400.0, 400.0, 400.0],
        MaceLength: [625.0, 625.0, 625.0, 625.0, 625.0, 625.0, 625.0],
        RectangleWidth: [160.0, 160.0, 160.0, 160.0, 160.0, 160.0, 160.0],
        ADRatio: [1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2]
      },
      MordekaiserW: {
        Duration: [5.0, 5.0, 5.0, 5.0, 5.0, 5.0, 5.0],
        DamageConversion: [0.45, 0.45, 0.45, 0.45, 0.45, 0.45, 0.45],
        BaseShield: [0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05],
        HealingPercent: [0.325, 0.35, 0.375, 0.4, 0.425, 0.45, 0.475],
        MinionPenalty: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25],
        DamageTakenConversion: [0.075, 0.075, 0.075, 0.075, 0.075, 0.075, 0.075],
        MaxHealthCap: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3],
        TimeBeforeDecay: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        DecayPerSecond: [0.005, 0.005, 0.005, 0.005, 0.005, 0.005, 0.005]
      },
      MordekaiserE: {
        Damage: [40.0, 60.0, 80.0, 100.0, 120.0, 140.0, 160.0],
        DelayBeforeMovement: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        MaxDistance: [550.0, 550.0, 550.0, 550.0, 550.0, 550.0, 550.0],
        KnockTowardsDistance: [250.0, 250.0, 250.0, 250.0, 250.0, 250.0, 250.0],
        StandAsideRange: [900.0, 900.0, 900.0, 900.0, 900.0, 900.0, 900.0],
        MagicPen: [0.025, 0.05, 0.075, 0.1, 0.125, 0.15, 0.175]
      },
      MordekaiserR: {
        SpiritRealmDuration: [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0],
        StatStealPercentScalar: [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1],
        ZoneRadius: [1200.0, 1200.0, 1200.0, 1200.0, 1200.0, 1200.0, 1200.0],
        GhostAPRatio: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6]
      },
      MordekaiserPassive: {
        CombatTrackingDuration: [4.0, 4.0, 4.0, 4.0, 4.0, 4.0, 4.0],
        MaximumStacks: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
        PercentAPAddedToAutos: [0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4],
        FuryForQHit: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        FuryForAutoHit: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        FuryForEHit: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        DoTRadius: [375.0, 375.0, 375.0, 375.0, 375.0, 375.0, 375.0],
        MovementSpeed: [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03]
      },
      MordekaiserSkin54Manager: {
        StatsStolenToNextForm: [325.0, 325.0, 325.0, 325.0, 325.0, 325.0, 325.0],
        SecondsOutOfCombatTillTransform: [5.0, 5.0, 5.0, 5.0, 5.0, 5.0, 5.0]
      }
    },
    adGrowth: 4.0,
    attackSpeedRatio: 0.625,
    windup: 0.3
  },
  jax: {
    spells: {
      JaxPassive: {
        BuffDuration: [2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5],
        MaxStacks: [8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0],
        FallOffRate: [0.35, 0.35, 0.35, 0.35, 0.35, 0.35, 0.35],
        BelvethVsJaxQuestRewardStacks: [5.0, 5.0, 5.0, 5.0, 5.0, 5.0, 5.0]
      },
      JaxW: {
        Damage: [15.0, 50.0, 85.0, 120.0, 155.0, 190.0, 225.0],
        StructureMod: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
      },
      JaxR: {
        Duration: [8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0],
        PassiveBaseDamage: [20.0, 75.0, 130.0, 185.0, 240.0, 295.0, 350.0],
        PassiveFallOffTime: [2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5],
        BaseResists: [30.0, 45.0, 60.0, 75.0, 90.0, 105.0, 120.0],
        ResistsPerExtraTarget: [15.0, 20.0, 25.0, 30.0, 35.0, 40.0, 45.0],
        MRMult: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6],
        SwingDamageBase: [25.0, 100.0, 175.0, 250.0, 325.0, 400.0, 475.0],
        AoESize: [375.0, 375.0, 375.0, 375.0, 375.0, 375.0, 375.0],
        StructureMod: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
      },
      JaxE: {
        BaseDamage: [10.0, 40.0, 70.0, 100.0, 130.0, 160.0, 190.0],
        StunDuration: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        PercentIncreasedPerDodge: [0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2],
        MaxDodgesForDamageIncrease: [5.0, 5.0, 5.0, 5.0, 5.0, 5.0, 5.0],
        PercentHealthDamage: [4.0, 4.0, 4.0, 4.0, 4.0, 4.0, 4.0],
        DodgeDuration: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
        AoEDamageReduction: [25.0, 25.0, 25.0, 25.0, 25.0, 25.0, 25.0],
        APRatio: [0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7]
      },
      JaxQ: { Damage: [25.0, 65.0, 105.0, 145.0, 185.0, 225.0, 265.0] }
    },
    adGrowth: 4.25,
    attackSpeedRatio: 0.638,
    windup: 0.20811
  },
  fiora: {
    spells: {
      FioraPassive: {
        PassiveDamageADRatio: [0.0004, 0.0004, 0.0004, 0.0004, 0.0004, 0.0004, 0.0004],
        PassiveDamageBase: [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03],
        MovementSpeedDuration: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0]
      },
      FioraQ: {
        Damage: [60.0, 70.0, 80.0, 90.0, 100.0, 110.0, 120.0],
        bADRatio: [0.85, 0.9, 0.95, 1.0, 1.05, 1.1, 1.15],
        CDRefundPercent: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
      },
      FioraR: {
        MarkDuration: [8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0],
        PassiveAS: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8],
        PercentMS: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8],
        MSRingRadius: [500.0, 500.0, 500.0, 500.0, 500.0, 500.0, 500.0],
        HealDuration: [5.0, 5.0, 5.0, 5.0, 5.0, 5.0, 5.0],
        HealPerSecond: [55.0, 80.0, 105.0, 130.0, 155.0, 180.0, 205.0],
        HealRingRadius: [600.0, 600.0, 600.0, 600.0, 600.0, 600.0, 600.0],
        HealDurationExtension: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        Ratio: [0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7]
      },
      FioraW: {
        BaseDamage: [70.0, 110.0, 150.0, 190.0, 230.0, 270.0, 310.0],
        ParryDuration: [0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75],
        CCDuration: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
        MSSlowPercent: [-0.5, -0.5, -0.5, -0.5, -0.5, -0.5, -0.5],
        SmallBlockPercent: [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03],
        BigBlockPercent: [0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15],
        AttackSlowPercent: [-0.25, -0.25, -0.25, -0.25, -0.25, -0.25, -0.25]
      },
      FioraE: {
        BuffDuration: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
        SlowDuration: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        SlowPercent: [-0.3, -0.3, -0.3, -0.3, -0.3, -0.3, -0.3],
        ASPercent: [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0],
        AttackOnePercentTAD: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        AttackTwoPercentTAD: [1.5, 1.6, 1.7, 1.8, 1.9, 2.0, 2.1]
      }
    },
    adGrowth: 3.3,
    attackSpeedRatio: 0.69,
    windup: 0.3
  },
  tryndamere: {
    spells: {
      TryndamereE: {
        Damage: [40.0, 80.0, 120.0, 160.0, 200.0, 240.0, 280.0],
        ADRatio: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        APRatio: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8],
        NonChampCDRefund: [0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75],
        ChampCDRefund: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
        NonChampFuryGain: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
        ChampFuryGain: [5.0, 5.0, 5.0, 5.0, 5.0, 5.0, 5.0],
        DamageAoE: [225.0, 225.0, 225.0, 225.0, 225.0, 225.0, 225.0]
      },
      TryndamerePassive: { CherryFuryModifier: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5] },
      UndyingRage: {
        TryndRFuryGain: [50.0, 50.0, 75.0, 100.0, 125.0, 150.0, 175.0],
        TryndRMinHealth: [30.0, 30.0, 50.0, 70.0, 90.0, 110.0, 130.0],
        TryndRDuration: [5.0, 5.0, 5.0, 5.0, 5.0, 5.0, 5.0]
      },
      TryndamereW: {
        ADReduction: [-5.0, -20.0, -35.0, -50.0, -65.0, -80.0, -95.0],
        SlowPotency: [-0.25, -0.3, -0.35, -0.4, -0.45, -0.5, -0.55],
        ReductionDuration: [4.0, 4.0, 4.0, 4.0, 4.0, 4.0, 4.0],
        SlowDuration: [3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25]
      },
      TryndamereQ: {
        BaseHealing: [20.0, 30.0, 40.0, 50.0, 60.0, 70.0, 80.0],
        BonusHealPerFury: [0.05, 0.5, 0.95, 1.4, 1.85, 2.3, 2.75],
        APRatio: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3],
        APRatioPerFury: [0.012, 0.012, 0.012, 0.012, 0.012, 0.012, 0.012],
        MaximumBonusAD: [5.0, 20.0, 35.0, 50.0, 65.0, 80.0, 95.0],
        RemainingHealthThreshold: [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]
      }
    },
    adGrowth: 4.5,
    attackSpeedRatio: 0.725,
    windup: 0.19
  },
  garen: {
    spells: {
      GarenPassive: { DamageTimer: [8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0] },
      GarenW: {
        BuffCounterPerKill: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        ResistGainOnKill: [0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2],
        ResistGainOnKillTooltip: [0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2],
        ResistMax: [30.0, 30.0, 30.0, 30.0, 30.0, 30.0, 30.0],
        DRPercent: [0.21, 0.25, 0.29, 0.33, 0.37, 0.41, 0.45],
        DRDuration: [4.0, 4.0, 4.0, 4.0, 4.0, 4.0, 4.0],
        UpfrontTenacity: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6],
        UpfrontDuration: [0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75],
        LargeMonsterStacks: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        EpicMonsterStacks: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        ShieldHealthRatio: [0.18, 0.18, 0.18, 0.18, 0.18, 0.18, 0.18],
        BaseShield: [45.0, 65.0, 85.0, 105.0, 125.0, 145.0, 165.0]
      },
      GarenQ: {
        BaseDamage: [0.0, 30.0, 60.0, 90.0, 120.0, 150.0, 180.0],
        SilenceDuration: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
        MovementSpeedDuration: [0.85, 1.4, 1.95, 2.5, 3.05, 3.6, 4.15],
        MovementSpeedAmount: [0.35, 0.35, 0.35, 0.35, 0.35, 0.35, 0.35],
        AttackWindow: [4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5],
        tADRatio: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]
      },
      GarenE: {
        NumTicks: [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0],
        ASPerTick: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25],
        BaseDamagePerTick: [1.0, 4.0, 7.0, 10.0, 13.0, 16.0, 19.0],
        ADRatioPerTick: [0.37, 0.4, 0.43, 0.46, 0.49, 0.52, 0.55],
        ShredDuration: [6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0],
        StacksToShred: [6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0],
        Duration: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
        ShredAmount: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25],
        NearestEnemyBonus: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25],
        CritMod: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3]
      },
      GarenR: {
        BaseDamage: [50.0, 125.0, 200.0, 275.0, 350.0, 425.0, 500.0],
        ExecuteDamage: [0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5],
        RevealDuration: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]
      }
    },
    adGrowth: 4.5,
    attackSpeedRatio: 0.625,
    windup: 0.18
  },
  sett: {
    spells: {
      SettQ: {
        Duration: [4.0, 4.0, 4.0, 4.0, 4.0, 4.0, 4.0],
        BaseDamage: [0.0, 10.0, 20.0, 30.0, 40.0, 50.0, 60.0],
        StackCount: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        HealthCost: [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1],
        MSAmount: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3],
        MSDuration: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
        AdrenalineDecayLockTimer: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        BaseHealthCost: [20.0, 20.0, 20.0, 20.0, 20.0, 20.0, 20.0],
        ADRatio: [1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2],
        EnemyMaxHealthDamage: [0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01],
        QMinimumDamage: [5.0, 10.0, 15.0, 20.0, 25.0, 30.0, 35.0],
        MaxHealthTADRatio: [5e-5, 0.0001, 0.00015, 0.0002, 0.00025, 0.0003, 0.00035],
        MaxHealthTADRatioTOOLTIP: [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5],
        MonsterCap: [400.0, 400.0, 400.0, 400.0, 400.0, 400.0, 400.0]
      },
      SettPassive: {
        NumHits: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
        LockoutTimer: [10.0, 10.0, 10.0, 10.0, 10.0, 10.0, 10.0],
        MarkerDuration: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
        GrabDuration: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
        SelfSlowPercent: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        MaxHPOnHit: [0.06, 0.06, 0.06, 0.06, 0.06, 0.06, 0.06],
        MissingHealthUnit: [0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01],
        AttackSpeed: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
        JabDamagePercent: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        HookDamagePercentFinal: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
        PassiveHealthThreshold: [0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75],
        PassiveHealthThresholdAmp: [0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02]
      },
      SettSkin66Manager: { SpentGritThreshold: [500.0, 500.0, 500.0, 500.0, 500.0, 500.0, 500.0] },
      SettE: {
        Duration: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25],
        LeapDistance: [250.0, 250.0, 250.0, 250.0, 250.0, 250.0, 250.0],
        BaseDamage: [30.0, 50.0, 70.0, 90.0, 110.0, 130.0, 150.0],
        MaxHealthDamage: [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1],
        SlowAmount: [0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7],
        SlowDuration: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        ThrowRange: [500.0, 500.0, 500.0, 500.0, 500.0, 500.0, 500.0],
        SingleBaseDamage: [0.0, 10.0, 20.0, 30.0, 40.0, 50.0, 60.0],
        StunDuration: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        MonsterDamage: [125.0, 150.0, 175.0, 200.0, 225.0, 250.0, 275.0]
      },
      SettR: {
        GrabDuration: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
        MoveSpeedBonus: [800.0, 800.0, 800.0, 800.0, 800.0, 800.0, 800.0],
        MaxHealthDamage: [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9],
        BaseDamage: [100.0, 200.0, 300.0, 400.0, 500.0, 600.0, 700.0],
        DistanceToFirstHit: [400.0, 400.0, 400.0, 400.0, 400.0, 400.0, 400.0],
        DistancePastFirstHit: [600.0, 600.0, 600.0, 600.0, 600.0, 600.0, 600.0],
        MaxPassiveStacks: [4.0, 4.0, 4.0, 4.0, 4.0, 4.0, 4.0],
        DelayBeforeDecay: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
        CarryDistancePerStack: [200.0, 200.0, 200.0, 200.0, 200.0, 200.0, 200.0],
        ResistDuration: [6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0],
        SlowAmount: [0.99, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99],
        SlowDuration: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        CraterDuration: [10.0, 10.0, 10.0, 10.0, 10.0, 10.0, 10.0],
        CraterRadius: [600.0, 600.0, 600.0, 600.0, 600.0, 600.0, 600.0],
        CraterMaxHaste: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6],
        CraterMaxSlow: [0.99, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99],
        CraterEdgeDamageReduction: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        CraterSweetSpotRadius: [125.0, 125.0, 125.0, 125.0, 125.0, 125.0, 125.0]
      },
      SettW: {
        BaseDamage: [60.0, 80.0, 100.0, 120.0, 140.0, 160.0, 180.0],
        DamageAmp: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        Duration: [0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75],
        MovementSpeed: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        MSDuration: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
        GreyHealthDuration: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
        ShieldConversion: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        DamageStored: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        StoredHealth: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        LockTime: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
        ResourceDecayRate: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3],
        DamageConversionBase: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25],
        EnrageDuration: [6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0],
        EnrageHealingMult: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        EnrageADMult: [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1],
        EnrageArmorPen: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        ShieldMaxDuration: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
        ShieldDecayDelay: [0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75],
        AdrenalineStorageWindow: [4.0, 4.0, 4.0, 4.0, 4.0, 4.0, 4.0]
      }
    },
    adGrowth: 4.0,
    attackSpeedRatio: 0.625,
    windup: 0.3
  }
};

const HERO_BUILD = {
  renekton: ['i6631', 'i3153', 'i3071'],
  darius: ['i3078', 'i3153', 'i3742'],
  aatrox: ['i6610', 'i3153', 'i3071'],
  mordekaiser: ['i6653', 'i4633', 'i3116'], // 兰德里第一件：9 级单挑兰德里对裂隙约 77% 胜率（tools/ai-lab/duel.cjs）
  jax: ['i3078', 'i3153', 'i3053'],
  fiora: ['i3074', 'i3153', 'i6333'],
  tryndamere: ['i3074', 'i3153', 'i3031'],
  garen: ['i6631', 'i3153', 'i3742'],
  sett: ['i6631', 'i3153', 'i3748']
}; // 破败王者之刃作第二件（除铁男外）
