'use strict';
// Jax (kind 'jax'): skills, extra per-tick logic and 3D model.

function leapTargetInRange(h, t) {
  return (
    t &&
    t.alive &&
    t.seen &&
    t.team !== h.team &&
    t.type !== 'tower' &&
    (!h.realm || t.realm) &&
    dist(t, h) <= 700 + t.r
  );
}

function leapTargetAt(h, x, y) {
  let nearest = null,
    best = Infinity;
  for (const e of foes(h.team)) {
    if (!leapTargetInRange(h, e)) {
      continue;
    }
    const distance = Math.hypot(e.x - x, e.y - y);
    if (distance <= 350 && distance < best) {
      nearest = e;
      best = distance;
    }
  }
  return nearest;
}

function castJax(h, i, ang, rk, tx, ty, lockedTarget) {
  if (i === 0) {
    const t = lockedTarget === undefined ? leapTargetAt(h, tx, ty) : lockedTarget;
    if (!leapTargetInRange(h, t)) {
      return false;
    }
    const a = Math.atan2(t.y - h.y, t.x - h.x),
      d = Math.max(0, dist(t, h) - h.r - t.r + 10),
      dur = Math.max(0.14, d / 1700);
    h.dash = {
      vx: (Math.cos(a) * d) / dur,
      vy: (Math.sin(a) * d) / dur,
      t: dur,
      hit: new Set(),
      plain: true
    };
    h.jump = h.jumpD = dur + 0.05;
    h.face = a;
    h.wind = 0;
    h.anim = { k: 'atk', t: 0, d: dur + 0.15 };
    G.delayed.push({
      t: dur,
      total: dur,
      hide: true,
      fn() {
        if (!h.alive || !t.alive) {
          return;
        }
        damage(h, t, R5([65, 105, 145, 185, 225], h.ranks[0]) + bAD(h), 'phys');
        if (h.jw > 0 && t.alive) {
          h.jw = 0;
          damage(h, t, jwDmg(h), 'magic');
          fx('ring', { x: t.x, y: t.y, r: 160, c: 0x8fd0ff, life: 0.3 });
        }
        sfx('slam', t.x, t.y, 0.7);
        fx('ring', { x: t.x, y: t.y, r: 230, c: 0xffd27a, life: 0.35 });
        fx('burst', { x: t.x, y: t.y, c: 0xffd27a, life: 0.3, sz: 1.2 });
      }
    });
    h.cds[0] = skillCd(h, 0);
    return true;
  }
  if (i === 1) {
    h.jw = 10;
    h.atkT = 0;
    h.wind = 0;
    fx('ring', { x: h.x, y: h.y, r: 120, c: 0x8fd0ff, life: 0.3 });
    h.cds[1] = skillCd(h, 1);
    return true;
  }
  if (i === 2) {
    if (h.ce > 0) {
      endCE(h);
      return true;
    }
    h.ce = 2;
    h.ceN = 0;
    h.cds[2] = 1;
    fx('ring', { x: h.x, y: h.y, r: 375, c: 0xcfe8ff, life: 0.4 });
    return true;
  }
  h.lock = Math.max(h.lock || 0, JAX_R_IMPACT);
  h.wind = 0;
  G.delayed.push({
    t: JAX_R_IMPACT,
    total: JAX_R_IMPACT,
    hide: true,
    fn() {
      if (!h.alive) {
        return;
      }
      let champions = 0;
      for (const e of foes(h.team)) {
        if (e.type !== 'tower' && dist(e, h) < 375 + e.r * 0.5) {
          if (e.type === 'hero') {
            champions++;
          }
          damageArea(h, e, spellValue(h, 'JaxR', 'SwingDamageBase', rk) + h.ap, 'magic');
        }
      }
      if (champions) {
        h.jr = 8;
        h.jrExtra = Math.max(0, champions - 1);
        recalc(h);
      }
      sfx('slam', h.x, h.y);
      fx('ring', { x: h.x, y: h.y, r: 300, c: 0xffd27a, life: 0.5 });
      fx('burst', { x: h.x, y: h.y, c: 0xffd27a, life: 0.35, sz: 1.5 });
    }
  });
  h.cds[3] = skillCd(h, 3);
  return true;
}

function endCE(h) {
  if (!(h.ce > 0)) {
    return;
  }
  h.ce = 0;
  h.cds[2] = skillCd(h, 2);
  if (!h.alive) {
    return;
  }
  const m = 1 + 0.2 * h.ceN;
  for (const e of foes(h.team)) {
    if (e.type !== 'tower' && dist(e, h) < 375 + e.r * 0.5) {
      damageArea(
        h,
        e,
        (R5([40, 70, 100, 130, 160], h.ranks[2]) +
          0.7 * h.ap +
          0.04 * e.maxHp * (e.type === 'hero' ? 1 : 0.5)) *
          m,
        'magic'
      );
      if (e.alive) {
        stun(e, 1);
      }
    }
  }
  sfx('spin', h.x, h.y);
  fx('spin', { x: h.x, y: h.y, r: 375, c: 0xcfe8ff, life: 0.35 });
  h.anim = { k: 'spin', t: 0, d: 0.3 };
  h.ceN = 0;
}

