'use strict';
// Fiora (kind 'fiora'): skills, extra per-tick logic and 3D model.

function castFiora(h, i, ang, rk, tx, ty) {
  const C = Math.cos(ang),
    S = Math.sin(ang);
  if (i === 0) {
    const L = clamp(Math.hypot(tx - h.x, ty - h.y), 150, 400),
      dur = L / 1700;
    h.dash = { vx: (C * L) / dur, vy: (S * L) / dur, t: dur, hit: new Set(), plain: true };
    h.face = ang;
    h.wind = 0;
    h.cds[0] = skillCd(h, 0);
    G.delayed.push({
      t: dur + 0.01,
      total: dur,
      hide: true,
      fn() {
        if (!h.alive) {
          return;
        }
        const raw =
          R5([70, 80, 90, 100, 110], h.ranks[0]) + spellValue(h, 'FioraQ', 'bADRatio', h.ranks[0]) * bAD(h);
        let best = null,
          bs = -1e9;
        for (const e of foes(h.team)) {
          if (e.type === 'tower' || !e.seen || (h.realm && !e.realm)) {
            continue;
          }
          const d = dist(e, h) - e.r;
          if (d > 260) {
            continue;
          }
          const sc = -d + (e.type === 'hero' ? 600 : e.hp < raw ? 300 : 0);
          if (sc > bs) {
            bs = sc;
            best = e;
          }
        }
        if (!best) {
          return;
        }
        h.face = Math.atan2(best.y - h.y, best.x - h.x);
        h.swing = h.swingD = 0.25;
        h.swingN = 1;
        sfx('thrust', best.x, best.y);
        fx('beam', { x1: h.x, y1: h.y, x2: best.x, y2: best.y, c: 0xcfeeff, life: 0.2, w: 8 });
        damage(h, best, raw, 'phys');
        if (best.type === 'hero') {
          tryVital(h, best);
        }
        h.cds[0] = Math.max(0, h.cds[0] - skillCd(h, 0) * 0.5);
      }
    });
    return true;
  }
  if (i === 1) {
    h.parry = 0.75;
    h.parried = false;
    h.lock = 0.75;
    h.wind = 0;
    h.face = ang;
    h.intent = null;
    h.cds[1] = skillCd(h, 1);
    fx('ring', { x: h.x, y: h.y, r: 150, c: 0xcfeeff, life: 0.75 });
    G.delayed.push({
      t: 0.75,
      total: 0.75,
      follow: h,
      x: h.x,
      y: h.y,
      ang,
      team: h.team,
      shape: 'rect',
      len: 750,
      w: 140,
      fn() {
        if (!h.alive) {
          return;
        }
        let best = null,
          bd = 1e9;
        for (const e of foes(h.team)) {
          if (e.type !== 'hero') {
            continue;
          }
          const al = rectHit(h, e, ang, 750, 140);
          if (al >= 0 && al < bd) {
            bd = al;
            best = e;
          }
        }
        const L = best ? bd + 60 : 750;
        fx('beam', {
          x1: h.x,
          y1: h.y,
          x2: h.x + C * L,
          y2: h.y + S * L,
          c: h.parried ? 0xffe37a : 0xcfeeff,
          life: 0.25,
          w: 14
        });
        h.swing = h.swingD = 0.25;
        h.swingN = 1;
        if (best) {
          damage(h, best, R5([110, 150, 190, 230, 270], h.ranks[1]) + h.ap, 'magic');
          if (h.parried) {
            stun(best, 2);
          } else {
            slow(best, 0.5, 2);
            best.attackSlow = 2;
          }
        }
        sfx(h.parried ? 'parry' : 'thrust', h.x, h.y);
        if (h.parried) {
          text(h, '看破', '#ffe37a', 70);
        }
      }
    });
    return true;
  }
  if (i === 2) {
    h.fe = 2;
    h.feT = 3;
    h.atkT = 0;
    h.wind = 0;
    fx('ring', { x: h.x, y: h.y, r: 120, c: 0xffe37a, life: 0.3 });
    h.cds[2] = skillCd(h, 2);
    return true;
  }
  const t = enemyHero(h);
  if (!t.alive || !t.seen || dist(t, h) > 500 + t.r || (h.realm && !t.realm)) {
    return false;
  }
  h.vit = { t, sides: [0, 1, 2, 3], timer: 8, act: 0.5, ult: true, hits: 0 };
  h.fms = 1.85;
  h.fmsP = 0.2 + 0.1 * rk;
  fx('ring', { x: t.x, y: t.y, r: 300, c: 0xffe37a, life: 0.6 });
  fx('pillar', { x: t.x, y: t.y, c: 0xffe37a, life: 0.6 });
  h.cds[3] = skillCd(h, 3);
  return true;
}

