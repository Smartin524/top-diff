'use strict';
// Aatrox (kind 'aatrox'): skills, extra per-tick logic and 3D model.

function castAatrox(h, i, ang, rk, tx, ty) {
  const C = Math.cos(ang),
    S = Math.sin(ang);
  h.recall = 0;
  if (i === 0) {
    const n = h.qN;
    if (n === 0) {
      h.qT0 = G.t;
    }
    h.face = ang;
    h.lock = 0.6;
    h.wind = 0;
    h.anim = { k: 'windQ', t: 0, d: 0.6 };
    const sh =
      n === 0
        ? { shape: 'rect', len: 625, w: 190, s0: 470 }
        : n === 1
          ? { shape: 'cone', r: 500, half: 0.6, s0: 350 }
          : { shape: 'circ', r: 300, ox: 200, sr: 170 };
    G.delayed.push(
      Object.assign(
        {
          t: 0.6,
          total: 0.6,
          follow: h,
          x: h.x,
          y: h.y,
          ang,
          team: h.team,
          fn() {
            if (!h.alive) {
              return;
            }
            const base =
              (R5([10, 25, 40, 55, 70], h.ranks[0]) +
                R5([0.6, 0.675, 0.75, 0.825, 0.9], h.ranks[0]) * AD(h)) *
              (1 + 0.25 * n);
            let hero = false,
              sw = false;
            for (const e of foes(h.team)) {
              if (e.type === 'tower') {
                continue;
              }
              let hit = false,
                sweet = false;
              if (n === 0) {
                const al = rectHit(h, e, ang, 625, 190);
                hit = al >= 0;
                sweet = al >= 470;
              } else if (n === 1) {
                const dd = dist(e, h);
                let da = Math.atan2(e.y - h.y, e.x - h.x) - ang;
                da = Math.atan2(Math.sin(da), Math.cos(da));
                hit = dd < 500 + e.r * 0.5 && (Math.abs(da) < 0.6 || dd < 80);
                sweet = dd > 350;
              } else {
                const dd = Math.hypot(e.x - h.x - C * 200, e.y - h.y - S * 200);
                hit = dd < 300 + e.r * 0.5;
                sweet = dd < 170;
              }
              if (!hit) {
                continue;
              }
              damageArea(h, e, base * (sweet ? 1.75 : 1) * (e.type === 'minion' ? 0.55 : 1), 'phys');
              if (sweet && e.alive) {
                stun(e, 0.25, true);
                e.jump = 0.3;
                e.jumpD = 0.3;
              }
              if (e.type === 'hero') {
                hero = true;
                sw = sw || sweet;
              }
            }
            sfx(sw ? 'slam' : 'heavy', h.x, h.y);
            if (hero) {
              champHit(h, sw);
            }
            fx('zone', Object.assign({ x: h.x, y: h.y, ang, c: 0xff3b3b, life: 0.3 }, sh));
            h.swing = h.swingD = 0.3;
            h.swingN = 1;
          }
        },
        sh
      )
    );
    if (n < 2) {
      h.qN = n + 1;
      h.qWin = 4;
      h.cds[0] = 1.1;
    } else {
      h.qN = 0;
      h.qWin = 0;
      h.cds[0] = Math.max(1, skillCd(h, 0) - (G.t - h.qT0));
    }
    return true;
  }
  if (i === 1) {
    h.lock = 0.25;
    h.wind = 0;
    h.face = ang;
    h.cds[1] = skillCd(h, 1);
    G.delayed.push({
      t: 0.25,
      total: 0.25,
      follow: h,
      x: h.x,
      y: h.y,
      ang,
      team: h.team,
      shape: 'trap',
      len: 825,
      w0: 180,
      w: 400,
      fn() {
        if (!h.alive || h.stun > 0) {
          return;
        }
        let best = null,
          bd = 1e9;
        for (const e of foes(h.team)) {
          if (e.type === 'tower') {
            continue;
          }
          const al = trapHit(h, e, ang, 825, 180, 400);
          if (al >= 0 && al < bd) {
            bd = al;
            best = e;
          }
        }
        const L = best ? bd : 825;
        sfx('chain', h.x, h.y);
        fx('beam', { x1: h.x, y1: h.y, x2: h.x + C * L, y2: h.y + S * L, c: 0xff3b3b, life: 0.3, w: 12 });
        h.face = ang;
        h.swing = h.swingD = 0.3;
        h.swingN = 1;
        if (best) {
          const dm = () =>
            (R5([30, 40, 50, 60, 70], h.ranks[1]) + 0.4 * AD(h)) * (best.type === 'minion' ? 2 : 1);
          damage(h, best, dm(), 'magic');
          slow(best, 1 - spellValue(h, 'AatroxW', 'WSlowPercentage', h.ranks[1]) * -1, 1.5);
          if (best.type === 'hero') {
            champHit(h);
          }
          const cx = best.x,
            cy = best.y;
          G.delayed.push({
            t: 1.5,
            total: 1.5,
            x: cx,
            y: cy,
            r: 330,
            inner: 14,
            team: h.team,
            fn() {
              if (!best.alive || !h.alive) {
                return;
              }
              if (Math.hypot(best.x - cx, best.y - cy) < 330 + best.r * 0.3) {
                sfx('chainPull', cx, cy);
                fx('beam', { x1: best.x, y1: best.y, x2: cx, y2: cy, c: 0xff3b3b, life: 0.25, w: 10 });
                knock(best, cx, cy, 0.25, 0.1);
                damage(h, best, dm(), 'magic');
                fx('ring', { x: cx, y: cy, r: 200, c: 0xff3b3b, life: 0.4 });
              }
            }
          });
        }
      }
    });
    return true;
  }
  if (i === 2) {
    const L = clamp(Math.hypot(tx - h.x, ty - h.y), 100, 300);
    h.dash = { vx: C * 1500, vy: S * 1500, t: L / 1500, hit: new Set(), plain: true };
    if (h.lock <= 0) {
      h.face = ang;
    }
    h.atkT = 0;
    h.wind = 0;
    h.cds[2] = skillCd(h, 2);
    return true;
  }
  h.lock = 0.25;
  h.wind = 0;
  h.we = 10;
  h.weP = R5([0.6, 0.8, 1], rk);
  fx('ring', { x: h.x, y: h.y, r: 420, c: 0xff3b3b, life: 0.6 });
  fx('pillar', { x: h.x, y: h.y, c: 0xff3b3b, life: 0.6 });
  h.cds[3] = skillCd(h, 3);
  return true;
}

