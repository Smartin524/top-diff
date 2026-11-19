'use strict';
// Match state (G), unit creation, stat recalculation and derived combat stats.

let G = null,
  pick = 'renekton',
  foePick = 'rand',
  diff = 1,
  mode = 'std',
  hard = false; // 困难模式：电脑第一件大装备免费（选人界面的开关）

function mkUnit(o) {
  return Object.assign(
    {
      x: 0,
      y: 0,
      r: 40,
      hp: 100,
      maxHp: 100,
      ad: 10,
      armor: 0,
      mr: 0,
      range: 100,
      atkCd: 1,
      atkT: 0,
      alive: true,
      stun: 0,
      slow: 0,
      slowF: 1,
      target: null,
      face: 0,
      bleed: null,
      shred: 0,
      shredT: 0,
      reveal: 0,
      bush: -1,
      seen: true,
      moving: false,
      anim: null
    },
    o
  );
}

function spellValue(h, spell, field, rank) {
  const values = CHAMPION_DATA[h.kind].spells[spell][field];
  return values[Math.min(values.length - 1, rank)];
}

function growthUnits(level) {
  const n = level - 1;
  return n * (0.7025 + 0.0175 * n);
}

function mkHero(kind, team, isPlayer) {
  const d = HEROES[kind];
  const h = mkUnit({
    type: 'hero',
    kind,
    def: d,
    team,
    isPlayer,
    x: FOUNT[team].x,
    y: FOUNT[team].y,
    r: 65,
    lvl: 1,
    xp: 0,
    gold: 500,
    cs: 0,
    kills: 0,
    deaths: 0,
    sp: 1,
    ranks: [0, 0, 0, 0],
    cds: [0, 0, 0, 0],
    sums: [0, 0],
    items: [],
    potions: 0,
    potT: 0,
    intent: null,
    sub: null,
    wind: 0,
    dash: null,
    lock: 0,
    jump: 0,
    resp: 0,
    recall: 0,
    lastHeroDmg: -99,
    lastCombat: -99,
    thinkT: 0,
    retreat: false,
    hold: false,
    face: team ? Math.PI : -Math.PI / 2,
    grit: 0,
    gritAt: -99,
    sq: 0,
    sqT: 0,
    sqMove: 0,
    settRight: false,
    grab: null,
    gq: 0,
    gspeed: 0,
    gwGuard: 0,
    gwTenacity: 0,
    ge: 0,
    geTick: 0,
    geHits: 0,
    gStacks: 0,
    gLastHit: -99,
    silence: 0,
    fury: 0,
    ud: 0,
    mockT: 0,
    mockAD: 0,
    jw: 0,
    jS: 0,
    jST: 0,
    jC: 0,
    ce: 0,
    ceN: 0,
    jr: 0,
    fe: 0,
    feT: 0,
    parry: 0,
    parried: false,
    vit: null,
    vitCd: 2,
    fms: 0,
    fmsP: 0,
    zone: null,
    pasT: 0,
    qN: 0,
    qWin: 0,
    qT0: 0,
    we: 0,
    weP: 0,
    pot: 0,
    shield: 0,
    shieldT: 0,
    w2: 0,
    dr: 0,
    drS: 0,
    drST: 0,
    drTick: 0,
    st: null,
    realm: false,
    rage: 0,
    wBuff: 0,
    wEmp: false,
    e2: 0,
    ult: 0,
    ultHp: 0,
    ultTick: 0,
    might: 0,
    ignite: null,
    gw: 0,
    maxHp: 0,
    hp: 0,
    mp: 0,
    buildI: 0
  });
  recalc(h);
  h.hp = h.maxHp;
  h.mp = h.maxMp;
  return h;
}