function fioraZone(h, t) {
  h.zone = {
    x: t.x,
    y: t.y,
    t: 5,
    k: 0,
    hps: spellValue(h, 'FioraR', 'HealPerSecond', h.ranks[3]) + 0.7 * bAD(h)
  };
  text(h, '胜利领域', '#ffe37a', 80);
}

function tryVital(h, t) {
  const v = h.vit;
  if (!v || v.t !== t || v.act > 0 || !t.alive) {
    return false;
  }
  const a = Math.atan2(h.y - t.y, h.x - t.x);
  for (let k = 0; k < v.sides.length; k++) {
    let da = a - (v.sides[k] * Math.PI) / 2;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) > 0.9) {
      continue;
    }
    v.sides.splice(k, 1);
    damage(h, t, (0.04 + (0.04 * bAD(h)) / 100) * t.maxHp, 'true'); // 加强：3% → 4%
    heal(h, 35 + (65 * (h.lvl - 1)) / 17);
    h.fms = 1.85;
    h.fmsP = 0.2 + 0.1 * h.ranks[3];
    sfx('vitalHit', t.x, t.y);
    fx('burst', { x: t.x, y: t.y, c: 0x9fe8ff, life: 0.3, sz: 1.3 });
    text(t, '要害', '#9fe8ff', 60);
    if (v.ult) {
      v.hits++;
      if (!v.sides.length) {
        if (t.alive) {
          fioraZone(h, t);
        }
        h.vit = null;
        h.vitCd = 1.75;
      }
    } else {
      h.vit = null;
      h.vitCd = 1.75;
    }
    return true;
  }
  return false;
}

function updFiora(h, dt) {
  if (h.feT <= 0) {
    h.fe = 0;
  }
  if (h.zone) {
    const z = h.zone;
    z.t -= dt;
    z.k -= dt;
    if (dist(h, z) < 600) {
      heal0(h, z.hps * dt * amp(h));
    }
    if (z.k <= 0) {
      z.k = 0.5;
      fx('ring', { x: z.x, y: z.y, r: 500, c: 0xffe37a, life: 0.6 });
    }
    if (z.t <= 0) {
      h.zone = null;
    }
  }
  const v = h.vit,
    e = enemyHero(h);
  if (v) {
    v.timer -= dt;
    if (v.act > 0) {
      v.act -= dt;
    }
    if (!v.t.alive) {
      if (v.ult && v.hits > 0) {
        fioraZone(h, v.t);
      }
      h.vit = null;
      h.vitCd = 1.75;
    } else if (v.timer <= 0 || (!v.ult && dist(v.t, h) > 1300)) {
      h.vit = null;
      h.vitCd = 1.75;
    }
  } else {
    h.vitCd -= dt;
    if (h.vitCd <= 0 && e.alive && e.seen && dist(e, h) < 1000) {
      let sd;
      do {
        sd = Math.floor(Math.random() * 4);
      } while (sd === h.lastSide);
      h.lastSide = sd;
      h.vit = { t: e, sides: [sd], timer: 15, act: 0.5, ult: false, hits: 0 };
    }
  }
}

