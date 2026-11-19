'use strict';
// Per-tick simulation: heroes, minions, towers, collisions and the main update loop.

/* ---------- 每帧更新 ---------- */
function updHero(h, dt) {
  if (!h.alive) {
    h.resp -= dt;
    if (h.resp <= 0) {
      if (h.isPlayer) {
        sfx('respawn');
      }
      h.alive = true;
      h.hp = h.maxHp;
      h.mp = h.maxMp;
      h.x = FOUNT[h.team].x;
      h.y = FOUNT[h.team].y;
      h.face = h.team ? Math.PI : -Math.PI / 2;
    }
    return;
  }
  equipmentTick(h, dt);
  if (!h.alive) {
    return;
  }
  h.gold += 2.04 * ECON * dt;
  for (let i = 0; i < 4; i++) {
    if (h.cds[i] > 0) {
      h.cds[i] -= dt;
    }
  }
  for (let i = 0; i < 2; i++) {
    if (h.sums[i] > 0) {
      h.sums[i] -= dt;
    }
  }
  for (const k of ['wBuff', 'might', 'gw', 'lock', 'jump', 'shredT', 'swing']) {
    if (h[k] > 0) {
      h[k] -= dt;
    }
  }
  if (h.e2 > 0) {
    h.e2 -= dt;
    if (h.e2 <= 0) {
      h.cds[2] = Math.max(0.5, skillCd(h, 2) - 4);
    }
  }
  for (const k of [
    'pasT',
    'we',
    'shieldT',
    'drST',
    'parry',
    'feT',
    'fms',
    'jw',
    'qHold',
    'ghost',
    'ud',
    'mockT'
  ]) {
    if (h[k] > 0) {
      h[k] -= dt;
    }
  }
  if (h.kind === 'jax') {
    if (h.jST > 0) {
      h.jST -= dt;
      if (h.jST <= 0) {
        h.jS = 0;
        h.jC = 0;
      }
    }
    if (h.ce > 0) {
      h.ce -= dt;
      if (h.ce <= 0) {
        h.ce = 1e-6;
        endCE(h);
      }
    }
    if (h.jr > 0) {
      h.jr -= dt;
      if (h.jr <= 0) {
        recalc(h);
      }
    }
  }
  if (h.attackSlow > 0) {
    h.attackSlow = Math.max(0, h.attackSlow - dt);
  }
  if (h.kind === 'fiora') {
    updFiora(h, dt);
  }
  if (h.kind === 'sett') {
    updSett(h, dt);
  }
  if (h.kind === 'garen') {
    updGaren(h, dt);
  }
  if (h.silence > 0) {
    h.silence = Math.max(0, h.silence - dt);
  }
  if (h.kind === 'tryndamere' && G.t - h.lastCombat > 8) {
    h.fury = Math.max(0, h.fury - 5 * dt);
  }
  if (h.qWin > 0) {
    h.qWin -= dt;
    if (h.qWin <= 0 && h.qN > 0) {
      h.qN = 0;
      h.cds[0] = Math.max(1, skillCd(h, 0) - (G.t - h.qT0));
    }
  }
  if (h.drST <= 0) {
    h.drS = 0;
  }
  if (h.shield > 0 && h.shieldT <= 0) {
    h.shield = 0;
  }
  if (h.w2 > 0) {
    h.w2 -= dt;
    if (h.w2 <= 0 || h.shield <= 0) {
      h.w2 = 0;
      h.cds[1] = skillCd(h, 1);
    }
  }
  if (h.pot > 0 && G.t - h.lastCombat > 4) {
    h.pot = Math.max(0, h.pot - h.maxHp * 0.04 * dt);
  }
  if (h.dr > 0) {
    h.dr -= dt;
    h.drTick -= dt;
    if (h.drTick <= 0) {
      h.drTick = 0.5;
      for (const e of foes(h.team)) {
        if (e.type !== 'tower' && dist(e, h) < 375 + e.r * 0.5) {
          damageArea(
            h,
            e,
            (5 +
              0.3 * h.ap +
              Math.min(
                e.type === 'hero' ? 1e9 : 28 + 8 * h.lvl,
                (0.01 + (0.04 * (h.lvl - 1)) / 17) * e.maxHp
              )) *
              0.5,
            'magic',
            { dot: true }
          );
        }
      }
    }
  }
  if (h.ult > 0) {
    h.ult -= dt;
    gainRage(h, 5 * dt);
    h.ultTick -= dt;
    if (h.ultTick <= 0) {
      h.ultTick = 0.5;
      const d = R5([30, 75, 120], h.ranks[3]) + 0.05 * bAD(h);
      for (const e of foes(h.team)) {
        if (e.type !== 'tower' && dist(e, h) < 375 + e.r * 0.5) {
          damageArea(h, e, d, 'magic', { dot: true });
        }
      }
    }
    if (h.ult <= 0 && h.alive) {
      endUlt(h);
    }
  }
  if (!h.alive) {
    return;
  }
  if (h.kind === 'renekton' && G.t - h.lastCombat > 12) {
    h.rage = Math.max(0, h.rage - 4 * dt);
  }
  if (h.potT > 0) {
    h.potT -= dt;
    heal0(h, 8 * dt);
  }
  if (h.ignite) {
    const g = h.ignite;
    g.t -= dt;
    g.tick -= dt;
    if (g.tick <= 0) {
      g.tick = 0.5;
      damage(g.src, h, g.dps * 0.5, 'true', { dot: true });
    }
    if (g.t <= 0) {
      h.ignite = null;
    }
    if (!h.alive) {
      return;
    }
  }
  const inF = atFountain(h);
  // Fountain heals in pulses (every 0.25 s, 9%/s overall) like League's, not as a smooth stream.
  let fountainPulse = 0;
  if (inF) {
    h.fountainT = (h.fountainT || 0) + dt;
    while (h.fountainT >= 0.25) {
      h.fountainT -= 0.25;
      fountainPulse += 0.25;
    }
    heal0(h, h.maxHp * 0.09 * fountainPulse);
  } else {
    h.fountainT = 0;
    heal0(h, (h.def.regen + h.def.regenL * growthUnits(h.lvl) + h.itemRegen) * dt);
  }
  if (h.recovT > 0) {
    h.recovT -= dt;
    heal0(h, ((10 + 35 * (1 - h.hp / h.maxHp)) / 8) * dt);
  }
  if (h.maxMp) {
    h.mp = Math.min(
      h.maxMp,
      h.mp +
        (inF ? h.maxMp * 0.09 * fountainPulse : (h.def.mpRegen + h.def.mpRegenL * growthUnits(h.lvl)) * dt)
    );
  }
  if (!h.isPlayer) {
    h.thinkT -= dt;
    if (h.thinkT <= 0) {
      h.thinkT = DIFF[G.diff].think;
      aiThinkPerceiving(h);
      if (G.storm) {
        stormGuard(h);
      }
    }
  }
  if (h.stun > 0 || h.stasis > 0) {
    return;
  }
  if (h.dash) {
    const d = h.dash;
    h.x += d.vx * dt;
    h.y += d.vy * dt;
    clampPos(h);
    d.t -= dt;
    h.moving = true;
    if (!d.plain) {
      for (const e of foes(h.team)) {
        if (
          e.type !== 'tower' &&
          !d.hit.has(e) &&
          dist(e, h) < (d.rad ? d.rad + e.r * 0.5 : h.r + e.r + 35)
        ) {
          d.hit.add(e);
          damageArea(h, e, d.dmg, 'phys');
          if (d.emp) {
            e.shred = d.shred;
            e.shredT = 4;
          } else if (h.kind === 'tryndamere') {
            h.fury = Math.min(100, h.fury + (e.type === 'hero' ? 5 : 2));
          } else {
            gainRage(h, e.type === 'hero' ? 10 : 2);
          }
        }
      }
    }
    if (d.t <= 0) {
      h.lastDash = G.t;
      if (!d.second && !d.plain) {
        if (d.hit.size) {
          h.e2 = 4;
        } else {
          h.cds[2] = skillCd(h, 2);
        }
      }
      h.dash = null;
    }
    return;
  }
  if (h.lock > 0) {
    return;
  }
  if (h.recall > 0) {
    if (h.intent) {
      h.recall = 0;
    } else {
      h.recall -= dt;
      if (h.recall <= 0) {
        if (h.isPlayer) {
          sfx('port');
        }
        h.x = FOUNT[h.team].x;
        h.y = FOUNT[h.team].y;
        fx('pillar', { x: h.x, y: h.y, c: 0x7fd4ff, life: 0.6 });
      }
      return;
    }
  }
  const it = h.intent;
  if (it && it.type === 'attack') {
    const t = it.target;
    if (!t.alive || (!t.seen && t.type !== 'tower')) {
      h.intent = null;
      h.wind = 0;
    } else {
      tryAttack(h, t, dt);
    }
  } else if (it && it.type === 'move') {
    h.wind = 0;
    if (moveToward(h, it.x, it.y, dt)) {
      h.intent = null;
    }
  } else if (it && it.type === 'amove') {
    let t = h.sub;
    if (!t || !t.alive || !t.seen || dist(t, h) > 800) {
      t = h.sub = nearestFoe(h, atkRange(h) + 350, false);
    }
    if (t) {
      tryAttack(h, t, dt);
    } else if (moveToward(h, it.x, it.y, dt)) {
      h.intent = null;
    }
  } else if (h.isPlayer && !h.hold) {
    const t = nearestFoe(h, atkRange(h) + 120, true);
    if (t) {
      h.intent = { type: 'attack', target: t };
    }
  }
}

