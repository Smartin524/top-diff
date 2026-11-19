'use strict';
// Crowd control, healing, XP, damage, kills, movement and the skill-cast dispatcher.

function controlDuration(e, t) {
  return t * (hasItem(e, 'i3111') ? 0.7 : 1) * (e.gwTenacity > 0 ? 0.4 : 1);
}

function slow(e, f, t) {
  if (e.type === 'tower' || e.parry > 0 || e.stasis > 0) {
    return;
  }
  e.slow = controlDuration(e, t);
  e.slowF = f;
}

function stun(e, t, displacement = false) {
  if (e.type === 'tower' || e.stasis > 0) {
    return;
  }
  if (!displacement) {
    t = controlDuration(e, t);
  }
  if (e.parry > 0) {
    e.parried = true;
    return;
  }
  if (e.type === 'hero' && t > 0.3 && !(e.stun > 0.3)) {
    sfx('stun', e.x, e.y);
  }
  e.stun = Math.max(e.stun, t);
  e.wind = 0;
  if (e.recall) {
    e.recall = 0;
  }
}

function knock(e, x, y, dur, extra) {
  if (e.type === 'tower' || !e.alive) {
    return;
  }
  if (e.parry > 0) {
    e.parried = true;
    return;
  }
  const p = e.type === 'hero' ? { x, y } : clampPt(x, y);
  e.kb = { vx: (p.x - e.x) / dur, vy: (p.y - e.y) / dur, t: dur };
  sfx('knock', e.x, e.y, e.type === 'hero' ? 1 : 0.4);
  e.dash = null;
  e.jump = e.jumpD = dur + 0.05;
  stun(e, dur + controlDuration(e, extra || 0), true);
}

function heal(h, a) {
  if (!h.alive) {
    return;
  }
  a *= hasItem(h, 'i3065') ? 1.25 : 1;
  a *= amp(h);
  if (h.gw > 0) {
    a *= 0.6;
  }
  a = Math.min(a, h.maxHp - h.hp);
  if (a < 1) {
    return;
  }
  h.hp += a;
  if (a >= 8) {
    text(h, '+' + Math.round(a), '#4fd17c', 30);
  }
}

function gainRage(h, a) {
  if (h.kind === 'renekton') {
    h.rage = clamp(h.rage + a, 0, 100);
  }
}

function useRage(h) {
  if (h.rage >= 50) {
    h.rage -= 50;
    return true;
  }
  return false;
}

function addXp(h, a) {
  h.xp += a;
  let up = false;
  while (h.lvl < 18 && h.xp >= need(h.lvl)) {
    h.xp -= need(h.lvl);
    h.lvl++;
    h.sp++;
    up = true;
  }
  if (up) {
    recalc(h);
    if (h.isPlayer) {
      sfx('lvl');
    }
    text(h, '升级', ' #f2c14e'.trim(), 60);
    fx('pillar', { x: h.x, y: h.y, c: 0xf2c14e, life: 0.7 });
  }
}

function canLevel(h, i) {
  if (h.sp <= 0) {
    return false;
  }
  const r = h.ranks[i];
  if (i === 3) {
    return r < 3 && h.lvl >= [6, 11, 16][r];
  }
  return r < 5 && r < Math.ceil(h.lvl / 2);
}

function levelSkill(h, i) {
  if (!canLevel(h, i)) {
    return false;
  }
  h.ranks[i]++;
  h.sp--;
  if (h.isPlayer) {
    sfx('skillUp');
  }
  return true;
}

// Explicit area classification keeps targeted spells and turret attacks out of Counter Strike mitigation.
function damageArea(src, tgt, amt, type, opt) {
  return damage(src, tgt, amt, type, Object.assign({}, opt, { aoe: true }));
}