function recalc(h) {
  const d = h.def,
    L = growthUnits(h.lvl);
  let ad = 0,
    hp = 0,
    ar = 0,
    ms = 0;
  equipmentStats(h);
  h.ap = 0;
  h.vamp = 0;
  h.itemRegen = 0;
  h.minionDmg = 0;
  h.recov = 0;
  for (const id of h.items) {
    const it = ITEMS[id];
    ad += it.ad || 0;
    hp += it.hp || 0;
    ar += it.armor || 0;
    ms += it.ms || 0;
    h.ap += it.ap || 0;
    h.vamp += it.vamp || 0;
    h.itemRegen += it.regen || 0;
    h.minionDmg += it.minion || 0;
    h.recov += it.recov || 0;
  }
  const old = h.maxHp;
  h.itemAD = ad;
  h.ad = d.ad + d.adL * L + ad;
  h.maxHp = d.hp + d.hpL * L + hp + h.ultHp;
  h.armor = d.armor + d.armorL * L + ar;
  h.mr = d.mr + d.mrL * L + h.itemMR;
  if (h.st) {
    h.ad += h.st.ad;
    h.armor += h.st.ar;
    h.mr += h.st.mr;
    h.maxHp += h.st.hp;
  }
  h.ms = (d.ms + ms) * (1 + h.itemMove);
  if (h.kind === 'garen') {
    h.armor += h.gStacks || 0;
    h.mr += h.gStacks || 0;
  }
  if (h.jr > 0) {
    const b =
      spellValue(h, 'JaxR', 'BaseResists', h.ranks[3]) +
      0.4 * bAD(h) +
      (h.jrExtra || 0) * (spellValue(h, 'JaxR', 'ResistsPerExtraTarget', h.ranks[3]) + 0.1 * bAD(h));
    h.armor += b;
    h.mr += b * 0.6;
  }
  h.as = d.as + CHAMPION_DATA[h.kind].attackSpeedRatio * (d.asL * L + h.itemAS);
  h.range = d.range;
  if (hasItem(h, 'i4633')) {
    h.ap += extraHealth(h) * 0.02;
  }
  const om = h.maxMp || 0;
  h.maxMp = d.mp ? d.mp + d.mpL * L : 0;
  if (om && h.maxMp > om) {
    h.mp += h.maxMp - om;
  }
  if (old && h.maxHp > old) {
    h.hp += h.maxHp - old;
  }
  if (old) {
    h.hp = Math.min(h.hp, h.maxHp);
  }
}

function mkTower(team, inner) {
  const p = (inner ? IPOS : TPOS)[team];
  return mkUnit({
    type: 'tower',
    team,
    inner: !!inner,
    x: p[0],
    y: p[1],
    s: locate(p[0], p[1]).s,
    r: 110,
    hp: inner ? 3600 : 5000,
    maxHp: inner ? 3600 : 5000,
    armor: 40,
    ad: 182,
    range: 775,
    atkCd: 1.2,
    ramp: 0
  });
}

const MIN = {
  melee: { hp: 465, hpU: 22, ad: 11, adU: 0.8, range: 110, cd: 0.8, r: 48, gold: 20, xp: 60 },
  caster: { hp: 284, hpU: 7, ad: 23, adU: 1.2, range: 550, cd: 1.5, r: 40, gold: 14, xp: 30 },
  cannon: { hp: 835, hpU: 60, ad: 37.5, adU: 1.5, range: 300, cd: 1, r: 62, gold: 50, xp: 75 }
};

function mkMinion(team, kind, i) {
  const S = MIN[kind],
    u = Math.floor(G.t / 90),
    fw = team ? -1 : 1,
    off = rnd(-18, 18);
  const p = ptAt(SPS[team], off),
    hp = S.hp + S.hpU * u;
  return mkUnit({
    type: 'minion',
    team,
    kind,
    x: p.x + rnd(-8, 8),
    y: p.y + rnd(-8, 8),
    off,
    r: S.r,
    hp,
    maxHp: hp,
    ad: S.ad + S.adU * u,
    range: S.range,
    atkCd: S.cd,
    atkT: rnd(0, 0.5),
    ms: 350,
    gold: S.gold + (kind === 'cannon' ? u : 0),
    xp: S.xp,
    forceT: 0,
    face: team ? Math.PI : -Math.PI / 2
  });
}

