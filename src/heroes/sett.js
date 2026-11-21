'use strict';
// Sett (kind 'sett'): skills, extra per-tick logic and 3D model.

// Sett stores actual incoming damage as grit; cast snapshots prevent later damage changing W.
const SETT = {
  wWindup: 0.75,
  wRange: 790,
  wNear: 180,
  wFar: 805,
  wCore: 180,
  grabDuration: 0.65,
  slamRange: 500
}; // W：原版数据——射程 790、远端宽 805（27° 半角）、正中 180 宽为真实伤害

function castSett(h, i, ang, rk) {
  if (i === 0) {
    h.sq = 2;
    h.sqT = 4;
    h.sqMove = 1.5;
    h.atkT = 0;
    h.wind = 0;
  } else if (i === 1) {
    const grit = h.grit;
    h.grit = 0;
    h.shield = grit;
    h.shieldT = 3;
    h.face = ang;
    h.lock = SETT.wWindup;
    h.wind = 0;
    const power = R5([80, 100, 120, 140, 160], rk) + grit * (0.25 + 0.0025 * bAD(h));
    G.delayed.push({
      t: SETT.wWindup,
      total: SETT.wWindup,
      follow: h,
      x: h.x,
      y: h.y,
      ang,
      team: h.team,
      shape: 'trap',
      len: SETT.wRange,
      w0: SETT.wNear,
      w: SETT.wFar,
      core: SETT.wCore,
      vivid: true,
      fn() {
        if (!h.alive) {
          return;
        }
        for (const e of foes(h.team)) {
          if (e.type !== 'tower' && trapHit(h, e, ang, SETT.wRange, SETT.wNear, SETT.wFar) >= 0) {
            const side = Math.abs(-(e.x - h.x) * Math.sin(ang) + (e.y - h.y) * Math.cos(ang));
            damageArea(h, e, power, side <= SETT.wCore / 2 ? 'true' : 'phys');
          }
        }
        sfx('slam', h.x, h.y);
        fx('beam', {
          x1: h.x,
          y1: h.y,
          x2: h.x + Math.cos(ang) * SETT.wRange,
          y2: h.y + Math.sin(ang) * SETT.wRange,
          c: 0xffedb1,
          life: 0.3,
          w: SETT.wCore
        });
        fx('beam', {
          x1: h.x,
          y1: h.y,
          x2: h.x + Math.cos(ang) * SETT.wRange * 0.85,
          y2: h.y + Math.sin(ang) * SETT.wRange * 0.85,
          c: 0xe9bd6d,
          life: 0.22,
          w: SETT.wFar * 0.6
        });
      }
    });
  } else if (i === 2) {
    h.face = ang;
    h.wind = 0;
    h.lock = 0.25;
    const targets = foes(h.team).filter(
      e =>
        e.type !== 'tower' &&
        Math.abs((e.x - h.x) * Math.cos(ang) + (e.y - h.y) * Math.sin(ang)) < 460 + e.r &&
        Math.abs(-(e.x - h.x) * Math.sin(ang) + (e.y - h.y) * Math.cos(ang)) < 130 + e.r
    );
    const side = e => (e.x - h.x) * Math.cos(ang) + (e.y - h.y) * Math.sin(ang);
    const both = targets.some(e => side(e) > 0) && targets.some(e => side(e) < 0);
    for (const e of targets) {
      const dir = side(e) < 0 ? -1 : 1;
      damageArea(h, e, R5([50, 70, 90, 110, 130], rk) + 0.6 * AD(h), 'phys');
      if (!e.alive) {
        continue;
      }
      knock(e, h.x + Math.cos(ang) * 90 * dir, h.y + Math.sin(ang) * 90 * dir, 0.2, both ? 0.8 : 0);
      if (!both) {
        slow(e, 0.3, 0.5);
      }
    }
    fx('ring', { x: h.x, y: h.y, r: 280, c: 0xe9bd6d, life: 0.35 });
  } else {
    const t = enemyHero(h);
    if (!t.alive || !t.seen || dist(h, t) > 400 + t.r || (h.realm && !t.realm)) {
      return false;
    }
    if (t.parry > 0) {
      t.parried = true;
      h.cds[i] = skillCd(h, i);
      return true;
    }
    const a = Math.atan2(t.y - h.y, t.x - h.x),
      end = clampPt(h.x + Math.cos(a) * SETT.slamRange, h.y + Math.sin(a) * SETT.slamRange),
      dur = SETT.grabDuration;
    h.face = a;
    h.wind = 0;
    h.jump = h.jumpD = dur;
    h.lock = dur;
    t.jump = t.jumpD = dur;
    stun(t, dur + 0.15);
    t.dash = null;
    t.kb = null;
    t.intent = null;
    const bonusHp = Math.max(0, t.maxHp - t.def.hp - t.def.hpL * growthUnits(t.lvl));
    h.grab = { target: t };
    h.dash = { vx: (end.x - h.x) / dur, vy: (end.y - h.y) / dur, t: dur, hit: new Set(), plain: true };
    G.delayed.push({
      t: dur,
      total: dur,
      hide: true,
      fn() {
        h.grab = null;
        if (!h.alive || !t.alive) {
          return;
        }
        h.x = end.x;
        h.y = end.y;
        t.x = end.x + Math.cos(a) * 70;
        t.y = end.y + Math.sin(a) * 70;
        clampPos(t);
        for (const e of foes(h.team)) {
          if (e.type !== 'tower' && dist(e, h) < 350 + e.r) {
            damageArea(
              h,
              e,
              R5([200, 300, 400], rk) + 1.2 * bAD(h) + R5([0.4, 0.5, 0.6], rk) * bonusHp,
              'phys'
            );
            slow(e, 0.01, 1);
          }
        }
        sfx('slam', end.x, end.y);
        fx('burst', { x: end.x, y: end.y, c: 0xe9b96b, life: 0.5, sz: 2.2 });
        fx('ring', { x: end.x, y: end.y, r: 350, c: 0xffda8c, life: 0.5 });
      }
    });
  }
  h.cds[i] = skillCd(h, i);
  h.recall = 0;
  return true;
}