function modelJax(team) {
  const purple = hm(0x51446f),
    light = hm(0x78618d),
    dark = hm(0x282839),
    gold = hm(0xbda06a),
    wrap = hm(0xaaa592),
    glow = hm(0xffcf65, 0x8e5a17);
  const g = heroBase(team, {
    width: 65,
    waist: 42,
    chest: 57,
    torso: purple,
    legs: dark,
    boots: dark,
    dark,
    trim: gold,
    arms: purple,
    gloves: wrap,
    shoulder: 68,
    armLength: 112
  });
  const u = g.userData,
    b = u.body;
  P(cyl(42, 65, 61, 8), purple, 0, 76, 0, b);
  P(box(8, 56, 26), light, 45, 76, 0, b);
  shoulders(b, dark, gold, 72, 29);
  clothTail(u, purple, 79, 98);
  facet(b, purple, 0, 239, 0, 35, 39, 35);
  facet(b, light, -10, 259, 0, 27, 24, 29);
  facet(b, dark, 27, 235, 0, 12, 27, 25);
  for (const [y, z] of [
    [251, 0],
    [243, -13],
    [243, 13],
    [230, -16],
    [230, 16],
    [220, -9],
    [220, 9]
  ]) {
    facet(b, gold, 36, y, z, 4, 5, 5);
    facet(b, glow, 39, y, z, 3, 3, 3);
  }
  for (const A of [u.aL, u.aR]) {
    for (let i = 0; i < 3; i++) {
      band(A.f, wrap, 0, -15 - i * 9, 0, 18 - i, 4);
    }
  }
  const w = weapon(u, dark, gold, 340);
  // Recognizable lamppost: cage, warm core, flared hood, no spear blade.
  facet(w, glow, 293, 0, 0, 30, 22, 22);
  for (const x of [262, 322]) {
    const m = P(cyl(33, 29, 12, 6), gold, x, 0, 0, w);
    m.rotation.z = Math.PI / 2;
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    P(box(57, 5, 5), dark, 292, Math.cos(a) * 26, Math.sin(a) * 26, w);
  }
  P(cone(37, 30, 6), dark, 343, 0, 0, w).rotation.z = -Math.PI / 2;
  facet(w, gold, 364, 0, 0, 8, 8, 8);
  return g;
}

// AI fight combo, run each think tick while fighting (ctx: locals from aiThink).
function aiComboJax(me, foe, ctx) {
  const { d, ultOK, killable, sc, hpP, inAA, ready, NEW, justHit, cast } = ctx;
  const careful = NEW && TN(me, 'jaxE');
  // 武器大师：E 开反击 → W 蓄力 → Q 跳脸，圈里引爆
  if (d < 330 && (ultOK ?? (killable || sc > 0.3 || hpP < 0.5))) {
    cast(3);
  }
  const eng = !inAA && d > 250 && d < 700 && ready(0) && (killable || sc > 0.15);
  if (NEW && !AIOFF.jaxleap) {
    if (eng && ready(1) && me.jw <= 0) {
      cast(1);
    }
    if (eng && (me.jw > 0 || !ready(1))) {
      cast(0);
    }
  } // 武器先跳再开 E：评测显示变差，默认关闭
  else {
    // careful E: open with E only when the all-in is clearly good; otherwise jump in and keep E
    // for the moment the opponent fights back (it blocks their autos and stuns at the end).
    // jaxE 1: also hold E on engage; jaxE 2: keep the E-first engage, only stop the casual E.
    const eFirst = careful !== 1 || killable || sc > 0.3;
    if (eng && eFirst && ready(2) && me.ce <= 0) {
      cast(2);
    }
    if (eng && ready(1) && me.jw <= 0) {
      cast(1);
    }
    if (eng && (me.ce > 0 || !ready(2) || !eFirst) && (me.jw > 0 || !ready(1))) {
      cast(0);
    }
  }
  if (
    me.ce <= 0 &&
    ready(2) &&
    (careful ? jaxFoeHitsBack(me, foe, d) : d < 360 || (foe.wind > 0 && foe.windT === me))
  ) {
    cast(2);
  } else if (
    me.ce > 0 &&
    me.cds[2] <= 0 &&
    d < 360 + foe.r * 0.5 &&
    (me.ce < 0.9 || me.ceN >= 3 || foe.vx * (foe.x - me.x) + foe.vy * (foe.y - me.y) > 0)
  ) {
    cast(2);
  } // 快结束、闪避够多或对方要跑出圈就引爆
  if (inAA && me.jw <= 0 && justHit) {
    cast(1);
  }
}

// Is the opponent about to hit Jax? Counter Strike (E) is worth casting only then: they are
// mid-swing on him, or targeting him from close range with an empowered attack or an attack ready.
function jaxFoeHitsBack(me, foe, d) {
  if (d > 360) {
    return false;
  }
  if (foe.wind > 0 && foe.windT === me) {
    return true;
  }
  const onMe = foe.intent && foe.intent.type === 'attack' && foe.intent.target === me;
  const empowered = foe.gq > 0 || foe.wBuff > 0 || foe.jw > 0 || foe.sq > 0;
  return onMe && d < atkRange(foe) + me.r + foe.r + 60 && (empowered || foe.atkT <= 0.25);
}
