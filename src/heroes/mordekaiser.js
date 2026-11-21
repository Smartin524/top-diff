'use strict';
// Mordekaiser (kind 'mordekaiser'): skills, extra per-tick logic and 3D model.

function castMordekaiser(h, i, ang, rk) {
  const C = Math.cos(ang),
    S = Math.sin(ang);
  h.recall = 0;
  if (i === 0) {
    h.face = ang;
    h.lock = 0.5;
    h.wind = 0;
    h.anim = { k: 'windQ', t: 0, d: 0.5 };
    G.delayed.push({
      t: 0.5,
      total: 0.5,
      follow: h,
      x: h.x,
      y: h.y,
      ang,
      team: h.team,
      shape: 'rect',
      len: 675,
      w: 200,
      fn() {
        if (!h.alive) {
          return;
        }
        const hit = foes(h.team).filter(e => e.type !== 'tower' && rectHit(h, e, ang, 675, 200) >= 0),
          m = hit.length === 1 ? spellValue(h, 'MordekaiserQ', 'IsolationScalar', h.ranks[0]) : 1,
          base =
            spellValue(h, 'MordekaiserQ', 'QBaseDamage', h.ranks[0]) +
            Math.max(0, h.lvl - 9) * 7 +
            1.2 * bAD(h) +
            0.7 * h.ap;
        let hero = false;
        for (const e of hit) {
          damageArea(h, e, base * m, 'magic');
          if (e.type === 'hero') {
            hero = true;
          }
        }
        if (hero) {
          champHit(h);
        }
        sfx('slam', h.x, h.y);
        fx('burst', { x: h.x + C * 420, y: h.y + S * 420, c: 0x7dffb0, life: 0.3, sz: 2 });
        fx('ring', { x: h.x + C * 420, y: h.y + S * 420, r: 220, c: 0x7dffb0, life: 0.35 });
        h.swing = h.swingD = 0.3;
        h.swingN = 1;
      }
    });
    h.cds[0] = skillCd(h, 0);
    return true;
  }
  if (i === 1) {
    if (h.w2 > 0) {
      heal(h, h.shield * R5([0.35, 0.375, 0.4, 0.425, 0.45], rk));
      h.shield = 0;
      h.w2 = 0;
      h.cds[1] = skillCd(h, 1);
      return true;
    }
    h.shield = Math.max(h.pot, h.maxHp * 0.05);
    h.pot = 0;
    h.shieldT = 5;
    h.w2 = 5;
    h.cds[1] = 0.5;
    fx('ring', { x: h.x, y: h.y, r: 180, c: 0x7dffb0, life: 0.4 });
    return true;
  }
  if (i === 2) {
    h.face = ang;
    h.lock = 0.25;
    h.wind = 0;
    G.delayed.push({
      t: 0.5,
      total: 0.5,
      follow: h,
      x: h.x,
      y: h.y,
      ang,
      team: h.team,
      shape: 'rect',
      len: 700,
      w: 200,
      fn() {
        if (!h.alive) {
          return;
        }
        let hero = false;
        for (const e of foes(h.team)) {
          if (e.type === 'tower' || rectHit(h, e, ang, 700, 200) < 0) {
            continue;
          }
          damageArea(h, e, spellValue(h, 'MordekaiserE', 'Damage', h.ranks[2]) + 0.6 * h.ap, 'magic');
          if (!e.alive) {
            continue;
          }
          const dd = dist(e, h),
            mv = Math.min(250, Math.max(0, dd - h.r - e.r - 10));
          knock(e, e.x - ((e.x - h.x) / dd) * mv, e.y - ((e.y - h.y) / dd) * mv, 0.25, 0.05);
          if (e.type === 'hero') {
            hero = true;
          }
        }
        if (hero) {
          champHit(h);
        }
        sfx('chain', h.x, h.y);
        fx('beam', { x1: h.x + C * 700, y1: h.y + S * 700, x2: h.x, y2: h.y, c: 0x7dffb0, life: 0.3, w: 16 });
      }
    });
    h.cds[2] = skillCd(h, 2);
    return true;
  }
  const t = enemyHero(h);
  if (G.realm || !t.alive || !t.seen || dist(t, h) > 650 + t.r) {
    return false;
  }
  h.lock = 0.5;
  h.wind = 0;
  h.face = Math.atan2(t.y - h.y, t.x - h.x);
  fx('beam', { x1: h.x, y1: h.y, x2: t.x, y2: t.y, c: 0x7dffb0, life: 0.5, w: 14 });
  G.delayed.push({
    t: 0.5,
    total: 0.5,
    hide: true,
    realmTarget: t,
    realmCaster: h,
    fn() {
      if (!h.alive || !t.alive || G.realm) {
        return;
      }
      sfx('realm', t.x, t.y);
      const st = { ad: 0.1 * t.ad, ar: 0.1 * t.armor, mr: 0.1 * t.mr, hp: 0.1 * t.maxHp };
      h.st = st;
      t.st = { ad: -st.ad, ar: -st.ar, mr: -st.mr, hp: -st.hp };
      recalc(h);
      recalc(t);
      h.realm = t.realm = true;
      // The realm is an arena centred between the two; neither can leave it until it ends.
      G.realm = { t: 7, a: h, b: t, x: (h.x + t.x) / 2, y: (h.y + t.y) / 2, r: REALM_RADIUS };
      fx('pillar', { x: t.x, y: t.y, c: 0x7dffb0, life: 0.6 });
      fx('pillar', { x: h.x, y: h.y, c: 0x7dffb0, life: 0.6 });
    }
  });
  h.cds[3] = skillCd(h, 3);
  return true;
}