function damage(src, tgt, amt, type, opt) {
  opt = opt || {};
  if (!tgt.alive || G.over || tgt.stasis > 0) {
    return 0;
  }
  if (src.type === 'hero' && !opt.debt && hasItem(src, 'i4633')) {
    amt *= 1 + Math.min(0.08, src.itemState.fight * 0.02);
  }
  if (tgt.kind === 'garen' && (src.type === 'hero' || src.type === 'tower')) {
    tgt.gLastHit = G.t;
  }
  if (tgt.gwGuard > 0 && type !== 'true') {
    amt *= 1 - spellValue(tgt, 'GarenW', 'DRPercent', tgt.ranks[1]);
  }
  if (G.realm && (src.realm || tgt.realm) && !(src.realm && tgt.realm)) {
    return 0;
  }
  if (tgt.parry > 0 && src.team !== tgt.team) {
    return 0;
  } // 心眼格挡
  if (tgt.ce > 0 && src.team !== tgt.team) {
    const basicAttack = !opt.dot && !opt.aoe && !opt.itemProc && (src._inAA || src.type === 'minion');
    if (basicAttack && src.type !== 'tower') {
      tgt.ceN = Math.min(5, (tgt.ceN || 0) + 1);
      if (src.type === 'hero' && (src.isPlayer || tgt.isPlayer)) {
        text(tgt, '闪避', '#cfe8ff', 40);
        sfx('dodge', tgt.x, tgt.y);
      }
      return 0;
    }
    if (opt.aoe && src.type === 'hero' && type !== 'true') {
      amt *= 0.75;
    }
  }
  if (tgt.type === 'tower') {
    if (tgt.inner) {
      return 0;
    }
    const has = G.ents.some(
      e => e.alive && e.type === 'minion' && e.team !== tgt.team && dist(e, tgt) < tgt.range + 100
    );
    if (!has) {
      amt *= 0.2;
    }
    if (G.t < 300) {
      amt *= 0.5;
    }
  }
  if (src.type === 'minion' && tgt.type !== 'minion') {
    amt *= 0.6;
  }
  if (type === 'phys') {
    let a = tgt.armor || 0;
    if (tgt.cutT > 0) {
      a *= 1 - 0.06 * tgt.cutStacks;
    }
    if (hasItem(src, 'i3033')) {
      a *= 0.7;
    }
    if (tgt.shredT > 0) {
      a *= 1 - tgt.shred;
    }
    if (src.kind === 'darius' && src.ranks[2] > 0) {
      a *= 1 - R5([0.2, 0.25, 0.3, 0.35, 0.4], src.ranks[2]);
    }
    amt *= 100 / (100 + a);
  } else if (type === 'magic') {
    amt *=
      100 /
      (100 +
        (tgt.mr || 0) *
          (src.kind === 'mordekaiser' && src.ranks[2] > 0
            ? 1 - R5([0.05, 0.075, 0.1, 0.125, 0.15], src.ranks[2])
            : 1));
  }
  if (src.kind === 'mordekaiser') {
    src.pot = Math.min(src.maxHp * 0.3, src.pot + amt * 0.45 * (tgt.type === 'hero' ? 1 : 0.25));
  }
  if (tgt.kind === 'mordekaiser') {
    tgt.pot = Math.min(tgt.maxHp * 0.3, tgt.pot + amt * 0.075);
  }
  amt = equipmentIncoming(src, tgt, amt, type, opt);
  if (tgt.shield > 0) {
    const sh = Math.min(tgt.shield, amt);
    tgt.shield -= sh;
    amt -= sh;
  }
  if (src.kind === 'aatrox' && tgt.type === 'hero' && src.ranks[2] > 0 && src.alive) {
    heal0(src, amt * (0.16 + 0.00013 * src.maxHp) * amp(src));
  }
  // 黄条：只在没有黄条时才停顿 0.4 秒；持续伤害的小跳不重置停顿，黄条会一边挨打一边往下掉。大伤害再停顿一下
  if (!(tgt.hpLag > tgt.hp)) {
    tgt.hpLag = tgt.hp;
    tgt.lagT = 0.4;
  } else if (amt > tgt.maxHp * 0.08) {
    tgt.lagT = Math.max(tgt.lagT || 0, 0.25);
  }
  if (tgt.ud > 0) {
    const mn = R5([30, 50, 70], tgt.ranks[3]);
    if (tgt.hp - amt < mn) {
      amt = Math.max(0, tgt.hp - mn);
    }
  }
  if (tgt.kind === 'sett' && amt > 0) {
    tgt.grit = Math.min(tgt.maxHp * 0.5, tgt.grit + Math.min(amt, tgt.hp));
    tgt.gritAt = G.t;
  }
  tgt.hp -= amt;
  tgt.hitT = 0.14;
  if (amt > 0.5) {
    tgt.hurtAt = G.t;
  }
  if (tgt.type === 'hero') {
    tgt.rd = recentDmg(tgt) + amt;
    tgt.rdT = G.t;
  }
  if (src.vamp && src._inAA && !opt.itemProc && tgt.type !== 'tower' && src.alive) {
    heal0(src, amt * src.vamp);
  }
  if (tgt.recov && src.type === 'hero' && !opt.dot) {
    tgt.recovT = 8;
  }
  if (tgt.recall > 0 && amt > 0) {
    tgt.recall = 0;
  }
  if (!opt.dot) {
    src.reveal = 1.5;
  }
  if (src.type === 'hero') {
    src.lastCombat = G.t;
  }
  if (tgt.type === 'hero') {
    tgt.lastCombat = G.t;
    if (src.type === 'hero') {
      tgt.lastHeroDmg = G.t;
      if (!opt.dot) {
        if (!opt.aoe || AIOFF.aoeAggro) {
          for (const m of G.ents) {
            if (m.alive && m.type === 'minion' && m.team === tgt.team && dist(m, src) < 800) {
              m.target = src;
              m.forceT = 2.5;
            }
          }
        } // 范围技能打英雄不引小兵仇恨
        for (const tw of [G.towers[tgt.team], G.inner[tgt.team]]) {
          if (tw.alive && dist(src, tw) < tw.range + src.r && tw.target !== src) {
            tw.target = src;
            tw.ramp = 0;
            if (src.isPlayer) {
              sfx('warn');
            }
          }
        }
      }
    }
  }
  if (amt > 0 && !opt.dot) {
    const me = src.isPlayer || tgt.isPlayer,
      k = amt / tgt.maxHp;
    if (src.type === 'minion') {
      sfx('minion', tgt.x, tgt.y, 0.25);
    } else if (src.type === 'tower') {
      if (tgt.type === 'hero') {
        sfx('tower', tgt.x, tgt.y);
        if (tgt.isPlayer) {
          impact(0.35);
        }
      }
    } else if (src.type === 'hero') {
      if (tgt.type === 'hero') {
        const s2 = clamp(k * 9, 0.2, 1);
        if (s2 > 0.55 || !src._inAA) {
          sfx(s2 > 0.55 ? 'hitH' : 'hit', tgt.x, tgt.y, me ? 1 : 0.5);
        }
        if (me) {
          impact(s2);
          if (src.isPlayer) {
            fx('spark', { x: tgt.x, y: tgt.y, c: 0xffe2a8, n: 6 + Math.round(6 * s2), life: 0.35 });
          }
        }
      } else {
        if (!src._inAA) {
          sfx('mhit', tgt.x, tgt.y, src.isPlayer ? 0.9 : 0.35);
        }
        if (src.isPlayer) {
          fx('spark', { x: tgt.x, y: tgt.y, c: 0xfff2cc, n: 4, life: 0.25 });
        }
      }
    }
  }
  if ((src.isPlayer || tgt.isPlayer) && amt >= 1) {
    text(
      tgt,
      Math.round(amt),
      tgt.isPlayer ? '#ff8d8d' : type === 'true' ? '#ffffff' : opt.dot ? '#e9a07a' : '#ffd9a0'
    );
  }
  equipmentDamage(src, tgt, amt, type, opt);
  if (tgt.hp <= 0 && tgt.alive) {
    kill(src, tgt);
  }
  return amt;
}

