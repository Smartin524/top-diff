'use strict';
// Renekton (kind 'renekton'): skills, extra per-tick logic and 3D model.

// Renekton skills. Returns true/false to end the cast, undefined to pay cost and start the cooldown.
function castRenekton(h, i, ang, rk, units) {
  if (i === 0) {
    const emp = useRage(h),
      dmg = emp ? R5([90, 135, 180, 225, 270], rk) + 1.4 * bAD(h) : R5([60, 90, 120, 150, 180], rk) + bAD(h),
      QR = h.ult > 0 ? 450 : 400;
    let hl = 0,
      fury = 0,
      mh = 0;
    for (const e of units) {
      if (dist(e, h) < QR + e.r * 0.5) {
        damageArea(h, e, dmg, 'phys');
        if (e.type === 'hero') {
          hl += (R5([12, 20, 28, 36, 44], rk) + 0.17 * bAD(h)) * (emp ? 3 : 1);
          fury += 10;
        } else {
          mh += (R5([2, 3, 4, 5, 6], rk) + 0.02 * bAD(h)) * (emp ? 3 : 1);
          fury += 2.5;
        }
      }
    }
    hl += Math.min(mh, R5([50, 75, 100, 125, 150], rk) * (emp ? 4 : 1));
    if (hl) {
      heal(h, hl);
    }
    if (!emp) {
      gainRage(h, Math.min(30, fury));
    }
    fx('spin', { x: h.x, y: h.y, r: QR, c: emp ? 0xff8a3c : 0xefe8d6, life: 0.3 });
    h.anim = { k: 'spin', t: 0, d: 0.3 };
  } else if (i === 1) {
    h.wEmp = useRage(h);
    h.wBuff = 7;
    h.atkT = 0;
    h.wind = 0;
  } else if (i === 2) {
    const second = h.e2 > 0,
      emp = second && useRage(h);
    h.dash = {
      vx: Math.cos(ang) * 1500,
      vy: Math.sin(ang) * 1500,
      t: 0.3,
      hit: new Set(),
      dmg: (R5([40, 70, 100, 130, 160], rk) + 0.9 * bAD(h)) * (emp ? 1.5 : 1) + (emp ? 10 : 0),
      emp,
      second,
      shred: R5([0.25, 0.275, 0.3, 0.325, 0.35], rk)
    };
    h.face = ang;
    h.e2 = 0;
    h.wind = 0;
    h.recall = 0;
    h.cds[i] = second ? Math.max(0.5, skillCd(h, i) - (G.t - h.eT)) : 0.35;
    if (!second) {
      h.eT = G.t;
    }
    return true;
  } else {
    h.ult = 15;
    h.ultHp = R5([300, 500, 700], rk);
    recalc(h);
    gainRage(h, 20);
    h.ultTick = 0;
    fx('ring', { x: h.x, y: h.y, r: 420, c: 0xff8a3c, life: 0.6 });
    fx('pillar', { x: h.x, y: h.y, c: 0xff8a3c, life: 0.6 });
  }
}