function newGame(playerKind = pick, opponentKind = foePick, matchMode = mode) {
  if (opponentKind === 'rand') {
    const opponents = Object.keys(HEROES).filter(kind => kind !== playerKind);
    opponentKind = opponents[Math.floor(Math.random() * opponents.length)];
  }
  G = {
    hard,
    t: 0,
    spawnQ: [],
    ents: [],
    projs: [],
    delayed: [],
    texts: [],
    fxq: [],
    wave: 0,
    nextWave: 10,
    over: false,
    paused: false,
    first: false,
    diff: 2,
    mode: matchMode,
    announce: null,
    amove: false
  };
  G.towers = [mkTower(0), mkTower(1)];
  G.inner = [mkTower(0, true), mkTower(1, true)];
  G.player = mkHero(playerKind, 0, true);
  G.ai = mkHero(opponentKind, 1, false);
  G.ents.push(G.towers[0], G.towers[1], G.inner[0], G.inner[1], G.player, G.ai);
  // 六级：6 级、2000 金币；缩圈：3 级、1000 金币；技能均已加好
  const START = { lv6: { lvl: 6, gold: 2000 }, zone: { lvl: 3, gold: 1000 } }[matchMode];
  if (START) {
    for (const h of [G.player, G.ai]) {
      for (let l = 1; l <= START.lvl; l++) {
        h.lvl = l;
        h.sp = 1;
        levelSkill(h, h.def.order[l - 1]);
      }
      h.sp = 0;
      h.gold = START.gold;
      recalc(h);
      h.hp = h.maxHp;
      h.mp = h.maxMp;
    }
  }
}

const enemyHero = h => (h === G.player ? G.ai : G.player);

const SIGHT = { hero: 1350, minion: 1100, tower: 1350 };

const foes = team => G.ents.filter(e => e.alive && e.team !== team && (e.seen || e.type === 'tower'));

const AD = h =>
  h.ad +
  (h.might > 0 ? mightAD(h) : 0) +
  (h.we > 0 ? h.ad * R5([0.2, 0.3, 0.4], h.ranks[3]) : 0) +
  (h.kind === 'tryndamere' && h.ranks[0] > 0 ? tryndamereAD(h) : 0) -
  (h.mockT > 0 ? h.mockAD : 0);

const tryndamereAD = h =>
  Math.min(
    R5([20, 35, 50, 65, 80], h.ranks[0]),
    (R5([20, 35, 50, 65, 80], h.ranks[0]) / 90) * (1 - h.hp / h.maxHp) * 100
  );

const amp = h => (h.we > 0 ? 1 + R5([0.5, 0.75, 1], h.ranks[3]) : 1);

const bAD = h => AD(h) - h.def.ad - h.def.adL * growthUnits(h.lvl);

const mightAD = h =>
  30 + 5 * Math.min(9, h.lvl - 1) + 10 * Math.max(0, Math.min(3, h.lvl - 10)) + 25 * Math.max(0, h.lvl - 13);

const need = l => 280 + 100 * (l - 1);

// 位移/突进：[技能序号, 位移距离, 位移后能打到的额外射程（0 表示接普攻）]。电脑据此判断对面能从多远打到自己、能往哪跑多远
const MOBI = {
  renekton: [[2, 450, 0]],
  darius: [[3, 475, 0]],
  aatrox: [[2, 300, 625]],
  mordekaiser: [],
  jax: [[0, 700, 0]],
  fiora: [[0, 400, 260]],
  tryndamere: [[2, 660, 0]],
  garen: [],
  sett: []
};

const SPEEDUP = { garen: [0, 0.35, 2.5], sett: [0, 0.3, 1.5] }; // 加速技能：[序号, 加速比例, 持续秒数]

function skillReady(h, i) {
  return h.ranks[i] > 0 && h.cds[i] <= 0.3 && !(h.silence > 0) && (!h.maxMp || h.mp >= skillCost(h, i));
}

