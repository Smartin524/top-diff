'use strict';
// Darius (internal kind 'bleed'): skills, extra per-tick logic and 3D model.

function addBleed(src, tgt, n) {
  if (tgt.type === 'tower' || !tgt.alive) {
    return;
  }
  if (src.might > 0 && tgt.type === 'hero') {
    n = 5;
  }
  const b = tgt.bleed || (tgt.bleed = { s: 0, t: 0, src, tick: 0.5 });
  const prev = b.s;
  b.s = Math.min(5, b.s + n);
  b.t = 5;
  b.src = src;
  if (tgt.type === 'hero' && b.s >= 5) {
    if (prev < 5) {
      sfx('bloodRage', src.x, src.y);
      text(src, '血怒', '#ff5d5d', 70);
      fx('ring', { x: src.x, y: src.y, r: 200, c: 0xff3b3b, life: 0.5 });
    }
    src.might = 5;
  }
}

// Darius skills. Same return contract as castRage.
function castBleed(h, i, ang, rk, units) {
  if (i === 0) {
    h.anim = { k: 'windQ', t: 0, d: 0.75 };
    h.qHold = 0.75;
    h.ghost = 1;
    h.wind = 0;
    G.delayed.push({
      t: 0.75,
      total: 0.75,
      follow: h,
      x: h.x,
      y: h.y,
      r: 460,
      inner: 240,
      team: h.team,
      fn() {
        if (!h.alive || h.stun > 0) {
          return;
        }
        let hero = false;
        const rr = h.ranks[0],
          dm = R5([50, 80, 110, 140, 170], rr) + R5([1, 1.1, 1.2, 1.3, 1.4], rr) * AD(h);
        for (const e of foes(h.team)) {
          if (e.type !== 'tower') {
            const dd = dist(e, h);
            if (dd < 460 + e.r * 0.5) {
              if (dd > 240) {
                damageArea(h, e, dm, 'phys');
                addBleed(h, e, 1);
                if (e.type === 'hero') {
                  hero = true;
                }
              } else {
                damageArea(h, e, dm * 0.35, 'phys');
              }
            }
          }
        }
        if (hero) {
          heal(h, (h.maxHp - h.hp) * 0.17);
        }
        sfx('axe', h.x, h.y);
        fx('spin', { x: h.x, y: h.y, r: 460, c: 0xcfd8e3, life: 0.3, inner: 0.52 });
        h.anim = { k: 'spin', t: 0, d: 0.3 };
      }
    });
  } else if (i === 1) {
    h.wBuff = 4;
    h.atkT = 0;
    h.wind = 0;
  } else if (i === 2) {
    h.lock = 0.65;
    h.wind = 0;
    h.face = ang;
    h.anim = { k: 'atk', t: 0, d: 0.4 };
    G.delayed.push({
      t: 0.25,
      total: 0.25,
      follow: h,
      x: h.x,
      y: h.y,
      ang,
      team: h.team,
      shape: 'cone',
      r: 535,
      half: 0.44,
      s0: 534,
      fn() {
        if (!h.alive || h.stun > 0) {
          return;
        }
        for (const e of foes(h.team)) {
          if (e.type === 'tower') {
            continue;
          }
          const dd = dist(e, h);
          if (dd > 535 + e.r * 0.5) {
            continue;
          }
          let da = Math.atan2(e.y - h.y, e.x - h.x) - ang;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          if (Math.abs(da) < 0.44 || dd < 90) {
            fx('beam', { x1: e.x, y1: e.y, x2: h.x, y2: h.y, c: 0xcfd8e3, life: 0.25, w: 10 });
            knock(
              e,
              h.x + Math.cos(ang) * (h.r + e.r + 25) + rnd(-20, 20),
              h.y + Math.sin(ang) * (h.r + e.r + 25) + rnd(-20, 20),
              0.22,
              0.08
            );
            if (e.alive && !e.parried) {
              slow(e, 0.6, 1);
            }
            e.reveal = 1.5;
          }
        }
        sfx('chain', h.x, h.y);
        fx('cone', { x: h.x, y: h.y, ang, r: 535, half: 0.44, c: 0xcfd8e3, life: 0.3 });
      }
    });
  } else {
    const t = enemyHero(h);
    if (!t.alive || !t.seen || dist(t, h) > 475 + t.r) {
      return false;
    }
    const a = Math.atan2(t.y - h.y, t.x - h.x),
      ox = h.x,
      oy = h.y;
    const dx = t.x - Math.cos(a) * (t.r + h.r + 10) - h.x,
      dy = t.y - Math.sin(a) * (t.r + h.r + 10) - h.y,
      RT = 0.3667;
    h.dash = { vx: dx / RT, vy: dy / RT, t: RT, hit: new Set(), plain: true };
    h.face = a;
    h.jump = h.jumpD = RT + 0.03;
    h.wind = 0;
    h.anim = { k: 'atk', t: 0, d: 0.45 };
    fx('beam', { x1: ox, y1: oy, x2: ox + dx, y2: oy + dy, c: 0xff5d5d, life: 0.35, w: 16 });
    G.delayed.push({
      t: RT,
      total: RT,
      hide: true,
      fn() {
        if (!h.alive || !t.alive) {
          return;
        }
        const st = t.bleed ? t.bleed.s : 0;
        sfx('execute', t.x, t.y);
        fx('ring', { x: t.x, y: t.y, r: 260, c: 0xff3b3b, life: 0.45 });
        fx('burst', { x: t.x, y: t.y, c: 0xff3b3b, life: 0.35 });
        damage(h, t, (R5([125, 250, 375], h.ranks[3]) + 0.75 * bAD(h)) * (1 + 0.2 * st), 'true');
        if (t.alive) {
          addBleed(h, t, 1);
        } else {
          h.cds[3] = 0;
          text(h, '处决刷新', '#f2c14e', 80);
        }
      }
    });
    h.intent = { type: 'attack', target: t };
  }
}