function modelAatrox(team) {
  const red = hm(0x8a3139),
    muscle = hm(0xb24b48),
    dark = hm(0x292631),
    plate = hm(0x4b4651),
    edge = hm(0x91919c),
    glow = hm(0xff6555, 0x9b1717);
  const g = heroBase(team, {
    armLength: 112,
    width: 65,
    waist: 34,
    chest: 59,
    torso: red,
    legs: red,
    boots: dark,
    dark,
    trim: plate,
    arms: red,
    gloves: dark,
    shoulder: 66
  });
  const u = g.userData,
    b = u.body;
  shoulders(b, dark, plate, 69, 33, true);
  for (const s of [-1, 1]) {
    facet(b, muscle, 39, 179, s * 23, 14, 24, 25);
    spike(b, plate, [4, 209, s * 69], [-31, 254, s * 94], 13);
  }
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      facet(b, muscle, 31, 147 - i * 12, s * 12, 9, 8, 11);
    }
  }
  facet(b, dark, 8, 239, 0, 23, 31, 23);
  facet(b, red, 27, 231, 0, 9, 19, 16);
  for (const s of [-1, 1]) {
    spike(b, dark, [0, 253, s * 18], [-14, 288, s * 39], 11);
    spike(b, plate, [-14, 288, s * 39], [19, 306, s * 38], 7);
    P(box(4, 4, 12), glow, 29, 245, s * 10, b).rotation.x = s * 0.25;
    // Folded blade-like back structures keep the idle silhouette compact.
    spike(b, plate, [-30, 184, s * 30], [-75, 250, s * 74], 12);
    spike(b, dark, [-75, 250, s * 74], [-56, 162, s * 94], 9);
  }
  u.wings = [];
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(-29, 184, side * 28);
    b.add(wing);
    u.wings.push(wing);
    const membrane = silhouette(
      wing,
      [
        [0, 0],
        [-25, side * 37],
        [-90, side * 156],
        [-74, side * 58],
        [-104, side * 100],
        [-76, side * 12]
      ],
      3,
      red
    );
    membrane.rotation.z = -0.8;
    spike(wing, plate, [0, 0, 0], [-64, 65, side * 125], 7);
    spike(wing, dark, [-64, 65, side * 125], [-85, -18, side * 145], 5);
  }
  const w = weapon(u, dark, plate, 120);
  silhouette(
    w,
    [
      [30, -12],
      [61, -42],
      [93, -24],
      [232, -35],
      [306, 0],
      [232, 35],
      [93, 24],
      [61, 42],
      [30, 12]
    ],
    15,
    dark
  );
  silhouette(
    w,
    [
      [91, -24],
      [232, -35],
      [306, 0],
      [232, -20],
      [112, -14]
    ],
    17,
    edge
  );
  silhouette(
    w,
    [
      [91, 24],
      [232, 35],
      [306, 0],
      [232, 20],
      [112, 14]
    ],
    17,
    edge
  );
  silhouette(
    w,
    [
      [62, 0],
      [108, -10],
      [240, -9],
      [277, 0],
      [240, 9],
      [108, 10]
    ],
    18,
    red
  );
  facet(w, glow, 94, 12, 0, 19, 8, 11);
  spike(w, red, [57, 0, -19], [29, 0, -58], 11);
  spike(w, red, [57, 0, 19], [29, 0, 58], 11);
  return g;
}

