'use strict';
// Item effects: stats, damage hooks, actives and recipe costs.

const hasItem = (h, id) => !!h.items?.includes(id);

const extraHealth = h => Math.max(0, h.maxHp - h.def.hp - h.def.hpL * growthUnits(h.lvl));

const baseAttack = h => h.def.ad + h.def.adL * growthUnits(h.lvl);

function equipmentStats(h) {
  h.itemHaste = 0;
  h.itemCrit = 0;
  h.itemAS = 0;
  h.itemMove = 0;
  h.itemMR = 0;
  h.itemCD = h.itemCD || {};
  h.itemState = h.itemState || { fight: 0, combatAt: -99, hurtAt: -99, debt: 0 };
  for (const id of h.items) {
    const it = ITEMS[id];
    h.itemHaste += it.haste || 0;
    h.itemCrit += it.crit || 0;
    h.itemAS += it.atkSpeed || 0;
    h.itemMove += it.movePct || 0;
    h.itemMR += it.mr || 0;
  }
  h.itemCrit = Math.min(1, h.itemCrit);
}

function equipmentIncoming(src, h, amount, type, opt) {
  if (!h.items || opt.debt) {
    return amount;
  }
  const s = h.itemState;
  if ((src._inAA || src.type === 'minion') && !opt.itemProc && hasItem(h, 'boots2')) {
    amount *= 0.9;
  }
  if (src._inAA && (src.itemCritSwing || src.critA) && hasItem(h, 'i3143')) {
    amount *= 0.7;
  }
  if (type !== 'true' && hasItem(h, 'i6665') && s.fight >= 5) {
    amount *= 0.8;
  }
  if (type === 'magic' && hasItem(h, 'i4401')) {
    if (s.force > 0) {
      amount *= 0.85;
    }
    s.force = 5;
  }
  if (type !== 'true' && hasItem(h, 'i6333')) {
    s.debt += amount * 0.3;
    s.debtRate = s.debt / 3;
    amount *= 0.7;
  }
  if (hasItem(h, 'i3053') && h.hp - amount < h.maxHp * 0.3 && !(h.itemCD.i3053 > 0)) {
    h.itemCD.i3053 = 60;
    h.shield = Math.max(h.shield, extraHealth(h) * 0.6);
    h.shieldT = 4;
  }
  s.hurtAt = G.t;
  return amount;
}

function equipmentDamage(src, t, amount, type, opt) {
  if (amount <= 0 || opt.debt) {
    return;
  }
  if (src.type === 'hero' && t.type === 'hero') {
    src.itemState.combatAt = G.t;
    t.itemState.combatAt = G.t;
  }
  if (opt.itemProc) {
    return;
  }
  if (src.type === 'hero') {
    if (type === 'phys' && hasItem(src, 'i3071')) {
      t.cutStacks = Math.min(5, (t.cutT > 0 ? t.cutStacks : 0) + 1);
      t.cutT = 6;
    }
    if (type === 'phys' && (hasItem(src, 'i3033') || hasItem(src, 'i3123'))) {
      t.gw = 3;
    }
    if (!src._inAA && t.type !== 'tower') {
      if (hasItem(src, 'i3116')) {
        slow(t, 0.7, 1);
      }
      if (hasItem(src, 'i6653')) {
        t.itemBurn = { src, time: 3, tick: 0 };
      }
    }
    if (hasItem(src, 'i4633') && src.itemState.fight >= 4 && src.alive) {
      heal0(src, amount * 0.08);
    }
  }
  if (
    (src._inAA || src.type === 'minion') &&
    t.type === 'hero' &&
    (hasItem(t, 'i3075') || hasItem(t, 'i3076'))
  ) {
    src.gw = 3;
    damage(
      t,
      src,
      hasItem(t, 'i3075') ? 15 + 0.15 * Math.max(0, t.armor - t.def.armor - t.def.armorL * (t.lvl - 1)) : 10,
      'magic',
      { itemProc: true }
    );
  }
}