function modelRenekton(team) {
  const skin = hm(0x60734a),
    light = hm(0x9b9e65),
    dark = hm(0x303e2a),
    gold = hm(0xb69a50),
    edge = hm(0xeee2ac),
    plate = hm(0x424d43),
    red = hm(0x63352b);
  const g = heroBase(team, {
    width: 67,
    waist: 43,
    chest: 65,
    spread: 32,
    legRadius: 23,
    torso: skin,
    legs: skin,
    boots: dark,
    dark,
    trim: gold,
    arms: skin,
    gloves: plate,
    shoulder: 72,
    armRadius: 21
  });
  const u = g.userData,
    b = u.body;
  // Broad reptile chest, long jaw and articulated-looking tapering tail.
  facet(b, light, 43, 156, 0, 11, 40, 38);
  for (let i = 0; i < 4; i++) {
    P(box(4, 4, 58 - i * 5), dark, 52, 132 + i * 15, 0, b);
  }
  const tail = new THREE.Group();
  u.tail = tail;
  tail.position.set(-30, 96, 0);
  b.add(tail);
  const path = [
    [-10, 0, 0],
    [-64, -17, 0],
    [-112, -38, -9],
    [-154, -52, -27],
    [-185, -57, -47]
  ];
  for (let i = 0; i < path.length - 1; i++) {
    spike(tail, skin, path[i], path[i + 1], 26 - i * 5);
  }
  for (let i = 0; i < 4; i++) {
    spike(tail, dark, [-30 - i * 35, -i * 14, -i * 6], [-36 - i * 35, 24 - i * 14, -i * 6], 10 - i);
  }
  shoulders(b, plate, gold, 76, 33);
  facet(b, skin, 8, 229, 0, 34, 31, 32);
  facet(b, skin, 44, 235, 0, 43, 20, 27);
  facet(b, light, 49, 215, 0, 39, 9, 24);
  P(box(59, 3, 43), dark, 49, 221, 0, b);
  for (const s of [-1, 1]) {
    facet(b, dark, 25, 250, s * 23, 21, 8, 12);
    facet(b, hm(0xf7b338, 0x9b4905), 35, 243, s * 27, 7, 4, 4);
    for (let i = 0; i < 4; i++) {
      spike(b, edge, [27 + i * 13, 226, s * 21], [30 + i * 13, 215, s * 21], 3);
    }
    for (let i = 0; i < 3; i++) {
      spike(s < 0 ? u.legL : u.legR, edge, [14, -78, -12 + i * 12], [33, -81, -12 + i * 12], 4);
    }
  }
  for (let i = 0; i < 4; i++) {
    spike(b, dark, [-29, 166 + i * 20, 0], [-51, 182 + i * 20, 0], 12);
  }
  P(box(7, 47, 26), red, 42, 78, 0, b);
  // Single enormous crescent blade, not paired daggers.
  const w = weapon(u, dark, gold, 145);
  silhouette(
    w,
    [
      [42, -8],
      [72, -61],
      [143, -94],
      [216, -82],
      [247, -42],
      [196, -59],
      [137, -54],
      [109, -18],
      [110, 18],
      [137, 54],
      [196, 59],
      [247, 42],
      [216, 82],
      [143, 94],
      [72, 61],
      [42, 8]
    ],
    12,
    gold
  );
  silhouette(
    w,
    [
      [72, -61],
      [143, -94],
      [216, -82],
      [247, -42],
      [222, -65],
      [148, -78],
      [89, -48]
    ],
    14,
    edge
  );
  silhouette(
    w,
    [
      [72, 61],
      [143, 94],
      [216, 82],
      [247, 42],
      [222, 65],
      [148, 78],
      [89, 48]
    ],
    14,
    edge
  );
  facet(w, hm(0x3caaa0, 0x123f35), 91, 9, 0, 18, 8, 18);
  return g;
}

// AI fight combo, run each think tick while fighting (ctx: locals from aiThink).
function aiComboRenekton(me, foe, ctx) {
  const { d, ultOK, killable, hpP, sc, ready, inAA, justHit, NEW, cast, sMe, fw, myOff, castAt } = ctx;
  // 鳄鱼：E 上 → A → W 晕 → Q → E 回
  if (d < 450 && (ultOK ?? (killable || hpP < 0.45 || sc > 0.5))) {
    cast(3);
  }
  const saveW = me.rage >= 50 && ready(1) && d < 350 && hpP >= 0.4; // 满怒气优先留给 W 晕人
  if (me.rage >= 50 && hpP < 0.4 && d < 400) {
    cast(0);
  } // 残血用强化 Q 回血
  // careful (renektonE): the first dash is also the way back out, so only commit to it when the
  // trade is good or a full-rage stun is ready to follow.
  const dashIn = !(NEW && TN(me, 'renektonE')) || killable || sc > 0.15 || (me.rage >= 50 && ready(1));
  if (me.e2 <= 0 && ready(2) && !inAA && d > 250 && d < 430 + foe.r && dashIn) {
    cast(2);
  } // 第一段 E 冲上去
  if (inAA && ready(1) && (justHit || me.rage >= 50)) {
    cast(1);
  } // 平 A 后接 W 重置并眩晕
  if (d < 400 && !saveW && me.wBuff <= 0 && (foe.stun > 0 || !ready(1))) {
    cast(0);
  } // 晕住了接 Q
  if (
    me.e2 > 0 &&
    !(NEW && !AIOFF.hero && me.rage >= 50 && (ready(0) || ready(1)) && d < 450 && me.e2 > 0.8)
  ) {
    if (killable && d < 480) {
      cast(2);
    } else if (!ready(0) && !ready(1) && me.wBuff <= 0 && foe.stun <= 0.2) {
      const a = ptAt(sMe - fw * 480, myOff);
      if (castAt(2, a.x, a.y)) {
        me.disT = G.t + 2.5;
      }
    }
  } // 换完用第二段 E 撤回
}