function heal0(h, a) {
  if (!h.alive) {
    return;
  }
  a *= hasItem(h, 'i3065') ? 1.25 : 1;
  h.hp = Math.min(h.maxHp, h.hp + (h.gw > 0 ? a * 0.6 : a));
}

function updMinion(m, dt) {
  if (m.stun > 0) {
    return;
  }
  if (m.forceT > 0) {
    m.forceT -= dt;
  }
  let t = m.target;
  if (t && (!t.alive || t.realm || (!t.seen && t.type !== 'tower') || (m.forceT <= 0 && dist(t, m) > 700))) {
    t = m.target = null;
  }
  if (m.forceT <= 0 && (!t || t.type !== 'minion' || Math.random() < dt)) {
    let b = null,
      bs = 1e9;
    for (const e of foes(m.team)) {
      if (e.realm) {
        continue;
      }
      const d = dist(e, m) - e.r;
      if (d > (e.type === 'minion' ? 520 : m.range + 260)) {
        continue;
      }
      const s = d + (e.type === 'minion' ? 0 : 5000);
      if (s < bs) {
        bs = s;
        b = e;
      }
    }
    if (b && (!t || t.type !== 'minion' || !t.alive)) {
      t = m.target = b;
    } else if (!t) {
      m.target = null;
    }
  }
  if (t) {
    if (dist(m, t) <= m.range + m.r * 0.5 + t.r) {
      m.face = Math.atan2(t.y - m.y, t.x - m.x);
      if (m.atkT <= 0) {
        m.atkT = m.atkCd;
        m.anim = { k: 'atk', t: 0, d: 0.25 };
        if (m.kind === 'melee') {
          damage(m, t, m.ad, 'phys');
        } else {
          sfx(m.kind === 'cannon' ? 'cannon' : 'proj', m.x, m.y, m.kind === 'cannon' ? 0.5 : 0.3);
          G.projs.push({
            x: m.x,
            y: m.y,
            h: 70,
            target: t,
            speed: m.kind === 'cannon' ? 1200 : 650,
            dmg: m.ad,
            src: m,
            big: m.kind === 'cannon'
          });
        }
      }
    } else {
      moveToward(m, t.x, t.y, dt);
    }
  } else {
    const L = locate(m.x, m.y),
      p = ptAt(L.s + (m.team ? -1 : 1) * 260, m.off);
    moveToward(m, p.x, p.y, dt);
  }
}