function equipmentHit(h, t) {
  if (!t.alive || !h.alive) {
    return;
  }
  const s = h.itemState,
    proc = (n, type = 'phys') => {
      if (t.alive) {
        damage(h, t, n, type, { itemProc: true });
      }
    };
  if (s.spellblade && !(h.itemCD.spellblade > 0) && (hasItem(h, 'i3078') || hasItem(h, 'i3057'))) {
    s.spellblade = false;
    h.itemCD.spellblade = 1.5;
    proc(baseAttack(h) * (hasItem(h, 'i3078') ? 2 : 1));
  }
  if (hasItem(h, 'i3153')) {
    proc(Math.min(t.type === 'minion' ? 100 : Infinity, t.hp * 0.08));
    if (t.type === 'hero' && !(h.itemCD.bork > 0)) {
      slow(t, 0.8, 1);
      h.itemCD.bork = 10;
    }
  }
  if (hasItem(h, 'i3115')) {
    proc(15 + 0.15 * h.ap, 'magic');
  }
  if (hasItem(h, 'i3748')) {
    proc(h.maxHp * (s.titanic ? 0.065 : 0.015));
    s.titanic = false;
  }
  if (t.type === 'hero' && hasItem(h, 'i6610') && !(h.itemCD.sundered > 0)) {
    h.itemCD.sundered = 6;
    proc(baseAttack(h) * 0.5);
    heal0(h, 40 + 0.06 * (h.maxHp - h.hp));
  }
  if (hasItem(h, 'i3046')) {
    s.phantom = 3;
  }
  if (hasItem(h, 'i3742') && s.momentum >= 100) {
    s.momentum = 0;
    proc(100, 'magic');
    slow(t, 0.7, 1);
  }
  const splash = hasItem(h, 'i3748')
    ? h.maxHp * 0.03
    : hasItem(h, 'i3074') || hasItem(h, 'i6631')
      ? AD(h) * 0.3
      : hasItem(h, 'i3077')
        ? AD(h) * 0.2
        : 0;
  if (splash) {
    for (const e of foes(h.team)) {
      if (e !== t && e.type !== 'tower' && dist(e, t) < 280) {
        damage(h, e, splash, 'phys', { itemProc: true });
      }
    }
  }
}

function equipmentTick(h, dt) {
  const s = h.itemState;
  for (const k in h.itemCD) {
    h.itemCD[k] = Math.max(0, h.itemCD[k] - dt);
  }
  for (const k of ['force', 'phantom', 'stride']) {
    s[k] = Math.max(0, (s[k] || 0) - dt);
  }
  h.stasis = Math.max(0, (h.stasis || 0) - dt);
  s.fight = G.t - s.combatAt < 5 ? Math.min(6, s.fight + dt) : 0;
  s.momentum = hasItem(h, 'i3742') ? Math.min(100, (s.momentum || 0) + (h.moving ? 20 : -10) * dt) : 0;
  if (s.debt > 0) {
    const n = Math.min(s.debt, (s.debtRate || s.debt / 3) * dt);
    s.debt -= n;
    damage(h, h, n, 'true', { debt: true, itemProc: true, dot: true });
  }
  if (hasItem(h, 'i3083') && extraHealth(h) >= 1500 && G.t - s.hurtAt > 6) {
    heal0(h, h.maxHp * 0.05 * dt);
  }
  if (hasItem(h, 'i3068')) {
    s.sunTick = (s.sunTick || 0) - dt;
    if (s.sunTick <= 0) {
      s.sunTick = 1;
      for (const e of foes(h.team)) {
        if (e.type !== 'tower' && dist(h, e) < 325 + e.r) {
          damage(h, e, 15 + extraHealth(h) * 0.01, 'magic', { itemProc: true, dot: true });
        }
      }
    }
  }
}

function activateItem(h, index) {
  const id = h.items[index],
    rule = ITEM_RULES[id];
  if (!rule?.active || !h.alive || h.stun > 0 || h.stasis > 0 || h.recall > 0 || h.itemCD[id] > 0) {
    return false;
  }
  if (id === 'i2420' && h.itemState.armguardUsed) {
    return false;
  }
  h.itemCD[id] = rule.active;
  sfx(id === 'i3157' || id === 'i2420' ? 'stasis' : 'item', h.x, h.y, h.isPlayer ? 1 : 0.6);
  if (id === 'i3157' || id === 'i2420') {
    h.stasis = 2.5;
    h.wind = 0;
    h.dash = null;
    h.grab = null;
    h.lock = 2.5;
    h.itemState.armguardUsed = true;
    fx('pillar', { x: h.x, y: h.y, c: 0xffdd73, life: 2.5 });
    return true;
  }
  if (id === 'i3748') {
    h.itemState.titanic = true;
    h.atkT = 0;
    h.wind = 0;
    return true;
  }
  if (id === 'i6631') {
    h.itemState.stride = 3;
  }
  for (const e of foes(h.team)) {
    if (e.type !== 'tower' && dist(e, h) < 450 + e.r) {
      if (id === 'i3143') {
        slow(e, 0.3, 2);
      } else {
        const dealt = damage(h, e, AD(h) * (id === 'i6631' ? 0.8 : 1), 'phys', { itemProc: true });
        if (id === 'i6631') {
          slow(e, 0.65, 3);
        } else if (e.type === 'hero') {
          heal0(h, dealt * 0.25);
        }
      }
    }
  }
  fx('ring', { x: h.x, y: h.y, r: 450, c: 0xd5c080, life: 0.35 });
  return true;
}

// A purchase plan consumes each owned component at most once, even in nested recipes.
function itemPlan(h, id) {
  const used = new Set();
  let credit = 0;
  function consume(part) {
    const n = h.items.findIndex((v, i) => v === part && !used.has(i));
    if (n >= 0) {
      used.add(n);
      credit += ITEMS[part].cost;
      return;
    }
    for (const child of ITEMS[part]?.from || []) {
      consume(child);
    }
  }
  for (const part of ITEMS[id].from || []) {
    consume(part);
  }
  return { cost: Math.max(0, ITEMS[id].cost - credit), used };
}