function modelFiora(team) {
  const coat = hm(0xe1dcd5),
    dark = hm(0x292a3b),
    blue = hm(0x4a5369),
    gold = hm(0xb8a28a),
    skin = hm(0xe1b9a5),
    hair = hm(0x292738),
    red = hm(0xa23857),
    steel = hm(0xdfe9ed);
  const g = heroBase(team, {
    width: 54,
    waist: 27,
    chest: 39,
    spread: 19,
    legRadius: 14,
    hip: 96,
    torso: coat,
    legs: dark,
    boots: dark,
    dark,
    trim: gold,
    shoulder: 45,
    armRadius: 11,
    arms: coat,
    gloves: dark
  });
  const u = g.userData,
    b = u.body;
  for (const s of [-1, 1]) {
    P(box(8, 66, 15), blue, 29, 165, s * 18, b).rotation.x = s * 0.25;
    facet(b, coat, 0, 197, s * 48, 22, 12, 21);
  }
  P(box(7, 12, 49), red, 29, 113, 0, b);
  clothTail(u, blue, 56, 75, 132);
  humanHead(b, skin, hair, { short: true });
  // Asymmetric dark bob and magenta fringe, rather than a blond ponytail.
  facet(b, hair, -10, 236, -19, 17, 29, 10);
  facet(b, hair, 13, 249, -20, 20, 18, 8);
  const fringe = facet(b, red, 22, 255, -12, 14, 17, 7);
  fringe.rotation.z = -0.5;
  const w = weapon(u, dark, gold, 80);
  const guard = P(torus(18, 3, 5), gold, 10, 0, 0, w);
  guard.rotation.y = Math.PI / 2;
  P(cyl(19, 12, 7, 8), gold, 19, 0, 0, w).rotation.z = Math.PI / 2;
  silhouette(
    w,
    [
      [24, -5],
      [248, -3],
      [290, 0],
      [248, 3],
      [24, 5]
    ],
    5,
    steel
  );
  P(box(218, 2, 2), blue, 135, 3, 0, w);
  return g;
}

// AI fight combo, run each think tick while fighting (ctx: locals from aiThink).
function aiComboFiora(me, foe, ctx) {
  const { d, ultOK, killable, sc, hpP, inAA, ready, cast, castAt } = ctx;
  // R: commit only to a kill, a clearly winning fight on a low target, or to heal when low —
  // never into a Tryndamere whose Undying Rage is still up unless she needs the heal.
  const fP = foe.hp / foe.maxHp;
  const ultWorth = killable || hpP < 0.35 || (fP < 0.5 && sc > 0.4 && (ultOK ?? true));
  // Next to the opponent's tower only a kill she can survive the tower for is worth it.
  const towerOK = !nearOwnTower(foe) || (killable && hpP > 0.5);
  if (d < 520 && ultWorth && towerOK && (!cheatsDeath(foe) || hpP < 0.35)) {
    cast(3);
  }
  const v = me.vit;
  if (d < 640 && d > 170) {
    if (v && v.t === foe && v.act <= 0 && v.sides.length) {
      const a = (v.sides[0] * Math.PI) / 2;
      castAt(0, foe.x + Math.cos(a) * 170, foe.y + Math.sin(a) * 170);
    } else if (d > 320 || killable) {
      cast(0);
    }
  }
  if (inAA) {
    cast(2);
  }
  // W (Riposte) is saved for what is worth parrying; plain dashes and pokes are walked around.
  if (ready(1) && G.diff > 0 && fioraParryWorth(me, foe, d)) {
    cast(1, 0.05);
  }
}

// Worth a Riposte: an empowered auto about to land on her, Jax's Counter Strike about to stun,
// Darius's Q blade about to land — or anything at all once she is low.
function fioraParryWorth(me, foe, d) {
  const hitting = foe.wind > 0 && foe.windT === me;
  if (hitting && (foe.gq > 0 || foe.wBuff > 0 || foe.jw > 0 || foe.critA || foe.sq > 0)) {
    return true;
  }
  if (foe.kind === 'jax' && foe.ce > 0 && foe.ce < 0.35 && d < 430) {
    return true;
  }
  if (foe.kind === 'darius' && foe.qHold > 0 && foe.qHold < 0.35 && d < 480) {
    return true;
  }
  return me.hp / me.maxHp < 0.35 && (hitting || (foe.lock > 0 && d < 500));
}
// Is an incoming ground telegraph worth a Riposte? Skill shots with a CC / bonus sweet spot
// (Aatrox Q knock-up, Sett W true-damage centre) are; plain pokes are dodged on foot unless she is low.
function fioraParryZone(me, zone) {
  const t = zone.d;
  return !!(t.s0 || t.sr || t.core) || me.hp / me.maxHp < 0.35;
}
