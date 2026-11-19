'use strict';
// Garen (internal kind 'garen'): skills, extra per-tick logic and 3D model.

// Garen: simplified solo-lane tuning, sharing the existing damage and item systems.
// Q duration: Riot patch 26.5; https://www.leagueoflegends.com/en-au/news/game-updates/league-of-legends-patch-26-5-notes/
const GAREN = { radius: 325, duration: 3, ultWindup: 0.45, qSpeedDuration: [1.4, 1.95, 2.5, 3.05, 3.6] };

function castGaren(h, i, ang, rk) {
  if (i === 0) {
    h.gq = 4.5;
    h.gspeed = GAREN.qSpeedDuration[rk - 1];
    h.slow = 0;
    h.atkT = 0;
    h.wind = 0;
  } else if (i === 1) {
    h.gwGuard = 4;
    h.gwTenacity = 0.75;
    h.shield = spellValue(h, 'GarenW', 'BaseShield', rk) + extraHealth(h) * 0.18;
    h.shieldT = 0.75;
    fx('ring', { x: h.x, y: h.y, r: 150, c: 0xf3d990, life: 0.75 });
  } else if (i === 2) {
    if (h.ge > 0) {
      h.ge = 0;
      h._motionCast = null;
      return true;
    }
    h.ge = GAREN.duration;
    h.geTick = 0;
    h.geHits = 0;
    h.geTargetHits = new Map();
    h.geCount = 7 + Math.floor(Math.max(0, h.as / h.def.as - 1) * 4);
    h.wind = 0;
  } else {
    const t = enemyHero(h);
    if (!t.alive || !t.seen || dist(h, t) > 400 + t.r || (h.realm && !t.realm)) {
      return false;
    }
    h.face = Math.atan2(t.y - h.y, t.x - h.x);
    h.ge = 0;
    h.wind = 0;
    h.lock = GAREN.ultWindup;
    G.delayed.push({
      t: GAREN.ultWindup,
      total: GAREN.ultWindup,
      hide: true,
      fn() {
        if (!h.alive || !t.alive) {
          return;
        }
        damage(
          h,
          t,
          spellValue(h, 'GarenR', 'BaseDamage', rk) + R5([0.25, 0.3, 0.35], rk) * (t.maxHp - t.hp),
          'true'
        );
        sfx('justice', t.x, t.y);
        fx('pillar', { x: t.x, y: t.y, c: 0xffedb2, life: 0.5 });
        fx('vslash', { x: t.x, y: t.y, ang: h.face, c: 0xffd76a, life: 0.45 });
        fx('burst', { x: t.x, y: t.y, c: 0xffd76a, life: 0.4, sz: 2 });
      }
    });
  }
  h.cds[i] = skillCd(h, i);
  h.recall = 0;
  return true;
}

function updGaren(h, dt) {
  for (const k of ['gq', 'gspeed', 'gwGuard', 'gwTenacity']) {
    h[k] = Math.max(0, (h[k] || 0) - dt);
  }
  if (G.t - (h.gLastHit ?? -99) > 8) {
    heal0(
      h,
      ((h.maxHp *
        (1.5 +
          0.2 * Math.min(5, h.lvl - 1) +
          0.8 * Math.max(0, Math.min(7, h.lvl - 6)) +
          0.4 * Math.max(0, h.lvl - 13))) /
        500) *
        dt
    );
  }
  if (!(h.ge > 0)) {
    return;
  }
  const active = Math.min(dt, h.ge);
  h.ge -= active;
  h.geTick -= active;
  while (h.geTick <= 0 && h.geHits < h.geCount) {
    h.geHits++;
    h.geTick += GAREN.duration / h.geCount;
    const targets = foes(h.team).filter(t => t.type !== 'tower' && dist(t, h) < GAREN.radius + t.r * 0.5);
    const nearest = targets.reduce((best, t) => (!best || dist(t, h) < dist(best, h) ? t : best), null);
    for (const t of targets) {
      const ticks = (h.geTargetHits.get(t) || 0) + 1;
      h.geTargetHits.set(t, ticks); // 单位没有 id，按对象分别计数
      const crit = Math.random() < h.itemCrit;
      const amount =
        (spellValue(h, 'GarenE', 'BaseDamagePerTick', h.ranks[2]) +
          spellValue(h, 'GarenE', 'ADRatioPerTick', h.ranks[2]) * AD(h)) *
        (t === nearest ? 1.25 : 1) *
        (crit ? 1 + 0.3 * (hasItem(h, 'i3031') ? 1.3 : 1) : 1);
      damageArea(h, t, amount, 'phys', { dot: true });
      if (ticks >= 6) {
        t.shred = 0.25;
        t.shredT = 6;
      }
    }
    sfx('spinTick', h.x, h.y, h.isPlayer ? 0.7 : 0.45);
    fx('spin', { x: h.x, y: h.y, r: GAREN.radius, c: 0xe9ce7b, life: 0.22 });
  }
}