function updSett(h, dt) {
  h.sqMove = Math.max(0, h.sqMove - dt);
  h.sqT = Math.max(0, h.sqT - dt);
  if (!h.sqT) {
    h.sq = 0;
  }
  if (G.t - h.gritAt > 4) {
    h.grit = Math.max(0, h.grit * Math.pow(0.7, dt));
  }
  heal0(
    h,
    (1 - h.hp / h.maxHp) * 100 * (h.lvl >= 16 ? 0.4 : h.lvl >= 11 ? 0.2 : h.lvl >= 6 ? 0.1 : 0.03) * dt
  );
  if (h.grab) {
    const t = h.grab.target;
    if (t.alive) {
      t.x = h.x + Math.cos(h.face) * 50;
      t.y = h.y + Math.sin(h.face) * 50;
      t.jump = h.jump;
      t.jumpD = h.jumpD;
    } else {
      h.grab = null;
    }
  }
}

function settEAng(me, foe) {
  const fd = dist(me, foe) || 1,
    ca = Math.atan2(foe.y - me.y, foe.x - me.x); // 瑟提 E：找一个能让对面英雄和他的兵分在我两侧的角度（两边都有人才眩晕）
  const ok = (e, a) => {
    const al = (e.x - me.x) * Math.cos(a) + (e.y - me.y) * Math.sin(a),
      pe = -(e.x - me.x) * Math.sin(a) + (e.y - me.y) * Math.cos(a);
    return Math.abs(al) < 460 + e.r - 25 && Math.abs(pe) < 130 + e.r - 30 ? al : 0;
  };
  for (const m of G.ents) {
    if (!m.alive || m.team !== foe.team || m.type !== 'minion' || !m.seen || m.realm) {
      continue;
    }
    const md = dist(me, m) || 1;
    if (md > 470) {
      continue;
    }
    const a = Math.atan2((foe.y - me.y) / fd - (m.y - me.y) / md, (foe.x - me.x) / fd - (m.x - me.x) / md),
      sf = ok(foe, a),
      sm = ok(m, a);
    if (sf > 0 && sm < 0) {
      return { a, stun: true };
    }
  }
  return { a: ca, stun: false };
}