function kill(src, tgt) {
  if (tgt.type === 'hero' && hasItem(src, 'i6333') && src !== tgt) {
    src.itemState.debt = 0;
    heal0(src, src.maxHp * 0.15);
  }
  if (tgt.itemState) {
    const used = tgt.itemState.armguardUsed;
    tgt.itemState = { fight: 0, combatAt: -99, hurtAt: G.t, debt: 0, armguardUsed: used };
    tgt.stasis = 0;
    tgt.itemBurn = null;
    tgt.cutT = 0;
    tgt.cutStacks = 0;
  }
  if (src.kind === 'garen' && src.gStacks < 30) {
    src.gStacks = Math.min(30, src.gStacks + 0.2);
    recalc(src);
  }
  if (src.kind === 'tryndamere') {
    src.fury = Math.min(100, src.fury + 10);
  }
  tgt.alive = false;
  tgt.hp = 0;
  tgt.bleed = null;
  fx('ring', { x: tgt.x, y: tgt.y, r: tgt.r * 2.2, c: TEAM_HEX[tgt.team], life: 0.4 });
  if (tgt.type === 'minion') {
    sfx('minionDie', tgt.x, tgt.y, 0.4);
    {
      const p = G.player;
      if (
        src !== p &&
        p.alive &&
        tgt.team !== p.team &&
        dist(p, tgt) < atkRange(p) + p.r + tgt.r + 350 &&
        typeof V !== 'undefined' &&
        V.lh
      ) {
        p.missCs = (p.missCs || 0) + 1;
      }
    } // 身边的兵被别人收掉：只计数，结算时显示
    if (src.type === 'hero') {
      src.gold += tgt.gold * ECON;
      src.cs++;
      if (src.isPlayer) {
        text(tgt, '+' + tgt.gold * ECON, '#f2c14e', 40);
        sfx('coin');
        impact(0.05);
        fx('ring', { x: tgt.x, y: tgt.y, r: 150, c: 0xf2c14e, life: 0.35 });
      }
      if (G.mode !== 'tower' && src.cs >= 100) {
        return endGame(src.isPlayer, '先到 100 刀');
      }
    }
    for (const h of [G.player, G.ai]) {
      if (h.team !== tgt.team && h.alive && dist(h, tgt) < 1500) {
        addXp(h, tgt.xp);
      }
    }
  } else if (tgt.type === 'hero') {
    const k = enemyHero(tgt);
    tgt.deaths++;
    sfx(tgt.isPlayer ? 'die' : 'kill');
    impact(1.6);
    const credit = src === k || G.t - tgt.lastHeroDmg < 10;
    if (tgt.ult > 0) {
      endUlt(tgt);
    }
    Object.assign(tgt, {
      attackSlow: 0,
      grit: 0,
      sq: 0,
      sqT: 0,
      sqMove: 0,
      settRight: false,
      grab: null,
      gq: 0,
      gspeed: 0,
      gwGuard: 0,
      gwTenacity: 0,
      ge: 0,
      silence: 0,
      gLastHit: G.t,
      resp: DEATH[tgt.lvl - 1],
      intent: null,
      sub: null,
      dash: null,
      wind: 0,
      stun: 0,
      slow: 0,
      qN: 0,
      qWin: 0,
      we: 0,
      shield: 0,
      w2: 0,
      dr: 0,
      drS: 0,
      pot: 0,
      rage: 0,
      wBuff: 0,
      e2: 0,
      might: 0,
      ignite: null,
      recall: 0,
      retreat: false,
      shredT: 0,
      potT: 0,
      kb: null,
      ud: 0,
      mockT: 0,
      qHold: 0,
      ghost: 0,
      jw: 0,
      jS: 0,
      jC: 0,
      ce: 0,
      ceN: 0,
      fe: 0,
      parry: 0,
      parried: false,
      vit: null,
      fms: 0,
      zone: null,
      stormDeath: false
    });
    if (tgt.jr > 0) {
      tgt.jr = 0;
      recalc(tgt);
    }
    if (credit) {
      if (k.kind === 'aatrox' && k.we > 0) {
        k.we = Math.min(10, k.we + 5);
        k.weP = R5([0.6, 0.8, 1], k.ranks[3]);
      }
      k.kills++;
      const g = (G.first ? 300 : 400) * ECON;
      k.gold += g;
      addXp(k, 140 + 40 * tgt.lvl);
      text(k, '击杀 +' + g, '#f2c14e', 90);
      say(
        tgt.stormDeath
          ? tgt.isPlayer
            ? '你倒在了圈外'
            : '对手倒在了圈外'
          : G.first
            ? k.isPlayer
              ? '你击杀了对手'
              : '你被击杀了'
            : '第一滴血'
      );
      G.first = true;
      if (G.mode !== 'tower') {
        return endGame(
          k.isPlayer,
          tgt.stormDeath ? (tgt.isPlayer ? '把你逼死在圈外' : '把对手逼死在圈外') : '拿下一血'
        );
      }
    } else {
      say(tgt.isPlayer ? '你被处决了' : '对手被处决了');
    }
  } else if (tgt.type === 'tower') {
    sfx('towerDown', tgt.x, tgt.y, 1.2);
    fx('burst', { x: tgt.x, y: tgt.y, c: 0xffe2a8, life: 0.8, sz: 5 });
    fx('pillar', { x: tgt.x, y: tgt.y, c: TEAM_HEX[tgt.team], life: 1.2 });
    fx('ring', { x: tgt.x, y: tgt.y, r: 600, c: 0xffe2a8, life: 0.8 });
    endGame(tgt.team === 1, '推掉防御塔');
  }
}