function modelGaren(team) {
  const steel = hm(0xb5c4d1),
    edge = hm(0xe4e9e9),
    blue = hm(0x233b73),
    dark = hm(0x27323d),
    gold = hm(0xc7a356),
    skin = hm(0xd9ad89),
    hair = hm(0x443427);
  const g = heroBase(team, {
    width: 68,
    waist: 43,
    chest: 64,
    spread: 26,
    legRadius: 22,
    torso: steel,
    legs: dark,
    boots: steel,
    dark,
    trim: gold,
    arms: steel,
    gloves: dark,
    shoulder: 76,
    armRadius: 21,
    armLength: 112
  });
  const u = g.userData,
    b = u.body;
  shoulders(b, steel, gold, 78, 36);
  clothTail(u, blue, 83, 112, 145);
  for (const z of [-1, 1]) {
    facet(b, blue, 17, 211, z * 70, 28, 19, 34);
    P(box(7, 42, 8), gold, 42, 170, z * 26, b);
  }
  facet(b, edge, 42, 176, 0, 9, 38, 29);
  facet(b, gold, 52, 185, 0, 7, 14, 17);
  P(cyl(44, 53, 36, 8), blue, 0, 88, 0, b);
  humanHead(b, skin, hair, { short: true });
  const w = weapon(u, dark, gold, 90);
  silhouette(
    w,
    [
      [26, -19],
      [225, -17],
      [283, 0],
      [225, 17],
      [26, 19]
    ],
    13,
    steel
  );
  silhouette(
    w,
    [
      [30, 0],
      [264, 0],
      [225, 8],
      [30, 9]
    ],
    15,
    edge
  );
  P(box(13, 91, 19), gold, 23, 0, 0, w);
  facet(w, blue, 27, 0, 0, 12, 17, 16);
  return g;
}

// AI fight combo, run each think tick while fighting (ctx: locals from aiThink).
function aiComboGaren(me, foe, ctx) {
  const { ready, d, garenR, inAA, justHit, cast } = ctx;
  // 盖伦：Q 加速贴脸沉默 → E 转起来 → 吃伤害时开 W，进斩杀线放大
  if (ready(3) && d < 400 + foe.r && foe.hp + (foe.shield || 0) < garenR()) {
    cast(3);
  }
  if (
    ready(1) &&
    d < 500 &&
    (G.t - me.lastHeroDmg < 0.4 || foe.lock > 0 || foe.dash || foe.ult > 0 || foe.might > 0)
  ) {
    cast(1);
  }
  if (ready(0) && !(me.ge > 0) && !(me.gq > 0) && d < 650 && (!inAA || justHit)) {
    cast(0);
  }
  if (ready(2) && !(me.ge > 0) && !(me.gq > 0) && d < 300 + foe.r) {
    cast(2);
  }
}