const REALM_RADIUS = 620;
// Keep both realm heroes inside the arena (walking, dashes and flash all stop at the wall).
function clampRealm() {
  const R = G.realm;
  if (!R) {
    return;
  }
  for (const h of [R.a, R.b]) {
    const dx = h.x - R.x,
      dy = h.y - R.y,
      d = Math.hypot(dx, dy),
      lim = R.r - h.r;
    if (d > lim) {
      h.x = R.x + (dx / d) * lim;
      h.y = R.y + (dy / d) * lim;
    }
  }
}

function endRealm() {
  const R = G.realm;
  G.realm = null;
  for (const h of [R.a, R.b]) {
    h.st = null;
    h.realm = false;
    recalc(h);
  }
}

function modelMordekaiser(team) {
  const iron = hm(0x3b4850),
    edge = hm(0x7e9297),
    dark = hm(0x18292b),
    green = hm(0x54ebbd, 0x147d61);
  const g = heroBase(team, {
    armLength: 112,
    width: 73,
    waist: 49,
    chest: 74,
    spread: 33,
    legRadius: 26,
    torso: iron,
    legs: iron,
    boots: dark,
    dark,
    trim: edge,
    shoulder: 87,
    armRadius: 24,
    gloves: iron
  });
  const u = g.userData,
    b = u.body;
  u.sc = 1.08;
  shoulders(b, iron, edge, 90, 46, true);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const m = P(box(10, 8, 46 - i * 8), edge, 51, 183 - i * 17, s * 24, b);
      m.rotation.x = s * 0.4;
      P(box(5, 4, 34 - i * 6), green, 55, 176 - i * 17, s * 22, b).rotation.x = s * 0.4;
    }
  }
  for (const s of [-1, 1]) {
    const t = facet(b, iron, 0, 75, s * 46, 29, 43, 18);
    t.rotation.x = s * 0.18;
  }
  facet(b, dark, 8, 235, 0, 26, 32, 25);
  facet(b, iron, 23, 251, 0, 16, 21, 26);
  P(box(6, 26, 7), edge, 36, 235, 0, b);
  for (const s of [-1, 1]) {
    P(box(6, 5, 13), green, 33, 241, s * 12, b).rotation.x = s * 0.2;
    spike(b, iron, [0, 252, s * 23], [-16, 282, s * 43], 12);
    spike(b, edge, [-16, 282, s * 43], [4, 309, s * 35], 7);
    spike(b, iron, [19, 229, s * 18], [25, 208, s * 9], 8);
  }
  clothTail(u, dark, 98, 133);
  const w = weapon(u, dark, edge, 290);
  facet(w, green, 252, 0, 0, 35, 34, 34);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      y = Math.cos(a),
      z = Math.sin(a);
    const f = P(box(86, 12, 40), iron, 252, y * 28, z * 28, w);
    f.rotation.x = a;
    spike(w, edge, [266, y * 34, z * 34], [281, y * 62, z * 62], 13);
  }
  spike(w, edge, [286, 0, 0], [333, 0, 0], 18);
  return g;
}

// AI fight combo, run each think tick while fighting (ctx: locals from aiThink).
function aiComboMordekaiser(me, foe, ctx) {
  const { d, ultOK, killable, sc, hpP, cast, ready, NEW } = ctx;
  // 铁男：E 拉 → Q，对方孤立时优先 Q
  if (d < 640 + foe.r && (ultOK ?? (killable || sc > 0.25 || hpP < 0.45))) {
    cast(3);
  }
  // careful (mordekaiserE): the pull has a long cooldown; use it when Q can follow or the fight is good.
  const pull = !(NEW && TN(me, 'mordekaiserE')) || ready(0) || killable || sc > 0.2;
  if (d > 280 && d < 680 && pull && cast(2, 0.2)) {
    me.eT = G.t;
  }
  const iso = !G.ents.some(e => e.alive && e.type === 'minion' && e.team !== me.team && dist(e, foe) < 260);
  if (d < 640 && (G.t - (me.eT || -9) < 1.2 || iso || killable || !ready(2))) {
    cast(0, 0.5);
  }
  if (NEW && !AIOFF.hero) {
    if (
      me.w2 > 0
        ? me.shieldT < 0.7 || (recentDmg(me) < me.maxHp * 0.02 && me.shield < me.maxHp * 0.08)
        : (me.pot > me.maxHp * 0.08 && recentDmg(me) > me.maxHp * 0.07) ||
          (me.pot > me.maxHp * 0.05 && hpP < 0.4)
    ) {
      cast(1);
    }
  } // 铁男：对面反打时开盾，打完把剩余护盾转成回血
  else if (me.w2 > 0 ? me.shieldT < 0.7 : me.pot > me.maxHp * 0.12 && hpP < 0.85) {
    cast(1);
  }
}