function endUlt(h) {
  h.ult = 0;
  h.ultHp = 0;
  recalc(h);
}

function endGame(win, why) {
  if (G.over || G.ending) {
    return;
  }
  G.ending = { t: 2.6, win, why };
  G.announce = { txt: win ? '胜利！' : '失败', t: 2.6 };
  sfx(win ? 'win' : 'lose');
}

function clampPos(e) {
  const p = clampPt(e.x, e.y);
  e.x = p.x;
  e.y = p.y;
  if (e.type === 'hero') {
    const L = locate(e.x, e.y),
      lo = e.team ? 650 : 60,
      hi = e.team ? TOTAL - 60 : TOTAL - 650;
    if (L.s < lo || L.s > hi) {
      const q = ptAt(clamp(L.s, lo, hi), clamp(L.off, -HW, HW));
      e.x = q.x;
      e.y = q.y;
    }
  }
}

function moveToward(u, x, y, dt) {
  const dd = Math.hypot(x - u.x, y - u.y);
  if (dd < 2) {
    return true;
  }
  let tx = x,
    ty = y;
  if (u.type === 'hero') {
    const p = steer(u, x, y);
    tx = p.x;
    ty = p.y;
  }
  const dx = tx - u.x,
    dy = ty - u.y,
    d = Math.hypot(dx, dy) || 1,
    st = Math.min(d, speedOf(u) * dt),
    ox = u.x,
    oy = u.y;
  u.x += (dx / d) * st;
  u.y += (dy / d) * st;
  clampPos(u);
  u.moving = Math.hypot(u.x - ox, u.y - oy) > 0.05;
  if (u.moving) {
    u.face = Math.atan2(u.y - oy, u.x - ox);
  }
  return Math.hypot(x - u.x, y - u.y) < 4;
}