function updTower(tw) {
  if (!tw.alive) {
    return;
  }
  let t = tw.target;
  if (t && (!t.alive || t.realm || dist(t, tw) > tw.range + t.r)) {
    t = tw.target = null;
    tw.ramp = 0;
  }
  if (!t) {
    let b = null,
      bd = 1e9;
    for (const e of G.ents) {
      if (!e.alive || e.realm || e.team === tw.team || e.type === 'tower') {
        continue;
      }
      const d = dist(e, tw);
      if (d > tw.range + e.r) {
        continue;
      }
      const s = d + (e.type === 'hero' ? 1e5 : e.kind === 'cannon' ? -2e4 : e.kind === 'melee' ? -1e4 : 0);
      if (s < bd) {
        bd = s;
        b = e;
      }
    }
    t = tw.target = b;
    tw.ramp = 0;
    if (b && b.isPlayer) {
      sfx('warn');
    }
  }
  if (t && tw.atkT <= 0) {
    tw.atkT = tw.atkCd;
    sfx('towerShot', tw.x, tw.y, t.type === 'hero' ? 0.9 : 0.45);
    G.projs.push({ x: tw.x, y: tw.y, h: 430, target: t, speed: 1300, src: tw, tower: true, ramp: tw.ramp });
    tw.ramp++;
  }
}

const MASS = e => (e.type === 'hero' ? (e.recall > 0 || !e.moving ? 40 : 2.2) : e.kind === 'cannon' ? 2 : 1);