// att 从多远能打到 def（中心距离）：普攻、技能射程、突进 + 落地后的攻击、加速；def 残血时再算斩杀大招和闪现
function threatRange(att, def) {
  const R = SRNG[att.kind] || [],
    base = atkRange(att) + att.r + def.r,
    rdy = i => skillReady(att, i);
  let best = Math.max(base, ...[0, 1, 2].map(i => (rdy(i) ? R[i] || 0 : 0)));
  for (const [i, dashD, extra] of MOBI[att.kind] || []) {
    if (rdy(i) || (att.kind === 'renekton' && i === 2 && att.e2 > 0)) {
      best = Math.max(best, dashD + Math.max(base, extra));
    }
  }
  if (att.kind === 'renekton' && att.e2 > 0 && rdy(2)) {
    best = Math.max(best, 900);
  } // 鳄鱼一段 E 后还能再冲一段
  const sp = SPEEDUP[att.kind];
  if (sp && rdy(sp[0])) {
    best += speedOf(att) * sp[1] * Math.min(1.5, sp[2]);
  }
  if (def.hp / def.maxHp < 0.4) {
    if (rdy(3)) {
      best = Math.max(best, R[3] || 0);
    }
    if (att.sums[0] <= 0) {
      best += 400;
    }
  }
  return best;
}

// h 现在能拉开多远（逃跑用的位移 + 闪现）
function escapeRange(h) {
  let best = 0;
  for (const [i, dashD] of MOBI[h.kind] || []) {
    if (i !== 3 && skillReady(h, i)) {
      best = Math.max(best, dashD);
    }
  }
  if (h.sums[0] <= 0) {
    best += 400;
  }
  return best;
}

const SRNG = {
  garen: [0, 0, 325, 400],
  sett: [0, 790, 460, 400],
  renekton: [400, 0, 450, 375],
  darius: [460, 0, 535, 475],
  aatrox: [625, 825, 300, 0],
  mordekaiser: [675, 0, 700, 650],
  jax: [700, 0, 375, 300],
  fiora: [400, 750, 0, 500],
  tryndamere: [0, 850, 660, 0]
};

const WU = Object.fromEntries(Object.entries(CHAMPION_DATA).map(([kind, data]) => [kind, data.windup]));

const ASP = h =>
  Math.min(
    2.5,
    (h.as +
      CHAMPION_DATA[h.kind].attackSpeedRatio *
        ((h.kind === 'jax' ? (h.jS || 0) * (0.05 + 0.015 * Math.floor((h.lvl - 1) / 3)) : 0) +
          (h.kind === 'fiora' && h.fe > 0 ? R5([0.5, 0.6, 0.7, 0.8, 0.9], h.ranks[2]) : 0))) *
      (h.attackSlow > 0 ? 0.75 : 1)
  );

const jwDmg = h => R5([50, 85, 120, 155, 190], h.ranks[1]) + 0.6 * h.ap;

const atkRange = h =>
  h.range +
  (h.kind === 'jax' && h.jw > 0 ? 50 : 0) +
  (h.wBuff > 0 ? (h.kind === 'renekton' ? 50 : 25) : 0) +
  (h.kind === 'aatrox' && h.pasT <= 0 ? 50 : 0);

function movingTowardEnemy(h) {
  const t = enemyHero(h);
  return (
    !!t && t.alive && t.seen && dist(h, t) < 2000 && Math.cos(Math.atan2(t.y - h.y, t.x - h.x) - h.face) > 0.5
  );
}

const speedOf = u =>
  u.ms *
  (1 +
    (u.itemState?.phantom > 0 ? 0.08 : 0) +
    (u.itemState?.force > 0 ? 0.08 : 0) +
    (u.itemState?.stride > 0 ? 0.35 : 0)) *
  (u.gspeed > 0 ? 1.35 : 1) *
  (u.sqMove > 0 && movingTowardEnemy(u) ? 1.3 : 1) *
  (u.slow > 0 ? u.slowF : 1) *
  (u.we > 0 ? 1 + u.weP * Math.pow(0.9, (10 - u.we) * 4) : 1) *
  (u.dr > 0 ? 1 + (u.lvl >= 11 ? 0.09 : u.lvl >= 6 ? 0.06 : 0.03) : 1) *
  (u.fms > 0 ? 1 + (u.fmsP * u.fms) / 1.85 : 1);

const atFountain = h => dist(h, FOUNT[h.team]) < 560;
/* ---------- 音效：全部用 WebAudio 现场合成，不加载文件 ----------
   每个声音按镜头位置做左右声像和距离衰减，并带一点混响。
   分类：普攻命中 / 各英雄技能（施放 + 命中）/ 控制 / 小兵 / 防御塔 / 装备 / 界面 / 环境（风、鸟）/ 脚步与低血心跳。 */