/* ---------- 技能 ---------- */
function skillCd(h, i) {
  return R5(h.def.skills[i].cd, h.ranks[i]) / (1 + (h.itemHaste || 0) / 100);
}

function skillCost(h, i) {
  if (i === 2 && h.ce > 0) {
    return 0;
  }
  const c = h.def.skills[i].cost;
  return c ? R5(c, h.ranks[i]) : 0;
}

function castSkill(h, i, tx, ty, lockedTarget) {
  const before = { stage: h.qN || 0 };
  const ok = castSkill0(h, i, tx, ty, lockedTarget);
  if (ok) {
    if (h.itemState) {
      h.itemState.spellblade = true;
    }
    recordHeroCast(h, i, before);
    if (h.wind > 0 && !h.dash) {
      h.wind = 0;
    }
    castSfx(h, i);
  }
  return ok;
}

function castSkill0(h, i, tx, ty, lockedTarget) {
  const tf = h.kind === 'tryndamere';
  if (h.silence > 0 || h.stasis > 0) {
    return false;
  }
  if (h.kind === 'garen' && i === 2 && h.ge > 0) {
    if (!h.alive || h.stun > 0) {
      return false;
    }
    h.ge = 0;
    h._motionCast = null;
    return true;
  }
  if (
    !G ||
    G.over ||
    !h.alive ||
    (h.stun > 0 && !(tf && i === 3)) ||
    (h.dash && !(tf && (i === 0 || i === 3))) ||
    (h.lock > 0 && !(h.kind === 'aatrox' && i === 2) && !(tf && i === 3)) ||
    h.cds[i] > 0 ||
    h.ranks[i] < 1
  ) {
    return false;
  }
  const cost = skillCost(h, i);
  if (h.mp < cost) {
    return false;
  }
  const rk = h.ranks[i],
    ang = Math.atan2(ty - h.y, tx - h.x);
  if (h.kind === 'darius' && h.qHold > 0 && (i === 2 || i === 3)) {
    return false;
  }
  if (h.kind === 'sett') {
    return castSett(h, i, ang, rk);
  }
  if (h.kind === 'garen') {
    return castGaren(h, i, ang, rk);
  }
  if (h.kind === 'aatrox') {
    return castAatrox(h, i, ang, rk, tx, ty);
  }
  if (h.kind === 'mordekaiser') {
    return castMordekaiser(h, i, ang, rk);
  }
  if (h.kind === 'tryndamere') {
    const ok = castTryndamere(h, i, ang, rk, tx, ty);
    if (ok) {
      h.recall = 0;
    }
    return ok;
  }
  if (h.kind === 'jax' || h.kind === 'fiora') {
    const ok = (h.kind === 'jax' ? castJax : castFiora)(h, i, ang, rk, tx, ty, lockedTarget);
    if (ok) {
      h.mp -= cost;
      h.recall = 0;
    }
    return ok;
  }
  const units = foes(h.team).filter(e => e.type !== 'tower');
  // Renekton / Darius: true or false ends the cast; undefined falls through to pay the cost.
  const done = h.kind === 'renekton' ? castRenekton(h, i, ang, rk, units) : castDarius(h, i, ang, rk, units);
  if (done !== undefined) {
    return done;
  }
  h.mp -= cost;
  h.cds[i] = skillCd(h, i);
  h.recall = 0;
  return true;
}