function collide() {
  const bs = G.ents.filter(
      e => e.alive && e.type !== 'tower' && !e.dash && !e.kb && !(e.jump > 0) && !(e.ghost > 0)
    ),
    tw = G.ents.filter(e => e.alive && e.type === 'tower');
  for (let i = 0; i < bs.length; i++) {
    for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i],
        b = bs[j];
      if (!!a.realm !== !!b.realm) {
        continue;
      }
      const k =
        a.type === 'minion' && b.type === 'minion'
          ? 0.95 // 小兵之间几乎不重叠，兵线不再挤成一坨，也好点中要补的那个
          : a.type === 'hero' && b.type === 'hero'
            ? 0.7
            : 0.72;
      let dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.hypot(dx, dy);
      const o = (a.r + b.r) * k - d;
      if (o <= 0) {
        continue;
      }
      if (d < 0.01) {
        const r = Math.random() * 6.28;
        dx = Math.cos(r);
        dy = Math.sin(r);
        d = 1;
      }
      const ma = MASS(a),
        mb = MASS(b),
        wa = mb / (ma + mb),
        wb = ma / (ma + mb),
        nx = dx / d,
        ny = dy / d;
      a.x -= nx * o * wa;
      a.y -= ny * o * wa;
      b.x += nx * o * wb;
      b.y += ny * o * wb;
    }
  }
  for (const e of bs) {
    for (const t of tw) {
      const dx = e.x - t.x,
        dy = e.y - t.y,
        d = Math.hypot(dx, dy) || 1,
        o = t.r + e.r * 0.6 - d;
      if (o > 0) {
        e.x += (dx / d) * o;
        e.y += (dy / d) * o;
      }
    }
    if (e.type === 'hero') {
      clampPos(e);
    } else {
      const p = clampPt(e.x, e.y);
      e.x = p.x;
      e.y = p.y;
    }
  }
}

