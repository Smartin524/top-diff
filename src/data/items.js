'use strict';
// Item catalogue and per-item rule text.

const ITEMS = {
  boots: {
    name: '鞋子',
    cost: 300,
    riotId: '1001',
    from: [],
    tier: 'component',
    ms: 25,
    boots: 1,
    txt: '+25 移速'
  },
  i1006: { name: '治疗宝珠', cost: 300, riotId: '1006', from: [], tier: 'component', txt: '合成组件' },
  belt: {
    name: '巨人腰带',
    cost: 900,
    riotId: '1011',
    from: ['ruby'],
    tier: 'component',
    hp: 350,
    txt: '+350 生命值'
  },
  i1018: {
    name: '灵巧披风',
    cost: 600,
    riotId: '1018',
    from: [],
    tier: 'component',
    crit: 0.15,
    txt: '+15% 暴击率'
  },
  rod: { name: '爆裂魔杖', cost: 850, riotId: '1026', from: [], tier: 'component', ap: 45, txt: '+45 法强' },
  ruby: {
    name: '红水晶',
    cost: 400,
    riotId: '1028',
    from: [],
    tier: 'component',
    hp: 150,
    txt: '+150 生命值'
  },
  cloth: { name: '布甲', cost: 300, riotId: '1029', from: [], tier: 'component', armor: 15, txt: '+15 护甲' },
  chain: {
    name: '锁子甲',
    cost: 800,
    riotId: '1031',
    from: ['cloth'],
    tier: 'component',
    armor: 40,
    txt: '+40 护甲'
  },
  i1033: {
    name: '抗魔斗篷',
    cost: 400,
    riotId: '1033',
    from: [],
    tier: 'component',
    mr: 20,
    txt: '+20 魔抗'
  },
  sword: { name: '长剑', cost: 350, riotId: '1036', from: [], tier: 'component', ad: 10, txt: '+10 攻击力' },
  pick: { name: '十字镐', cost: 875, riotId: '1037', from: [], tier: 'component', ad: 25, txt: '+25 攻击力' },
  heavy: {
    name: '暴风之剑',
    cost: 1300,
    riotId: '1038',
    from: [],
    tier: 'component',
    ad: 40,
    txt: '+40 攻击力'
  },
  i1042: {
    name: '短剑',
    cost: 250,
    riotId: '1042',
    from: [],
    tier: 'component',
    atkSpeed: 0.1,
    txt: '+10% 攻速'
  },
  i1043: {
    name: '反曲之弓',
    cost: 700,
    riotId: '1043',
    from: ['i1042'],
    tier: 'component',
    atkSpeed: 0.15,
    txt: '+15% 攻速'
  },
  tome: { name: '增幅典籍', cost: 400, riotId: '1052', from: [], tier: 'component', ap: 20, txt: '+20 法强' },
  i1053: {
    name: '吸血鬼节杖',
    cost: 900,
    riotId: '1053',
    from: ['sword'],
    tier: 'component',
    ad: 15,
    vamp: 0.07,
    txt: '+15 攻击力，+7% 吸血'
  },
  dshield: {
    name: '多兰之盾',
    cost: 450,
    riotId: '1054',
    from: [],
    tier: 'component',
    hp: 110,
    starter: 1,
    regen: 0.8,
    minion: 5,
    recov: 1,
    txt: '+110 生命值，持续回血，承伤后恢复，打小兵 +5'
  },
  dblade: {
    name: '多兰之刃',
    cost: 450,
    riotId: '1055',
    from: [],
    tier: 'component',
    hp: 80,
    ad: 10,
    starter: 1,
    txt: '+80 生命值，+10 攻击力'
  },
  dring: {
    name: '多兰之戒',
    cost: 400,
    riotId: '1056',
    from: [],
    tier: 'component',
    hp: 90,
    ap: 18,
    starter: 1,
    regen: 0.8,
    txt: '+90 生命值，+18 法强，每秒回复 0.8 生命（无蓝英雄同样生效）'
  },
  i1057: {
    name: '负极斗篷',
    cost: 850,
    riotId: '1057',
    from: ['i1033'],
    tier: 'component',
    mr: 45,
    txt: '+45 魔抗'
  },
  i1058: {
    name: '无用大棒',
    cost: 1200,
    riotId: '1058',
    from: [],
    tier: 'component',
    ap: 65,
    txt: '+65 法强'
  },
  potion: {
    name: '生命药水',
    cost: 50,
    riotId: '2003',
    from: [],
    tier: 'component',
    consum: true,
    txt: '15 秒回复 120 生命，按 1 使用'
  },
  i2019: {
    name: '钢铁印章',
    cost: 1100,
    riotId: '2019',
    from: ['cloth', 'sword', 'cloth'],
    tier: 'component',
    armor: 30,
    ad: 15,
    txt: '+30 护甲，+15 攻击力'
  },
  i2021: {
    name: '掘道钻头',
    cost: 1150,
    riotId: '2021',
    from: ['sword', 'ruby'],
    tier: 'component',
    hp: 250,
    ad: 15,
    txt: '+250 生命值，+15 攻击力'
  },
  i2022: {
    name: '荧尘',
    cost: 250,
    riotId: '2022',
    from: [],
    tier: 'component',
    haste: 5.0,
    txt: '+5 技能急速'
  },
  i2420: {
    name: '探索者的护臂',
    cost: 1600,
    riotId: '2420',
    from: ['tome', 'cloth', 'tome'],
    tier: 'component',
    ap: 40,
    armor: 25,
    txt: '+40 法强，+25 护甲'
  },
  i2508: {
    name: '命定灰烬',
    cost: 900,
    riotId: '2508',
    from: ['tome'],
    tier: 'component',
    ap: 30,
    txt: '+30 法强'
  },
  i3006: {
    name: '狂战士胫甲',
    cost: 1100,
    riotId: '3006',
    from: ['boots', 'i1042', 'i1042'],
    tier: 'component',
    ms: 45,
    atkSpeed: 0.3,
    boots: 2,
    txt: '+45 移速，+30% 攻速'
  },
  i3031: {
    name: '无尽之刃',
    cost: 3500,
    riotId: '3031',
    from: ['heavy', 'pick', 'i1018'],
    tier: 'legendary',
    crit: 0.25,
    ad: 75,
    txt: '+25% 暴击率，+75 攻击力'
  },
  i3033: {
    name: '凡性的提醒',
    cost: 3000,
    riotId: '3033',
    from: ['i3123', 'i3035', 'i1018'],
    tier: 'legendary',
    crit: 0.25,
    ad: 35,
    txt: '+25% 暴击率，+35 攻击力'
  },
  i3035: {
    name: '最后的轻语',
    cost: 1450,
    riotId: '3035',
    from: ['sword', 'sword'],
    tier: 'component',
    ad: 20,
    txt: '+20 攻击力'
  },
  i3044: {
    name: '净蚀',
    cost: 1100,
    riotId: '3044',
    from: ['ruby', 'sword'],
    tier: 'component',
    hp: 200,
    ad: 15,
    txt: '+200 生命值，+15 攻击力'
  },
  i3046: {
    name: '幻影之舞',
    cost: 2650,
    riotId: '3046',
    from: ['i1042', 'i3086', 'i1042'],
    tier: 'legendary',
    crit: 0.25,
    atkSpeed: 0.65,
    movePct: 0.1,
    txt: '+25% 暴击率，+65% 攻速，+10% 移速'
  },
  boots2: {
    name: '铁板靴',
    cost: 1200,
    riotId: '3047',
    from: ['boots', 'cloth'],
    tier: 'component',
    ms: 45,
    armor: 25,
    boots: 2,
    txt: '+45 移速，+25 护甲'
  },
  i3051: {
    name: '缚炉之斧',
    cost: 1200,
    riotId: '3051',
    from: ['sword', 'i1042', 'sword'],
    tier: 'component',
    ad: 20,
    atkSpeed: 0.2,
    txt: '+20 攻击力，+20% 攻速'
  },
  i3053: {
    name: '斯特拉克的挑战护手',
    cost: 3200,
    riotId: '3053',
    from: ['pick', 'i2021', 'ruby'],
    tier: 'legendary',
    hp: 400,
    txt: '+400 生命值'
  },
  i3057: {
    name: '耀光',
    cost: 900,
    riotId: '3057',
    from: ['i2022'],
    tier: 'component',
    haste: 10.0,
    txt: '+10 技能急速'
  },
  i3065: {
    name: '振奋盔甲',
    cost: 2700,
    riotId: '3065',
    from: ['i3211', 'i3067'],
    tier: 'legendary',
    mr: 50,
    hp: 400,
    haste: 10.0,
    txt: '+50 魔抗，+400 生命值，+10 技能急速'
  },
  i3066: {
    name: '带翼的月板甲',
    cost: 800,
    riotId: '3066',
    from: ['ruby'],
    tier: 'component',
    hp: 200,
    movePct: 0.04,
    txt: '+200 生命值，+4% 移速'
  },
  i3067: {
    name: '燃烧宝石',
    cost: 800,
    riotId: '3067',
    from: ['ruby', 'i2022'],
    tier: 'component',
    hp: 200,
    haste: 10.0,
    txt: '+200 生命值，+10 技能急速'
  },
  i3068: {
    name: '日炎圣盾',
    cost: 2800,
    riotId: '3068',
    from: ['i6660', 'chain', 'ruby'],
    tier: 'legendary',
    hp: 350,
    armor: 50,
    haste: 10.0,
    txt: '+350 生命值，+50 护甲，+10 技能急速'
  },
  i3071: {
    name: '黑色切割者',
    cost: 3000,
    riotId: '3071',
    from: ['i3044', 'i3067', 'pick'],
    tier: 'legendary',
    hp: 400,
    ad: 45,
    haste: 20.0,
    txt: '+400 生命值，+45 攻击力，+20 技能急速'
  },
  i3074: {
    name: '贪欲九头蛇',
    cost: 3300,
    riotId: '3074',
    from: ['i3077', 'i1053', 'i3133'],
    tier: 'legendary',
    ad: 65,
    vamp: 0.12,
    haste: 15.0,
    txt: '+65 攻击力，+12% 吸血，+15 技能急速'
  },
  i3075: {
    name: '荆棘之甲',
    cost: 2450,
    riotId: '3075',
    from: ['i3076', 'chain', 'ruby'],
    tier: 'legendary',
    hp: 150,
    armor: 75,
    txt: '+150 生命值，+75 护甲'
  },
  i3076: {
    name: '棘刺背心',
    cost: 800,
    riotId: '3076',
    from: ['cloth', 'cloth'],
    tier: 'component',
    armor: 30,
    txt: '+30 护甲'
  },
  i3077: {
    name: '提亚马特',
    cost: 1200,
    riotId: '3077',
    from: ['sword', 'sword'],
    tier: 'component',
    ad: 25,
    txt: '+25 攻击力'
  },
  i3078: {
    name: '三相之力',
    cost: 3333,
    riotId: '3078',
    from: ['i3057', 'i3044', 'i3051'],
    tier: 'legendary',
    hp: 333,
    ad: 36,
    atkSpeed: 0.3,
    haste: 15.0,
    txt: '+333 生命值，+36 攻击力，+30% 攻速，+15 技能急速'
  },
  i3082: {
    name: '守望者铠甲',
    cost: 1000,
    riotId: '3082',
    from: ['cloth', 'cloth'],
    tier: 'component',
    armor: 40,
    txt: '+40 护甲'
  },
  i3083: {
    name: '狂徒铠甲',
    cost: 3100,
    riotId: '3083',
    from: ['belt', 'belt', 'i3801'],
    tier: 'legendary',
    hp: 1000,
    txt: '+1000 生命值'
  },
  i3086: {
    name: '狂热',
    cost: 1200,
    riotId: '3086',
    from: ['i1018', 'i1042'],
    tier: 'component',
    crit: 0.15,
    atkSpeed: 0.15,
    movePct: 0.04,
    txt: '+15% 暴击率，+15% 攻速，+4% 移速'
  },
  i3108: {
    name: '恶魔法典',
    cost: 850,
    riotId: '3108',
    from: ['tome', 'i2022'],
    tier: 'component',
    ap: 25,
    haste: 10.0,
    txt: '+25 法强，+10 技能急速'
  },
  i3111: {
    name: '水银之靴',
    cost: 1250,
    riotId: '3111',
    from: ['boots', 'i1033'],
    tier: 'component',
    mr: 20,
    ms: 45,
    boots: 2,
    txt: '+20 魔抗，+45 移速'
  },
  i3115: {
    name: '纳什之牙',
    cost: 2900,
    riotId: '3115',
    from: ['i1043', 'rod', 'i3108'],
    tier: 'legendary',
    ap: 80,
    atkSpeed: 0.5,
    haste: 15.0,
    txt: '+80 法强，+50% 攻速，+15 技能急速'
  },
  i3116: {
    name: '瑞莱的冰晶节杖',
    cost: 2600,
    riotId: '3116',
    from: ['rod', 'belt', 'tome'],
    tier: 'legendary',
    hp: 400,
    ap: 65,
    txt: '+400 生命值，+65 法强'
  },
  i3123: {
    name: '死刑宣告',
    cost: 800,
    riotId: '3123',
    from: ['sword'],
    tier: 'component',
    ad: 15,
    txt: '+15 攻击力'
  },
  i3133: {
    name: '考尔菲德的战锤',
    cost: 1050,
    riotId: '3133',
    from: ['sword', 'i2022', 'sword'],
    tier: 'component',
    ad: 20,
    haste: 10.0,
    txt: '+20 攻击力，+10 技能急速'
  },
  i3143: {
    name: '兰顿之兆',
    cost: 2700,
    riotId: '3143',
    from: ['i3082', 'belt'],
    tier: 'legendary',
    hp: 350,
    armor: 75,
    txt: '+350 生命值，+75 护甲'
  },
  i3147: {
    name: '幽魂面具',
    cost: 1300,
    riotId: '3147',
    from: ['tome', 'ruby'],
    tier: 'component',
    hp: 200,
    ap: 30,
    txt: '+200 生命值，+30 法强'
  },
  i3153: {
    name: '破败王者之刃',
    cost: 3200,
    riotId: '3153',
    from: ['i1053', 'i1043', 'pick'],
    tier: 'legendary',
    ad: 40,
    atkSpeed: 0.25,
    vamp: 0.1,
    txt: '+40 攻击力，+25% 攻速，+10% 吸血'
  },
  i3157: {
    name: '中娅沙漏',
    cost: 3250,
    riotId: '3157',
    from: ['i1058', 'i2420'],
    tier: 'legendary',
    ap: 105,
    armor: 50,
    txt: '+105 法强，+50 护甲'
  },
  i3158: {
    name: '明朗之靴',
    cost: 900,
    riotId: '3158',
    from: ['boots', 'i2022'],
    tier: 'component',
    ms: 45,
    haste: 10.0,
    boots: 2,
    txt: '+45 移速，+10 技能急速'
  },
  i3211: {
    name: '幽魂斗篷',
    cost: 1250,
    riotId: '3211',
    from: ['ruby', 'i1033', 'i1006'],
    tier: 'component',
    mr: 35,
    hp: 200,
    txt: '+35 魔抗，+200 生命值'
  },
  i3742: {
    name: '亡者的板甲',
    cost: 2900,
    riotId: '3742',
    from: ['i3066', 'ruby', 'chain'],
    tier: 'legendary',
    hp: 350,
    armor: 55,
    movePct: 0.04,
    txt: '+350 生命值，+55 护甲，+4% 移速'
  },
  i3748: {
    name: '巨型九头蛇',
    cost: 3300,
    riotId: '3748',
    from: ['i3077', 'i2021', 'belt'],
    tier: 'legendary',
    hp: 600,
    ad: 40,
    txt: '+600 生命值，+40 攻击力'
  },
  i3801: {
    name: '晶体护腕',
    cost: 800,
    riotId: '3801',
    from: ['ruby', 'i1006'],
    tier: 'component',
    hp: 200,
    txt: '+200 生命值'
  },
  i4401: {
    name: '自然之力',
    cost: 2800,
    riotId: '4401',
    from: ['i1057', 'ruby', 'i3066'],
    tier: 'legendary',
    mr: 55,
    hp: 400,
    movePct: 0.04,
    txt: '+55 魔抗，+400 生命值，+4% 移速'
  },
  i4633: {
    name: '裂隙制造者',
    cost: 3100,
    riotId: '4633',
    from: ['i3147', 'i3108'],
    tier: 'legendary',
    hp: 350,
    ap: 70,
    haste: 15.0,
    txt: '+350 生命值，+70 法强，+15 技能急速'
  },
  i6333: {
    name: '死亡之舞',
    cost: 3300,
    riotId: '6333',
    from: ['i2019', 'pick', 'i3133'],
    tier: 'legendary',
    armor: 50,
    ad: 60,
    haste: 15.0,
    txt: '+50 护甲，+60 攻击力，+15 技能急速'
  },
  i6610: {
    name: '焚天',
    cost: 3100,
    riotId: '6610',
    from: ['i2021', 'i3133'],
    tier: 'legendary',
    hp: 400,
    ad: 40,
    haste: 10.0,
    txt: '+400 生命值，+40 攻击力，+10 技能急速'
  },
  i6631: {
    name: '挺进破坏者',
    cost: 3300,
    riotId: '6631',
    from: ['i3077', 'i3044', 'i1042'],
    tier: 'legendary',
    hp: 450,
    ad: 40,
    atkSpeed: 0.25,
    txt: '+450 生命值，+40 攻击力，+25% 攻速'
  },
  i6653: {
    name: '兰德里的折磨',
    cost: 3000,
    riotId: '6653',
    from: ['i3147', 'i2508'],
    tier: 'legendary',
    hp: 300,
    ap: 60,
    txt: '+300 生命值，+60 法强'
  },
  i6660: {
    name: '斑比的熔渣',
    cost: 900,
    riotId: '6660',
    from: ['ruby', 'i2022'],
    tier: 'component',
    hp: 150,
    haste: 5.0,
    txt: '+150 生命值，+5 技能急速'
  },
  i6665: {
    name: '千变者贾修',
    cost: 3200,
    riotId: '6665',
    from: ['belt', 'chain', 'i1057'],
    tier: 'legendary',
    mr: 45,
    hp: 350,
    armor: 45,
    txt: '+45 魔抗，+350 生命值，+45 护甲'
  }
};
/* Equipment rules: every advertised local effect has one owner here.
   itemProc/debt distinguish secondary damage, preventing recursive triggers. */