function trapHit(h, e, ang, len, w0, w1) {
  const dx = e.x - h.x,
    dy = e.y - h.y,
    c = Math.cos(ang),
    s = Math.sin(ang),
    al = dx * c + dy * s,
    pe = Math.abs(-dx * s + dy * c);
  const w = w0 + (w1 - w0) * clamp(al / len, 0, 1);
  return al > -e.r * 0.5 && al < len + e.r * 0.5 && pe < w / 2 + e.r * 0.5 ? Math.max(0, al) : -1;
}

function rectHit(h, e, ang, len, w) {
  const dx = e.x - h.x,
    dy = e.y - h.y,
    c = Math.cos(ang),
    s = Math.sin(ang),
    al = dx * c + dy * s,
    pe = Math.abs(-dx * s + dy * c);
  return al > -e.r * 0.5 && al < len + e.r * 0.5 && pe < w / 2 + e.r * 0.5 ? Math.max(0, al) : -1;
}

function champHit(h, sweet) {
  if (h.kind === 'aatrox') {
    h.pasT -= sweet ? 4 : 2;
  } else if (h.kind === 'mordekaiser') {
    if (h.dr > 0) {
      h.dr = 5;
    } else {
      h.drS++;
      h.drST = 4;
      if (h.drS >= 3) {
        h.drS = 0;
        h.dr = 5;
        h.drTick = 0;
        text(h, '黑暗升腾', '#7dffb0', 70);
        fx('ring', { x: h.x, y: h.y, r: 375, c: 0x7dffb0, life: 0.5 });
      }
    }
  }
}