function modelBleed(team) {
  const steel = hm(0x495463),
    edge = hm(0x9da8b3),
    dark = hm(0x222932),
    red = hm(0x8d2432),
    skin = hm(0xc49a85),
    hair = hm(0x25242b);
  const g = heroBase(team, {
    armLength: 112,
    width: 65,
    waist: 40,
    chest: 61,
    torso: steel,
    legs: dark,
    boots: steel,
    dark,
    trim: edge,
    arms: skin,
    armRadius: 19,
    gloves: dark
  });
  const u = g.userData,
    b = u.body;
  shoulders(b, steel, edge, 73, 38, true);
  clothTail(u, red, 95, 142);
  for (const s of [-1, 1]) {
    facet(b, edge, 42, 173, s * 24, 10, 30, 28);
    P(box(7, 49, 8), red, 48, 170, s * 15, b).rotation.x = s * 0.35;
  }
  for (let i = 0; i < 3; i++) {
    facet(b, dark, 37, 131 + i * 12, 0, 10, 9, 33 - i * 4);
  }
  humanHead(b, skin, hair, { short: true });
  P(box(4, 14, 2), red, 30, 239, -14, b);
  const w = weapon(u, dark, edge, 300);
  silhouette(
    w,
    [
      [179, -9],
      [199, -45],
      [239, -81],
      [289, -96],
      [310, -70],
      [296, -24],
      [262, 7],
      [226, 14],
      [205, 38],
      [178, 32]
    ],
    14,
    steel
  );
  silhouette(
    w,
    [
      [239, -81],
      [289, -96],
      [310, -70],
      [296, -24],
      [262, 7],
      [249, -2],
      [282, -31],
      [295, -69],
      [282, -81]
    ],
    16,
    edge
  );
  silhouette(
    w,
    [
      [198, 10],
      [223, 11],
      [250, 51],
      [221, 43],
      [201, 31]
    ],
    12,
    edge
  );
  facet(w, red, 214, 10, -12, 16, 7, 20);
  // W (Crippling Strike): the axe head glows until the empowered hit lands.
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xff5a2e,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const glow = new THREE.Group();
  glow.position.set(250, 0, -35);
  glow.scale.setScalar(1.14);
  glow.visible = false;
  w.add(glow);
  silhouette(
    glow,
    [
      [179, -9],
      [199, -45],
      [239, -81],
      [289, -96],
      [310, -70],
      [296, -24],
      [262, 7],
      [226, 14],
      [205, 38],
      [178, 32]
    ],
    24,
    glowMat,
    -250,
    0,
    35
  );
  silhouette(
    glow,
    [
      [198, 10],
      [223, 11],
      [250, 51],
      [221, 43],
      [201, 31]
    ],
    22,
    glowMat,
    -250,
    0,
    35
  );
  u.axeGlow = { g: glow, m: glowMat };
  return g;
}

// AI fight combo, run each think tick while fighting (ctx: locals from aiThink).
function aiComboBleed(me, foe, ctx) {
  const { NEW, d, fP, inAA, ready, killable, sc, cast, justHit } = ctx;
  // 诺手：E 拉过来趁减速外圈 Q，平 A 接 W 叠流血，进斩杀线放 R
  const st = foe.bleed ? foe.bleed.s : 0,
    rd = (R5([125, 250, 375], me.ranks[3]) + 0.75 * bAD(me)) * (1 + 0.2 * st);
  if (NEW && AIOFF.dariusR === false && st >= 5 && d < 475 + foe.r && fP < 0.55) {
    cast(3);
  } // 诺手满层 R：评测显示变差，默认关闭
  if (d < 475 + foe.r && foe.hp <= rd * (G.diff === 2 ? 1 : 0.8)) {
    cast(3);
  }
  if (
    !inAA &&
    d > 300 &&
    d < 530 &&
    ready(2) &&
    me.qHold <= 0 &&
    (ready(0) || st >= 3 || killable || sc > 0.3) &&
    cast(2)
  ) {
    me.eT = G.t;
  }
  if (G.t - (me.eT || -9) < 1.3 && ready(0) && me.lock <= 0 && cast(0)) {
    me.spaceT = G.t + 0.75;
  } // 拉到身边：放 Q 并后撤半步让对方落在外圈
  if (inAA && ready(1) && me.qHold <= 0 && (justHit || G.diff < 2)) {
    cast(1);
  }
  if (d > 220 && d < 450 && me.qHold <= 0 && cast(0)) {
    me.spaceT = G.t + 0.75;
  }
}