const ITEM_RULES = {
  i3071: { text: '切割：物理伤害削减英雄 6% 护甲，最多 30%，持续 6 秒。' },
  i6631: {
    text: '顺劈：普攻溅射 30% 攻击力。主动（15秒）：周围造成 80% 攻击力伤害，减速 35% 3 秒并获得 35% 移速。',
    active: 15
  },
  i3078: { text: '咒刃：施法后下一次普攻额外造成 200% 基础攻击力伤害，1.5 秒冷却。' },
  i3053: { text: '救主：降至 30% 生命时获得 60% 额外生命护盾，持续 4 秒，60 秒冷却。' },
  i6610: { text: '光盾打击：攻击英雄额外造成 50% 基础攻击力伤害，回复 40 + 6% 已损生命，6 秒冷却。' },
  i6333: { text: '无视痛苦：30% 非真实承伤转为 3 秒持续扣血；击杀英雄清除剩余扣血并回复 15% 最大生命。' },
  i3074: {
    text: '顺劈：普攻溅射 30% 攻击力。主动（10秒）：周围造成 100% 攻击力伤害，并回复对英雄伤害的 25%。',
    active: 10
  },
  i3748: {
    text: '巨像：普攻附加 1.5% 最大生命伤害，并溅射 3% 最大生命。主动（10秒）：重置普攻，下一击额外附加 5% 最大生命伤害。',
    active: 10
  },
  i3153: {
    text: '破败打击：普攻附加目标 8% 当前生命物理伤害，对小兵最多 100。攻击英雄减速 20% 1 秒，10 秒冷却。'
  },
  i3046: { text: '幽影：攻击提供 8% 移速，持续 3 秒。' },
  i3031: { text: '完美：暴击伤害从 175% 提升至 205%。' },
  i3033: { text: '败血：物理伤害使目标治疗效果降低 40%，持续 3 秒。附加 30% 护甲穿透。' },
  i4633: {
    text: '虚空腐蚀：与英雄交战每秒提升 2% 伤害，最多 8%；满层获得 8% 全能吸血。额外生命的 2% 转为法强。'
  },
  i6653: { text: '折磨：技能使目标燃烧 3 秒，每秒受到 2% 最大生命魔法伤害。' },
  i3116: { text: '冰结：技能伤害减速目标 30%，持续 1 秒。' },
  i3115: { text: '啃咬：普攻附加 15 + 15% 法强魔法伤害。' },
  i3157: { text: '主动（120秒）：凝滞 2.5 秒，无法行动，免疫伤害。', active: 120 },
  i3065: { text: '无尽生机：受到的治疗提升 25%。' },
  i3075: { text: '荆棘：被普攻时反弹 15 + 15% 额外护甲魔法伤害，使攻击者重伤 3 秒。' },
  i3143: { text: '坚忍：受到暴击伤害降低 30%。主动（60秒）：周围敌人减速 70%，持续 2 秒。', active: 60 },
  i6665: { text: '虚空韧性：与英雄持续交战 5 秒后，非真实承伤降低 20%。' },
  i3068: { text: '献祭：每秒对周围敌人造成 15 + 1% 额外生命魔法伤害。' },
  i3742: { text: '沉船者：移动积攒气势，满层下一次普攻附加 100 魔法伤害并减速 30% 1 秒。' },
  i4401: { text: '吸收：受到魔法伤害后，额外降低 15% 魔法伤害并获得 8% 移速，持续 5 秒。' },
  i3083: { text: '狂徒之心：6 秒未受伤且额外生命至少 1500 时，每秒回复 5% 最大生命。' },
  boots2: { text: '镀层：受到普攻伤害降低 10%。' },
  i3111: { text: '韧性：眩晕持续时间降低 30%。' },
  i3057: { text: '咒刃：施法后下一次普攻附加 100% 基础攻击力，1.5 秒冷却。' },
  i3077: { text: '顺劈：普攻溅射 20% 攻击力。' },
  i3076: { text: '荆棘：被普攻反弹 10 魔法伤害，使攻击者重伤 3 秒。' },
  i3123: { text: '败血：物理伤害使目标重伤 3 秒。' },
  i2420: { text: '主动（整场限一次）：凝滞 2.5 秒，无法行动，免疫伤害。', active: 99999 }
};

for (const [id, r] of Object.entries(ITEM_RULES)) {
  if (ITEMS[id]) {
    ITEMS[id].txt += '。' + r.text;
  }
}