function update(dt) {
  if (G.ending) {
    G.ending.t -= dt / (G.tscale || 1);
    if (G.ending.t <= 0) {
      G.over = true;
      G.result = { win: G.ending.win, why: G.ending.why };
      G.ending = null;
      return;
    }
  }
  G.t += dt;
  clogTick();
  recordPlayerTrack();
  if (G.mode === 'zone') {
    stormTick(dt);
  }
  if (G.realm) {
    G.realm.t -= dt;
    if (G.realm.t <= 0 || !G.realm.a.alive || !G.realm.b.alive) {
      endRealm();
    }
  }
  if (G.t >= G.nextWave) {
    G.nextWave += 30;
    if (G.wave === 0) {
      say('小兵出击');
      sfx('wave');
    }
    const ks = ['melee', 'melee', 'melee'];
    if (G.wave % 3 === 2) {
      ks.push('cannon');
    }
    ks.push('caster', 'caster', 'caster');
    ks.forEach((k, j) => {
      for (const team of [0, 1]) {
        G.spawnQ.push({ t: G.t + j * 0.6, team, kind: k });
      }
    });
    G.wave++;
  }
  for (const q of G.spawnQ) {
    if (q.t <= G.t) {
      q.done = true;
      G.ents.push(mkMinion(q.team, q.kind, 1));
    }
  }
  if (G.spawnQ.length) {
    G.spawnQ = G.spawnQ.filter(q => !q.done);
  }
  for (const e of G.ents) {
    e.moving = false;
    e.bush = e.type !== 'tower' && e.alive ? bushOf(e.x, e.y) : -1;
  }
  for (const e of G.ents) {
    if (!e.alive) {
      e.seen = false;
      continue;
    }
    e.seen =
      e.type === 'tower' ||
      e.reveal > 0 ||
      !!e.ignite || // 被点燃时全程可见（包括在草里）
      G.ents.some(
        o =>
          o.alive &&
          o.team !== e.team &&
          (e.bush < 0 || o.bush === e.bush) &&
          (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < SIGHT[o.type] ** 2
      ); // 视野：对方单位视野半径内，且不在草里（或同草）
    if (e.cutT > 0) {
      e.cutT -= dt;
    }
    if (e.itemBurn) {
      const burn = e.itemBurn;
      burn.time -= dt;
      burn.tick -= dt;
      if (burn.tick <= 0) {
        burn.tick = 1;
        damage(burn.src, e, e.maxHp * 0.02, 'magic', { itemProc: true, dot: true });
      }
      if (burn.time <= 0) {
        e.itemBurn = null;
      }
    }
    e.atkT -= dt;
    if (e.stun > 0) {
      e.stun -= dt;
    }
    if (e.slow > 0) {
      e.slow -= dt;
    }
    if (e.hitT > 0) {
      e.hitT -= dt;
    }
    if (e.reveal > 0) {
      e.reveal -= dt;
    }
    if (e.type === 'minion' && e.shredT > 0) {
      e.shredT -= dt;
    }
    if (e.hpLag > e.hp) {
      if (e.lagT > 0) {
        e.lagT -= dt;
      } else {
        e.hpLag = Math.max(e.hp, e.hpLag - e.maxHp * 0.9 * dt);
      }
    } else {
      e.hpLag = e.hp;
    }
    if (e.anim) {
      e.anim.t += dt;
      if (e.anim.t >= e.anim.d) {
        e.anim = null;
      }
    }
    const b = e.bleed;
    if (b) {
      b.t -= dt;
      b.tick -= dt;
      if (b.tick <= 0) {
        b.tick = 0.5;
        damage(b.src, e, ((b.s * (13 + (b.src.lvl - 1) + 0.3 * bAD(b.src))) / 5) * 0.5, 'phys', {
          dot: true
        });
      }
      if (b.t <= 0) {
        e.bleed = null;
      }
    }
  }
  for (const e of G.ents) {
    if (e.kb && e.alive) {
      const k = e.kb,
        st = Math.min(dt, k.t);
      e.x += k.vx * st;
      e.y += k.vy * st;
      k.t -= dt;
      if (e.type === 'hero') {
        clampPos(e);
      } else {
        const q = clampPt(e.x, e.y);
        e.x = q.x;
        e.y = q.y;
      }
      if (k.t <= 0) {
        e.kb = null;
      }
    }
  }
  for (const e of G.ents.slice()) {
    if (G.over) {
      break;
    }
    if (e.type === 'hero') {
      updHero(e, dt);
    } else if (!e.alive) {
      continue;
    } else if (e.type === 'minion') {
      updMinion(e, dt);
    } else {
      updTower(e);
    }
  }
  for (const h of [G.player, G.ai]) {
    if (h._px !== undefined) {
      h.vx = (h.vx || 0) * 0.7 + clamp((h.x - h._px) / dt, -600, 600) * 0.3;
      h.vy = (h.vy || 0) * 0.7 + clamp((h.y - h._py) / dt, -600, 600) * 0.3;
    }
    h._px = h.x;
    h._py = h.y;
  }
  collide();
  clampRealm();
  for (const p of G.projs) {
    const t = p.target;
    if (!t.alive) {
      p.dead = true;
      continue;
    }
    const d = dist(p, t),
      st = p.speed * dt;
    if (d <= st + t.r * 0.5) {
      p.dead = true;
      if (p.tower) {
        if (t.type === 'minion') {
          damage(
            p.src,
            t,
            t.maxHp * (t.kind === 'melee' ? 0.45 : t.kind === 'caster' ? 0.7 : 0.14) + 1,
            'true'
          );
        } else {
          damage(p.src, t, Math.min(350, 182 + (12 * G.t) / 60) * (1 + 0.4 * Math.min(3, p.ramp)), 'phys');
          fx('burst', { x: t.x, y: t.y, c: 0xfff2b0, life: 0.25 });
        }
      } else {
        damage(p.src, t, p.dmg, 'phys');
      }
    } else {
      p.x += ((t.x - p.x) / d) * st;
      p.y += ((t.y - p.y) / d) * st;
      p.h += (80 - p.h) * Math.min(1, st / d);
    }
  }
  G.projs = G.projs.filter(p => !p.dead);
  for (const d of G.delayed) {
    if (d.t0 === undefined) {
      d.t0 = G.t - dt;
    }
    d.t -= dt;
    if (d.follow) {
      d.x = d.follow.x;
      d.y = d.follow.y;
      if (!d.follow.alive) {
        d.dead = true;
      }
    }
    if (d.t <= 0 && !d.dead) {
      d.dead = true;
      d.fn(d);
    }
  }
  G.delayed = G.delayed.filter(d => !d.dead);
  for (const t of G.texts) {
    t.t -= dt;
    t.h += 90 * dt;
  }
  G.texts = G.texts.filter(t => t.t > 0);
  if (G.announce) {
    G.announce.t -= dt;
    if (G.announce.t <= 0) {
      G.announce = null;
    }
  }
  G.ents = G.ents.filter(e => e.alive || e.type !== 'minion');
}
