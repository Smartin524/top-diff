'use strict';
// Tryndamere (kind 'tryndamere'): skills, extra per-tick logic and 3D model.

function castTryndamere(h, i, ang, rk, tx, ty) {
  const C = Math.cos(ang),
    S = Math.sin(ang);
  if (i === 0) {
    heal(
      h,
      R5([30, 40, 50, 60, 70], rk) +
        R5([0.5, 0.95, 1.4, 1.85, 2.3], rk) * h.fury +
        (0.3 + 0.012 * h.fury) * h.ap
    );
    h.fury = 0;
    fx('pillar', { x: h.x, y: h.y, c: 0xff5a4a, life: 0.5 });
    h.cds[0] = skillCd(h, 0);
    return true;
  }
  if (i === 1) {
    h.lock = 0.3;
    h.wind = 0;
    h.face = ang;
    h.anim = { k: 'windQ', t: 0, d: 0.3 };
    h.cds[1] = skillCd(h, 1);
    G.delayed.push({
      t: 0.3,
      total: 0.3,
      follow: h,
      x: h.x,
      y: h.y,
      r: 850,
      inner: 835,
      team: h.team,
      noDodge: true,
      fn() {
        if (!h.alive) {
          return;
        }
        sfx('roar', h.x, h.y, h.isPlayer ? 1 : 0.7);
        fx('ring', { x: h.x, y: h.y, r: 850, c: 0xff8a5a, life: 0.5 });
        fx('ring', { x: h.x, y: h.y, r: 420, c: 0xff8a5a, life: 0.35 });
        for (const e of foes(h.team)) {
          if (e.type !== 'hero' || dist(e, h) > 850 + e.r * 0.5) {
            continue;
          }
          e.mockT = 4;
          e.mockAD = R5([20, 35, 50, 65, 80], h.ranks[1]);
          text(e, '攻击力降低', '#ff8a5a', 70);
          let da = e.face - Math.atan2(h.y - e.y, h.x - e.x);
          da = Math.atan2(Math.sin(da), Math.cos(da));
          if (Math.abs(da) > Math.PI / 2) {
            slow(e, 1 - R5([0.3, 0.35, 0.4, 0.45, 0.5], h.ranks[1]), 3.25);
          }
        }
      }
    });
    return true;
  }
  if (i === 2) {
    const L = clamp(Math.hypot(tx - h.x, ty - h.y), 250, 660),
      dur = L / 1300;
    h.dash = {
      vx: (C * L) / dur,
      vy: (S * L) / dur,
      t: dur,
      hit: new Set(),
      dmg: R5([80, 120, 160, 200, 240], rk) + bAD(h) + 0.8 * h.ap,
      second: true,
      rad: 225
    };
    h.face = ang;
    h.wind = 0;
    h.anim = { k: 'spin', t: 0, d: dur, n: 2 };
    h.cds[2] = skillCd(h, 2);
    return true;
  }
  h.ud = 5;
  h.fury = Math.min(100, h.fury + R5([50, 75, 100], rk));
  fx('ring', { x: h.x, y: h.y, r: 300, c: 0xff3b2b, life: 0.5 });
  fx('pillar', { x: h.x, y: h.y, c: 0xff3b2b, life: 0.7 });
  h.cds[3] = skillCd(h, 3);
  return true;
}

function modelTryndamere(team) {
  const skin = hm(0xc79775),
    shade = hm(0xa67459),
    dark = hm(0x3c3030),
    leather = hm(0x5a3e35),
    fur = hm(0xaaa99d),
    steel = hm(0xa5b1b9),
    gold = hm(0xb99b61),
    hair = hm(0x332a29);
  const g = heroBase(team, {
    width: 66,
    waist: 39,
    chest: 63,
    spread: 29,
    legRadius: 22,
    torso: skin,
    legs: leather,
    boots: dark,
    dark,
    trim: gold,
    arms: skin,
    gloves: leather,
    shoulder: 73,
    armRadius: 21
  });
  const u = g.userData,
    b = u.body;
  for (const s of [-1, 1]) {
    facet(b, skin, 39, 181, s * 24, 19, 23, 27);
  }
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      facet(b, shade, 32, 150 - i * 13, s * 12, 9, 8, 11);
    }
  }
  facet(b, steel, 0, 204, -78, 40, 23, 43);
  facet(b, fur, -5, 210, -75, 43, 16, 45);
  for (let i = 0; i < 5; i++) {
    spike(b, fur, [-15 + i * 8, 202, -100], [-20 + i * 9, 182, -113], 8);
  }
  P(cyl(42, 56, 35, 7), leather, 0, 86, 0, b);
  humanHead(b, skin, hair, { beard: true });
  facet(b, steel, -1, 259, 0, 27, 18, 27);
  P(box(9, 27, 9), gold, 25, 260, 0, b);
  for (const s of [-1, 1]) {
    spike(b, gold, [-1, 262, s * 22], [-14, 276, s * 49], 11);
    spike(b, steel, [-14, 276, s * 49], [5, 291, s * 57], 7);
  }
  const w = weapon(u, leather, gold, 100);
  silhouette(
    w,
    [
      [26, -15],
      [85, -22],
      [232, -28],
      [306, -8],
      [277, 32],
      [95, 22],
      [26, 15]
    ],
    12,
    steel
  );
  silhouette(
    w,
    [
      [26, 15],
      [95, 22],
      [277, 32],
      [306, -8],
      [288, 17],
      [98, 11],
      [26, 7]
    ],
    14,
    hm(0xe4e4d8)
  );
  P(box(205, 14, 7), dark, 154, 0, -20, w);
  silhouette(
    w,
    [
      [25, -13],
      [42, -42],
      [63, -45],
      [51, -13],
      [51, 13],
      [63, 45],
      [42, 42],
      [25, 13]
    ],
    16,
    gold
  );
  return g;
}

// AI fight combo, run each think tick while fighting (ctx: locals from aiThink).
function aiComboTryndamere(me, foe, ctx) {
  const { hpP, d, sc, killable, NEW, inAA, cast } = ctx;
  if (hpP < 0.18 && d < 700) {
    cast(3);
  }
  if (me.ud <= 0 && hpP < 0.35 && me.fury >= 50) {
    cast(0);
  }
  if (me.ud > 0 && me.ud < 0.6 && me.fury >= 30) {
    cast(0);
  }
  if (d < 700 && (sc > 0.1 || killable || (NEW && !AIOFF.hero && d < 460))) {
    cast(1);
  } // 蛮王：换血前先 W 降对面攻击力
  if (!inAA && d > 260 && d < 700 && (killable || sc > 0.25 || foe.hp / foe.maxHp < 0.3)) {
    cast(2, 0.2);
  }
}