// AI fight combo, run each think tick while fighting (ctx: locals from aiThink).
function aiComboAatrox(me, foe, ctx) {
  const { d, ultOK, killable, hpP, sc, ready, cast, castAt } = ctx;
  // 剑魔：W 先手，Q 蓄力时用 E 把距离调到甜区
  if (d < 600 && (ultOK ?? (killable || hpP < 0.55 || sc > 0.4))) {
    cast(3);
  }
  if (d < 760 && me.qN === 0 && ready(1)) {
    cast(1, 0.25);
  }
  if (me.lock <= 0 && ready(0) && d < 900) {
    const n = me.qN,
      want = [545, 425, 200][n],
      tol = [55, 50, 60][n],
      lt = 0.5,
      px = foe.x + clamp(foe.vx || 0, -450, 450) * lt * (G.diff === 2 ? 1 : 0.5),
      py = foe.y + clamp(foe.vy || 0, -450, 450) * lt * (G.diff === 2 ? 1 : 0.5),
      dd = Math.hypot(px - me.x, py - me.y);
    if (
      Math.abs(dd - want) <= tol ||
      (n > 0 && me.qWin < 0.7) ||
      (n === 0 && dd < want + tol && !ready(2) && dd > want - 200)
    ) {
      cast(0, 0.45);
    } // 距离对了再出手；窗口快结束就直接放
    else {
      const ag = Math.atan2(me.y - py, me.x - px),
        q = clampPt(px + Math.cos(ag) * want, py + Math.sin(ag) * want);
      me.intent = { type: 'move', x: q.x, y: q.y };
      me.wind = 0;
    }
  } // 先走到甜区距离
  if (me.lock > 0 && me.anim && me.anim.k === 'windQ' && ready(2)) {
    const n = (me.qN + 2) % 3,
      want = [545, 425, 200][n],
      lt = me.lock,
      px = foe.x + clamp(foe.vx || 0, -450, 450) * lt,
      py = foe.y + clamp(foe.vy || 0, -450, 450) * lt,
      dd = Math.hypot(px - me.x, py - me.y),
      off = dd - want;
    if (Math.abs(off) > [80, 70, 80][n]) {
      const ag = Math.atan2(py - me.y, px - me.x),
        k = clamp(off, -300, 300);
      castAt(2, me.x + Math.cos(ag) * k, me.y + Math.sin(ag) * k);
    }
  } else if (me.lock <= 0 && !ready(0) && d > 400 && d < 650 && (!TN(me, 'aatroxE') || killable)) {
    cast(2);
  } // careful (aatroxE): E is Aatrox's only dash; outside Q, spend it only to finish a kill
}