function modelSett(team) {
  const skin = hm(0xc9977c),
    shade = hm(0x986650),
    red = hm(0x612b3f),
    fur = hm(0xd9cfb7),
    gold = hm(0xc6a16a),
    dark = hm(0x242634),
    hair = hm(0x934a67);
  const g = heroBase(team, {
    width: 68,
    waist: 38,
    chest: 60,
    spread: 28,
    legRadius: 21,
    torso: skin,
    legs: dark,
    boots: dark,
    dark,
    trim: gold,
    arms: skin,
    gloves: gold,
    shoulder: 72,
    armRadius: 24
  });
  const u = g.userData,
    b = u.body;
  clothTail(u, red, 83, 85, 174);
  for (const sign of [-1, 1]) {
    facet(b, red, -3, 196, sign * 60, 30, 24, 24);
    facet(b, fur, 9, 208, sign * 48, 29, 19, 30);
    for (let i = 0; i < 3; i++) {
      facet(b, shade, 39, 160 - i * 13, sign * 12, 8, 8, 10);
    }
  }
  humanHead(b, skin, hair, { short: true });
  for (const sign of [-1, 1]) {
    spike(b, hair, [-5, 260, sign * 18], [-4, 284, sign * 32], 11);
    spike(b, hair, [12, 258, sign * 12], [30, 271, sign * 21], 9);
  }
  for (const A of [u.aL, u.aR]) {
    facet(A.f, gold, 0, -A.h - 5, 0, 24, 19, 23);
    for (let i = 0; i < 3; i++) {
      facet(A.f, fur, 12, -A.h - 9, i * 9 - 9, 7, 6, 5);
    }
  }
  return g;
}

// AI fight combo, run each think tick while fighting (ctx: locals from aiThink).
function aiComboSett(me, foe, ctx) {
  const { ready, d, ultOK, killable, fP, sc, NEW, cast, castAt } = ctx;
  // 瑟提：Q 加速贴脸 → E 夹击眩晕 → W 打正中真伤，R 收尾
  if (ready(3) && d < 400 + foe.r && (ultOK ?? (killable || fP < 0.45 || sc > 0.5))) {
    cast(3);
  }
  if (ready(0) && !(me.sq > 0) && d < 550) {
    cast(0);
  }
  if (ready(2) && me.lock <= 0 && d < 440 + foe.r) {
    const E = settEAng(me, foe);
    if (
      (E.stun || !ready(1) || d < 260 || fP < 0.3 || killable) &&
      castAt(2, me.x + Math.cos(E.a) * 300, me.y + Math.sin(E.a) * 300)
    ) {
      me.eT = ready(1) ? G.t : -9;
    }
  }
  if (
    NEW &&
    !AIOFF.hero &&
    ready(1) &&
    me.lock <= 0 &&
    recentDmg(me) > me.maxHp * 0.12 &&
    settWWorth(me, foe) &&
    d < 700
  ) {
    cast(1, SETT.wWindup * 0.5);
  } // 瑟提：挨爆发时开 W 吃盾再反打
  if (
    ready(1) &&
    me.lock <= 0 &&
    !ready(2) &&
    G.t - (me.eT || -9) > 1 &&
    d < 650 &&
    settWWorth(me, foe) &&
    (me.grit > me.maxHp * 0.25 || killable || foe.stun > 0.5 || foe.slow > 0)
  ) {
    cast(1, SETT.wWindup * 0.5);
  }
}

// Sett's W is only worth it with a real grit bank (shield + damage scale with it), or when the
// true-damage centre alone finishes the target.
function settWWorth(me, foe) {
  if (me.grit >= me.maxHp * 0.2) {
    return true;
  }
  const power = R5([80, 100, 120, 140, 160], me.ranks[1]) + me.grit * (0.25 + 0.0025 * bAD(me));
  return foe.hp + (foe.shield || 0) < power;
}
